import { t } from '../../../shared/i18n'
import { HttpError, requestJson } from '../../../shared/api/http-client'
import { id, integer, record, parsePage } from '../../../shared/api/validation'

/** 进度来自实时汇总，不因人工重试而被永久完成标记锁死。 */
export interface Job {
  id: number
  store_id: number
  store_name: string
  submitted_by: number
  filename: string
  created_at: string
  total: number
  pending: number
  processing: number
  retry_wait: number
  blocked: number
  failed: number
  succeeded: number
}
export type ItemStatus =
  'pending' | 'processing' | 'retry_wait' | 'blocked' | 'failed' | 'succeeded'
export interface Failure {
  code: string
  category: string
  message: string
  stage: string
  retryable: boolean
  needs_resolution: boolean
}
export interface ImportItem {
  id: number
  job_id: number
  store_id: number
  store_name: string
  external_order_id: number | null
  external_order_no: string
  order_id: number | null
  resolution_id: number | null
  status: ItemStatus
  round_number: number
  attempt_count: number
  failure: Failure
  next_run_at: string
  lease_expires_at: string | null
}
export interface Attempt {
  id: number
  round_number: number
  resolution_id: number | null
  status: string
  failure: Failure
  started_at: string
  finished_at: string | null
}
export interface ImportAction {
  id: number
  type: string
  actor_key: string
  request_id: string
  reason: string
  old_resolution_id: number | null
  new_resolution_id: number | null
  created_at: string
}
export interface ItemDetail extends ImportItem {
  observed_payload: unknown
  attempts: Attempt[]
  actions: ImportAction[]
}
export interface ImportQuery {
  warehouse_id?: number
  attention?: 'true'
  page: number
  pageSize: number
  store_id?: number
  job_id?: number
  status?: ItemStatus
  external_order_no?: string
}
export interface SubmitInput {
  request_id: string
  store_id: number
  filename: string
  orders: unknown[]
}
export interface ActionInput {
  request_id: string
  reason: string
  expected_resolution_id: number | null
  preview_hash: string
}
export type ImportWrite =
  | { kind: 'submit'; body: SubmitInput }
  | { kind: 'retry' | 'reparse'; itemId: number; body: ActionInput }
export type ImportResult =
  | { kind: 'submit'; id: number }
  | {
      kind: 'retry' | 'reparse'
      item_id: number
      round_number: number
      resolution_id: number | null
      status: 'pending'
    }
