import CodeOutlined from '@mui/icons-material/CodeOutlined'
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Snackbar from '@mui/material/Snackbar'
import { useId, useState } from 'react'
import { copyText } from '../lib/clipboard'
import { CodeBlock } from './CodeBlock'

export interface CopyCodeButtonProps {
  /** Called when the dialog opens, so the snippet reflects the latest options. */
  getCode: () => string
  title?: string
}

type CopyStatus = 'copied' | 'failed' | null

export function CopyCodeButton({ getCode, title = 'Equivalent JavaScript' }: CopyCodeButtonProps) {
  const titleId = useId()
  const [code, setCode] = useState<string | null>(null)
  const [status, setStatus] = useState<CopyStatus>(null)

  const close = () => setCode(null)
  const copy = async () => {
    if (code === null) return
    setStatus((await copyText(code)) ? 'copied' : 'failed')
  }

  return (
    <>
      <Button size="small" startIcon={<CodeOutlined />} onClick={() => setCode(getCode())}>
        Copy equivalent code
      </Button>
      <Dialog
        open={code !== null}
        onClose={close}
        maxWidth="md"
        fullWidth
        aria-labelledby={titleId}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent dividers>
          <CodeBlock code={code ?? ''} label={title} maxHeight="60vh" />
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Close</Button>
          <Button variant="contained" startIcon={<ContentCopyOutlined />} onClick={copy}>
            Copy
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={status !== null}
        autoHideDuration={3000}
        onClose={() => setStatus(null)}
        message={
          status === 'failed'
            ? 'Copy failed. Select the code and copy it manually.'
            : 'Code copied to the clipboard'
        }
      />
    </>
  )
}
