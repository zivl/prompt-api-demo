import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react'
import { ApiLogPanel } from '../components/ApiLogPanel'
import { StatusBanner } from '../components/StatusBanner'
import { StatusPage } from '../features/status/StatusPage'
import { AppShell } from './AppShell'
import { SECTIONS, type SectionId } from './sections'
import { useHashRoute } from './useHashRoute'

// The landing page is bundled; the demos load on first visit.
const PAGES: Record<SectionId, ComponentType> = {
  status: StatusPage,
  chat: lazy(() => import('../features/chat/ChatPage').then((m) => ({ default: m.ChatPage }))),
  structured: lazy(() =>
    import('../features/structured/StructuredOutputPage').then((m) => ({
      default: m.StructuredOutputPage,
    })),
  ),
  'text-tools': lazy(() =>
    import('../features/text-tools/TextToolsPage').then((m) => ({ default: m.TextToolsPage })),
  ),
  'generative-ui': lazy(() =>
    import('../features/generative-ui/GenerativeUiPage').then((m) => ({
      default: m.GenerativeUiPage,
    })),
  ),
  image: lazy(() => import('../features/image/ImagePage').then((m) => ({ default: m.ImagePage }))),
  video: lazy(() => import('../features/video/VideoPage').then((m) => ({ default: m.VideoPage }))),
  voice: lazy(() => import('../features/voice/VoicePage').then((m) => ({ default: m.VoicePage }))),
  'session-lab': lazy(() =>
    import('../features/session-lab/SessionLabPage').then((m) => ({ default: m.SessionLabPage })),
  ),
}

/** Focuses an element now, or as soon as it is rendered (lazy pages mount later). */
function focusWhenAvailable(elementId: string): () => void {
  const tryFocus = () => {
    const element = document.getElementById(elementId)
    element?.focus()
    return element !== null
  }
  if (tryFocus()) return () => undefined
  const observer = new MutationObserver(() => {
    if (tryFocus()) observer.disconnect()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}

function PageFallback() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
      <CircularProgress aria-label="Loading section" />
    </Box>
  )
}

export function App() {
  const section = useHashRoute()
  const [visited, setVisited] = useState<readonly SectionId[]>([section])
  const previousSection = useRef(section)

  // Adjust state while rendering (not in an effect) so a new section mounts in the same pass.
  if (!visited.includes(section)) setVisited([...visited, section])

  // Move focus to the new page heading on navigation, for screen reader and keyboard users.
  useEffect(() => {
    if (previousSection.current === section) return
    previousSection.current = section
    return focusWhenAvailable(`${section}-title`)
  }, [section])

  return (
    <AppShell section={section}>
      <StatusBanner />
      {/* Visited pages stay mounted (hidden) so chats and sessions survive navigation. */}
      {SECTIONS.filter(({ id }) => visited.includes(id)).map(({ id }) => {
        const Page = PAGES[id]
        return (
          <Box key={id} component="section" aria-labelledby={`${id}-title`} hidden={id !== section}>
            <Suspense fallback={<PageFallback />}>
              <Page />
            </Suspense>
          </Box>
        )
      })}
      <ApiLogPanel />
    </AppShell>
  )
}
