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
    if (error.kind === 'timeout') return '请求超时，请稍后检查结果。'
    if (error.kind === 'network') return '网络连接失败，请检查连接。'
    const messages: Record<string, string> = { insufficient_stock: '所选仓库可用库存不足，请刷新后调整数量。', warehouse_inactive: '仓库已停用，不能承接新业务。', product_inactive: '商品尚未上架或已停售。', sku_inactive: 'SKU 已停售。', inventory_not_admitted: 'SKU 尚未加入所选仓库。', order_state_conflict: '订单状态已变化，请刷新后确认。', idempotency_conflict: '请求标识已用于其他内容，请核对原操作。', default_warehouse: '请先切换默认仓库，再停用当前仓库。', duplicate: '编码或记录已存在，请检查输入。' }
    if (error.code && messages[error.code]) return messages[error.code]
    if (error.status === 403) return '当前账号没有操作权限。'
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

  try {
    // Cookie 由浏览器管理，每次读取服务端最新数据。
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body === undefined ? { Accept: 'application/json' } : {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body,
      signal,
    })

    signal.throwIfAborted()
    if (!response.ok) {
      if (response.status === 401 && options.requiresSession) {
        sessionEvents.dispatchEvent(new Event('expired'))
      }
      // 只提取稳定业务码，不直接展示服务端错误原文。
      const failure: unknown = await response.json().catch(() => undefined)
      const code = typeof failure === 'object' && failure !== null && 'code' in failure && typeof failure.code === 'string' ? failure.code : undefined
      throw new HttpError('http', response.status, code)
    }

    if (response.status === 204) return undefined
    return (await response.json()) as unknown
  } catch (error) {
    if (options.signal?.aborted) throw error
    if (timeout.aborted) throw new HttpError('timeout')
    if (error instanceof HttpError) throw error
    throw new HttpError(error instanceof SyntaxError ? 'invalid-response' : 'network')
  }
}
