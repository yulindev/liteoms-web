import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Form, Space, Table } from 'antd'
import type { TableProps } from 'antd'
import type { ReactNode } from 'react'

import { t } from '../i18n'

import { SchemaForm } from './SchemaForm'
import type { FormColumn, SchemaFormProps } from './SchemaForm'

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
  onSearch?: (filters: Filters) => void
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
  /** 搜索默认响应式列宽，长字段可通过 colProps 或 searchGrid 扩展。 */
  searchGrid?: SchemaFormProps<Filters>['grid']
  searchFormProps?: SchemaFormProps<Filters>['formProps']
}

/** 统一搜索、重置、加载、错误和分页交互，不内置接口。 */
export function SearchTable<Row extends object, Filters extends object>(
  props: SearchTableProps<Row, Filters>,
) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 搜索草稿由表单管理；提交后的查询条件由页面管理。
  const [form] = Form.useForm<Filters>()
  return (
    <Card>
      <Space
        orientation="vertical"
        size="middle"
        className="w-full"
      >
        {props.searchColumns && (
          <SchemaForm
            trackDraft={false}
            form={form}
            layout="vertical"
            grid={{
              gutter: [16, 16],
              ...props.searchGrid,
              column: { xs: 24, sm: 12, lg: 8, xl: 6, ...props.searchGrid?.column },
            }}
            columns={props.searchColumns}
            formProps={props.searchFormProps}
            onFinish={(values) => props.onSearch?.(values)}
            actions={
              <Form.Item className="mb-0 min-w-0">
                <Space
                  wrap
                  size={12}
                >
                  <Button
                    htmlType="submit"
                    type="primary"
                  >
                    {t('查询')}
                  </Button>
                  <Button
                    onClick={() => {
                      form.resetFields()
                      props.onReset?.()
                    }}
                  >
                    {t('重置')}
                  </Button>
                </Space>
              </Form.Item>
            }
          />
        )}
        <Space
          wrap
          size={12}
        >
          {props.onRefresh && (
            <Button
              disabled={props.loading}
              onClick={props.onRefresh}
            >
              {t('刷新')}
            </Button>
          )}
          {props.toolbar}
        </Space>
        {props.error && (
          <Alert
            type="error"
            showIcon
            title={props.error}
            description={
              props.dataSource.length > 0
                ? t('当前保留上次加载的数据，请刷新确认最新状态。')
                : undefined
            }
          />
        )}
        {props.loading && props.dataSource.length > 0 && (
          <span role="status">{t('正在更新数据…')}</span>
        )}
        {props.notice}
        <Table<Row>
          {...props.tableProps}
          columns={props.columns}
          dataSource={props.dataSource}
          rowKey={props.rowKey}
          loading={props.loading && props.dataSource.length === 0}
          scroll={props.scroll}
          pagination={{
            current: props.page,
            pageSize: props.pageSize,
            total: props.total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50, 100],
            ...props.paginationOptions,
            onChange: (page, size) => props.onPageChange(size === props.pageSize ? page : 1, size),
          }}
        />
      </Space>
    </Card>
  )
}
