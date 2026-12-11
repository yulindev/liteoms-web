import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Button, Input } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { getRequestError } from '../../../shared/api/http-client'
import { listSKUs } from '../api/sku-api'
import type { SKU } from '../api/sku-api'

/** 全局 SKU 分页选择器，由商品模块公开供入仓和下单复用。 */
export function SKUPickerModal({ onSelect, onClose }: { onSelect: (sku: SKU) => void; onClose: () => void }) {
  // 关键词提交后重置页码，过期查询通过 AbortController 取消。
  const [query, setQuery] = useState({ page: 1, keyword: '' })
  const [rows, setRows] = useState<SKU[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listSKUs(query.page, query.keyword, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, 'SKU 加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  return <Modal open title="选择 SKU" width={900} footer={null} onCancel={onClose}>
    <SearchTable<SKU, { keyword?: string }> rowKey="id" dataSource={rows} total={total} loading={loading} error={error} page={query.page} pageSize={20}
      paginationOptions={{ showSizeChanger: false }} onPageChange={(page) => setQuery({ ...query, page })} onRefresh={() => setRevision((value) => value + 1)}
      onSearch={(values) => setQuery({ page: 1, keyword: values.keyword ?? '' })} onReset={() => setQuery({ page: 1, keyword: '' })}
      searchColumns={[{ key: 'keyword', label: '商品 / SKU', element: <Input allowClear />, rules: [{ max: 200 }] }]}
      columns={[{ title: '商品', dataIndex: 'product_name' }, { title: 'SKU 编码', dataIndex: 'sku_code' }, { title: '规格', dataIndex: 'name' }, { title: '单价（元）', render: (_, row) => (row.price / 100).toFixed(2) }, { title: '操作', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => onSelect(row)}>选择</Button> }]} />
  </Modal>
}
