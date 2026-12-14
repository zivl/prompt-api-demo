import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { uninstallFakeLanguageModel } from './fakeLanguageModel'

// jsdom does not implement matchMedia; MUI's color scheme and useMediaQuery need it.
if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => {
      const list = new EventTarget() as MediaQueryList
      return Object.assign(list, {
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
      })
    },
  })
}

// jsdom does not implement object URLs.
let objectUrlCounter = 0
URL.createObjectURL = () => {
  objectUrlCounter += 1
  return `blob:test/${objectUrlCounter}`
}
URL.revokeObjectURL = () => undefined

afterEach(() => {
  cleanup()
  uninstallFakeLanguageModel()
  try {
    localStorage.clear()
  } catch {
    // Some tests replace localStorage with a throwing stub.
  }
  window.location.hash = ''
})