/** 可空标识、时间和错误字段均做运行时检查。 */
const nullableId = (value: unknown): value is number | null => value === null || id(value)
const date = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(Date.parse(value))
function isFailure(value: unknown): value is Failure {
  return (
    record(value) &&
    ['code', 'category', 'message', 'stage'].every((key) => typeof value[key] === 'string') &&
    typeof value.retryable === 'boolean' &&
    typeof value.needs_resolution === 'boolean'
  )
}
function isJob(value: unknown): value is Job {
  if (
    !record(value) ||
    !id(value.id) ||
    !id(value.store_id) ||
    !id(value.submitted_by) ||
    typeof value.store_name !== 'string' ||
    typeof value.filename !== 'string' ||
    !date(value.created_at) ||
    !integer(value.total) ||
    !integer(value.pending) ||
    !integer(value.processing) ||
    !integer(value.retry_wait) ||
    !integer(value.blocked) ||
    !integer(value.failed) ||
    !integer(value.succeeded)
  ) {
    return false
  }
  return (
    value.total ===
    value.pending +
      value.processing +
      value.retry_wait +
      value.blocked +
      value.failed +
      value.succeeded
  )
}
function isItem(value: unknown): value is ImportItem {
  return (
    record(value) &&
    id(value.id) &&
    id(value.job_id) &&
    id(value.store_id) &&
    typeof value.store_name === 'string' &&
    typeof value.external_order_no === 'string' &&
    nullableId(value.external_order_id) &&
    nullableId(value.order_id) &&
    nullableId(value.resolution_id) &&
    ['pending', 'processing', 'retry_wait', 'blocked', 'failed', 'succeeded'].includes(
      String(value.status),
    ) &&
    id(value.round_number) &&
    integer(value.attempt_count) &&
    isFailure(value.failure) &&
    date(value.next_run_at) &&
    (value.lease_expires_at === null || date(value.lease_expires_at))
  )
}
function isAttempt(value: unknown): value is Attempt {
  return (
    record(value) &&
    id(value.id) &&
    id(value.round_number) &&
    nullableId(value.resolution_id) &&
    typeof value.status === 'string' &&
    isFailure(value.failure) &&
    date(value.started_at) &&
    (value.finished_at === null || date(value.finished_at))
  )
}
function isAction(value: unknown): value is ImportAction {
  return (
    record(value) &&
    id(value.id) &&
    ['type', 'actor_key', 'request_id', 'reason'].every((key) => typeof value[key] === 'string') &&
    nullableId(value.old_resolution_id) &&
    nullableId(value.new_resolution_id) &&
    date(value.created_at)
  )
}
/** 文件本身只包含 orders，店铺与幂等标识由提交界面指定。 */
export function parseImportFile(value: unknown): unknown[] {
  if (
    !record(value) ||
    Object.keys(value).some((key) => key !== 'orders') ||
    !Array.isArray(value.orders) ||
    value.orders.length < 1 ||
    value.orders.length > 100
  ) {
    throw new Error(t('文件必须是包含 1～100 张订单的 orders 对象'))
  }
  return value.orders
}
/** 查询任务汇总。 */
export async function listJobs(query: ImportQuery, signal: AbortSignal) {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  if (query.store_id) {
    params.set('store_id', String(query.store_id))
  }
  return parsePage(
    await requestJson('/import-jobs', { query: params, signal, requiresSession: true }),
    isJob,
  )
}
/** 查询某任务或跨任务异常项。 */
export async function listImportItems(query: ImportQuery, signal: AbortSignal) {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(query.pageSize),
  })
  if (query.status) {
    params.set('status', query.status)
  }
  if (query.store_id) {
    params.set('store_id', String(query.store_id))
  }
  if (query.warehouse_id) {
    params.set('warehouse_id', String(query.warehouse_id))
  }
  if (query.attention) {
    params.set('attention', 'true')
  }
  if (query.external_order_no) {
    params.set('external_order_no', query.external_order_no)
  }
  const path: `/${string}` = query.job_id ? `/import-jobs/${query.job_id}` : '/import-job-items'
  return parsePage(
    await requestJson(path, { query: params, signal, requiresSession: true }),
    isItem,
  )
}
/** 单项详情包含原始观察数据与最近历史，更多历史另行分页。 */
export async function getImportItem(itemId: number, signal: AbortSignal): Promise<ItemDetail> {
  const value = await requestJson(`/import-job-items/${itemId}`, { signal, requiresSession: true })
  if (
    !isItem(value) ||
    !record(value) ||
    !Array.isArray(value.attempts) ||
    !value.attempts.every(isAttempt) ||
    !Array.isArray(value.actions) ||
    !value.actions.every(isAction)
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    ...value,
    observed_payload: value.observed_payload,
    attempts: value.attempts,
    actions: value.actions,
  }
}
/** 完整执行和人工操作历史分页。 */
export async function listAttempts(
  itemId: number,
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/import-job-items/${itemId}/attempts`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isAttempt,
  )
}
export async function listImportActions(
  itemId: number,
  page: number,
  pageSize: number,
  signal: AbortSignal,
) {
  return parsePage(
    await requestJson(`/import-job-items/${itemId}/actions`, {
      query: new URLSearchParams({ page: String(page), page_size: String(pageSize) }),
      signal,
      requiresSession: true,
    }),
    isAction,
  )
}
/** 下载只含虚构信息的样例，返回 JSON 由页面生成本地文件。 */
export async function getImportSample() {
  const value = await requestJson('/import-jobs/sample', { requiresSession: true })
  parseImportFile(value)
  return value
}
/** 所有写操作保留原请求，后端不开放手工修改任务状态。 */
export async function writeImport(input: ImportWrite): Promise<ImportResult> {
  const path: `/${string}` =
    input.kind === 'submit'
      ? '/import-jobs'
      : `/import-job-items/${input.itemId}/${input.kind === 'retry' ? 'retries' : 'resolutions'}`
  const value = await requestJson(path, { method: 'POST', json: input.body, requiresSession: true })
  if (!record(value)) {
    throw new HttpError('invalid-response')
  }
  if (input.kind === 'submit') {
    if (!id(value.id)) {
      throw new HttpError('invalid-response')
    }
    return { kind: 'submit', id: value.id }
  }
  if (
    !id(value.item_id) ||
    !id(value.round_number) ||
    !nullableId(value.resolution_id) ||
    value.status !== 'pending'
  ) {
    throw new HttpError('invalid-response')
  }
  return {
    kind: input.kind,
    item_id: value.item_id,
    round_number: value.round_number,
    resolution_id: value.resolution_id,
    status: value.status,
  }
}
/** 恢复时只接受当前协议和受限规模，不自动执行。 */
export function parsePendingImport(value: unknown): ImportWrite | undefined {
  if (
    !record(value) ||
    !record(value.body) ||
    typeof value.body.request_id !== 'string' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(value.body.request_id)
  ) {
    return
  }
  if (
    value.kind === 'submit' &&
    id(value.body.store_id) &&
    typeof value.body.filename === 'string' &&
    Array.isArray(value.body.orders) &&
    value.body.orders.length > 0 &&
    value.body.orders.length <= 100
  ) {
    return {
      kind: 'submit',
      body: {
        request_id: value.body.request_id,
        store_id: value.body.store_id,
        filename: value.body.filename,
        orders: value.body.orders,
      },
    }
  }
  if (
    (value.kind === 'retry' || value.kind === 'reparse') &&
    id(value.itemId) &&
    typeof value.body.reason === 'string' &&
    (value.body.expected_resolution_id === null || integer(value.body.expected_resolution_id)) &&
    typeof value.body.preview_hash === 'string'
  ) {
    return {
      kind: value.kind,
      itemId: value.itemId,
      body: {
        request_id: value.body.request_id,
        reason: value.body.reason,
        expected_resolution_id: value.body.expected_resolution_id,
        preview_hash: value.body.preview_hash,
      },
    }
  }
}
