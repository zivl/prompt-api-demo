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
  multimodal: lazy(() =>
    import('../features/multimodal/MultimodalPage').then((m) => ({ default: m.MultimodalPage })),
  ),
  'session-lab': lazy(() =>
    import('../features/session-lab/SessionLabPage').then((m) => ({ default: m.SessionLabPage })),
  ),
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
    document.getElementById(`${section}-title`)?.focus()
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
