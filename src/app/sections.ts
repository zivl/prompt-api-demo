import ChatOutlined from '@mui/icons-material/ChatOutlined'
import DataObjectOutlined from '@mui/icons-material/DataObjectOutlined'
import ImageOutlined from '@mui/icons-material/ImageOutlined'
import ScienceOutlined from '@mui/icons-material/ScienceOutlined'
import TuneOutlined from '@mui/icons-material/TuneOutlined'
import type SvgIcon from '@mui/material/SvgIcon'

export const SECTION_IDS = ['status', 'chat', 'structured', 'multimodal', 'session-lab'] as const

export type SectionId = (typeof SECTION_IDS)[number]

export interface SectionMeta {
  id: SectionId
  label: string
  icon: typeof SvgIcon
}

export const SECTIONS: readonly SectionMeta[] = [
  { id: 'status', label: 'Status & setup', icon: TuneOutlined },
  { id: 'chat', label: 'Chat', icon: ChatOutlined },
  { id: 'structured', label: 'Structured output', icon: DataObjectOutlined },
  { id: 'multimodal', label: 'Multimodal', icon: ImageOutlined },
  { id: 'session-lab', label: 'Session lab', icon: ScienceOutlined },
]

export const DEFAULT_SECTION: SectionId = 'status'

export function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value)
}
