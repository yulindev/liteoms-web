import type { TableProps } from 'antd'

/** 只保存展示偏好，不保存列表、权限或选择数据。 */
export interface TableSettings {
  size: NonNullable<TableProps<object>['size']>
  hiddenKeys: string[]
}
/** 账号和表格分别编码，避免名称中分隔符造成碰撞。 */
export function settingsKey(scope?: string, tableKey?: string) {
  return scope && tableKey
    ? `liteoms.table.v1:${encodeURIComponent(scope)}:${encodeURIComponent(tableKey)}`
    : undefined
}
/** 外部存储按未知数据校验，损坏或不可访问时回退内存默认值。 */
export function readSettings(key?: string, size: TableSettings['size'] = 'middle'): TableSettings {
  const fallback: TableSettings = { size, hiddenKeys: [] }
  if (!key) {
    return fallback
  }
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (
      !value ||
      typeof value !== 'object' ||
      !('version' in value) ||
      value.version !== 1 ||
      !('size' in value) ||
      !['large', 'middle', 'small'].includes(String(value.size)) ||
      !('hiddenKeys' in value) ||
      !Array.isArray(value.hiddenKeys) ||
      !value.hiddenKeys.every((item) => typeof item === 'string')
    ) {
      return fallback
    }
    return {
      size: value.size === 'large' ? 'large' : value.size === 'small' ? 'small' : 'middle',
      hiddenKeys: value.hiddenKeys,
    }
  } catch {
    return fallback
  }
}
/** 存储失败不影响当前实例的交互。 */
export function saveSettings(key: string | undefined, value: TableSettings) {
  if (!key) {
    return
  }
  try {
    sessionStorage.setItem(key, JSON.stringify({ version: 1, ...value }))
  } catch {
    /* 内存状态继续生效。 */
  }
}
