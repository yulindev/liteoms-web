import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'

import { formatDateTime } from '../../../shared/i18n/format'
import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listMovements } from '../api/inventory-api'
import type { Movement, Stock } from '../api/inventory-api'

/** 指定 SKU 流水查询，独立管理分页和取消请求。 */
export function MovementsModal({ stock, onClose }: { stock: Stock; onClose: () => void }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 流水分页和库存列表分开管理，关闭弹窗时取消查询。
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Movement[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listMovements(stock.id, query, controller.signal)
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
        setError(getRequestError(failure, t('流水加载失败，请重试。')))
      })
    return () => controller.abort()
  }, [stock.id, query, revision])
  return (
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('库存流水：{{value0}}', { value0: stock.sku_code })}
      onRequestClose={onClose}
    >
      <SearchTable<Movement, object>
        container="plain"
        rowKey="id"
        dataSource={rows}
        loading={loading}

        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ page, pageSize }),
        }}
        error={error}
        onRefresh={() => setRevision((value) => value + 1)}

        scroll={{ x: 1280 }}
        columns={[
          {
            minWidth: 140,
            className: '[overflow-wrap:anywhere]',
            key: 'column-0',
            title: t('类型'),
            render: (_, row) =>
              row.type === 'receipt'
                ? t('补货')
                : row.type === 'shipment'
                  ? t('订单出库')
                  : t('盘点调整'),
          },
          { width: 120, key: 'quantity_change', title: t('变化'), dataIndex: 'quantity_change' },
          { width: 120, key: 'before_on_hand', title: t('变更前'), dataIndex: 'before_on_hand' },
          { width: 120, key: 'after_on_hand', title: t('变更后'), dataIndex: 'after_on_hand' },
          { width: 120, key: 'operator_id', title: t('操作人 ID'), dataIndex: 'operator_id' },
          {
            minWidth: 240,
            className: '[overflow-wrap:anywhere]',
            key: 'reason_label_snapshot',
            title: t('原因分类快照'),
            dataIndex: 'reason_label_snapshot',
          },
          {
            minWidth: 240,
            className: '[overflow-wrap:anywhere]',
            key: 'reason',
            title: t('原因'),
            dataIndex: 'reason',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'column-7',
            title: t('时间'),
            render: (_, row) => formatDateTime(row.created_at),
          },
        ]}
        tableProps={{ tableLayout: 'auto' }}
      />
    </BaseDrawer>
  )
}
