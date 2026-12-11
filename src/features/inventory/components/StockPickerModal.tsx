import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Button, Input } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listInventory } from '../api/inventory-api'
import type { Stock } from '../api/inventory-api'

/** 在指定仓库分页选择库存；可用量只用于提示，提交时后端再次校验。 */
export function StockPickerModal({ warehouseId, onSelect, onClose }: { warehouseId: number; onSelect: (stock: Stock) => void; onClose: () => void }) {
  // 本弹窗固定仓库，查询参数变化后取消前一次请求。
  const [query, setQuery] = useState({ page: 1, pageSize: 20, name: '', sku_code: '' })
  const [rows, setRows] = useState<Stock[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listInventory({ ...query, warehouse_id: warehouseId }, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '库存加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, warehouseId, revision])
  return <Modal open title="选择本仓 SKU" width={1000} footer={null} onCancel={onClose}>
    <SearchTable<Stock, { name?: string; sku_code?: string }> scroll={{ x: 900 }} rowKey="id" dataSource={rows} total={total} loading={loading} error={error} {...query}
      onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...query, page: 1, name: values.name ?? '', sku_code: values.sku_code ?? '' })} onReset={() => setQuery({ page: 1, pageSize: 20, name: '', sku_code: '' })}
      searchColumns={[{ key: 'name', label: '商品名称', element: <Input allowClear />, rules: [{ max: 200 }] }, { key: 'sku_code', label: 'SKU 编码', element: <Input allowClear />, rules: [{ max: 64 }] }]}
      columns={[{ title: '商品', dataIndex: 'product_name' }, { title: 'SKU', dataIndex: 'sku_code' }, { title: '规格', dataIndex: 'sku_name' }, { title: '可用件数', dataIndex: 'available' }, { title: '当前单价（元）', render: (_, row) => (row.price / 100).toFixed(2) }, { fixed: 'right' as const, width: 88, className: 'whitespace-nowrap', title: '操作', render: (_, row) => <Button size="small" variant="text" color="primary" disabled={row.available <= 0} onClick={() => onSelect(row)}>添加</Button> }]} />
  </Modal>
}
