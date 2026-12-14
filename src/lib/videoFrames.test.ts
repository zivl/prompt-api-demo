import { stubCanvasContext } from '../test/mediaStubs'
import { captureVideoFrames, formatTimestamp, frameTimestamps } from './videoFrames'

describe('frameTimestamps', () => {
  it('spaces frames evenly, each in the middle of its slice', () => {
    expect(frameTimestamps(8, 4)).toEqual([1, 3, 5, 7])
  })

  it('returns nothing for unknown or empty durations', () => {
    expect(frameTimestamps(Number.NaN, 4)).toEqual([])
    expect(frameTimestamps(Number.POSITIVE_INFINITY, 4)).toEqual([])
    expect(frameTimestamps(0, 4)).toEqual([])
    expect(frameTimestamps(10, 0)).toEqual([])
  })
})

describe('formatTimestamp', () => {
  it('formats minutes and zero-padded seconds', () => {
    expect(formatTimestamp(0)).toBe('0:00')
    expect(formatTimestamp(9.9)).toBe('0:09')
    expect(formatTimestamp(125)).toBe('2:05')
    expect(formatTimestamp(-3)).toBe('0:00')
  })
})

describe('captureVideoFrames', () => {
  /** Makes the next <video> behave like a loaded 8-second, 1024×576 clip. */
  function stubVideo({ failLoad = false } = {}) {
    const createElement = document.createElement.bind(document)
    const seeks: number[] = []
    vi.spyOn(document, 'createElement').mockImplementation(
      (tag: string, options?: ElementCreationOptions) => {
        const element = createElement(tag, options)
        if (tag !== 'video') return element
        const video = element as HTMLVideoElement
        Object.defineProperties(video, {
          duration: { value: 8 },
          videoWidth: { value: 1024 },
          videoHeight: { value: 576 },
          src: {
            set: () =>
              queueMicrotask(() =>
                video.dispatchEvent(new Event(failLoad ? 'error' : 'loadeddata')),
              ),
            get: () => '',
          },
          currentTime: {
            set: (time: number) => {
              seeks.push(time)
              queueMicrotask(() => video.dispatchEvent(new Event('seeked')))
            },
            get: () => seeks.at(-1) ?? 0,
          },
        })
        vi.spyOn(video, 'load').mockImplementation(() => undefined)
        return video
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (callback) {
      callback(new Blob(['jpeg'], { type: 'image/jpeg' }))
    })
    return { seeks, context: stubCanvasContext() }
  }

  it('seeks to each timestamp and captures a scaled JPEG', async () => {
    const { seeks, context } = stubVideo()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const frames = await captureVideoFrames(new Blob(['mp4']), 4, { maxWidth: 512 })

    expect(seeks).toEqual([1, 3, 5, 7])
    expect(frames.map((frame) => frame.time)).toEqual([1, 3, 5, 7])
    expect(frames[0]?.blob.type).toBe('image/jpeg')
    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 512, 288)
    expect(revoke).toHaveBeenCalled()
  })

  it('rejects with a readable message when the video cannot be loaded', async () => {
    stubVideo({ failLoad: true })
    await expect(captureVideoFrames(new Blob(['bad']), 4)).rejects.toThrow(
      'This video could not be read',
    )
  })

  it('stops with an AbortError when cancelled', async () => {
    stubVideo()
    const controller = new AbortController()
    const capture = captureVideoFrames(new Blob(['mp4']), 4, { signal: controller.signal })
    controller.abort()
    await expect(capture).rejects.toMatchObject({ name: 'AbortError' })
  })
})
