import Chip from '@mui/material/Chip'
import { AVAILABILITY_META } from '../lib/availability'

export interface AvailabilityChipProps {
  supported: boolean
  availability: LanguageModelAvailability | null
  checking: boolean
}

export function AvailabilityChip({ supported, availability, checking }: AvailabilityChipProps) {
  if (!supported) return <Chip label="Availability: API missing" color="error" variant="outlined" />
  if (availability === null) {
    return (
      <Chip
        label={checking ? 'Availability: checking…' : 'Availability: unknown'}
        variant="outlined"
      />
    )
  }
  const meta = AVAILABILITY_META[availability]
  return <Chip label={`Availability: ${meta.label}`} color={meta.color} variant="outlined" />
}
