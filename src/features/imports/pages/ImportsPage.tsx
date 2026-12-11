import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Button, Form, Input, Select, Space, Tabs } from 'antd'
import { useEffect, useState } from 'react'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { useDurableMutation } from '../../../shared/hooks/use-durable-mutation'
import { getRequestError } from '../../../shared/api/http-client'
import { storeOptions } from '../../channels/api/channel-api'
import type { Store } from '../../channels/api/channel-api'
import { getImportSample, listImportItems, listJobs, parseImportFile, parsePendingImport, writeImport } from '../api/import-api'
import type { ImportItem, ImportQuery, ImportResult, ImportWrite, Job } from '../api/import-api'
import { ImportItemModal, ITEM_LABELS } from '../components/ImportItemModal'

/** 文件与请求统一限制为 2 MiB，提交正文额外检查请求包装后的体积。 */
const MAX_FILE_BYTES = 2 * 1024 * 1024
/** 导入表单读取本地 JSON，错误保留用户原文，不把上传逻辑放入公共表单。 */
function SubmitImportModal({ stores, busy, error, onClose, onSubmit }: { stores: Store[]; busy: boolean; error?: string; onClose: () => void; onSubmit: (input: ImportWrite) => Promise<boolean> }) {
  const [form] = Form.useForm<{ store_id: number; content: string }>()
  const [filename, setFilename] = useState('manual.json')
  // 文件读取后通过接口赋值，不触发 Form.onValuesChange，需要额外标记草稿。
  const [fileChanged, setFileChanged] = useState(false)
  const [localError, setLocalError] = useState<string>()
  /** File.text 读取失败时保留原草稿，超限文件不进入解析与上传。 */
  async function readFile(file?: File) {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) { setLocalError('JSON 文件不能超过 2 MiB'); return }
    try { const text = await file.text(); parseImportFile(JSON.parse(text)); setFileChanged(true); form.setFieldValue('content', text); setFilename(file.name.slice(0, 200)); setLocalError(undefined) } catch { setLocalError('文件内容必须是合法 JSON，包含 1～100 张订单的 orders 数组') }
  }
  /** 先检查文件结构，明细业务错误交给后端逐项报告。 */
  async function submit(values: { store_id: number; content: string }) {
    try {
      const orders = parseImportFile(JSON.parse(values.content))
      const input: ImportWrite = { kind: 'submit', body: { request_id: crypto.randomUUID(), store_id: values.store_id, filename, orders } }
      if (new Blob([JSON.stringify(input.body)]).size > MAX_FILE_BYTES) { setLocalError('完整提交内容不能超过 2 MiB，请减少订单数量'); return }
      setLocalError(undefined)
      if (await onSubmit(input)) onClose()
    } catch (failure) { setLocalError(failure instanceof Error ? failure.message : 'JSON 解析失败') }
  }
  return <Modal open title="导入模拟渠道订单" width={900} footer={null} closable={!busy} mask={{ closable: !busy }} onCancel={() => { if (!busy) onClose() }}>
    <Alert type="info" title="最多 100 张订单，每单最多 50 行，仅接收 new 状态和 CNY 整数分金额。结构错误整批拒绝，业务错误逐项记录。" />
    {(localError || error) && <Alert type="error" title={localError ?? error} />}
    <p data-page-dirty={fileChanged ? "true" : undefined}><label>读取 JSON 文件 <input aria-label="JSON 文件" type="file" accept=".json,application/json" disabled={busy} onChange={(event) => void readFile(event.target.files?.[0])} /></label></p>
    <SchemaForm<{ store_id: number; content: string }> form={form} disabled={busy} initialValues={{ content: '' }} onFinish={(values) => void submit(values)} columns={[
      { key: 'store_id' as const, label: '导入店铺', element: <Select className="w-full min-w-0" options={stores.filter((store) => store.status === 'active').map((store) => ({ value: store.id, label: `${store.name} · ${store.warehouse_name}` }))} />, rules: [{ required: true }] },
      { key: 'content', label: 'JSON 内容', element: <Input.TextArea rows={16} />, rules: [{ required: true, whitespace: true }] },
    ]} />
  </Modal>
}

