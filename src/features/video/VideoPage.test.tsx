import { fireEvent, screen, within } from '@testing-library/react'
import type * as videoFrames from '../../lib/videoFrames'
import { captureVideoFrames } from '../../lib/videoFrames'
import { installFakeLanguageModel } from '../../test/fakeLanguageModel'
import { fakeStream, restoreMediaStubs, stubGetUserMedia } from '../../test/mediaStubs'
import { renderWithProviders } from '../../test/render'
import { VideoPage } from './VideoPage'

vi.mock('../../lib/videoFrames', async (importOriginal) => ({
  ...(await importOriginal<typeof videoFrames>()),
  captureVideoFrames: vi.fn(),
}))

const videoFile = (name = 'clip.mp4') => new File(['fake-mp4'], name, { type: 'video/mp4' })

function lastMessageContent(fake: ReturnType<typeof installFakeLanguageModel>) {
  const [message] = fake.promptCalls.at(-1)?.input as LanguageModelMessage[]
  return message?.content as LanguageModelMessageContent[]
}

describe('VideoPage', () => {
  let pause: ReturnType<typeof vi.fn<() => void>>
  beforeEach(() => {
    // jsdom does not implement media playback.
    pause = vi.fn<() => void>()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause)
  })
  afterEach(restoreMediaStubs)

  describe('current frame', () => {
    it('sends the paused video element as the image', async () => {
      const fake = installFakeLanguageModel({ respond: () => 'A dog runs.' })
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Ask about the current frame' })
      const ask = within(card).getByRole('button', { name: 'Ask about this frame' })

      await user.upload(within(card).getByLabelText('Video file'), videoFile())
      const video = within(card).getByLabelText('Preview of clip.mp4')
      expect(ask).toBeDisabled()
      fireEvent.loadedData(video)
      await vi.waitFor(() => expect(ask).toBeEnabled())
      await user.click(ask)

      expect(await within(card).findByText('A dog runs.')).toBeInTheDocument()
      expect(pause).toHaveBeenCalled()
      expect(lastMessageContent(fake)).toEqual([
        { type: 'text', value: 'Describe what is happening in this frame.' },
        { type: 'image', value: video },
      ])
      expect(fake.createCalls[0]?.expectedInputs).toContainEqual({ type: 'image' })
    })

    it('rejects files that are not videos', async () => {
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VideoPage />, {
        userEventOptions: { applyAccept: false },
      })
      const card = screen.getByRole('region', { name: 'Ask about the current frame' })
      await user.upload(
        within(card).getByLabelText('Video file'),
        new File(['x'], 'song.mp3', { type: 'audio/mpeg' }),
      )
      expect(within(card).getByText(/"song.mp3" is not a video/)).toBeInTheDocument()
    })

    it('uses the live camera and releases it when stopped', async () => {
      const stopTrack = vi.fn()
      stubGetUserMedia(() => Promise.resolve(fakeStream(stopTrack)))
      const fake = installFakeLanguageModel({ respond: () => 'A person waving.' })
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Ask about the current frame' })

      await user.click(within(card).getByRole('button', { name: 'Camera' }))
      await user.click(within(card).getByRole('button', { name: 'Start camera' }))
      const preview = await within(card).findByLabelText('Camera preview')
      fireEvent.loadedData(preview)
      const ask = within(card).getByRole('button', { name: 'Ask about this frame' })
      await vi.waitFor(() => expect(ask).toBeEnabled())
      await user.click(ask)

      expect(await within(card).findByText('A person waving.')).toBeInTheDocument()
      expect(lastMessageContent(fake)[1]).toEqual({ type: 'image', value: preview })
      // A live camera keeps streaming; only file playback is paused.
      expect(pause).not.toHaveBeenCalled()

      await user.click(within(card).getByRole('button', { name: 'Stop camera' }))
      expect(stopTrack).toHaveBeenCalled()
      expect(within(card).queryByLabelText('Camera preview')).not.toBeInTheDocument()
    })

    it('explains a denied camera permission', async () => {
      stubGetUserMedia(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Ask about the current frame' })
      await user.click(within(card).getByRole('button', { name: 'Camera' }))
      await user.click(within(card).getByRole('button', { name: 'Start camera' }))
      expect(await within(card).findByText(/Camera access was denied/)).toBeInTheDocument()
    })
  })

  describe('clip summary', () => {
    const frames = [
      { time: 1, blob: new Blob(['f1'], { type: 'image/jpeg' }) },
      { time: 65, blob: new Blob(['f2'], { type: 'image/jpeg' }) },
    ]

    it('samples frames, previews them and sends them in order with timestamps', async () => {
      vi.mocked(captureVideoFrames).mockResolvedValue(frames)
      const fake = installFakeLanguageModel({ respond: () => 'Someone walks in, then sits.' })
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Summarize a clip' })

      await user.upload(within(card).getByLabelText('Clip file'), videoFile())
      expect(captureVideoFrames).toHaveBeenLastCalledWith(expect.any(File), 6, expect.anything())
      const strip = await within(card).findByRole('list', { name: 'Sampled frames' })
      expect(within(strip).getByRole('img', { name: 'Frame at 0:01' })).toBeInTheDocument()
      expect(within(strip).getByRole('img', { name: 'Frame at 1:05' })).toBeInTheDocument()

      const summarize = within(card).getByRole('button', { name: 'Summarize the clip' })
      await vi.waitFor(() => expect(summarize).toBeEnabled())
      await user.click(summarize)

      expect(await within(card).findByText('Someone walks in, then sits.')).toBeInTheDocument()
      expect(lastMessageContent(fake).slice(1)).toEqual([
        { type: 'text', value: 'Frame at 0:01:' },
        { type: 'image', value: frames[0]?.blob },
        { type: 'text', value: 'Frame at 1:05:' },
        { type: 'image', value: frames[1]?.blob },
      ])
    })

    it('resamples when the frame count changes', async () => {
      vi.mocked(captureVideoFrames).mockResolvedValue(frames)
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Summarize a clip' })
      await user.upload(within(card).getByLabelText('Clip file'), videoFile())
      await within(card).findByRole('list', { name: 'Sampled frames' })

      await user.click(within(card).getByRole('combobox', { name: /Frames to sample/ }))
      await user.click(screen.getByRole('option', { name: '4 frames' }))
      expect(captureVideoFrames).toHaveBeenLastCalledWith(expect.any(File), 4, expect.anything())
    })

    it('shows frame capture errors', async () => {
      vi.mocked(captureVideoFrames).mockRejectedValue(new Error('This video could not be read.'))
      installFakeLanguageModel()
      const { user } = renderWithProviders(<VideoPage />)
      const card = screen.getByRole('region', { name: 'Summarize a clip' })
      await user.upload(within(card).getByLabelText('Clip file'), videoFile())
      expect(await within(card).findByText('This video could not be read.')).toBeInTheDocument()
      expect(within(card).getByRole('button', { name: 'Summarize the clip' })).toBeDisabled()
    })
  })
})
