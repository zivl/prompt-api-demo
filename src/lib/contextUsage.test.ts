import {
  contextUsagePercent,
  formatContextUsage,
  formatTokens,
  usageSeverity,
} from './contextUsage'

describe('context usage formatting', () => {
  it('formats a known ratio with a percentage', () => {
    expect(formatContextUsage(1024, 4096)).toBe('1,024 / 4,096 tokens (25%)')
  })

  it('reports unknown values', () => {
    expect(formatContextUsage(null, 4096)).toBe('Not reported by this browser')
    expect(formatContextUsage(10, null)).toBe('Not reported by this browser')
  })

  it('handles an unbounded window', () => {
    expect(formatTokens(Number.POSITIVE_INFINITY)).toBe('∞')
    expect(formatContextUsage(10, Number.POSITIVE_INFINITY)).toBe('10 / ∞ tokens')
    expect(contextUsagePercent(10, Number.POSITIVE_INFINITY)).toBeNull()
  })

  it('clamps the percentage to 0..100', () => {
    expect(contextUsagePercent(5000, 4096)).toBe(100)
    expect(contextUsagePercent(-1, 4096)).toBe(0)
    expect(contextUsagePercent(1, 0)).toBeNull()
  })

  it('grades severity', () => {
    expect(usageSeverity(null)).toBe('normal')
    expect(usageSeverity(50)).toBe('normal')
    expect(usageSeverity(75)).toBe('warning')
    expect(usageSeverity(95)).toBe('critical')
  })
})
