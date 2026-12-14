let counter = 0

/** Locally unique id for list keys. Not for anything security-related. */
export function createId(prefix = 'id'): string {
  counter += 1
  return `${prefix}-${counter}`
}
