import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Space, Table } from 'antd'

import { t } from '../../i18n'

import { QueryForm } from '../query-form/QueryForm'

import type { SearchTableProps } from './search-table-types'
export type { SearchTableProps } from './search-table-types'

/** 统一搜索、重置、加载、错误和分页交互，不内置接口。 */
export function SearchTable<Row extends object, Filters extends object>(
  props: SearchTableProps<Row, Filters>,
) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <Card>
      <Space
        orientation="vertical"
        size="middle"
        className="w-full"
      >
        {!!props.searchColumns?.length && (
          <QueryForm
            {...props.searchProps}
            columns={props.searchColumns}
            loading={props.searchProps?.loading ?? props.loading}
            onSearch={props.onSearch}
            onReset={props.onReset}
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
