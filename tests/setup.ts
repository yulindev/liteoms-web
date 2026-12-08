import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

// Ant Design 在 jsdom 中需要浏览器布局查询接口。
Object.defineProperty(window, 'matchMedia', { writable: true, value: vi.fn(() => ({
  matches: false, media: '', onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
  addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
})) })
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}
afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks() })
