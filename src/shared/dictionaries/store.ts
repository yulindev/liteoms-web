import { t } from '../i18n'
import { getRequestError, HttpError, requestJson } from '../api/http-client'
import { record } from '../api/validation'

import { parseSnapshot } from './types'
import type { DictionarySnapshot, DictionaryType } from './types'
import { readDictionaryCache, removeDictionaryCache, saveDictionaryCache } from './storage'

/** 不可变状态用于 useSyncExternalStore，避免每次读取产生新的快照对象。 */
export interface DictionaryState {
  snapshot?: DictionarySnapshot
  loading: boolean
  error?: string
  checkedAt: number
}
export type SnapshotLoader = (etag: string | undefined, signal: AbortSignal) => Promise<unknown>
/** 全量快照通过公共请求层读取，认证过期沿用统一事件。 */
export const loadDictionarySnapshot: SnapshotLoader = (etag, signal) =>
  requestJson('/dictionaries/snapshot', { signal, requiresSession: true, conditional: { etag } })
/** 每个认证作用域拥有独立 Store；页面查询使用内存索引，sessionStorage 只负责刷新恢复。 */
export class DictionaryStore {
  private state: DictionaryState
  private etag?: string
  private index = new Map<string, DictionaryType>()
  private listeners = new Set<() => void>()
  private controller?: AbortController
  private sequence = 0
  private pending?: Promise<void>
  constructor(
    readonly scope: string,
    private readonly loader: SnapshotLoader = loadDictionarySnapshot,
  ) {
    const cached = readDictionaryCache(scope)
    this.state = { snapshot: cached?.snapshot, loading: false, checkedAt: cached?.checked_at ?? 0 }
    this.etag = cached?.etag
    this.reindex()
  }
  /** 读取当前稳定快照，订阅和取消订阅不影响正在执行的写请求。 */
  getState = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  getType = (code: string) => this.index.get(code)
  private reindex() {
    this.index = new Map(this.state.snapshot?.types.map((type) => [type.code, type]) ?? [])
  }
  private update(next: DictionaryState) {
    this.state = next
    this.reindex()
    this.listeners.forEach((listener) => listener())
  }
  /** stop 在认证作用域卸载时取消查询，浏览器刷新不会因此删除缓存。 */
  stop() {
    this.sequence++
    this.controller?.abort()
    this.pending = undefined
    this.controller = undefined
    if (this.state.loading) {
      this.update({ ...this.state, loading: false })
    }
  }
  /** 主动退出或会话失效时仅清除当前作用域。 */
  clear() {
    this.stop()
    this.etag = undefined
    removeDictionaryCache(this.scope)
    this.update({ loading: false, checkedAt: 0 })
  }
  /** 普通请求去重；写入后强制同步会取消旧 GET，避免使用写入前的结果。 */
  refresh(force = false): Promise<void> {
    if (this.pending && !force) {
      return this.pending
    }
    if (force) {
      this.stop()
    }
    const sequence = ++this.sequence
    const controller = new AbortController()
    this.controller = controller
    this.update({ ...this.state, loading: true, error: undefined })
    const pending = (async () => {
      try {
        // 即使注入的加载器同步抛错，也统一转成 Promise，避免 pending 留下已失败请求。
        const result = await (async () =>
          this.loader(force ? undefined : this.etag, controller.signal))()
        if (sequence !== this.sequence || controller.signal.aborted) {
          return
        }
        if (!record(result) || typeof result.notModified !== 'boolean') {
          throw new HttpError('invalid-response')
        }
        const snapshot = result.notModified ? this.state.snapshot : parseSnapshot(result.data)
        if (!snapshot) {
          throw new HttpError('invalid-response')
        }
        this.etag = typeof result.etag === 'string' ? result.etag : undefined
        const checkedAt = Date.now()
        this.update({ snapshot, loading: false, checkedAt })
        saveDictionaryCache({
          schema_version: 1,
          scope: this.scope,
          etag: this.etag,
          checked_at: checkedAt,
          snapshot,
        })
      } catch (failure) {
        if (sequence !== this.sequence || controller.signal.aborted) {
          return
        }
        this.update({
          ...this.state,
          loading: false,
          error: getRequestError(failure, t('字典加载失败，请重试。')),
        })
        throw failure
      } finally {
        if (sequence === this.sequence) {
          this.pending = undefined
        }
      }
    })()
    this.pending = pending
    return pending
  }
}
// 普通工具函数通过当前作用域查询，未初始化时明确返回 undefined。
let currentStore: DictionaryStore | undefined
export function setCurrentDictionaryStore(store: DictionaryStore | undefined) {
  currentStore = store
}
export function getCurrentDictionaryStore() {
  return currentStore
}
export function clearCurrentDictionaryCache() {
  currentStore?.clear()
}
export function getDictionaryLabel(type: string, code: string) {
  return currentStore?.getType(type)?.items.find((item) => item.code === code)?.label
}
