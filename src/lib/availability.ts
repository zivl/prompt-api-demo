import type { ChipProps } from '@mui/material/Chip'

export interface AvailabilityMeta {
  label: string
  color: ChipProps['color']
  description: string
}

export const AVAILABILITY_META: Record<LanguageModelAvailability, AvailabilityMeta> = {
  available: {
    label: 'Available',
    color: 'success',
    description: 'The model is on this device. create() returns right away.',
  },
  downloadable: {
    label: 'Downloadable',
    color: 'info',
    description: 'The model must be downloaded first. Start a session to begin the download.',
  },
  downloading: {
    label: 'Downloading',
    color: 'warning',
    description: 'A download is in progress. Sessions can start once it completes.',
  },
  unavailable: {
    label: 'Unavailable',
    color: 'error',
    description:
      'This device or these options are not supported. Try other inputs or languages, or check the hardware requirements.',
  },
}
