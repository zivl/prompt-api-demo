import { act, renderHook } from '@testing-library/react'
import { useThrottledValue } from './useThrottledValue'

describe('useThrottledValue', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('updates at most once per interval and always delivers the latest value', () => {
    const { result, rerender } = renderHook(({ value }) => useThrottledValue(value, 400), {
      initialProps: { value: 'a' },
    })
    act(() => {
      vi.advanceTimersByTime(0)
    })

    rerender({ value: 'ab' })
    act(() => {
      vi.advanceTimersByTime(0)
    })
    expect(result.current).toBe('ab')

    rerender({ value: 'abc' })
    rerender({ value: 'abcd' })
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current).toBe('ab')

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(result.current).toBe('abcd')
  })
})
