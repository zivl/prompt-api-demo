import { fireEvent, screen, within } from '@testing-library/react'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { renderWithProviders } from '../../test/render'
import { MultimodalPage } from './MultimodalPage'

const imageFile = () => new File(['fake-png'], 'cat.png', { type: 'image/png' })

describe('MultimodalPage', () => {
  it('previews an uploaded image', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<MultimodalPage />)
    await user.upload(screen.getByLabelText('Image file'), imageFile())

    const preview = screen.getByRole('img', { name: 'Preview of cat.png' })
    expect(preview.getAttribute('src')).toMatch(/^blob:/)
  })

  it('rejects files that are not images', async () => {
    installFakeLanguageModel()
    const { user } = renderWithProviders(<MultimodalPage />, {
      userEventOptions: { applyAccept: false },
    })
    await user.upload(
      screen.getByLabelText('Image file'),
      new File(['x'], 'notes.txt', { type: 'text/plain' }),
    )
    expect(screen.getByText(/"notes.txt" is not an image/)).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Preview/ })).not.toBeInTheDocument()
  })

  it('prompts with text and image parts using matching expectedInputs', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'A cat on a sofa.' })
    const { user } = renderWithProviders(<MultimodalPage />)
    const panel = screen.getByRole('region', { name: 'Image' })
    await user.upload(within(panel).getByLabelText('Image file'), imageFile())

    const ask = within(panel).getByRole('button', { name: 'Ask about the image' })
    await vi.waitFor(() => expect(ask).toBeEnabled())
    await user.click(ask)

    expect(await within(panel).findByText('A cat on a sofa.')).toBeInTheDocument()
    expect(fake.createCalls[0]?.expectedInputs).toEqual([
      { type: 'text', languages: ['en'] },
      { type: 'image' },
    ])
    const [message] = fake.promptCalls[0]?.input as LanguageModelMessage[]
    expect(message?.content).toEqual([
      { type: 'text', value: 'Describe this image.' },
      { type: 'image', value: expect.any(File) as unknown },
    ])
  })

  it('explains NotSupportedError in plain language', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('create', new DOMException('no image support', 'NotSupportedError'))
    const { user } = renderWithProviders(<MultimodalPage />)
    const panel = screen.getByRole('region', { name: 'Image' })
    await user.upload(within(panel).getByLabelText('Image file'), imageFile())
    const ask = within(panel).getByRole('button', { name: 'Ask about the image' })
    await vi.waitFor(() => expect(ask).toBeEnabled())
    await user.click(ask)
    expect(await within(panel).findByText('Not supported with these options')).toBeInTheDocument()
  })

  it('reports audio as unavailable without a GPU and keeps its run button disabled', async () => {
    installFakeLanguageModel({
      availability: (options) =>
        options?.expectedInputs?.some((input) => input.type === 'audio')
          ? 'unavailable'
          : 'available',
    })
    const { user } = renderWithProviders(<MultimodalPage />)
    const panel = screen.getByRole('region', { name: 'Audio' })
    expect(await within(panel).findByText('Availability: Unavailable')).toBeInTheDocument()
    expect(within(panel).getByText(/Audio input requires a GPU/)).toBeInTheDocument()

    await user.upload(
      within(panel).getByLabelText('Audio file'),
      new File(['wav'], 'clip.wav', { type: 'audio/wav' }),
    )
    expect(within(panel).getByLabelText('Preview of clip.wav')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Ask about the audio' })).toBeDisabled()
  })

  it('accepts an image dropped on the drop zone', () => {
    installFakeLanguageModel()
    renderWithProviders(<MultimodalPage />)
    const zone = screen.getByRole('group', { name: 'Image file drop zone' })
    fireEvent.dragOver(zone)
    fireEvent.drop(zone, { dataTransfer: { files: [imageFile()] } })
    expect(screen.getByRole('img', { name: 'Preview of cat.png' })).toBeInTheDocument()
  })

  describe('microphone recording', () => {
    class FakeMediaRecorder {
      state: RecordingState = 'inactive'
      mimeType = 'audio/webm'
      ondataavailable: ((event: { data: Blob }) => void) | null = null
      onstop: (() => void) | null = null
      start() {
        this.state = 'recording'
      }
      stop() {
        this.state = 'inactive'
        this.ondataavailable?.({ data: new Blob(['audio-bytes'], { type: 'audio/webm' }) })
        this.onstop?.()
      }
    }

    function stubMicrophone(getUserMedia: () => Promise<unknown>) {
      vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
      Object.defineProperty(navigator, 'mediaDevices', {
        value: { getUserMedia },
        configurable: true,
      })
    }

    afterEach(() => {
      vi.unstubAllGlobals()
      Reflect.deleteProperty(navigator, 'mediaDevices')
    })

    it('records a clip, previews it and releases the microphone', async () => {
      const stopTrack = vi.fn()
      stubMicrophone(() => Promise.resolve({ getTracks: () => [{ stop: stopTrack }] }))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<MultimodalPage />)
      const panel = screen.getByRole('region', { name: 'Audio' })

      await user.click(within(panel).getByRole('button', { name: 'Record from microphone' }))
      expect(await within(panel).findByText('Recording…')).toBeInTheDocument()
      await user.click(within(panel).getByRole('button', { name: 'Stop recording' }))

      expect(within(panel).getByLabelText('Preview of microphone recording')).toBeInTheDocument()
      expect(stopTrack).toHaveBeenCalled()
    })

    it('explains a denied microphone permission', async () => {
      stubMicrophone(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<MultimodalPage />)
      const panel = screen.getByRole('region', { name: 'Audio' })
      await user.click(within(panel).getByRole('button', { name: 'Record from microphone' }))
      expect(await within(panel).findByText(/Microphone access was denied/)).toBeInTheDocument()
    })
  })
})
