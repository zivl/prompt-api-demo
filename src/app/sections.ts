import ChatOutlined from '@mui/icons-material/ChatOutlined'
import DataObjectOutlined from '@mui/icons-material/DataObjectOutlined'
import ImageOutlined from '@mui/icons-material/ImageOutlined'
import MicNoneOutlined from '@mui/icons-material/MicNoneOutlined'
import VideocamOutlined from '@mui/icons-material/VideocamOutlined'
import ScienceOutlined from '@mui/icons-material/ScienceOutlined'
import TuneOutlined from '@mui/icons-material/TuneOutlined'
import type SvgIcon from '@mui/material/SvgIcon'

export const SECTION_IDS = [
  'status',
  'chat',
  'structured',
  'image',
  'video',
  'voice',
  'session-lab',
] as const

export type SectionId = (typeof SECTION_IDS)[number]

export interface SectionMeta {
  id: SectionId
  label: string
  icon: typeof SvgIcon
  /** Navigation group heading, for sections that belong together. */
  group?: string
}

export const SECTIONS: readonly SectionMeta[] = [
  { id: 'status', label: 'Status & setup', icon: TuneOutlined },
  { id: 'chat', label: 'Chat', icon: ChatOutlined },
  { id: 'structured', label: 'Structured output', icon: DataObjectOutlined },
  { id: 'image', label: 'Image', icon: ImageOutlined, group: 'Multimodal' },
  { id: 'video', label: 'Video', icon: VideocamOutlined, group: 'Multimodal' },
  { id: 'voice', label: 'Voice', icon: MicNoneOutlined, group: 'Multimodal' },
  { id: 'session-lab', label: 'Session lab', icon: ScienceOutlined },
]

export const DEFAULT_SECTION: SectionId = 'status'

/** Old hashes that still resolve, so earlier links keep working. */
export const SECTION_ALIASES: Readonly<Record<string, SectionId>> = { multimodal: 'image' }

export function isSectionId(value: string): value is SectionId {
  return (SECTION_IDS as readonly string[]).includes(value)
}
