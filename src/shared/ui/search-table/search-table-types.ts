import type { TableProps } from 'antd'
import type { ReactNode } from 'react'
import type { FormColumn } from '../form-fields/form-field-types'
import type { QueryFormProps } from '../query-form/query-form-types'

/** 完全受控的搜索和分页表格；数据请求由页面实现。 */
export interface SearchTableProps<Row extends object, Filters extends object> {
  columns: TableProps<Row>['columns']
  searchColumns?: FormColumn<Filters>[]
  dataSource: Row[]
  rowKey: TableProps<Row>['rowKey']
  loading: boolean
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number, pageSize: number) => void
  onSearch?: (filters: Filters) => void | Promise<unknown>
  onReset?: () => void
  onRefresh?: () => void
  toolbar?: ReactNode
  error?: string
  scroll?: TableProps<Row>['scroll']
  /** 业务反馈插槽，公共层不识别具体成功/失败业务。 */
  notice?: ReactNode
  /** 原生表格扩展，数据和分页仍由受控属性管理。 */
  tableProps?: Omit<
    TableProps<Row>,
    'columns' | 'dataSource' | 'rowKey' | 'loading' | 'scroll' | 'pagination'
  >
  /** 分页外观扩展，页码、数量和回调由组件统一管理。 */
  paginationOptions?: Omit<
    Exclude<TableProps<Row>['pagination'], false | undefined>,
    'current' | 'pageSize' | 'total' | 'onChange' | 'defaultCurrent' | 'defaultPageSize'
  >
  /** 查询扩展集中配置；字段和回调由上层专用属性唯一管理。 */
  searchProps?: Omit<QueryFormProps<Filters>, 'columns' | 'onSearch' | 'onReset'>
}
