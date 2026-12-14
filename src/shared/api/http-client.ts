import { t } from '../i18n'

import { trackMutation } from './mutation-tracker'

// 同源代理前缀和整个请求的默认等待时间（毫秒）。
const API_PREFIX = '/api'
const REQUEST_TIMEOUT_MS = 15_000

/** 业务请求的统一选项。JSON 正文由请求层序列化。 */
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  json?: unknown
  query?: URLSearchParams
  signal?: AbortSignal
  requiresSession?: boolean
  /** 字典条件请求显式启用，普通 JSON 请求保持原响应语义。 */
  conditional?: { etag?: string }
}

/** 统一区分 HTTP、网络、超时及响应解析失败。 */
export class HttpError extends Error {
  /** 创建统一请求错误，仅在收到 HTTP 响应时保留状态码。 */
  constructor(
    readonly kind: 'http' | 'network' | 'timeout' | 'invalid-response',
    readonly status?: number,
    readonly code?: string,
  ) {
    super(status === undefined ? kind : `HTTP ${status}`)
  }
}

/** 通知应用会话失效。登录和初始会话检查自行处理 401。 */
export const sessionEvents = new EventTarget()

/** 将通用请求错误转为可安全展示的反馈。 */
export function getRequestError(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    if (error.kind === 'timeout') {
      return t('请求超时，请稍后检查结果。')
    }
    if (error.kind === 'network') {
      return t('网络连接失败，请检查连接。')
    }
    const messages: Record<string, string> = {
      insufficient_stock: t('所选仓库可用库存不足，请刷新后调整数量。'),
      warehouse_inactive: t('仓库已停用，不能承接新业务。'),
      product_inactive: t('商品尚未上架或已停售。'),
      sku_inactive: t('SKU 已停售。'),
      inventory_not_admitted: t('SKU 尚未加入所选仓库。'),
      order_state_conflict: t('订单状态已变化，请刷新后确认。'),
      idempotency_conflict: t('请求标识已用于其他内容，请核对原操作。'),
      default_warehouse: t('请先切换默认仓库，再停用当前仓库。'),
      duplicate: t('编码或记录已存在，请检查输入。'),
      version_conflict: t('记录已变化，请刷新后重新确认。'),
      request_conflict: t('请求标识已用于其他内容，请核对原操作。'),
      dictionary_code_conflict: t('编码已存在，请更换编码。'),
      dictionary_version_conflict: t('字典记录已变化，请重新读取并核对。'),
      dictionary_capacity_exceeded: t('字典容量已达到上限。'),
      dictionary_type_inactive: t('原因分类类型已停用，请刷新字典后重新选择。'),
      dictionary_item_inactive: t('原因选项已停用，请刷新字典后重新选择。'),
      dictionary_item_not_found: t('原因选项不存在，请刷新字典后重新选择。'),
    }
    if (error.code && messages[error.code]) {
      return messages[error.code]
    }
    // 并发和解析错误要求重新读取，不用通用提示掩盖具体修复方式。
    const fulfillmentMessages: Record<string, string> = {
      order_version_conflict: t('订单版本已变化，请关闭弹框、刷新后重新确认数量。'),
      quantity_exceeded: t('本次数量超过剩余预留，请刷新订单后确认。'),
      configuration_version_conflict: t('配置版本已变化，请关闭编辑框并重新读取。'),
      resolution_stale: t('解析版本已变化，请重新预览后确认。'),
      resolution_preview_changed: t('预览期间配置已变化，请关闭后重新预览。'),
      resolution_required: t('当前解析不可沿用，请预览并重新解析。'),
      item_processing: t('任务正在执行，请稍后刷新。'),
      item_completed: t('任务已成功，请刷新查看内部订单。'),
      external_order_completed: t('外部订单已生成内部订单，请刷新查看。'),
      retry_not_allowed: t('当前任务不允许直接重试，请核对错误并修正原始数据。'),
      store_inactive: t('店铺已停用，请先启用后处理。'),
      sku_mapping_missing: t('外部 SKU 尚未映射，请先补充映射。'),
      mapping_collision: t('多个外部 SKU 映射到同一内部 SKU，请修正映射。'),
    }
    if (error.code && fulfillmentMessages[error.code]) {
      return fulfillmentMessages[error.code]
    }
    if (error.status === 403) {
      return t('当前账号没有操作权限。')
    }
  }
  return fallback
}

/** 发送同源 JSON 请求，保留 HTTP 状态并支持取消。写请求由调用方决定是否重试。 */
export async function requestJson(
  path: `/${string}`,
  options: RequestOptions = {},
): Promise<unknown> {
  // 超时和调用方取消共同约束请求及正文读取。
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
  const query = options.query?.toString()
  const url = `${API_PREFIX}${path}${query ? `?${query}` : ''}`
  const body = options.json === undefined ? undefined : JSON.stringify(options.json)

  // 在网络请求开始前同步登记，隐藏页面不会提前释放提交保护。
  const finishMutation = trackMutation(options.method ?? 'GET', path)
  try {
    // Cookie 由浏览器管理，每次读取服务端最新数据。
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers:
        body === undefined
          ? {
              Accept: 'application/json',
              ...(options.conditional?.etag ? { 'If-None-Match': options.conditional.etag } : {}),
            }
          : {
              Accept: 'application/json',
              'Content-Type': 'application/json',
            },
      body,
      signal,
    })

    signal.throwIfAborted()
    if (response.status === 304 && options.conditional) {
      return { notModified: true, etag: response.headers.get('ETag') ?? options.conditional.etag }
    }
    if (!response.ok) {
      if (response.status === 403 && options.requiresSession) {
        window.dispatchEvent(new Event('liteoms:access-changed'))
      }
      if (response.status === 401 && options.requiresSession) {
        sessionEvents.dispatchEvent(new Event('expired'))
      }
      // 只提取稳定业务码，不直接展示服务端错误原文。
      const failure: unknown = await response.json().catch(() => undefined)
      const code =
        typeof failure === 'object' &&
        failure !== null &&
        'code' in failure &&
        typeof failure.code === 'string'
          ? failure.code
          : undefined
      throw new HttpError('http', response.status, code)
    }

    if (response.status === 204) {
      return undefined
    }
    const data: unknown = await response.json()
    return options.conditional
      ? { notModified: false, etag: response.headers.get('ETag'), data }
      : data
  } catch (error) {
    if (options.signal?.aborted) {
      throw error
    }
    if (timeout.aborted) {
      throw new HttpError('timeout')
    }
    if (error instanceof HttpError) {
      throw error
    }
    throw new HttpError(error instanceof SyntaxError ? 'invalid-response' : 'network')
  } finally {
    finishMutation()
  }
}
