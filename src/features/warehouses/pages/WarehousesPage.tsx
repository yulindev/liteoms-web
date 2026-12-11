import { PagePopconfirm as Popconfirm } from '../../../shared/ui/PagePopconfirm'
import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button, Input, Space, Tag } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { listWarehouses, saveWarehouse, setDefaultWarehouse, setWarehouseStatus } from '../api/warehouse-api'
import type { Warehouse, WarehouseInput } from '../api/warehouse-api'

/** 仓库页面保留请求与状态管理，公共组件只接收配置和回调。 */
export function WarehousesPage({ canEdit }: { canEdit: boolean }) {
  // 查询、编辑、错误和写入互斥状态。
  const [query, setQuery] = useState({ page: 1, pageSize: 20 })
  const [revision, setRevision] = useState(0)
  const [rows, setRows] = useState<Warehouse[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [editing, setEditing] = useState<Warehouse | null>()
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(undefined)
    void listWarehouses(query.page, query.pageSize, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '仓库加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  /** 写请求串行执行；保存成功后重新查询。 */
  async function mutate(action: () => Promise<void>, close = false) {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(undefined)
    try { await action(); if (close) setEditing(undefined); setRevision((value) => value + 1) } catch (failure) { setError(getRequestError(failure, '保存失败，请重试')) } finally { lock.current = false; setBusy(false) }
  }
  return <>
    <SearchTable<Warehouse, object> rowKey="id" dataSource={rows} total={total} loading={loading} {...query} error={error}
      onPageChange={(page, pageSize) => setQuery({ page, pageSize })} onRefresh={() => setRevision((value) => value + 1)}
      toolbar={canEdit && <Button type="primary" onClick={() => setEditing(null)}>新增仓库</Button>}
      columns={[
        { title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' },
        { title: '状态', render: (_, row) => <Space wrap size={12}><Tag>{row.status === 'active' ? '启用' : '停用'}</Tag>{row.is_default && <Tag color="blue">默认仓库</Tag>}</Space> },
        { title: '操作', render: (_, row) => canEdit && <>
          <Button size="small" variant="text" color="primary" disabled={busy} onClick={() => setEditing(row)}>编辑</Button>
          <Popconfirm disabled={busy || loading || row.is_default} okButtonProps={{ danger: row.status === 'active', loading: busy, disabled: busy || loading || row.is_default }} cancelButtonProps={{ disabled: busy }} description={`仓库：${row.name}`} title={row.status === 'active' ? '停用后禁止新业务，已有订单仍可处理，确认停用？' : '确认启用仓库？'} onConfirm={() => mutate(() => setWarehouseStatus(row))}><Button size="small" variant="text" color={row.status === 'active' ? 'danger' : 'primary'} loading={busy} disabled={busy || loading || row.is_default}>{row.status === 'active' ? '停用' : '启用'}</Button></Popconfirm>
          {!row.is_default && row.status === 'active' && <Popconfirm disabled={busy || loading} description={`后续默认使用「${row.name}」，已有订单仓库不变。`} okButtonProps={{ loading: busy, disabled: busy || loading }} cancelButtonProps={{ disabled: busy }} title="确认设为默认仓库？" onConfirm={() => mutate(() => setDefaultWarehouse(row.id))}><Button size="small" variant="text" color="primary" loading={busy} disabled={busy || loading}>设为默认</Button></Popconfirm>}
        </> },
      ]} />
    {editing !== undefined && <Modal open title={editing ? '编辑仓库' : '新增仓库'} footer={null} onCancel={() => { if (!busy) setEditing(undefined) }}>
      {error && <Alert type="error" title={error} />}
      <SchemaForm<WarehouseInput> disabled={busy} initialValues={editing ?? { code: '', name: '' }} onFinish={(values) => void mutate(() => saveWarehouse(values, editing?.id), true)} columns={[
        { key: 'code', label: '仓库编码', element: <Input disabled={!!editing} />, rules: [{ required: true, whitespace: true, max: 64 }] },
        { key: 'name', label: '仓库名称', element: <Input />, rules: [{ required: true, whitespace: true, max: 200 }] },
      ]} />
    </Modal>}
  </>
}
