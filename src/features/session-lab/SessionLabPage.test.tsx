import { screen, within } from '@testing-library/react'
import { CONVERSATION_STORAGE_KEY } from '../../lib/storage'
import {
  installFakeLanguageModel,
  type FakeLanguageModelOptions,
} from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { SessionLabPage } from './SessionLabPage'

async function createLabSession(options: FakeLanguageModelOptions = {}) {
  const fake = installFakeLanguageModel(options)
  const view = renderWithProviders(<SessionLabPage />)
  const create = screen.getByRole('button', { name: 'Create session' })
  await vi.waitFor(() => expect(create).toBeEnabled())
  await view.user.click(create)
  const original = await screen.findByRole('region', { name: 'Original session' })
  return { fake, original, ...view }
}

async function send(
  user: ReturnType<typeof renderWithProviders>['user'],
  pane: HTMLElement,
  text: string,
) {
  const box = within(pane).getByRole('textbox', { name: /^Message to/ })
  await user.type(box, `${text}{Enter}`)
  await within(pane).findByText(`Echo: ${text}`)
}

describe('SessionLabPage', () => {
  it('chats in a clone independently of the original', async () => {
    const { fake, original, user } = await createLabSession()
    await send(user, original, 'shared question')

    await user.click(screen.getByRole('button', { name: 'Clone session' }))
    const clone = await screen.findByRole('region', { name: 'Clone session' })
    expect(within(clone).getByText('shared question')).toBeInTheDocument()

    await send(user, clone, 'only in the clone')
    await send(user, original, 'only in the original')

    expect(within(original).queryByText('only in the clone')).not.toBeInTheDocument()
    expect(within(clone).queryByText('only in the original')).not.toBeInTheDocument()

    const [originalSession, cloneSession] = fake.sessions
    const contents = (session: typeof originalSession) =>
      session?.history.map((message) => message.content)
    expect(contents(originalSession)).not.toContain('only in the clone')
    expect(contents(cloneSession)).toContain('only in the clone')
    expect(contents(cloneSession)).toContain('shared question')
  })

  it('measures a prompt before sending it', async () => {
    const { original, user } = await createLabSession()
    const box = within(original).getByRole('textbox', { name: /^Message to/ })
    await user.type(box, 'three word prompt')
    await user.click(within(original).getByRole('button', { name: 'Measure' }))
    expect(
      await within(original).findByText('measureContextUsage("three word prompt") = 3 tokens'),
    ).toBeInTheDocument()

    await user.type(box, '{Enter}')
    expect(await within(original).findByText('You · 3 tokens')).toBeInTheDocument()
  })

  it('appends context without a reply', async () => {
    const { fake, original, user } = await createLabSession()
    await user.click(screen.getByRole('button', { name: 'Append' }))
    expect(
      await within(original).findByText('Context: my name is Ada and I prefer metric units.'),
    ).toBeInTheDocument()
    expect(within(original).getByText(/append\(\)/)).toBeInTheDocument()
    expect(fake.promptCalls).toHaveLength(0)
  })

  it('shows requested vs contextWindow for QuotaExceededError', async () => {
    const { original, user } = await createLabSession({ contextWindow: 50 })
    await user.click(within(original).getByRole('button', { name: /oversized prompt/ }))
    expect(
      await within(original).findByText('Prompt too large for the context window'),
    ).toBeInTheDocument()
    expect(within(original).getByText('requested')).toBeInTheDocument()
    expect(within(original).getByText('100 tokens')).toBeInTheDocument()
    expect(within(original).getByText('50 tokens')).toBeInTheDocument()
  })

  it('logs contextoverflow events', async () => {
    const { original, user } = await createLabSession({ contextWindow: 20 })
    await send(user, original, 'a b c')
    await send(user, original, 'd e f')
    const log = screen.getByRole('list', { name: 'contextoverflow events' })
    expect(within(log).getByText('Original dropped older turns')).toBeInTheDocument()
  })

  it('saves and restores a conversation through initialPrompts', async () => {
    const { fake, original, user } = await createLabSession()
    await send(user, original, 'remember me')
    await user.click(screen.getByRole('button', { name: 'Save conversation' }))
    expect(screen.getByText('Saved 3 messages to localStorage.')).toBeInTheDocument()
    expect(localStorage.getItem(CONVERSATION_STORAGE_KEY)).toContain('remember me')

    await user.click(screen.getByRole('button', { name: 'Destroy sessions' }))
    expect(fake.sessions[0]?.destroyed).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Restore saved' }))
    expect(
      await screen.findByText('Restored 3 messages through initialPrompts.'),
    ).toBeInTheDocument()
    expect(fake.createCalls.at(-1)?.initialPrompts).toEqual([
      expect.objectContaining({ role: 'system' }) as unknown,
      { role: 'user', content: 'remember me' },
      { role: 'assistant', content: 'Echo: remember me' },
    ])
    const restored = screen.getByRole('region', { name: 'Original session' })
    expect(within(restored).getByText('remember me')).toBeInTheDocument()
  })

  it('reports when nothing is saved', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<SessionLabPage />)
    const restore = screen.getByRole('button', { name: 'Restore saved' })
    await vi.waitFor(() => expect(restore).toBeEnabled())
    await user.click(restore)
    expect(screen.getByText('Nothing saved yet.')).toBeInTheDocument()
  })

  it('destroys its sessions on unmount', async () => {
    const { fake, unmount } = await createLabSession()
    unmount()
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })
})
