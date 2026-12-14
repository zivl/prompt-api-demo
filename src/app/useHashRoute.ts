import { useSyncExternalStore } from 'react'
import { DEFAULT_SECTION, isSectionId, SECTION_ALIASES, type SectionId } from './sections'

function readSection(): SectionId {
  const id = window.location.hash.replace(/^#/, '')
  if (isSectionId(id)) return id
  return SECTION_ALIASES[id] ?? DEFAULT_SECTION
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The current section from `location.hash`, so sections are linkable and Back works. */
export function useHashRoute(): SectionId {
  return useSyncExternalStore(subscribe, readSection, () => DEFAULT_SECTION)
}
