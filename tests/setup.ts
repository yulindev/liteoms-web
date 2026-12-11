import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

import { i18next } from '../src/shared/i18n'

// Ant Design 在 jsdom 中需要浏览器布局查询接口。
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: query.includes('min-width')
      ? Number(query.match(/min-width:\s*(\d+)/)?.[1] ?? Infinity) <= 1440
      : query.includes('max-width')
        ? Number(query.match(/max-width:\s*(\d+)/)?.[1] ?? 0) >= 1440
        : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
beforeEach(async () => {
  localStorage.clear()
  await i18next.changeLanguage('zh-CN')
})
afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.clearAllMocks()
})
