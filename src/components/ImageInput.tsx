import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState } from 'react'
import type { MediaSelection } from '../hooks/useMediaSelection'
import { FileDropzone } from './FileDropzone'

export interface ImageInputProps {
  /** Accessible name of the file input, e.g. "Image file" or "First image file". */
  label: string
  buttonLabel?: string
  image: MediaSelection | null
  onSelect: (file: File, name: string) => void
  disabled?: boolean
  previewHeight?: number
}

/** Image picker with drag and drop, type validation and a preview. */
export function ImageInput({
  label,
  buttonLabel = 'Choose image',
  image,
  onSelect,
  disabled = false,
  previewHeight = 260,
}: ImageInputProps) {
  const [fileError, setFileError] = useState<string | null>(null)

  const onFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFileError(`"${file.name}" is not an image. Choose a PNG, JPEG, WebP or GIF file.`)
      return
    }
    setFileError(null)
    onSelect(file, file.name)
  }

  return (
    <Stack spacing={1.5}>
      <FileDropzone
        accept="image/*"
        buttonLabel={buttonLabel}
        inputLabel={label}
        hint="Drop an image here, or"
        disabled={disabled}
        onFile={onFile}
      />
      {fileError && <Alert severity="warning">{fileError}</Alert>}
      {image && (
        <Box
          component="img"
          src={image.url}
          alt={`Preview of ${image.name}`}
          sx={{
            maxWidth: '100%',
            maxHeight: previewHeight,
            objectFit: 'contain',
            borderRadius: 1,
            alignSelf: 'center',
          }}
        />
      )}
    </Stack>
  )
}
