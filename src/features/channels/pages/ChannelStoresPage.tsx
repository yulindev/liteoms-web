import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button, Form, Input, Select } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { warehouseOptions } from '../../warehouses/api/warehouse-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'
import { SKUPickerModal } from '../../products/components/SKUPickerModal'
import { listMappings, listStores, saveMapping, saveStore } from '../api/channel-api'
import type { Store, StoreInput, Mapping, MappingInput } from '../api/channel-api'

/** 店铺编辑保留失败输入，并将已读版本用于乐观并发控制。 */
function StoreEditor({ store, warehouses, onClose, onSaved }: { store?: Store; warehouses: Warehouse[]; onClose: () => void; onSaved: () => void }) {
  // 表单、同步提交锁与服务端错误仅属于当前编辑会话。
  const [form] = Form.useForm<StoreInput>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** 更新完整配置；编码在创建后不可修改。 */
  async function submit(values: StoreInput) {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(undefined)
    try { await saveStore({ ...values, expected_version: store?.version }, store?.id); onSaved(); onClose() } catch (failure) { setError(getRequestError(failure, '保存失败，请检查配置；版本变化时请关闭后重新打开')) } finally { lock.current = false; setBusy(false) }
  }
  return <Modal open title={store ? '编辑店铺' : '新建店铺'} footer={null} closable={!busy} mask={{ closable: !busy }} onCancel={() => { if (!busy) onClose() }}>
    {error && <Alert type="error" title={error} />}
    <SchemaForm<StoreInput> form={form} disabled={busy} initialValues={store ?? { code: '', name: '', status: 'active' }} onFinish={(values) => void submit(values)} columns={[
      { key: 'code', label: '店铺编码', element: <Input disabled={!!store} />, rules: [{ required: true, whitespace: true, max: 64, message: '请填写 1～64 字的编码，不能包含首尾空白' }] },
      { key: 'name', label: '店铺名称', element: <Input />, rules: [{ required: true, whitespace: true, max: 200 }] },
      { key: 'warehouse_id', label: '履约仓库', element: <Select className="w-full min-w-0" options={warehouses.map((row) => ({ value: row.id, label: `${row.name}${row.status === 'inactive' ? '（已停用）' : ''}` }))} />, rules: [{ required: true }] },
      { key: 'status', label: '状态', element: <Select className="w-full min-w-0" options={[{ value: 'active', label: '启用' }, { value: 'inactive', label: '停用' }]} />, rules: [{ required: true }] },
    ]} />
  </Modal>
}

