import { useCallback, useEffect, useRef, useState } from 'react'
import {
  appendMessages,
  cloneSession,
  createSession,
  destroySession,
  measureContextUsage,
  promptOnce,
  readContextUsage,
  supportsMeasureContextUsage,
} from '../../api/promptApi'
import { mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { useApiLogger } from '../../context/apiLogContext'
import { createId } from '../../lib/ids'
import {
  loadConversation,
  saveConversation,
  toInitialPrompts,
  type TextMessage,
} from '../../lib/storage'

export type PaneId = 'original' | 'clone'

export type TurnSource = 'initial' | 'append' | 'prompt' | 'inherited'

export interface LabTurn {
  id: string
  role: LanguageModelMessageRole
  text: string
  source: TurnSource
  /** measureContextUsage() result for user prompts, when supported. */
  measuredTokens?: number
}

export interface LabPane {
  id: PaneId
  session: LanguageModel
  turns: LabTurn[]
  busy: boolean
  error: PromptApiErrorInfo | null
  measurement: { text: string; tokens: number } | null
}

export interface OverflowRecord {
  id: string
  pane: PaneId
  timestamp: number
}

export type LabNotice = { severity: 'success' | 'info' | 'error'; message: string } | null

type Panes = Record<PaneId, LabPane | null>

const NO_PANES: Panes = { original: null, clone: null }

/** Words per oversized prompt: enough to exceed any window we can report, but bounded. */
function oversizedPrompt(contextWindow: number | null): string {
  const words =
    contextWindow !== null && Number.isFinite(contextWindow) ? contextWindow * 2 : 20_000
  return 'overflow '.repeat(Math.min(words, 200_000)).trim()
}

function newPane(id: PaneId, session: LanguageModel, turns: LabTurn[]): LabPane {
  return { id, session, turns, busy: false, error: null, measurement: null }
}

/**
 * Session lab state: an original session and an optional clone, each with its
 * own transcript. Sessions are destroyed when replaced and on unmount.
 */
export function useSessionLab(options: LanguageModelCoreOptions, systemPrompt: string) {
  const logger = useApiLogger()
  const [panes, setPanes] = useState<Panes>(NO_PANES)
  const [overflows, setOverflows] = useState<OverflowRecord[]>([])
  const [working, setWorking] = useState<'creating' | 'cloning' | null>(null)
  const [notice, setNotice] = useState<LabNotice>(null)
  const sessionsRef = useRef(new Set<LanguageModel>())

  useEffect(() => {
    const sessions = sessionsRef.current
    return () => {
      for (const session of sessions) destroySession(session, logger)
      sessions.clear()
    }
  }, [logger])

  const track = useCallback((session: LanguageModel) => {
    sessionsRef.current.add(session)
    return session
  }, [])

  const release = useCallback(
    (session: LanguageModel | undefined) => {
      if (!session || !sessionsRef.current.delete(session)) return
      destroySession(session, logger)
    },
    [logger],
  )

  /** Applies `update` only if the pane still holds `session` (it may have been replaced). */
  const updatePane = useCallback(
    (id: PaneId, session: LanguageModel, update: (pane: LabPane) => LabPane) => {
      setPanes((current) => {
        const pane = current[id]
        if (!pane || pane.session !== session) return current
        return { ...current, [id]: update(pane) }
      })
    },
    [],
  )

  const destroyAll = useCallback(() => {
    for (const session of [...sessionsRef.current]) release(session)
    setPanes(NO_PANES)
  }, [release])

  const createOriginal = useCallback(
    async (initialPrompts?: LanguageModelMessage[]) => {
      const prompts = initialPrompts ?? [{ role: 'system', content: systemPrompt }]
      destroyAll()
      setNotice(null)
      setWorking('creating')
      try {
        const session = track(
          await createSession({ ...options, initialPrompts: prompts }, { logger }),
        )
        const turns = prompts.map<LabTurn>((message) => ({
          id: createId('turn'),
          role: message.role,
          text: typeof message.content === 'string' ? message.content : '[multimodal content]',
          source: 'initial',
        }))
        setPanes({ original: newPane('original', session, turns), clone: null })
        return true
      } catch (error) {
        setNotice({ severity: 'error', message: mapPromptApiError(error).message })
        return false
      } finally {
        setWorking(null)
      }
    },
    [options, systemPrompt, logger, destroyAll, track],
  )

  const cloneOriginal = useCallback(async () => {
    const original = panes.original
    if (!original) return
    setWorking('cloning')
    try {
      const copy = track(await cloneSession(original.session, {}, logger))
      release(panes.clone?.session)
      const turns = original.turns.map((turn) => ({
        ...turn,
        id: createId('turn'),
        source: 'inherited' as const,
      }))
      setPanes((current) => ({ ...current, clone: newPane('clone', copy, turns) }))
    } catch (error) {
      setNotice({ severity: 'error', message: mapPromptApiError(error).message })
    } finally {
      setWorking(null)
    }
  }, [panes, logger, track, release])

  const append = useCallback(
    async (id: PaneId, role: 'user' | 'assistant', text: string) => {
      const pane = panes[id]
      if (!pane) return
      const { session } = pane
      updatePane(id, session, (p) => ({ ...p, busy: true, error: null }))
      try {
        await appendMessages(session, [{ role, content: text }], {}, logger)
        updatePane(id, session, (p) => ({
          ...p,
          busy: false,
          turns: [...p.turns, { id: createId('turn'), role, text, source: 'append' }],
        }))
      } catch (error) {
        updatePane(id, session, (p) => ({ ...p, busy: false, error: mapPromptApiError(error) }))
      }
    },
    [panes, logger, updatePane],
  )

  const measure = useCallback(
    async (id: PaneId, text: string) => {
      const pane = panes[id]
      if (!pane) return
      const { session } = pane
      try {
        const tokens = await measureContextUsage(session, text, {}, logger)
        updatePane(id, session, (p) => ({ ...p, measurement: { text, tokens }, error: null }))
      } catch (error) {
        updatePane(id, session, (p) => ({ ...p, error: mapPromptApiError(error) }))
      }
    },
    [panes, logger, updatePane],
  )

  const send = useCallback(
    async (id: PaneId, text: string) => {
      const pane = panes[id]
      if (!pane) return
      const { session } = pane
      updatePane(id, session, (p) => ({ ...p, busy: true, error: null }))
      // Measure first so the transcript shows what each prompt cost.
      let measuredTokens: number | undefined
      if (supportsMeasureContextUsage(session)) {
        measuredTokens = await measureContextUsage(session, text, {}, logger).catch(() => undefined)
      }
      try {
        const reply = await promptOnce(session, text, {}, logger)
        updatePane(id, session, (p) => ({
          ...p,
          busy: false,
          measurement:
            measuredTokens === undefined ? p.measurement : { text, tokens: measuredTokens },
          turns: [
            ...p.turns,
            { id: createId('turn'), role: 'user', text, source: 'prompt', measuredTokens },
            { id: createId('turn'), role: 'assistant', text: reply, source: 'prompt' },
          ],
        }))
      } catch (error) {
        updatePane(id, session, (p) => ({ ...p, busy: false, error: mapPromptApiError(error) }))
      }
    },
    [panes, logger, updatePane],
  )

  /** Sends a prompt larger than the context window to show QuotaExceededError. */
  const triggerQuotaError = useCallback(
    async (id: PaneId) => {
      const pane = panes[id]
      if (!pane) return
      const { session } = pane
      updatePane(id, session, (p) => ({ ...p, busy: true, error: null }))
      try {
        await promptOnce(session, oversizedPrompt(readContextUsage(session).window), {}, logger)
        updatePane(id, session, (p) => ({ ...p, busy: false }))
        setNotice({
          severity: 'info',
          message: 'The oversized prompt fit, so no QuotaExceededError was thrown.',
        })
      } catch (error) {
        updatePane(id, session, (p) => ({ ...p, busy: false, error: mapPromptApiError(error) }))
      }
    },
    [panes, logger, updatePane],
  )

  const recordOverflow = useCallback((pane: PaneId) => {
    setOverflows((list) => [{ id: createId('overflow'), pane, timestamp: Date.now() }, ...list])
  }, [])

  const save = useCallback(() => {
    const original = panes.original
    if (!original) return
    const messages: TextMessage[] = original.turns.map(({ role, text }) => ({
      role,
      content: text,
    }))
    const result = saveConversation(messages)
    setNotice(
      result.ok
        ? { severity: 'success', message: `Saved ${messages.length} messages to localStorage.` }
        : { severity: 'error', message: result.error },
    )
  }, [panes])

  const restore = useCallback(async () => {
    const result = loadConversation()
    if (!result.ok) {
      setNotice({ severity: 'error', message: result.error })
      return
    }
    if (!result.value) {
      setNotice({ severity: 'info', message: 'Nothing saved yet.' })
      return
    }
    const prompts = toInitialPrompts(result.value.messages)
    if (await createOriginal(prompts)) {
      setNotice({
        severity: 'success',
        message: `Restored ${prompts.length} messages through initialPrompts.`,
      })
    }
  }, [createOriginal])

  return {
    panes,
    overflows,
    working,
    notice,
    dismissNotice: () => setNotice(null),
    createOriginal,
    cloneOriginal,
    append,
    measure,
    send,
    triggerQuotaError,
    recordOverflow,
    save,
    restore,
    destroyAll,
  }
}
