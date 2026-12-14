import Box from '@mui/material/Box'
import { useEffect, useRef, type ComponentType } from 'react'
import { ApiLogPanel } from '../components/ApiLogPanel'
import { StatusBanner } from '../components/StatusBanner'
import { ChatPage } from '../features/chat/ChatPage'
import { MultimodalPage } from '../features/multimodal/MultimodalPage'
import { SessionLabPage } from '../features/session-lab/SessionLabPage'
import { StatusPage } from '../features/status/StatusPage'
import { StructuredOutputPage } from '../features/structured/StructuredOutputPage'
import { AppShell } from './AppShell'
import { SECTIONS, type SectionId } from './sections'
import { useHashRoute } from './useHashRoute'

const PAGES: Record<SectionId, ComponentType> = {
  status: StatusPage,
  chat: ChatPage,
  structured: StructuredOutputPage,
  multimodal: MultimodalPage,
  'session-lab': SessionLabPage,
}

export function App() {
  const section = useHashRoute()
  const previousSection = useRef(section)

  // Move focus to the new page heading on navigation, for screen reader and keyboard users.
  useEffect(() => {
    if (previousSection.current === section) return
    previousSection.current = section
    document.getElementById(`${section}-title`)?.focus()
  }, [section])

  return (
    <AppShell section={section}>
      <StatusBanner />
      {/* Pages stay mounted (hidden) so chats and sessions survive navigation. */}
      {SECTIONS.map(({ id }) => {
        const Page = PAGES[id]
        return (
          <Box key={id} component="section" aria-labelledby={`${id}-title`} hidden={id !== section}>
            <Page />
          </Box>
        )
      })}
      <ApiLogPanel />
    </AppShell>
  )
}
