import { PageModal as Modal } from '../../../shared/ui/PageModal'

import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listMovements } from '../api/inventory-api'
import type { Movement, Stock } from '../api/inventory-api'

/** 指定 SKU 流水查询，独立管理分页和取消请求。 */
export function MovementsModal({ stock, onClose }: { stock: Stock; onClose: () => void }) {
  // 流水分页和库存列表分开管理，关闭弹窗时取消查询。
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Movement[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(undefined)
    void listMovements(stock.id, query, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setRows(result.items); setTotal(result.total); setLoading(false)
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return setLoading(false); setError(getRequestError(failure, '流水加载失败，请重试。'))
    })
    return () => controller.abort()
  }, [stock.id, query, revision])
  return <Modal open title={`库存流水：${stock.sku_code}`} width={1000} footer={null} onCancel={onClose}>
    <SearchTable<Movement, object> rowKey="id" dataSource={rows} loading={loading} total={total} {...query}
      error={error} onRefresh={() => setRevision((value) => value + 1)}
      onPageChange={(page, pageSize) => setQuery({ page, pageSize })} scroll={{ x: 800 }}
      columns={[
        { title: '类型', render: (_, row) => row.type === 'receipt' ? '补货' : row.type === 'shipment' ? '订单出库' : '盘点调整' },
        { title: '变化', dataIndex: 'quantity_change' },
        { title: '变更前', dataIndex: 'before_on_hand' }, { title: '变更后', dataIndex: 'after_on_hand' },
        { title: '操作人 ID', dataIndex: 'operator_id' }, { title: '原因分类快照', dataIndex: 'reason_label_snapshot' }, { title: '原因', dataIndex: 'reason' },
        { title: '时间', render: (_, row) => new Date(row.created_at).toLocaleString('zh-CN', { hour12: false }) },
      ]} />
  </Modal>
}
