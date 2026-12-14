import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { useRef, useState, type ReactNode } from 'react'

export interface FileDropzoneProps {
  /** `accept` for the file picker, e.g. `image/*`. */
  accept: string
  buttonLabel: string
  /** Accessible name of the (hidden) file input. */
  inputLabel: string
  hint: string
  disabled?: boolean
  onFile: (file: File) => void
  children?: ReactNode
}

/** Drag-and-drop target plus a keyboard-operable "choose file" button. */
export function FileDropzone({
  accept,
  buttonLabel,
  inputLabel,
  hint,
  disabled = false,
  onFile,
  children,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <Box
      role="group"
      aria-label={`${inputLabel} drop zone`}
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (!disabled && file) onFile(file)
      }}
      sx={{
        border: 2,
        borderStyle: 'dashed',
        borderColor: dragging ? 'primary.main' : 'divider',
        borderRadius: 2,
        bgcolor: dragging ? 'action.hover' : 'transparent',
        p: 3,
        textAlign: 'center',
        transition: 'border-color 120ms, background-color 120ms',
      }}
    >
      <UploadFileOutlined color="action" aria-hidden />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {hint}
      </Typography>
      <Button variant="outlined" disabled={disabled} onClick={() => inputRef.current?.click()}>
        {buttonLabel}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={inputLabel}
        hidden
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          // Allow choosing the same file again.
          event.target.value = ''
        }}
      />
      {children}
    </Box>
  )
}
