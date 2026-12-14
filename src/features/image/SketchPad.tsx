import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import { useEffect, useRef, type PointerEvent, type Ref } from 'react'

const WIDTH = 480
const HEIGHT = 320
const BACKGROUND = '#ffffff'
const INK = '#1a1a1a'

export interface SketchPadProps {
  /** The canvas itself, which the Prompt API accepts directly as an image. */
  ref?: Ref<HTMLCanvasElement>
  disabled?: boolean
  onChange: (hasDrawing: boolean) => void
}

function context2d(canvas: HTMLCanvasElement | null): CanvasRenderingContext2D | null {
  return canvas?.getContext('2d') ?? null
}

function clear(context: CanvasRenderingContext2D) {
  context.fillStyle = BACKGROUND
  context.fillRect(0, 0, WIDTH, HEIGHT)
  context.strokeStyle = INK
  context.lineWidth = 6
  context.lineCap = 'round'
  context.lineJoin = 'round'
}

/** A simple house, so the demo also works without a pointer. */
function drawExample(context: CanvasRenderingContext2D) {
  clear(context)
  context.beginPath()
  context.rect(160, 150, 160, 120)
  context.moveTo(140, 160)
  context.lineTo(240, 70)
  context.lineTo(340, 160)
  context.rect(220, 200, 40, 70)
  context.moveTo(400, 60)
  context.arc(380, 60, 20, 0, Math.PI * 2)
  context.stroke()
}

/** White canvas with freehand drawing (mouse, pen or touch). */
export function SketchPad({ ref, disabled = false, onChange }: SketchPadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  useEffect(() => {
    const context = context2d(canvasRef.current)
    if (context) clear(context)
  }, [])

  const setCanvas = (canvas: HTMLCanvasElement | null) => {
    canvasRef.current = canvas
    if (typeof ref === 'function') return ref(canvas)
    if (ref) ref.current = canvas
  }

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) / (rect.width || WIDTH)) * WIDTH,
      y: ((event.clientY - rect.top) / (rect.height || HEIGHT)) * HEIGHT,
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = context2d(canvasRef.current)
    if (disabled || !context) return
    try {
      // Keeps the stroke going when the pointer leaves the canvas mid-drag.
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // The pointer is no longer active; drawing works without capture.
    }
    drawingRef.current = true
    const { x, y } = point(event)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x, y)
    context.stroke()
    onChange(true)
  }

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = context2d(canvasRef.current)
    if (!drawingRef.current || !context) return
    const { x, y } = point(event)
    context.lineTo(x, y)
    context.stroke()
  }

  const endStroke = () => {
    drawingRef.current = false
  }

  const reset = () => {
    const context = context2d(canvasRef.current)
    if (context) clear(context)
    onChange(false)
  }

  const example = () => {
    const context = context2d(canvasRef.current)
    if (!context) return
    drawExample(context)
    onChange(true)
  }

  return (
    <Stack spacing={1}>
      <Box
        component="canvas"
        ref={setCanvas}
        width={WIDTH}
        height={HEIGHT}
        role="img"
        aria-label="Sketch canvas. Draw with a mouse, pen or finger."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onPointerLeave={endStroke}
        sx={{
          width: '100%',
          aspectRatio: `${WIDTH} / ${HEIGHT}`,
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          bgcolor: BACKGROUND,
          cursor: disabled ? 'not-allowed' : 'crosshair',
          touchAction: 'none',
        }}
      />
      <Stack direction="row" spacing={1}>
        <Button size="small" onClick={example} disabled={disabled}>
          Draw an example
        </Button>
        <Button size="small" onClick={reset} disabled={disabled}>
          Clear
        </Button>
      </Stack>
    </Stack>
  )
}
