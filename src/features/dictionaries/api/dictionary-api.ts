import { HttpError, requestJson } from '../../../shared/api/http-client'
import { record, id, integer, parsePage } from '../../../shared/api/validation'

/** 管理资源包含停用数据及编辑版本，不从业务缓存构造。 */
export interface DictionaryRecord {
  id: number
  type_id?: number
  code: string
  name?: string
  label?: string
  source?: 'builtin' | 'custom'
  description: string
  status: 'active' | 'inactive'
  sort_order: number
  version: number
  created_at: string
  updated_at: string
  capabilities: { can_edit: boolean; can_change_status: boolean }
}
export interface DictionaryQuery {
  page: number
  pageSize: number
  keyword?: string
  status?: string
  source?: string
}
export interface DictionaryInput {
  request_id: string
  code?: string
  name?: string
  label?: string
  description?: string
  sort_order?: number
  status?: 'active' | 'inactive'
  expected_version?: number
}
export interface DictionaryWrite {
  kind: 'type' | 'item'
  typeId?: number
  id?: number
  statusOnly?: boolean
  body: DictionaryInput
}
export interface DictionaryResult {
  type?: DictionaryRecord
  item?: DictionaryRecord
  dataset_id: string
  dictionary_revision: string
}
/** 管理响应和未知结果恢复均校验完整资源形状。 */
export function isDictionaryRecord(v: unknown): v is DictionaryRecord {
  return (
    record(v) &&
    id(v.id) &&
    typeof v.code === 'string' &&
    /^[a-z][a-z0-9_]{0,63}$/.test(v.code) &&
    typeof v.description === 'string' &&
    (v.status === 'active' || v.status === 'inactive') &&
    integer(v.sort_order) &&
    integer(v.version) &&
    typeof v.created_at === 'string' &&
    typeof v.updated_at === 'string' &&
    record(v.capabilities) &&
    typeof v.capabilities.can_edit === 'boolean' &&
    typeof v.capabilities.can_change_status === 'boolean' &&
    ((id(v.type_id) &&
      typeof v.label === 'string' &&
      v.name === undefined &&
      v.source === undefined) ||
      (v.type_id === undefined &&
        typeof v.name === 'string' &&
        (v.source === 'builtin' || v.source === 'custom') &&
        v.label === undefined))
  )
}
/** 类型和选项分页共用筛选适配，URL 只使用明确的资源 ID。 */
export async function listDictionaries(
  query: DictionaryQuery,
  signal: AbortSignal,
  typeId?: number,
) {
  return parsePage(
    await requestJson(typeId ? `/dictionary-types/${typeId}/items` : '/dictionary-types', {
      signal,
      requiresSession: true,
      query: new URLSearchParams({
        page: String(query.page),
        page_size: String(query.pageSize),
        keyword: query.keyword ?? '',
        status: query.status ?? '',
        ...(typeId ? {} : { source: query.source ?? '' }),
      }),
    }),
    isDictionaryRecord,
  )
}
export async function getDictionary(
  id: number,
  signal?: AbortSignal,
  typeId?: number,
): Promise<DictionaryRecord> {
  const v = await requestJson(
    typeId ? `/dictionary-types/${typeId}/items/${id}` : `/dictionary-types/${id}`,
    { signal, requiresSession: true },
  )
  if (!isDictionaryRecord(v) || v.id !== id || (typeId !== undefined && v.type_id !== typeId)) {
    throw new HttpError('invalid-response')
  }
  return v
}
/** 保存或重放同一逻辑请求，不把页面控制字段发送到后端。 */
export async function writeDictionary(v: DictionaryWrite): Promise<DictionaryResult> {
  const path: `/${string}` =
    v.kind === 'type' ? '/dictionary-types' : `/dictionary-types/${v.typeId}/items`
  const value = await requestJson(
    `${path}${v.id ? '/' + v.id : ''}${v.statusOnly ? '/status' : ''}`,
    { method: v.id ? 'PUT' : 'POST', json: v.body, requiresSession: true },
  )
  if (
    !record(value) ||
    typeof value.dataset_id !== 'string' ||
    typeof value.dictionary_revision !== 'string' ||
    !/^[0-9]+$/.test(value.dictionary_revision) ||
    (v.kind === 'type'
      ? !isDictionaryRecord(value.type) || value.type.type_id !== undefined
      : !isDictionaryRecord(value.item) || value.item.type_id !== v.typeId)
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    dataset_id: value.dataset_id,
    dictionary_revision: value.dictionary_revision,
    type: isDictionaryRecord(value.type) ? value.type : undefined,
    item: isDictionaryRecord(value.item) ? value.item : undefined,
  }
}
/** 原请求只接受当前协议的完整字段，禁止用损坏缓存自动生成新操作。 */
export function parseDictionaryWrite(value: unknown): DictionaryWrite | undefined {
  if (
    !record(value) ||
    (value.kind !== 'type' && value.kind !== 'item') ||
    (value.kind === 'item' ? !id(value.typeId) : value.typeId !== undefined) ||
    !(value.id === undefined || id(value.id)) ||
    !(value.statusOnly === undefined || typeof value.statusOnly === 'boolean') ||
    !record(value.body)
  ) {
    return
  }
  const body = value.body
  if (
    typeof body.request_id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(body.request_id) ||
    (value.id ? !integer(body.expected_version) : body.expected_version !== undefined)
  ) {
    return
  }
  const parsed: DictionaryInput = {
    request_id: body.request_id,
    expected_version: typeof body.expected_version === 'number' ? body.expected_version : undefined,
  }
  if (value.statusOnly) {
    if (!value.id || (body.status !== 'active' && body.status !== 'inactive')) {
      return
    }
    parsed.status = body.status
  } else {
    if (
      typeof body.description !== 'string' ||
      !integer(body.sort_order) ||
      body.sort_order > 1000000 ||
      (value.id
        ? body.code !== undefined
        : typeof body.code !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/.test(body.code))
    ) {
      return
    }
    const name = value.kind === 'type' ? body.name : body.label
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 100 ||
      body.description.length > 1000
    ) {
      return
    }
    parsed.description = body.description
    parsed.sort_order = body.sort_order
    if (typeof body.code === 'string') {
      parsed.code = body.code
    }
    if (value.kind === 'type') {
      parsed.name = name
    } else {
      parsed.label = name
    }
  }
  return {
    kind: value.kind,
    typeId: typeof value.typeId === 'number' ? value.typeId : undefined,
    id: typeof value.id === 'number' ? value.id : undefined,
    statusOnly: value.statusOnly === true,
    body: parsed,
  }
}
