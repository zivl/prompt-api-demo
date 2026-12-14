import { useEffect, useRef, useState } from 'react'

/**
 * `value`, updated at most once per `intervalMs`. The first change after a
 * quiet period shows at once, and the latest value always lands (trailing
 * update), so the final state is never lost.
 */
export function useThrottledValue<T>(value: T, intervalMs: number): T {
  const [throttled, setThrottled] = useState(value)
  const lastUpdateRef = useRef(0)

  useEffect(() => {
    if (Object.is(value, throttled)) return
    const wait = Math.max(0, lastUpdateRef.current + intervalMs - Date.now())
    const timer = setTimeout(() => {
      lastUpdateRef.current = Date.now()
      setThrottled(value)
    }, wait)
    return () => clearTimeout(timer)
  }, [value, throttled, intervalMs])

  return throttled
}
