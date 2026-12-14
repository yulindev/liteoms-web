import { Divider } from 'antd'
import type { ReactNode } from 'react'
import type { SearchTableHeaderOptions } from './search-table-types'

/** 业务节点原样渲染，只管理位置和换行；缺省不补页面主标题。 */
export function SearchTableHeader({
  header,
  tools,
}: {
  header?: SearchTableHeaderOptions | false
  tools?: ReactNode
}) {
  if (header === false || (!header?.content && !header?.actions && !header?.extra && !tools)) {
    return null
  }
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-4"
      data-table-header="true"
    >
      <div className="min-w-0 flex-1 wrap-anywhere">{header?.content}</div>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-3">
        {header?.actions && (
          <div className="flex flex-wrap items-center justify-end gap-3">{header.actions}</div>
        )}
        {header?.actions && (header.extra || tools) && (
          <Divider
            orientation="vertical"
            className="m-0"
          />
        )}
        {(header?.extra || tools) && (
          <div className="flex shrink-0 items-center gap-1">
            {header?.extra}
            {tools}
          </div>
        )}
      </div>
    </div>
  )
}
