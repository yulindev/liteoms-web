import { useContext, useEffect, useRef, useState } from 'react'
import { UserScopeContext } from '../../../shared/hooks/user-scope'
import { useAccess } from '../../../shared/access/access'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { t } from '../../../shared/i18n'
import { getOverview } from '../api/dashboard-api'
import type { Overview } from '../api/dashboard-api'

/** 按查询和权限范围隔离内存快照；Activity 恢复超过一分钟才自动读取。 */
export function useDashboard(warehouse?: number, page = 1) {
  const account = useContext(UserScopeContext)
  const access = useAccess()
  const scope = JSON.stringify(access)
  const key = `${account}:${warehouse ?? ''}:${page}:${scope}`
  const [state, setState] = useState<{
    key: string
    data?: Overview
    error?: string
    loading: boolean
    invalidWarehouse?: boolean
  }>({ key, loading: true })
  const [revision, setRevision] = useState(0)
  const latest = useRef({ key: '', at: 0, revision: -1 })
  useEffect(() => {
    const controller = new AbortController()
    if (
      latest.current.key === key &&
      latest.current.revision === revision &&
      Date.now() - latest.current.at < 60000
    ) {
      return
    }
    setState((previous) => ({
      key,
      data: previous.key === key ? previous.data : undefined,
      loading: true,
    }))
    void getOverview(warehouse, page, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        latest.current = { key, at: Date.now(), revision }
        setState({ key, data, loading: false })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState((previous) => ({
            ...previous,
            invalidWarehouse:
              warehouse !== undefined && error instanceof HttpError && error.status === 404,
            loading: false,
            error: getRequestError(error, t('dash.loadFailed')),
          }))
        }
      })
    return () => controller.abort()
  }, [key, warehouse, page, revision])
  return {
    data: state.key === key ? state.data : undefined,
    error: state.key === key ? state.error : undefined,
    loading: state.key !== key || state.loading,
    invalidWarehouse: state.key === key && state.invalidWarehouse,
    refresh: () => setRevision((value) => value + 1),
  }
}
