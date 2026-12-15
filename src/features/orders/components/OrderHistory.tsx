import { useTranslation } from 'react-i18next'
import { Alert, Button, Descriptions, Spin, Tooltip } from 'antd'
import { useEffect, useState } from 'react'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { getDocument, listDocuments, listOrderEvents } from '../api/order-api'
import type { Document, OrderEvent } from '../api/order-api'

/** DocumentModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface DocumentModalProps {
  documentId: number
  kind: 'cancel' | 'ship'
  onClose: () => void
}

/** 单据详情按所属订单鉴权，展示具体商品数量及来源。 */
export function DocumentModal({ documentId, kind, onClose }: DocumentModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [document, setDocument] = useState<Document>()
  const [error, setError] = useState<string>()
  useEffect(() => {
    const controller = new AbortController()
    void getDocument(documentId, kind, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setDocument(value)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('单据加载失败')))
        }
      })
    return () => controller.abort()
  }, [documentId, kind])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={kind === 'ship' ? t('发货单详情') : t('取消单详情')}
      onRequestClose={onClose}
    >
      {error ? (
        <Alert
          type="error"
          title={error}
        />
      ) : !document ? (
        <Spin />
      ) : (
        <>
          <Descriptions
            items={[
              { key: 'no', label: t('单号'), children: document.number },
              { key: 'actor', label: t('操作人 ID'), children: document.operator_id },
              {
                key: 'reason_category',
                label: t('原因分类快照'),
                children: document.reason_label_snapshot,
              },
              {
                key: 'reason',
                label: t('原因 / 备注'),
                children: document.reason || document.remark,
              },
              { key: 'carrier', label: t('承运商'), children: document.carrier_name },
              { key: 'tracking', label: t('运单号'), children: document.tracking_no },
              { key: 'at', label: t('时间'), children: formatDateTime(document.created_at) },
            ]}
          />
          <SearchTable
            container="plain"
            header={false}
            options={false}
            rowKey="reservation_id"
            dataSource={document.items}
            pagination={false}
            columns={[
              {
                minWidth: 200,
                className: 'whitespace-nowrap',
                key: 'sku_code',
                title: 'SKU',
                dataIndex: 'sku_code',
              },
              {
                render: (value: string) => (
                  <Tooltip title={value}>
                    <span className="block max-w-80 truncate">{value || '—'}</span>
                  </Tooltip>
                ),
                minWidth: 220,
                className: 'whitespace-nowrap',
                key: 'sku_name',
                title: t('规格快照'),
                dataIndex: 'sku_name',
              },
              {
                className: 'whitespace-nowrap',
                minWidth: 180,
                key: 'order_item_id',
                title: t('订单明细 ID'),
                dataIndex: 'order_item_id',
              },
              {
                className: 'whitespace-nowrap',
                minWidth: 180,
                key: 'reservation_id',
                title: t('预留 ID'),
                dataIndex: 'reservation_id',
              },
              {
                className: 'whitespace-nowrap',
                minWidth: 140,
                key: 'quantity',
                title: t('本次数量'),
                dataIndex: 'quantity',
              },
            ]}
            scroll={{ x: 'max-content' }}
            tableProps={{
              tableLayout: 'auto',
              onHeaderRow: () => ({ className: 'whitespace-nowrap' }),
            }}
          />
        </>
      )}
    </BaseDrawer>
  )
}
/** 每种单据历史独立分页，避免详情只展示最近二十条却无法继续查看。 */
export function DocumentHistory({ orderId, kind }: { orderId: number; kind: 'cancel' | 'ship' }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Document[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState<number>()
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listDocuments(orderId, kind, query.page, query.pageSize, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setRows(value.items)
          setTotal(value.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('履约记录加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [orderId, kind, query, revision])
  return (
    <>
      <SearchTable<Document, object>
        container="plain"
        rowKey="id"
        dataSource={rows}
        loading={loading}

        error={error}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ page, pageSize }),
        }}

        onRefresh={() => setRevision((value) => value + 1)}
        columns={[
          {
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'column-0',
            title: t('单号'),
            render: (_, row) => (
              <Button
                size="small"
                variant="text"
                color="primary"
                onClick={() => setSelected(row.id)}
              >
                {row.number}
              </Button>
            ),
          },
          {
            className: 'whitespace-nowrap',
            minWidth: 180,
            key: 'operator_id',
            title: t('操作人 ID'),
            dataIndex: 'operator_id',
          },
          {
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'column-2',
            title: t('原因 / 备注'),
            render: (_, row) => (
              <Tooltip title={row.reason || row.remark}>
                <span className="block max-w-80 truncate">{row.reason || row.remark || '—'}</span>
              </Tooltip>
            ),
          },
          {
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-80 truncate">{value || '—'}</span>
              </Tooltip>
            ),
            minWidth: 160,
            className: 'whitespace-nowrap',
            key: 'carrier_name',
            title: t('承运商'),
            dataIndex: 'carrier_name',
          },
          {
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'tracking_no',
            title: t('运单号'),
            dataIndex: 'tracking_no',
          },
          {
            minWidth: 200,
            className: 'whitespace-nowrap',
            key: 'column-5',
            title: t('时间'),
            render: (_, row) => formatDateTime(row.created_at),
          },
        ]}
        scroll={{ x: 'max-content' }}
        tableProps={{
          tableLayout: 'auto',
          onHeaderRow: () => ({ className: 'whitespace-nowrap' }),
        }}
      />
      {selected && (
        <DocumentModal
          documentId={selected}
          kind={kind}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  )
}
/** 时间线分页串联请求和业务单据，系统身份直接显示系统执行标识。 */
export function EventHistory({ orderId }: { orderId: number }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<OrderEvent[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  // 关联单据详情复用统一入口，仍由服务端校验所属订单权限。
  const [selected, setSelected] = useState<{ id: number; kind: 'ship' | 'cancel' }>()
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listOrderEvents(orderId, query.page, query.pageSize, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setRows(value.items)
          setTotal(value.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('操作记录加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [orderId, query, revision])
  return (
    <>
      <SearchTable<OrderEvent, object>
        container="plain"
        rowKey="id"
        dataSource={rows}
        loading={loading}

        error={error}
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ page, pageSize }),
        }}

        onRefresh={() => setRevision((value) => value + 1)}
        columns={[
          {
            minWidth: 200,
            className: 'whitespace-nowrap',
            key: 'actions',
            title: t('操作'),
            render: (_, row) =>
              ({ created: t('创建并预留'), cancelled: t('取消并释放'), shipped: t('发货并出库') })[
                row.type
              ] ?? row.type,
          },
          {
            minWidth: 180,
            className: 'whitespace-nowrap',
            key: 'actor_key',
            title: t('执行身份'),
            dataIndex: 'actor_key',
          },
          {
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-80 truncate">{value || '—'}</span>
              </Tooltip>
            ),
            className: 'whitespace-nowrap',
            minWidth: 300,
            key: 'request_id',
            title: t('请求标识'),
            dataIndex: 'request_id',
          },
          {
            minWidth: 160,
            className: 'whitespace-nowrap',
            key: 'column-3',
            title: t('关联单据'),
            render: (_, row) =>
              row.shipment_id ? (
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setSelected({ id: row.shipment_id!, kind: 'ship' })}
                >
                  {t('发货单')} {row.shipment_id}
                </Button>
              ) : row.cancellation_id ? (
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setSelected({ id: row.cancellation_id!, kind: 'cancel' })}
                >
                  {t('取消单')} {row.cancellation_id}
                </Button>
              ) : (
                t('订单创建')
              ),
          },
          {
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-80 truncate">{value || '—'}</span>
              </Tooltip>
            ),
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'reason_label_snapshot',
            title: t('原因分类快照'),
            dataIndex: 'reason_label_snapshot',
          },
          {
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-80 truncate">{value || '—'}</span>
              </Tooltip>
            ),
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'reason',
            title: t('原因'),
            dataIndex: 'reason',
          },
          {
            minWidth: 200,
            className: 'whitespace-nowrap',
            key: 'column-6',
            title: t('时间'),
            render: (_, row) => formatDateTime(row.created_at),
          },
        ]}
        scroll={{ x: 'max-content' }}
        tableProps={{
          tableLayout: 'auto',
          onHeaderRow: () => ({ className: 'whitespace-nowrap' }),
        }}
      />
      {selected && (
        <DocumentModal
          documentId={selected.id}
          kind={selected.kind}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  )
}
