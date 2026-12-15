import { useContext, useEffect, useState } from 'react'
import { HttpError } from '../../../shared/api/http-client'
import { UserScopeContext } from '../../../shared/hooks/user-scope'
import { getWarehouseOption } from '../api/warehouse-api'
import type { Warehouse } from '../api/warehouse-api'

/** 选中项详情按账号和 ID 隔离；网络失败不清空业务字段，404 明确标记失效。 */
export function useWarehouseValue(value: number | undefined, active: boolean) {
  const account = useContext(UserScopeContext)
  const key = `${account}:${value ?? ''}`
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{
    key: string
    state: 'loading' | 'ready' | 'error' | 'missing'
    item?: Warehouse
  }>()
  useEffect(() => {
    if (!active || value === undefined) {
      return
    }
    const controller = new AbortController()
    setResult((previous) => ({
      key,
      state: 'loading',
      item: previous?.key === key ? previous.item : undefined,
    }))
    void getWarehouseOption(value, controller.signal)
      .then((item) => {
        if (!controller.signal.aborted) {
          setResult({ key, state: 'ready', item })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            key,
            state: error instanceof HttpError && error.status === 404 ? 'missing' : 'error',
            item: previous?.key === key ? previous.item : undefined,
          }))
        }
      })
    return () => controller.abort()
  }, [active, value, key, revision])
  return {
    item: result?.key === key ? result.item : undefined,
    state: value === undefined ? 'ready' : result?.key === key ? result.state : 'loading',
    retry: () => setRevision((n) => n + 1),
  }
}