/** 外部 SKU 编码不可变，选择内部 SKU 时复用商品模块的分页选择器。 */
function MappingEditor({ storeId, mapping, onClose, onSaved }: { storeId: number; mapping?: Mapping; onClose: () => void; onSaved: () => void }) {
  const [form] = Form.useForm<MappingInput>()
  const [picking, setPicking] = useState(false)
  // 通过选择器赋值不触发表单的用户输入事件，单独登记选择变化。
  const [skuChanged, setSKUChanged] = useState(false)
  const [skuLabel, setSkuLabel] = useState(mapping ? `${mapping.sku_code} / ${mapping.sku_name}` : '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** 保存映射并刷新所在表格；不会重写历史解析。 */
  async function submit(values: MappingInput) {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(undefined)
    try { await saveMapping(storeId, { ...values, expected_version: mapping?.version }, mapping?.id); onSaved(); onClose() } catch (failure) { setError(getRequestError(failure, '映射保存失败，请核对 SKU 和配置版本')) } finally { lock.current = false; setBusy(false) }
  }
  return <Modal open title={mapping ? '编辑 SKU 映射' : '新建 SKU 映射'} footer={null} closable={!busy} onCancel={() => { if (!busy) onClose() }}>
    {error && <Alert type="error" title={error} />}
    <SchemaForm<MappingInput> form={form} disabled={busy} initialValues={mapping ?? { external_sku_code: '' }} onFinish={(values) => void submit(values)} columns={[
      { key: 'external_sku_code', label: '外部 SKU 编码（区分大小写）', element: <Input disabled={!!mapping} />, rules: [{ required: true, whitespace: true, max: 128 }] },
      { key: 'sku_id', label: '内部 SKU ID', element: <Input readOnly addonAfter={<Button disabled={busy} onClick={() => setPicking(true)}>选择 SKU</Button>} />, rules: [{ required: true, message: '请选择内部 SKU' }] },
    ]} />
    <p data-page-dirty={skuChanged ? "true" : undefined}>{skuLabel}</p>
    {picking && <SKUPickerModal onClose={() => setPicking(false)} onSelect={(sku) => { setSKUChanged(true); form.setFieldValue('sku_id', sku.id); setSkuLabel(`${sku.sku_code} / ${sku.name}`); setPicking(false) }} />}
  </Modal>
}

/** 店铺映射列表独立分页，修改映射后历史任务仍按其保存的解析执行。 */
function MappingList({ store, onClose }: { store: Store; onClose: () => void }) {
  const [query, setQuery] = useState({ page: 1, pageSize: 20, keyword: '' })
  const [rows, setRows] = useState<Mapping[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<{ mapping?: Mapping }>()
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listMappings(store.id, query.page, query.pageSize, query.keyword, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '映射加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [store.id, query, revision])
  return <Modal open title={`${store.name} · SKU 映射`} width={1000} footer={null} onCancel={onClose}>
    <Alert type="info" title="配置变更只影响新解析。历史任务需要先预览并明确重新解析，才使用新的映射和仓库。" />
    <SearchTable<Mapping, { keyword?: string }> rowKey="id" dataSource={rows} total={total} loading={loading} error={error} page={query.page} pageSize={query.pageSize} onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...query, keyword: values.keyword ?? '', page: 1 })} onReset={() => setQuery({ ...query, keyword: '', page: 1 })} searchColumns={[{ key: 'keyword', label: '外部 / 内部 SKU', element: <Input allowClear />, rules: [{ max: 128 }] }]} toolbar={<Button type="primary" onClick={() => setEditor({})}>新建映射</Button>} columns={[
      { title: '外部 SKU', dataIndex: 'external_sku_code' }, { title: '内部 SKU', dataIndex: 'sku_code' }, { title: '规格', dataIndex: 'sku_name' }, { title: '版本', dataIndex: 'version' }, { title: '操作', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => setEditor({ mapping: row })}>编辑映射</Button> },
    ]} />
    {editor && <MappingEditor storeId={store.id} mapping={editor.mapping} onClose={() => setEditor(undefined)} onSaved={() => setRevision((value) => value + 1)} />}
  </Modal>
}

/** 渠道配置入口仅管理员可见，服务端逐接口重复鉴权。 */
export function ChannelStoresPage() {
  const [query, setQuery] = useState({ page: 1, pageSize: 20, keyword: '' })
  const [rows, setRows] = useState<Store[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [optionsError, setOptionsError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<{ store?: Store }>()
  const [mappingStore, setMappingStore] = useState<Store>()
  useEffect(() => { const controller = new AbortController(); void warehouseOptions(controller.signal).then((result) => { if (!controller.signal.aborted) setWarehouses(result) }).catch((failure: unknown) => { if (!controller.signal.aborted) setOptionsError(getRequestError(failure, '仓库加载失败，请刷新页面')) }); return () => controller.abort() }, [])
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listStores(query.page, query.pageSize, query.keyword, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '店铺加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  return <>
    <SearchTable<Store, { keyword?: string }> scroll={{ x: 1100 }} rowKey="id" dataSource={rows} total={total} loading={loading} error={error ?? optionsError} page={query.page} pageSize={query.pageSize} onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...query, keyword: values.keyword ?? '', page: 1 })} onReset={() => setQuery({ ...query, keyword: '', page: 1 })} searchColumns={[{ key: 'keyword', label: '编码 / 名称', element: <Input allowClear />, rules: [{ max: 128 }] }]} toolbar={<Button type="primary" disabled={!!optionsError} onClick={() => setEditor({})}>新建店铺</Button>} columns={[
      { title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '渠道', render: () => '模拟渠道' }, { title: '仓库', dataIndex: 'warehouse_name' }, { title: '状态', render: (_, row) => row.status === 'active' ? '启用' : '停用' }, { title: '版本', dataIndex: 'version' }, { fixed: 'right' as const, width: 168, className: 'whitespace-nowrap', title: '操作', render: (_, row) => <><Button size="small" variant="text" color="primary" disabled={!!optionsError} onClick={() => setEditor({ store: row })}>编辑</Button><Button size="small" variant="text" color="primary" onClick={() => setMappingStore(row)}>SKU 映射</Button></> },
    ]} />
    {editor && <StoreEditor store={editor.store} warehouses={warehouses} onClose={() => setEditor(undefined)} onSaved={() => setRevision((value) => value + 1)} />}
    {mappingStore && <MappingList store={mappingStore} onClose={() => { setMappingStore(undefined); setRevision((value) => value + 1) }} />}
  </>
}
