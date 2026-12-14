import type { TableProps } from 'antd'
import type { ReactNode } from 'react'

/** 设置标签由业务覆盖；key 必须稳定且不随翻译变化。 */
export interface ColumnSetting {
  key: string
  label?: ReactNode
  required?: boolean
}
export interface ColumnChoice {
  key: string
  label: ReactNode
  required: boolean
}
/** 只列出实际允许展示的叶子列，原生隐藏和权限控制不会被设置恢复。 */
export function columnChoices<Row extends object>(
  columns: NonNullable<TableProps<Row>['columns']>,
  configuration: ColumnSetting[],
  screens: Partial<Record<string, boolean>>,
) {
  const choices: ColumnChoice[] = []
  function visit(items: typeof columns) {
    for (const column of items) {
      if (
        column.hidden ||
        ('responsive' in column &&
          column.responsive &&
          !column.responsive.some((point) => screens[point]))
      ) {
        continue
      }
      if ('children' in column) {
        visit(column.children)
        continue
      }
      if (column.key === undefined) {
        continue
      }
      const key = String(column.key)
      const config = configuration.find((item) => item.key === key)
      choices.push({
        key,
        label: config?.label ?? (typeof column.title === 'function' ? key : column.title) ?? key,
        required: !!config?.required || key === 'actions' || column.fixed === 'right',
      })
    }
  }
  visit(columns)
  // 重复 key 的列不提供隐藏入口，防止一个开关误改多个字段。
  return choices.filter((item) => choices.filter((other) => other.key === item.key).length === 1)
}
/** 递归保留分组结构；固定或必要列不受缓存旧设置影响，至少保留一个数据列。 */
export function normalizeHiddenKeys(choices: ColumnChoice[], hiddenKeys: string[]) {
  const hidden = new Set(
    hiddenKeys.filter((key) => choices.some((item) => item.key === key && !item.required)),
  )
  const data = choices.filter((item) => !item.required)
  if (data.length && data.every((item) => hidden.has(item.key))) {
    hidden.delete(data[0].key)
  }
  return [...hidden]
}
/** 原生隐藏列和分组结构保持原样，只过滤用户可控制的叶子列。 */
export function applyColumnSettings<Row extends object>(
  columns: NonNullable<TableProps<Row>['columns']>,
  choices: ColumnChoice[],
  hiddenKeys: string[],
): typeof columns {
  const hidden = new Set(normalizeHiddenKeys(choices, hiddenKeys))
  function visit(items: typeof columns): typeof columns {
    return items.flatMap((column) => {
      if ('children' in column) {
        const children = visit(column.children)
        return children.length ? [{ ...column, children }] : []
      }
      return column.key !== undefined && hidden.has(String(column.key)) ? [] : [column]
    })
  }
  return visit(columns)
}
