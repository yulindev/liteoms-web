import { useTranslation } from 'react-i18next'
import { Alert, Button } from 'antd'
import { useEffect, useState } from 'react'

import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listReservations } from '../../orders/api/order-api'
import type { Reservation } from '../../orders/api/order-api'
import { OrderDetailModal } from '../../orders/components/OrderDetailModal'
import type { Stock } from '../api/inventory-api'

/** 从库存追溯预留所属订单；操作员只能看到其有权访问的订单。 */
export function ReservationsModal({ stock, onClose }: { stock: Stock; onClose: () => void }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Reservation[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [orderId, setOrderId] = useState<number>()
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listReservations(stock.id, query.page, query.pageSize, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('库存占用加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [stock.id, query, revision])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('{{value0}} · 库存占用追溯', { value0: stock.sku_code })}
      onRequestClose={onClose}
    >
      <Alert
        type="info"
        title={t(
          '记录包含历史已释放和已出库数量。当前预留以剩余数量为准；列表受订单访问权限限制。',
        )}
      />
      <SearchTable<Reservation, object>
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
          { width: 120, key: 'id', title: t('预留 ID'), dataIndex: 'id' },
          {
            minWidth: 220,
            className: '[overflow-wrap:anywhere]',
            key: 'column-1',
            title: t('订单'),
            render: (_, row) => (
              <Button
                size="small"
                variant="text"
                color="primary"
                onClick={() => setOrderId(row.order_id)}
              >
                {row.order_no}
              </Button>
            ),
          },
          { width: 120, key: 'order_item_id', title: t('明细 ID'), dataIndex: 'order_item_id' },
          { width: 120, key: 'quantity', title: t('原始预留'), dataIndex: 'quantity' },
          {
            width: 120,
            key: 'released_quantity',
            title: t('已释放'),
            dataIndex: 'released_quantity',
          },
          {
            width: 120,
            key: 'consumed_quantity',
            title: t('已出库'),
            dataIndex: 'consumed_quantity',
          },
          {
            width: 120,
            key: 'remaining_quantity',
            title: t('剩余预留'),
            dataIndex: 'remaining_quantity',
          },
        ]}
        scroll={{ x: 940 }}
        tableProps={{ tableLayout: 'auto' }}
      />
      {orderId && (
        <OrderDetailModal
          orderId={orderId}
          onClose={() => setOrderId(undefined)}
        />
      )}
    </BaseDrawer>
  )
}