/** 任务项列表可用于指定任务和跨任务定位，活跃项每三秒刷新，页面卸载即停止。 */
function ImportItemsTable({ stores, jobId, revision, onSelect }: { stores: Store[]; jobId?: number; revision: number; onSelect: (id: number) => void }) {
  const [query, setQuery] = useState<ImportQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<ImportItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [tick, setTick] = useState(0)
  const active = rows.some((item) => ['pending', 'processing', 'retry_wait'].includes(item.status))
  useEffect(() => { if (!active) return; const timer = window.setInterval(() => setTick((value) => value + 1), 3000); return () => window.clearInterval(timer) }, [active])
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listImportItems({ ...query, job_id: jobId }, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '导入项加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, jobId, revision, tick])
  return <SearchTable<ImportItem, Omit<ImportQuery, 'page' | 'pageSize' | 'job_id'>> rowKey="id" dataSource={rows} total={total} loading={loading} error={error} page={query.page} pageSize={query.pageSize} scroll={{ x: 1250 }} onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setTick((value) => value + 1)} onSearch={(values) => setQuery({ ...values, page: 1, pageSize: query.pageSize })} onReset={() => setQuery({ page: 1, pageSize: query.pageSize })} searchColumns={[
    { key: 'status', label: '执行状态', element: <Select allowClear className="w-full min-w-0" options={Object.entries(ITEM_LABELS).map(([value, label]) => ({ value, label }))} /> },
    ...(!jobId ? [{ key: 'store_id' as const, label: '店铺', element: <Select allowClear className="w-full min-w-0" options={stores.map((store) => ({ value: store.id, label: store.name }))} /> }, { key: 'external_order_no' as const, label: '外部单号（精确）', element: <Input allowClear />, rules: [{ max: 128 }] }] : []),
  ]} columns={[{ title: '项 ID / 任务 ID', render: (_, row) => `${row.id} / ${row.job_id}` }, { title: '店铺', dataIndex: 'store_name' }, { title: '外部单号', dataIndex: 'external_order_no' }, { title: '状态', render: (_, row) => ITEM_LABELS[row.status] }, { title: '轮次 / 尝试', render: (_, row) => `${row.round_number} / ${row.attempt_count}` }, { title: '错误码', render: (_, row) => row.failure.code }, { title: '错误说明', render: (_, row) => row.failure.message }, { title: '内部订单 ID', dataIndex: 'order_id' }, { fixed: 'right' as const, width: 128, className: 'whitespace-nowrap', title: '操作', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => onSelect(row.id)}>详情 / 处理</Button> }]} />
}

