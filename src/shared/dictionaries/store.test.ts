import { afterEach, expect, it, vi } from 'vitest'

import { DICTIONARY_SNAPSHOT } from '../../../tests/fixtures/dictionaries'
import { requestJson, sessionEvents } from '../api/http-client'

import { DictionaryStore } from './store'
import { dictionaryStorageKey, saveDictionaryCache } from './storage'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
/** 同时初始化多个业务页时只请求一次，刷新恢复不影响其他账号。 */
it('合并并发查询，持久化后恢复并使用 ETag，账号缓存相互隔离', async () => {
  let resolve!: (value: unknown) => void
  const loader = vi.fn(
    () =>
      new Promise<unknown>((done) => {
        resolve = done
      }),
  )
  const store = new DictionaryStore('admin:admin', loader)
  const first = store.refresh()
  expect(store.refresh()).toBe(first)
  expect(loader).toHaveBeenCalledTimes(1)
  resolve({ notModified: false, etag: 'v1', data: DICTIONARY_SNAPSHOT })
  await first
  expect(store.getType('order_cancel_reason')?.items[0].code).toBe('other')
  const conditional = vi.fn(async () => ({ notModified: true, etag: 'v1' }))
  const restored = new DictionaryStore('admin:admin', conditional)
  expect(restored.getState().snapshot?.revision).toBe('1')
  await restored.refresh()
  expect(conditional).toHaveBeenCalledWith('v1', expect.any(AbortSignal))
  expect(new DictionaryStore('another:operator').getState().snapshot).toBeUndefined()
})
/** 管理保存后的强制同步不能被保存之前已经发出的慢查询覆盖。 */
it('强制刷新取消旧查询并忽略晚返回，退出只清当前字典记录', async () => {
  const resolvers: ((value: unknown) => void)[] = []
  const loader = vi.fn(
    (_etag, _signal) => new Promise<unknown>((resolve) => resolvers.push(resolve)),
  )
  const store = new DictionaryStore('one', loader)
  const old = store.refresh()
  const current = store.refresh(true)
  expect(loader.mock.calls[0][1].aborted).toBe(true)
  resolvers[1]({ notModified: false, etag: 'v2', data: { ...DICTIONARY_SNAPSHOT, revision: '2' } })
  await current
  resolvers[0]({ notModified: false, etag: 'v1', data: DICTIONARY_SNAPSHOT })
  await old
  expect(store.getState().snapshot?.revision).toBe('2')
  sessionStorage.setItem('liteoms.pending-order', 'keep')
  store.clear()
  expect(sessionStorage.getItem(dictionaryStorageKey('one'))).toBeNull()
  expect(sessionStorage.getItem('liteoms.pending-order')).toBe('keep')
})
it('损坏缓存丢弃，读取失败保留旧快照，存储不可用降级内存', async () => {
  sessionStorage.setItem(dictionaryStorageKey('broken'), '{bad')
  expect(new DictionaryStore('broken').getState().snapshot).toBeUndefined()
  expect(sessionStorage.getItem(dictionaryStorageKey('broken'))).toBeNull()
  saveDictionaryCache({
    schema_version: 1,
    scope: 'cached',
    checked_at: Date.now(),
    snapshot: DICTIONARY_SNAPSHOT,
  })
  const store = new DictionaryStore('cached', async () => {
    throw new Error('offline')
  })
  await expect(store.refresh()).rejects.toThrow()
  expect(store.getState().snapshot).toEqual(DICTIONARY_SNAPSHOT)
  expect(store.getState().error).toBeTruthy()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  const memory = new DictionaryStore('memory', async () => ({
    notModified: false,
    data: DICTIONARY_SNAPSHOT,
  }))
  await memory.refresh()
  expect(memory.getType('order_cancel_reason')).toBeTruthy()
})
it('条件请求 304 不解析空正文，401 仍触发会话失效', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 304, headers: { ETag: 'v1' } }))
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
  vi.stubGlobal('fetch', fetcher)
  await expect(
    requestJson('/dictionaries/snapshot', { conditional: { etag: 'v1' }, requiresSession: true }),
  ).resolves.toEqual({ notModified: true, etag: 'v1' })
  expect(fetcher.mock.calls[0][1].headers['If-None-Match']).toBe('v1')
  const expired = vi.fn()
  sessionEvents.addEventListener('expired', expired)
  await expect(
    requestJson('/dictionaries/snapshot', { conditional: {}, requiresSession: true }),
  ).rejects.toMatchObject({ status: 401 })
  expect(expired).toHaveBeenCalledOnce()
  sessionEvents.removeEventListener('expired', expired)
})
