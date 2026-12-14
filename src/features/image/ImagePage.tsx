import Grid from '@mui/material/Grid'
import { useState } from 'react'
import { DemoNotice } from '../../components/DemoNotice'
import { ImageInput } from '../../components/ImageInput'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { useMediaSelection } from '../../hooks/useMediaSelection'
import { mediaPromptSnippet, multimodalSnippet } from '../../lib/codeSnippets'
import { MediaDemoCard } from '../multimodal/MediaDemoCard'
import { IMAGE_INPUT } from '../multimodal/useMediaPrompt'
import { SketchPad } from './SketchPad'

function DescribeImageCard({ disabled }: { disabled: boolean }) {
  const [image, selectImage] = useMediaSelection()
  return (
    <MediaDemoCard
      title="Describe an image"
      description="The file is sent as a Blob in a typed content part: { type: 'image', value: file }."
      kinds={IMAGE_INPUT}
      defaultPrompt="Describe this image."
      actionLabel="Ask about the image"
      buildParts={image ? () => [{ type: 'image', value: image.blob }] : null}
      snippet={({ options, prompt }) => multimodalSnippet({ kind: 'image', options, prompt })}
    >
      <ImageInput label="Image file" image={image} onSelect={selectImage} disabled={disabled} />
    </MediaDemoCard>
  )
}

function CompareImagesCard({ disabled }: { disabled: boolean }) {
  const [first, selectFirst] = useMediaSelection()
  const [second, selectSecond] = useMediaSelection()
  return (
    <MediaDemoCard
      title="Compare two images"
      description="One message can hold several images. Text parts label them so the prompt can refer to each."
      kinds={IMAGE_INPUT}
      defaultPrompt="Compare image A and image B. List the main differences."
      actionLabel="Compare the images"
      buildParts={
        first && second
          ? () => [
              { type: 'text', value: 'Image A:' },
              { type: 'image', value: first.blob },
              { type: 'text', value: 'Image B:' },
              { type: 'image', value: second.blob },
            ]
          : null
      }
      snippet={({ options, prompt }) =>
        mediaPromptSnippet({
          options,
          prompt,
          setup: 'const [imageA, imageB] = fileInput.files; // two Blobs (Files)',
          parts: [
            "{ type: 'text', value: 'Image A:' }",
            "{ type: 'image', value: imageA }",
            "{ type: 'text', value: 'Image B:' }",
            "{ type: 'image', value: imageB }",
          ],
        })
      }
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ImageInput
            label="Image A file"
            buttonLabel="Choose image A"
            image={first}
            onSelect={selectFirst}
            disabled={disabled}
            previewHeight={180}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ImageInput
            label="Image B file"
            buttonLabel="Choose image B"
            image={second}
            onSelect={selectSecond}
            disabled={disabled}
            previewHeight={180}
          />
        </Grid>
      </Grid>
    </MediaDemoCard>
  )
}

function SketchCard({ disabled }: { disabled: boolean }) {
  // A callback ref in state, because the card reads the element while rendering.
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [hasDrawing, setHasDrawing] = useState(false)
  return (
    <MediaDemoCard
      title="Guess the sketch"
      description="The <canvas> element itself is the image value. The model sees the drawing as it is when you click."
      kinds={IMAGE_INPUT}
      defaultPrompt="What does this sketch show? Answer in one short sentence."
      actionLabel="Guess the sketch"
      buildParts={hasDrawing && canvas ? () => [{ type: 'image', value: canvas }] : null}
      snippet={({ options, prompt }) =>
        mediaPromptSnippet({
          options,
          prompt,
          setup: "const canvas = document.querySelector('canvas'); // HTMLCanvasElement",
          parts: ["{ type: 'image', value: canvas }"],
        })
      }
    >
      <SketchPad ref={setCanvas} disabled={disabled} onChange={setHasDrawing} />
    </MediaDemoCard>
  )
}

export function ImagePage() {
  const { supported } = usePromptApi()
  return (
    <>
      <PageHeader
        id="image"
        title="Image"
        description="Prompt with images alongside text. Each demo checks availability() with expectedInputs that include image, and uses a short-lived session."
      />
      <DemoNotice />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <DescribeImageCard disabled={!supported} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <SketchCard disabled={!supported} />
        </Grid>
        <Grid size={12}>
          <CompareImagesCard disabled={!supported} />
        </Grid>
      </Grid>
    </>
  )
}