/** 导入任务和异常恢复共用同账号的持久化请求，未知结果只能确认原操作。 */
export function ImportsPage({ username }: { username: string }) {
  const [stores, setStores] = useState<Store[]>([])
  const [optionsError, setOptionsError] = useState<string>()
  const [query, setQuery] = useState<ImportQuery>({ page: 1, pageSize: 20 })
  const [rows, setRows] = useState<Job[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [creating, setCreating] = useState(false)
  const [jobId, setJobId] = useState<number>()
  const [itemId, setItemId] = useState<number>()
  const [feedback, setFeedback] = useState<string>()
  const mutation = useDurableMutation<ImportWrite, ImportResult>({ storageKey: `liteoms.imports.v1:${username}`, parse: parsePendingImport, execute: writeImport, onSuccess: (result) => { setFeedback(result.kind === 'submit' ? `导入任务 #${result.id} 已建立，后台将逐项处理。` : `导入项 #${result.item_id} 已进入第 ${result.round_number} 轮。`); setRevision((value) => value + 1) } })
  const active = rows.some((job) => job.pending + job.processing + job.retry_wait > 0)
  useEffect(() => { if (!active) return; const timer = window.setInterval(() => setRevision((value) => value + 1), 3000); return () => window.clearInterval(timer) }, [active])
  useEffect(() => { const controller = new AbortController(); void storeOptions(controller.signal).then((value) => { if (!controller.signal.aborted) { setStores(value); setOptionsError(undefined) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setOptionsError(getRequestError(failure, '店铺加载失败，请刷新页面')) }); return () => controller.abort() }, [])
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(undefined)
    void listJobs(query, controller.signal).then((result) => { if (!controller.signal.aborted) { setRows(result.items); setTotal(result.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setError(getRequestError(failure, '任务加载失败')) }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [query, revision])
  /** 仅下载虚构样例；对象 URL 在下载触发后释放。 */
  async function downloadSample() {
    try { const sample = await getImportSample(); const url = URL.createObjectURL(new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = 'mock-orders.json'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) } catch (failure) { setError(getRequestError(failure, '样例下载失败')) }
  }
  return <>
    {feedback && <Alert type="success" title={feedback} />}
    {mutation.error && <Alert type="error" title={mutation.error} />}
    {mutation.pending && <Alert type="warning" title="有一笔导入操作结果待确认" action={<Button aria-label="确认原操作结果" loading={mutation.busy} onClick={() => { if (mutation.pending) void mutation.submit(mutation.pending) }}>确认原操作结果</Button>} />}
    <Space><Button type="primary" disabled={mutation.busy || !!mutation.pending || !!optionsError} onClick={() => { mutation.setError(undefined); setCreating(true) }}>导入 JSON</Button><Button onClick={() => void downloadSample()}>下载样例</Button></Space>
    <Tabs items={[{ key: 'jobs', label: '导入任务', children: <SearchTable<Job, { store_id?: number }> scroll={{ x: 1200 }} rowKey="id" dataSource={rows} total={total} loading={loading} error={error ?? optionsError} page={query.page} pageSize={query.pageSize} onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })} onRefresh={() => setRevision((value) => value + 1)} onSearch={(values) => setQuery({ ...values, page: 1, pageSize: query.pageSize })} onReset={() => setQuery({ page: 1, pageSize: query.pageSize })} searchColumns={[{ key: 'store_id' as const, label: '店铺', element: <Select allowClear className="w-full min-w-0" options={stores.map((store) => ({ value: store.id, label: store.name }))} /> }]} columns={[{ title: '任务 ID', dataIndex: 'id' }, { title: '店铺', dataIndex: 'store_name' }, { title: '文件名', dataIndex: 'filename' }, { title: '总数 / 成功', render: (_, row) => `${row.total} / ${row.succeeded}` }, { title: '待处理 / 执行 / 自动重试', render: (_, row) => `${row.pending} / ${row.processing} / ${row.retry_wait}` }, { title: '阻塞 / 失败', render: (_, row) => `${row.blocked} / ${row.failed}` }, { title: '提交时间', render: (_, row) => new Date(row.created_at).toLocaleString() }, { fixed: 'right' as const, width: 128, className: 'whitespace-nowrap', title: '操作', render: (_, row) => <Button size="small" variant="text" color="primary" onClick={() => setJobId(row.id)}>查看明细</Button> }]} /> }, { key: 'items', label: '全部导入项 / 异常定位', children: <ImportItemsTable stores={stores} revision={revision} onSelect={setItemId} /> }]} />
    {creating && <SubmitImportModal stores={stores} busy={mutation.busy} error={mutation.error} onClose={() => setCreating(false)} onSubmit={mutation.submit} />}
    {jobId && <Modal open title={`导入任务 #${jobId}`} width={1350} footer={null} onCancel={() => setJobId(undefined)}><ImportItemsTable key={jobId} stores={stores} jobId={jobId} revision={revision} onSelect={setItemId} /></Modal>}
    {itemId && <ImportItemModal key={itemId} itemId={itemId} busy={mutation.busy || !!mutation.pending} error={mutation.error} onClose={() => setItemId(undefined)} onSubmit={mutation.submit} />}
  </>
}
