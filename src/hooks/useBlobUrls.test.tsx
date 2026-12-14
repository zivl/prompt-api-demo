import { act, renderHook } from '@testing-library/react'
import { useBlobUrls } from './useBlobUrls'

describe('useBlobUrls', () => {
  it('adds preview URLs and revokes them when replaced and on unmount', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const { result, unmount } = renderHook(() => useBlobUrls<{ blob: Blob; time: number }>())
    act(() => result.current[1]([{ blob: new Blob(['a']), time: 1 }]))
    const [first] = result.current[0]
    expect(first?.time).toBe(1)
    expect(first?.url).toMatch(/^blob:/)

    act(() => result.current[1]([{ blob: new Blob(['b']), time: 2 }]))
    expect(revoke).toHaveBeenCalledWith(first?.url)

    const second = result.current[0][0]?.url
    unmount()
    expect(revoke).toHaveBeenCalledWith(second)
  })
})
