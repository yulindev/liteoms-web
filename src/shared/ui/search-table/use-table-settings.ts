import { useContext, useEffect, useState } from 'react'

import { UserScopeContext } from '../../hooks/user-scope'
import { readSettings, saveSettings, settingsKey } from './table-settings-storage'
import type { TableSettings } from './table-settings-storage'

/** 偏好仅由用户操作写入，不在挂载时覆盖其他账号或表格的存储。 */
export function useTableSettings(tableKey?: string, defaultSize?: TableSettings['size']) {
  const scope = useContext(UserScopeContext)
  const key = settingsKey(scope, tableKey)
  const [state, setState] = useState(() => ({ key, value: readSettings(key, defaultSize) }))
  useEffect(() => {
    // Activity 重新显示会重建 Effect；同一表格不能因此丢失未持久化的内存偏好。
    setState((current) =>
      current.key === key ? current : { key, value: readSettings(key, defaultSize) },
    )
  }, [key, defaultSize])
  const settings = state.key === key ? state.value : readSettings(key, defaultSize)
  function update(next: TableSettings) {
    setState({ key, value: next })
    saveSettings(key, next)
  }
  return { settings, update }
}
