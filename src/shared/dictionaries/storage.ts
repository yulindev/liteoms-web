import { record } from '../api/validation'

import { parseSnapshot } from './types'
import type { DictionarySnapshot } from './types'

/** 菜单、字典及未知业务请求使用不同键，不能整体清空 sessionStorage。 */
export const dictionaryStorageKey = (scope: string) => 'liteoms.dictionaries.v1:' + scope
export interface DictionaryCache {
  schema_version: 1
  scope: string
  etag?: string
  checked_at: number
  snapshot: DictionarySnapshot
}
/** 损坏、越界及其他账号的数据一律丢弃。 */
export function readDictionaryCache(scope: string): DictionaryCache | undefined {
  try {
    const raw = sessionStorage.getItem(dictionaryStorageKey(scope))
    if (!raw || raw.length > 1500000) {
      return
    }
    const value: unknown = JSON.parse(raw)
    if (
      !record(value) ||
      value.schema_version !== 1 ||
      value.scope !== scope ||
      typeof value.checked_at !== 'number' ||
      !Number.isFinite(value.checked_at) ||
      value.checked_at < 0 ||
      value.checked_at > Date.now() + 60000 ||
      !(value.etag === undefined || typeof value.etag === 'string')
    ) {
      throw new Error('invalid cache')
    }
    return {
      schema_version: 1,
      scope,
      etag: value.etag,
      checked_at: value.checked_at,
      snapshot: parseSnapshot(value.snapshot),
    }
  } catch {
    removeDictionaryCache(scope)
  }
}
/** 存储失败只降级为内存字典，不阻断业务读取。 */
export function saveDictionaryCache(value: DictionaryCache) {
  try {
    sessionStorage.setItem(dictionaryStorageKey(value.scope), JSON.stringify(value))
  } catch {
    /* 存储禁用或空间不足。 */
  }
}
export function removeDictionaryCache(scope: string) {
  try {
    sessionStorage.removeItem(dictionaryStorageKey(scope))
  } catch {
    /* 存储不可用。 */
  }
}
