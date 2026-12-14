import type { TableProps } from 'antd'
import type { ReactNode } from 'react'
import type { FormColumn } from '../form-fields/form-field-types'
import type { QueryFormProps } from '../query-form/query-form-types'
import type { ColumnSetting } from './table-columns'

/** 业务区域原样接受节点，工具按钮由 options 单独管理。 */
export interface SearchTableHeaderOptions {
  content?: ReactNode
  actions?: ReactNode
  extra?: ReactNode
}
export interface SearchTableOptions {
  reload?: boolean
  density?: boolean
  columnSettings?: boolean
}
/** 服务端分页完全受控；onChange 仅处理分页动作。 */
export type SearchTablePagination = Omit<
  NonNullable<Exclude<TableProps<object>['pagination'], boolean>>,
  | 'current'
  | 'pageSize'
  | 'total'
  | 'onChange'
  | 'onShowSizeChange'
  | 'defaultCurrent'
  | 'defaultPageSize'
> & {
  current: number
  pageSize: number
  total: number
  onChange: (page: number, size: number) => void
}
/** 查询、列表和展示偏好组合，请求和选择清理仍归业务管理。 */
export interface SearchTableProps<Row extends object, Filters extends object = object> {
  columns: NonNullable<TableProps<Row>['columns']>
  dataSource: Row[]
  rowKey: TableProps<Row>['rowKey']
  loading?: boolean
  pagination: SearchTablePagination | false
  searchColumns?: FormColumn<Filters>[]
  searchProps?: Omit<QueryFormProps<Filters>, 'columns' | 'onSearch' | 'onReset'>
  onSearch?: (filters: Filters) => void | Promise<unknown>
  onReset?: () => void
  onRefresh?: () => void
  header?: SearchTableHeaderOptions | false
  options?: SearchTableOptions | false
  columnSettings?: ColumnSetting[]
  tableKey?: string
  defaultSize?: TableProps<Row>['size']
  container?: 'card' | 'plain'
  error?: string
  notice?: ReactNode
  scroll?: TableProps<Row>['scroll']
  rowSelection?: TableProps<Row>['rowSelection']
  onTableChange?: TableProps<Row>['onChange']
  tableProps?: Omit<
    TableProps<Row>,
    | 'columns'
    | 'dataSource'
    | 'rowKey'
    | 'loading'
    | 'scroll'
    | 'pagination'
    | 'size'
    | 'rowSelection'
    | 'onChange'
  >
}
