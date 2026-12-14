/** Formatting helpers for `session.contextUsage / session.contextWindow`. */

const numberFormat = new Intl.NumberFormat('en-US')

export type UsageSeverity = 'normal' | 'warning' | 'critical'

export function formatTokens(value: number): string {
  if (value === Number.POSITIVE_INFINITY) return '∞'
  return numberFormat.format(Math.round(value))
}

/** Percentage of the context window in use, clamped to 0..100, or null when unknown. */
export function contextUsagePercent(usage: number | null, window: number | null): number | null {
  if (usage === null || window === null) return null
  if (!Number.isFinite(window) || window <= 0) return null
  return Math.min(100, Math.max(0, (usage / window) * 100))
}

export function formatContextUsage(usage: number | null, window: number | null): string {
  if (usage === null || window === null) return 'Not reported by this browser'
  const percent = contextUsagePercent(usage, window)
  const ratio = `${formatTokens(usage)} / ${formatTokens(window)} tokens`
  return percent === null ? ratio : `${ratio} (${Math.round(percent)}%)`
}

export function usageSeverity(percent: number | null): UsageSeverity {
  if (percent === null) return 'normal'
  if (percent >= 90) return 'critical'
  if (percent >= 70) return 'warning'
  return 'normal'
}
