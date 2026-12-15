import { Card, Button, Col, Row, Statistic, Tag } from 'antd'
import { useTranslation } from 'react-i18next'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { formatDateTime } from '../../../shared/i18n/format'
import type { Overview } from '../api/dashboard-api'

/** 指标只在已授权区块存在时展示，点击后的筛选与后端统计使用相同口径。 */
export function DashboardMetrics({
  data,
  go,
}: {
  data: Overview
  go: (path: string, filters: Record<string, string>) => void
}) {
  const { t } = useTranslation()
  const metrics: {
    key: string
    value: number
    title: string
    path: string
    filters: Record<string, string>
  }[] = [
    ...(data.orders
      ? [
          {
            key: 'today',
            value: data.orders.today,
            title: 'dash.today',
            path: '/orders',
            filters: { created_from: data.today_from, created_to: data.today_to },
          },
          {
            key: 'first',
            value: data.orders.first,
            title: 'dash.first',
            path: '/orders',
            filters: { work_view: 'first' },
          },
          {
            key: 'continue',
            value: data.orders.continue,
            title: 'dash.continue',
            path: '/orders',
            filters: { work_view: 'continue' },
          },
        ]
      : []),
    ...(data.imports
      ? [
          {
            key: 'attention',
            value: data.imports.blocked + data.imports.failed,
            title: 'dash.attention',
            path: '/imports',
            filters: { attention: 'true' },
          },
        ]
      : []),
  ]
  return (
    <Row gutter={[16, 16]}>
      {metrics.map((item) => (
        <Col
          xs={12}
          lg={6}
          key={item.key}
        >
          <Card size="small">
            <Statistic
              title={t(item.title)}
              value={item.value}
              suffix={t(item.key === 'attention' ? 'dash.items' : 'dash.ordersUnit')}
            />
            <Button
              size="small"
              variant="text"
              color="primary"
              onClick={() => go(item.path, item.filters)}
            >
              {t('dash.view')}
            </Button>
          </Card>
        </Col>
      ))}
    </Row>
  )
}
/** 待办列表只导航至业务页，取消、发货和异常恢复仍使用原页面保护流程。 */
export function DashboardQueues({
  data,
  go,
}: {
  data: Overview
  go: (path: string, filters: Record<string, string>) => void
}) {
  const { t } = useTranslation()
  return (
    <Row gutter={[16, 16]}>
      {data.orders && (
        <Col
          xs={24}
          xl={data.imports ? 12 : 24}
        >
          <Card
            size="small"
            title={t('dash.pending')}
            extra={
              <Button
                variant="text"
                color="primary"
                size="small"
                onClick={() => go('/orders', { work_view: 'pending' })}
              >
                {t('dash.viewAll')}
              </Button>
            }
          >
            <SearchTable
              container="plain"
              header={false}
              options={false}
              rowKey="id"
              pagination={false}
              dataSource={data.orders.items}
              scroll={{ x: 950 }}
              columns={[
                {
                  minWidth: 220,
                  className: '[overflow-wrap:anywhere]',
                  key: 'number',
                  title: t('dash.orderNo'),
                  render: (_, row) => (
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      onClick={() =>
                        go('/orders', { order_no: row.number, detail_id: String(row.id) })
                      }
                    >
                      {row.number}
                    </Button>
                  ),
                },
                {
                  minWidth: 140,
                  className: '[overflow-wrap:anywhere]',
                  key: 'warehouse',
                  title: t('dash.warehouse'),
                  dataIndex: 'warehouse',
                },
                {
                  minWidth: 130,
                  className: '[overflow-wrap:anywhere]',
                  key: 'source',
                  title: t('dash.source'),
                  render: (_, row) => t(row.source === 'manual' ? 'dash.manual' : 'dash.channel'),
                },
                {
                  minWidth: 140,
                  className: '[overflow-wrap:anywhere]',
                  key: 'progress',
                  title: t('dash.orderWork'),
                  render: (_, row) => t(row.shipped > 0 ? 'dash.continue' : 'dash.first'),
                },
                {
                  minWidth: 140,
                  className: '[overflow-wrap:anywhere]',
                  key: 'remaining',
                  title: t('dash.remaining'),
                  dataIndex: 'remaining',
                },
                {
                  minWidth: 180,
                  className: '[overflow-wrap:anywhere]',
                  key: 'created_at',
                  title: t('dash.createdAt'),
                  render: (_, row) => formatDateTime(row.created_at),
                },
              ]}
              tableProps={{ tableLayout: 'auto' }}
            />
          </Card>
        </Col>
      )}
      {data.imports && (
        <Col
          xs={24}
          xl={data.orders ? 12 : 24}
        >
          <Card
            size="small"
            title={t('dash.attention')}
            extra={
              <Button
                size="small"
                variant="text"
                color="primary"
                onClick={() => go('/imports', { attention: 'true' })}
              >
                {t('dash.viewAll')}
              </Button>
            }
          >
            <div className="mb-3 text-[var(--app-text-secondary)]">
              {t('dash.exceptionCounts', {
                blocked: data.imports.blocked,
                failed: data.imports.failed,
              })}
            </div>
            <SearchTable
              container="plain"
              header={false}
              options={false}
              rowKey="id"
              pagination={false}
              dataSource={data.imports.items}
              scroll={{ x: 910 }}
              columns={[
                {
                  minWidth: 220,
                  className: '[overflow-wrap:anywhere]',
                  key: 'number',
                  title: t('dash.externalNo'),
                  render: (_, row) => (
                    <Button
                      size="small"
                      variant="text"
                      color="primary"
                      onClick={() =>
                        go('/imports', {
                          attention: 'true',
                          external_order_no: row.number,
                          item_id: String(row.id),
                        })
                      }
                    >
                      {row.number || '#' + row.id}
                    </Button>
                  ),
                },
                {
                  minWidth: 140,
                  className: '[overflow-wrap:anywhere]',
                  key: 'store',
                  title: t('dash.store'),
                  dataIndex: 'store',
                },
                {
                  minWidth: 130,
                  className: '[overflow-wrap:anywhere]',
                  key: 'status',
                  title: t('dash.status'),
                  render: (_, row) => (
                    <Tag color={row.status === 'blocked' ? 'warning' : 'error'}>
                      {t('dash.' + row.status)}
                    </Tag>
                  ),
                },
                {
                  minWidth: 240,
                  className: '[overflow-wrap:anywhere]',
                  key: 'message',
                  title: t('dash.reason'),
                  dataIndex: 'message',
                },
                {
                  minWidth: 180,
                  className: '[overflow-wrap:anywhere]',
                  key: 'created_at',
                  title: t('dash.itemCreatedAt'),
                  render: (_, row) => formatDateTime(row.created_at),
                },
              ]}
              tableProps={{ tableLayout: 'auto' }}
            />
          </Card>
        </Col>
      )}
    </Row>
  )
}
/** 仓库分页只影响展示页，顶部总量保持完整查询范围。 */
export function WarehouseOverview({
  value,
  page,
  onPage,
  go,
}: {
  value: NonNullable<Overview['inventory']>
  page: number
  onPage: (page: number) => void
  go: (path: string, filters: Record<string, string>) => void
}) {
  const { t } = useTranslation()
  return (
    <Card
      size="small"
      title={t('dash.inventory')}
    >
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
        {t('dash.stockTotals', {
          records: value.records,
          onHand: value.on_hand,
          reserved: value.reserved,
          available: value.available,
        })}
      </div>
      <SearchTable
        container="plain"
        header={false}
        options={false}
        rowKey="id"
        dataSource={value.items}
        scroll={{ x: 790 }}
        pagination={{
          current: page,
          pageSize: 5,
          total: value.total,
          showSizeChanger: false,
          onChange: onPage,
        }}
        columns={[
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'name',
            title: t('dash.warehouse'),
            render: (_, row) => (
              <Button
                size="small"
                variant="text"
                color="primary"
                onClick={() => go('/inventory', { warehouse_id: String(row.id) })}
              >
                {row.name}
              </Button>
            ),
          },
          {
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'status',
            title: t('dash.status'),
            render: (_, row) => t(row.status === 'active' ? 'dash.active' : 'dash.inactive'),
          },
          { width: 120, key: 'records', title: t('dash.records'), dataIndex: 'records' },
          { width: 120, key: 'on_hand', title: t('dash.onHand'), dataIndex: 'on_hand' },
          { width: 120, key: 'reserved', title: t('dash.reserved'), dataIndex: 'reserved' },
          { width: 120, key: 'available', title: t('dash.available'), dataIndex: 'available' },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
    </Card>
  )
}
