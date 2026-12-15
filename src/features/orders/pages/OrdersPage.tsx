import { encodeQuery } from '../../../shared/utils/query-search'
import { WarehouseSelect } from '../../warehouses/components/WarehouseSelect'
import { useAccess } from '../../../shared/access/access'
import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import {
  Alert,
  Button,
  Form,
  DatePicker,
  Input,
  InputNumber,
  Select,
  Tag,
  Tooltip,
  Typography,
} from 'antd'
import { useEffect, useRef, useState } from 'react'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { useDurableMutation } from '../../../shared/hooks/use-durable-mutation'
import { formatMoney } from '../../../shared/utils/money'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { storeOptions } from '../../channels/api/channel-api'
import type { Store } from '../../channels/api/channel-api'
import { listOrders, parsePendingOrder, writeOrder } from '../api/order-api'
import type { Order, OrderQuery, OrderWrite, MutationResult, Outcome } from '../api/order-api'
import { CreateOrderModal } from '../components/CreateOrderModal'
import { FulfillmentModal } from '../components/FulfillmentModal'
import { OrderDetailModal } from '../components/OrderDetailModal'

/** 结果与生命周期分开显示，混合完成保留真实业务含义。 */
const OUTCOMES: Record<Outcome, string> = {
  open: '处理中',
  fulfilled: '全部发货',
  cancelled: '全部取消',
  mixed: '混合完成',
}
/** 查询由页面持有；公共表格与持久化操作只接收配置和回调。 */
export function OrdersPage({
  canReadAll,
  username,
  search = '',
  onQueryChange,
}: {
  canReadAll: boolean
  username: string
  search?: string
  onQueryChange?: (search: string) => void
}) {
  const { can } = useAccess()
  const [searchForm] = Form.useForm<Omit<OrderQuery, 'page' | 'pageSize'>>()
  const appliedSearch = useRef<string | undefined>(undefined)
  const canShip = can('order:ship')
  const canCreate = can('order:create')
  const canLookupStores = can('channel:read')
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 页面筛选、快照弹框和刷新序号互相独立。
  const [query, setQuery] = useState<OrderQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(false)
  const [queryError, setQueryError] = useState<string>()
  const [optionsError, setOptionsError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [fulfillment, setFulfillment] = useState<{ orderId: number; kind: 'cancel' | 'ship' }>()
  const [detailId, setDetailId] = useState<number>()
  useEffect(() => {
    if (appliedSearch.current === search) {
      return
    }
    const initial = appliedSearch.current === undefined
    appliedSearch.current = search
    if (initial && !search) {
      return
    }
    const params = new URLSearchParams(search)
    const next: OrderQuery = { page: 1, pageSize: 20 }
    const warehouse = Number(params.get('warehouse_id'))
    if (Number.isSafeInteger(warehouse) && warehouse > 0) {
      next.warehouse_id = warehouse
    }
    const view = params.get('work_view')
    if (view === 'first' || view === 'continue' || view === 'pending') {
      next.work_view = view
    }
    next.order_no = params.get('order_no') ?? undefined
    next.customer_reference = params.get('customer_reference') ?? undefined
    const lifecycle = params.get('lifecycle'),
      source = params.get('source_type')
    if (lifecycle === 'open' || lifecycle === 'closed') {
      next.lifecycle = lifecycle
    }
    if (source === 'manual' || source === 'channel') {
      next.source_type = source
    }
    for (const key of ['store_id', 'created_by'] as const) {
      const value = Number(params.get(key))
      if (Number.isSafeInteger(value) && value > 0) {
        next[key] = value
      }
    }
    const from = params.get('created_from'),
      to = params.get('created_to')
    if (from && to && dayjs(from).isValid() && dayjs(to).isValid()) {
      next.created_range = [dayjs(from), dayjs(to)]
    }
    setQuery(next)
    searchForm.resetFields()
    searchForm.setFieldsValue(next)
    const detail = Number(params.get('detail_id'))
    if (Number.isSafeInteger(detail) && detail > 0) {
      setDetailId(detail)
    }
  }, [search, searchForm])
  /** 手动查询同步导航条件；记录来源避免自身 URL 更新再次覆盖筛选和草稿。 */
  function searchOrders(values: Omit<OrderQuery, 'page' | 'pageSize'>) {
    setQuery({ ...values, page: 1, pageSize: query.pageSize })
    if (onQueryChange) {
      const next = encodeQuery({
        warehouse_id: values.warehouse_id,
        work_view: values.work_view,
        order_no: values.order_no,
        lifecycle: values.lifecycle,
        source_type: values.source_type,
        store_id: values.store_id,
        created_by: values.created_by,
        customer_reference: values.customer_reference,
        created_from: values.created_range?.[0].toISOString(),
        created_to: values.created_range?.[1].toISOString(),
      })
      appliedSearch.current = next
      onQueryChange(next)
    }
  }
  const mutation = useDurableMutation<OrderWrite, MutationResult>({
    storageKey: `liteoms.orders.fulfillment.v1:${username}`,
    parse: parsePendingOrder,
    execute: writeOrder,
    onSuccess: (result) => {
      setFeedback(
        t('订单 {{value0}}：{{value1}}', {
          value0: result.order.order_no,
          value1: t(OUTCOMES[result.order.outcome]),
        }),
      )
      setRevision((value) => value + 1)
    },
  })
  const [warehouseError, setWarehouseError] = useState<string>()
  useEffect(() => {
    if (!canCreate) {
      return
    }
    const controller = new AbortController()
    setWarehouseError(undefined)
    void warehouseOptions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setWarehouses(items)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setWarehouseError(getRequestError(error, t('筛选选项加载失败，请刷新页面')))
        }
      })
    return () => controller.abort()
  }, [canCreate])
  useEffect(() => {
    if (!canLookupStores) {
      return
    }
    const controller = new AbortController()
    void storeOptions(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setStores(items)
          setOptionsError(undefined)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setOptionsError(getRequestError(error, t('筛选选项加载失败，请刷新页面')))
        }
      })
    return () => controller.abort()
  }, [canLookupStores])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setQueryError(undefined)
    void listOrders(query, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setQueryError(getRequestError(failure, t('订单加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [query, revision])
  return (
    <>
      {!canReadAll && (
        <Alert
          type="info"
          title={t('可以创建订单、查询和取消自己的订单；发货由管理员处理。')}
        />
      )}
      {feedback && (
        <Alert
          type="success"
          title={feedback}
        />
      )}
      {mutation.error && (
        <Alert
          type="error"
          title={mutation.error}
        />
      )}
      {mutation.pending && (
        <Alert
          type="warning"
          title={t('有一笔订单操作结果待确认')}
          description={t('已保存原请求；请确认原操作结果后再进行其他操作。')}
          action={
            <Button
              aria-label={t('确认原操作结果')}
              loading={mutation.busy}
              onClick={() => {
                if (mutation.pending) {
                  void mutation.submit(mutation.pending)
                }
              }}
            >
              {t('确认原操作结果')}
            </Button>
          }
        />
      )}
      <SearchTable<Order, Omit<OrderQuery, 'page' | 'pageSize'>>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        options={{ columnSettings: true }}
        tableKey="OrdersPage-0"
        rowKey="id"
        dataSource={rows}

        loading={loading}

        error={queryError ?? optionsError ?? warehouseError}
        scroll={{ x: 'max-content' }}

        onRefresh={() => setRevision((value) => value + 1)}
        onSearch={searchOrders}
        header={{
          actions: (
            <PermissionGate permission="order:create">
              <Button
                type="primary"
                disabled={mutation.busy || !!mutation.pending || !!optionsError}
                onClick={() => {
                  mutation.setError(undefined)
                  setCreating(true)
                }}
              >
                {t('创建订单')}
              </Button>
            </PermissionGate>
          ),
        }}
        searchProps={{ form: searchForm }}
        searchColumns={[
          {
            key: 'work_view',
            label: t('dash.orderWork'),
            element: (
              <Select
                allowClear
                options={['first', 'continue', 'pending'].map((value) => ({
                  value,
                  label: t('dash.' + value),
                }))}
              />
            ),
          },
          {
            key: 'order_no',
            label: t('订单号'),
            element: <Input allowClear />,
            rules: [{ max: 64 }],
          },
          {
            key: 'customer_reference',
            label: t('客户参考信息'),
            element: <Input allowClear />,
            rules: [{ max: 200 }],
          },
          {
            key: 'lifecycle',
            label: t('生命周期'),
            element: (
              <Select
                allowClear
                className="w-full min-w-0"
                options={[
                  { value: 'open', label: t('处理中') },
                  { value: 'closed', label: t('已完成') },
                ]}
              />
            ),
          },
          {
            key: 'source_type',
            label: t('来源'),
            element: (
              <Select
                allowClear
                className="w-full min-w-0"
                options={[
                  { value: 'manual', label: t('手工') },
                  { value: 'channel', label: t('渠道') },
                ]}
              />
            ),
          },
          {
            key: 'created_range',
            label: t('创建时间区间（截止不含）'),
            element: (
              <DatePicker.RangePicker
                showTime
                format="YYYY-MM-DD HH:mm:ss"
                placeholder={[t('开始时间'), t('截止时间')]}
                className="w-full min-w-0"
              />
            ),
            rules: [
              {
                validator: async (_, range: OrderQuery['created_range']) => {
                  if (range && !range[0].isBefore(range[1])) {
                    throw new Error(t('截止时间必须晚于开始时间'))
                  }
                },
              },
            ],
          },

          {
            key: 'warehouse_id',
            label: t('仓库'),
            element: <WarehouseSelect />,
          },
          ...(canReadAll
            ? [
                ...(canLookupStores
                  ? [
                      {
                        key: 'store_id' as const,
                        label: t('店铺'),
                        element: (
                          <Select
                            allowClear
                            className="w-full min-w-0"
                            options={stores.map((item) => ({ value: item.id, label: item.name }))}
                          />
                        ),
                      },
                    ]
                  : []),
                {
                  key: 'created_by' as const,
                  label: t('创建人 ID'),
                  element: (
                    <InputNumber
                      className="w-full min-w-0"
                      min={1}
                      precision={0}
                    />
                  ),
                },
              ]
            : []),
        ]}
        columns={[
          {
            minWidth: 260,
            className: 'whitespace-nowrap',
            key: 'order_no',
            title: t('订单号'),
            dataIndex: 'order_no',
            render: (value: string) => (
              <Typography.Text copyable={{ text: value }}>{value}</Typography.Text>
            ),
          },
          {
            minWidth: 130,
            className: 'whitespace-nowrap',
            key: 'column-1',
            title: t('来源'),
            render: (_, row) => (row.source_type === 'manual' ? t('手工') : t('渠道')),
          },
          {
            minWidth: 180,
            className: 'whitespace-nowrap',
            key: 'warehouse_name',
            title: t('仓库'),
            dataIndex: 'warehouse_name',
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-64 truncate">{value || '—'}</span>
              </Tooltip>
            ),
          },
          {
            minWidth: 220,
            className: 'whitespace-nowrap',
            key: 'customer_reference',
            title: t('客户参考信息'),
            dataIndex: 'customer_reference',
            render: (value: string) => (
              <Tooltip title={value}>
                <span className="block max-w-64 truncate">{value || '—'}</span>
              </Tooltip>
            ),
          },
          {
            minWidth: 140,
            className: 'whitespace-nowrap',
            key: 'column-4',
            title: t('总额（元）'),
            render: (_, row) => formatMoney(row.total_amount),
          },
          {
            minWidth: 320,
            className: 'whitespace-nowrap',
            key: 'column-5',
            title: t('订购 / 待处理 / 出库 / 取消'),
            render: (_, row) =>
              `${row.ordered_quantity} / ${row.remaining_quantity} / ${row.shipped_quantity} / ${row.cancelled_quantity}`,
          },
          {
            minWidth: 140,
            className: 'whitespace-nowrap',
            key: 'column-6',
            title: t('结果'),
            render: (_, row) => <Tag>{t(OUTCOMES[row.outcome])}</Tag>,
          },
          {
            minWidth: 200,
            className: 'whitespace-nowrap',
            key: 'column-7',
            title: t('创建时间'),
            render: (_, row) => formatDateTime(row.created_at),
          },
          {
            key: 'actions',
            fixed: 'right' as const,
            width: canReadAll ? 232 : 160,
            className: 'whitespace-nowrap',
            title: t('操作'),
            render: (_, row) => (
              <>
                <Button
                  variant="text"
                  color="primary"
                  size="small"
                  onClick={() => setDetailId(row.id)}
                >
                  {t('详情')}
                </Button>
                {row.lifecycle === 'open' && (
                  <>
                    <PermissionGate permission="order:cancel">
                      <Button
                        size="small"
                        variant="text"
                        color="danger"
                        disabled={mutation.busy || !!mutation.pending}
                        onClick={() => {
                          mutation.setError(undefined)
                          setFulfillment({ orderId: row.id, kind: 'cancel' })
                        }}
                      >
                        {t('部分取消')}
                      </Button>
                    </PermissionGate>
                    {canShip && (
                      <PermissionGate permission="order:ship">
                        <Button
                          size="small"
                          variant="text"
                          color="primary"
                          disabled={mutation.busy || !!mutation.pending}
                          onClick={() => {
                            mutation.setError(undefined)
                            setFulfillment({ orderId: row.id, kind: 'ship' })
                          }}
                        >
                          {t('分批发货')}
                        </Button>
                      </PermissionGate>
                    )}
                  </>
                )}
              </>
            ),
          },
        ]}
        tableProps={{
          tableLayout: 'auto',
          onHeaderRow: () => ({ className: 'whitespace-nowrap' }),
        }}
      />
      {creating && (
        <CreateOrderModal
          warehouses={warehouses}
          busy={mutation.busy}
          error={mutation.error}
          onClose={() => setCreating(false)}
          onSubmit={mutation.submit}
        />
      )}
      {fulfillment && (
        <FulfillmentModal
          {...fulfillment}
          busy={mutation.busy}
          error={mutation.error}
          onClose={() => setFulfillment(undefined)}
          onSubmit={mutation.submit}
        />
      )}
      {detailId && (
        <OrderDetailModal
          orderId={detailId}
          onClose={() => setDetailId(undefined)}
        />
      )}
    </>
  )
}
