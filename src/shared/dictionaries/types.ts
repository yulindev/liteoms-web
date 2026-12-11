import { HttpError } from '../api/http-client'
import { record, integer } from '../api/validation'

/** 可用快照不含数据库主键，业务只依赖稳定字符串编码。 */
export interface DictionaryItem {
  code: string
  label: string
  description: string
  sort_order: number
}
export interface DictionaryType {
  code: string
  name: string
  items: DictionaryItem[]
}
export interface DictionarySnapshot {
  dataset_id: string
  revision: string
  types: DictionaryType[]
}
/** 显式验证存储和接口边界，拒绝重复编码、超限或不完整快照。 */
export function parseSnapshot(value: unknown): DictionarySnapshot {
  if (
    !record(value) ||
    typeof value.dataset_id !== 'string' ||
    !value.dataset_id ||
    typeof value.revision !== 'string' ||
    !/^[0-9]+$/.test(value.revision) ||
    !Array.isArray(value.types) ||
    value.types.length > 100
  ) {
    throw new HttpError('invalid-response')
  }
  const types: DictionaryType[] = []
  const seen = new Set<string>()
  for (const type of value.types) {
    if (
      !record(type) ||
      typeof type.code !== 'string' ||
      !/^[a-z][a-z0-9_]{0,63}$/.test(type.code) ||
      seen.has(type.code) ||
      typeof type.name !== 'string' ||
      !Array.isArray(type.items) ||
      type.items.length > 200
    ) {
      throw new HttpError('invalid-response')
    }
    seen.add(type.code)
    const codes = new Set<string>()
    const items: DictionaryItem[] = []
    for (const item of type.items) {
      if (
        !record(item) ||
        typeof item.code !== 'string' ||
        !/^[a-z][a-z0-9_]{0,63}$/.test(item.code) ||
        codes.has(item.code) ||
        typeof item.label !== 'string' ||
        typeof item.description !== 'string' ||
        !integer(item.sort_order)
      ) {
        throw new HttpError('invalid-response')
      }
      codes.add(item.code)
      items.push({
        code: item.code,
        label: item.label,
        description: item.description,
        sort_order: item.sort_order,
      })
    }
    types.push({ code: type.code, name: type.name, items })
  }
  return { dataset_id: value.dataset_id, revision: value.revision, types }
}
