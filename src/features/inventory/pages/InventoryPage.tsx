import { encodeQuery } from '../../../shared/utils/query-search'
import { WarehouseSelect } from '../../warehouses/components/WarehouseSelect'
import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { AdmitStockModal } from '../components/AdmitStockModal'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listInventory } from '../api/inventory-api'
import type { InventoryQuery, Stock } from '../api/inventory-api'
import { InventoryWriteModal, readPending } from '../components/InventoryWriteModal'
import type { WriteTarget } from '../components/InventoryWriteModal'
import { MovementsModal } from '../components/MovementsModal'
import { ReservationsModal } from '../components/ReservationsModal'

/** 搜索草稿，提交后合并进分页条件。 */
interface Filters {
  name?: string
  sku_code?: string
  warehouse_id?: number
}

/** 库存功能页负责请求和业务状态，公共表格只负责展示与回调。 */
export function InventoryPage({
  canEdit,
  username,
  search = '',
  onQueryChange,
}: {
  canEdit: boolean
  username: string
  search?: string
  onQueryChange?: (search: string) => void
}) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 账号隔离恢复草稿；列表条件、结果、反馈及弹窗状态由本业务页管理。
  const storageKey = `liteoms.inventory.multiwarehouse.pending:${username}`
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [admitting, setAdmitting] = useState(false)
  const [warehouseError, setWarehouseError] = useState<string>()
  useEffect(() => {
    if (!canEdit) {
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
      .catch(() => {
        if (!controller.signal.aborted) {
          setWarehouseError(t('仓库选项加载失败，请刷新页面重试'))
        }
      })
    return () => controller.abort()
  }, [canEdit])
  const [searchForm] = Form.useForm<Filters>()
  const appliedSearch = useRef<string | undefined>(undefined)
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
    const warehouse = Number(params.get('warehouse_id'))
    const filter = {
      name: params.get('name') ?? undefined,
      sku_code: params.get('sku_code') ?? undefined,
      warehouse_id: Number.isSafeInteger(warehouse) && warehouse > 0 ? warehouse : undefined,
    }
    setQuery({ ...filter, page: 1, pageSize: 20 })
    searchForm.resetFields()
    searchForm.setFieldsValue(filter)
  }, [search, searchForm])
  const [query, setQuery] = useState<InventoryQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Stock[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [write, setWrite] = useState<WriteTarget>()
  const [movementStock, setMovementStock] = useState<Stock>()
  // 库存占用通过订单权限过滤后的预留记录追溯。
  const [reservationStock, setReservationStock] = useState<Stock>()
  const [pending, setPending] = useState(() => readPending(storageKey))
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listInventory(query, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }
        setRows(result.items)
        setTotal(result.total)
        setLoading(false)
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) {
          return setLoading(false)
        }
        setError(getRequestError(failure, t('库存加载失败，请重试。')))
      })
    return () => controller.abort()
  }, [query, revision])
  /** 关闭弹窗时检查原操作是否还需要确认，防止用户直接重复补货。 */
  function closeWrite() {
    setWrite(undefined)
    setPending(readPending(storageKey))
  }
  return (
    <>
      {feedback && (
        <Alert
          type="success"
          showIcon
          title={feedback}
        />
      )}
      {pending && (
        <Alert
          type="warning"
          showIcon
          title={t('有一笔库存操作尚未确认')}
          description={t('请先确认原操作结果，再进行新的库存修改。')}
          action={
            canEdit && (
              <Button onClick={() => setWrite({ kind: pending.kind, recovery: pending })}>
                {t('继续确认')}
              </Button>
            )
          }
        />
      )}
      <SearchTable<Stock, Filters>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        options={{ columnSettings: true }}
        tableKey="InventoryPage-0"
        rowKey="id"
        dataSource={rows}
        loading={loading}

        error={error ?? warehouseError}
        header={{
          actions: canEdit && (
            <PermissionGate permission="inventory:admit">
              <Button onClick={() => setAdmitting(true)}>{t('SKU 加入仓库')}</Button>
            </PermissionGate>
          ),
        }}
        scroll={{ x: 1326 }}
        onRefresh={() => setRevision((value) => value + 1)}

        onSearch={(filters) => {
          setQuery({ ...filters, page: 1, pageSize: query.pageSize })
          if (onQueryChange) {
            const next = encodeQuery({ ...filters })
            appliedSearch.current = next
            onQueryChange(next)
          }
        }}
        searchProps={{ form: searchForm }}
        searchColumns={[
          {
            key: 'warehouse_id',
            label: t('仓库'),
            element: <WarehouseSelect />,
          },
          {
            key: 'name',
            label: t('商品名称'),
            element: <Input allowClear />,
            rules: [{ max: 200 }],
          },
          {
            key: 'sku_code',
            label: t('SKU 编号'),
            element: <Input allowClear />,
            rules: [{ max: 64 }],
          },
        ]}
        columns={[
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'warehouse_name',
            title: t('仓库'),
            dataIndex: 'warehouse_name',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_name',
            title: t('规格'),
            dataIndex: 'sku_name',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'product_name',
            title: t('商品名称'),
            dataIndex: 'product_name',
          },
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_code',
            title: t('SKU 编号'),
            dataIndex: 'sku_code',
          },
          { width: 120, key: 'on_hand', title: t('实际库存（件）'), dataIndex: 'on_hand' },
          { width: 120, key: 'reserved', title: t('已预留'), dataIndex: 'reserved' },
          { width: 120, key: 'available', title: t('可用库存'), dataIndex: 'available' },
          {
            key: 'actions',
            fixed: 'right' as const,
            width: canEdit ? 208 : 120,
            className: 'whitespace-nowrap',
            title: t('操作'),
            render: (_, stock) => (
              <>
                <Button
                  variant="text"
                  color="primary"
                  size="small"
                  onClick={() => setMovementStock(stock)}
                >
                  {t('流水')}
                </Button>
                <PermissionGate permission="order:read">
                  <Button
                    variant="text"
                    color="primary"
                    size="small"
                    onClick={() => setReservationStock(stock)}
                  >
                    {t('占用')}
                  </Button>
                </PermissionGate>
                {canEdit && (
                  <>
                    <PermissionGate permission="inventory:receipt">
                      <Button
                        variant="text"
                        color="primary"
                        size="small"
                        disabled={loading || !!pending}
                        onClick={() => setWrite({ kind: 'receipts', stock })}
                      >
                        {t('补货')}
                      </Button>
                    </PermissionGate>
                    <PermissionGate permission="inventory:adjust">
                      <Button
                        variant="text"
                        color="primary"
                        size="small"
                        disabled={loading || !!pending}
                        onClick={() => setWrite({ kind: 'adjustments', stock })}
                      >
                        {t('盘点')}
                      </Button>
                    </PermissionGate>
                  </>
                )}
              </>
            ),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
      {admitting && (
        <AdmitStockModal
          warehouses={warehouses}
          onClose={() => setAdmitting(false)}
          onSuccess={() => {
            setAdmitting(false)
            setRevision((value) => value + 1)
          }}
        />
      )}
      {movementStock && (
        <MovementsModal
          stock={movementStock}
          onClose={() => setMovementStock(undefined)}
        />
      )}
      {reservationStock && (
        <ReservationsModal
          stock={reservationStock}
          onClose={() => setReservationStock(undefined)}
        />
      )}
      {write && (
        <InventoryWriteModal
          target={write}
          storageKey={storageKey}
          onClose={closeWrite}
          onSuccess={(message) => {
            setFeedback(message)
            setWrite(undefined)
            setPending(undefined)
            setRevision((value) => value + 1)
          }}
        />
      )}
    </>
  )
}
