import { Card, Grid, Table } from 'antd'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { QueryForm } from '../query-form/QueryForm'
import { SearchTableHeader } from './SearchTableHeader'
import { SearchTableToolbar } from './SearchTableToolbar'
import { SearchTableFeedback } from './SearchTableFeedback'
import { applyColumnSettings, columnChoices, normalizeHiddenKeys } from './table-columns'
import { useTableSettings } from './use-table-settings'
import type { SearchTableProps } from './search-table-types'
export type { SearchTableProps } from './search-table-types'

/** 外观模式不改变子树位置或类型，切换 card/plain 不销毁输入及展开状态。 */
function TableSection({ plain, children }: { plain: boolean; children: ReactNode }) {
  return (
    <Card
      variant={plain ? 'borderless' : 'outlined'}
      styles={
        plain
          ? { body: { padding: 0 }, root: { background: 'transparent', boxShadow: 'none' } }
          : undefined
      }
    >
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </Card>
  )
}
/** 服务端分页、排序和筛选分别通知一次，组件不拼装或调用业务 API。 */
export function SearchTable<Row extends object, Filters extends object = object>(
  props: SearchTableProps<Row, Filters>,
) {
  const { t } = useTranslation()
  const screens = Grid.useBreakpoint()
  const { settings, update } = useTableSettings(props.tableKey, props.defaultSize)
  const options =
    props.options === false
      ? { reload: false, density: false, columnSettings: false }
      : (props.options ?? {})
  const choices = columnChoices(props.columns, props.columnSettings ?? [], screens)
  const columns = options.columnSettings
    ? applyColumnSettings(props.columns, choices, settings.hiddenKeys)
    : props.columns
  const toolsVisible = !!(
    (props.onRefresh && options.reload !== false) ||
    options.density !== false ||
    (options.columnSettings && choices.length)
  )
  const tools = toolsVisible ? (
    <SearchTableToolbar
      options={options}
      loading={!!props.loading}
      onRefresh={props.onRefresh}
      choices={choices}
      settings={{ ...settings, hiddenKeys: normalizeHiddenKeys(choices, settings.hiddenKeys) }}
      update={update}
      defaultSize={props.defaultSize}
    />
  ) : undefined
  const plain = props.container === 'plain'
  const pagination = props.pagination
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!!props.searchColumns?.length && (
        <TableSection plain={plain}>
          <QueryForm
            {...props.searchProps}
            columns={props.searchColumns}
            loading={props.searchProps?.loading ?? props.loading}
            onSearch={props.onSearch}
            onReset={props.onReset}
          />
        </TableSection>
      )}
      <TableSection plain={plain}>
        <SearchTableHeader
          header={props.header}
          tools={tools}
        />
        <SearchTableFeedback
          error={props.error}
          loading={!!props.loading}
          hasData={props.dataSource.length > 0}
          onRefresh={props.onRefresh}
          notice={props.notice}
        />
        <Table<Row>
          {...props.tableProps}
          columns={columns}
          dataSource={props.dataSource}
          rowKey={props.rowKey}
          size={settings.size}
          rowSelection={props.rowSelection}
          scroll={props.scroll}
          loading={!!props.loading && props.dataSource.length === 0}
          locale={{
            ...props.tableProps?.locale,
            ...(props.error && !props.dataSource.length
              ? { emptyText: t('table.loadFailed') }
              : {}),
          }}
          pagination={
            pagination === false
              ? false
              : {
                  showSizeChanger: true,
                  pageSizeOptions: [10, 20, 50, 100],
                  showTotal: (total) => t('table.total', { total }),
                  ...pagination,
                  onChange: undefined,
                  onShowSizeChange: undefined,
                }
          }
          onChange={(page, filters, sorter, extra) => {
            if (extra.action === 'paginate' && pagination !== false) {
              const size = page.pageSize ?? pagination.pageSize
              pagination.onChange(size === pagination.pageSize ? (page.current ?? 1) : 1, size)
            } else if (extra.action !== 'paginate') {
              props.onTableChange?.(page, filters, sorter, extra)
            }
          }}
        />
      </TableSection>
    </div>
  )
}
