import { Alert, Button, Card, Drawer, Empty, Input, Modal, Result, Select, Spin, Tag, Typography } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { PagePopconfirm } from '../../../shared/ui/PagePopconfirm'
import { useDurableMutation } from '../../../shared/hooks/use-durable-mutation'
import { usePageActive } from '../../../shared/hooks/page-lifecycle'
import { getRequestError } from '../../../shared/api/http-client'
import { useDictionaryStore } from '../../../shared/dictionaries/use-dictionary'
import { getDictionary, listDictionaries, parseDictionaryWrite, writeDictionary } from '../api/dictionary-api'
import type { DictionaryQuery, DictionaryRecord, DictionaryWrite, DictionaryResult } from '../api/dictionary-api'
import { DictionaryTypePanel } from '../components/DictionaryTypePanel'
import { DictionaryEditorModal } from '../components/DictionaryEditorModal'
import type { EditorTarget } from '../components/DictionaryEditorModal'

/** URL 只保存类型 ID，搜索与分页保持在 Activity 页面内存中。 */
function parseType(value: string | null): number | undefined { if (!value || !/^[1-9][0-9]*$/.test(value)) return; const id = Number(value); return Number.isSafeInteger(id) ? id : undefined }
/** 页面持有左右查询、选中及编辑状态，管理数据不从可用快照反推。 */
export function DictionaryPage({ username }: { username: string }) {
  const [params, setParams] = useSearchParams()
  const rawType = params.get('type_id')
  const [selected, setSelected] = useState<number | undefined>(() => parseType(rawType))
  const selectedRef = useRef(selected); selectedRef.current = selected
  const [invalidRoute, setInvalidRoute] = useState(!!rawType && !parseType(rawType))
  const [leftQuery, setLeftQuery] = useState<DictionaryQuery>({ page: 1, pageSize: 20 })
  const [rightQuery, setRightQuery] = useState<DictionaryQuery>({ page: 1, pageSize: 20 })
  const [types, setTypes] = useState<DictionaryRecord[]>([])
  const [typeTotal, setTypeTotal] = useState(0)
  const [leftLoading, setLeftLoading] = useState(true)
  const [leftError, setLeftError] = useState<string>()
  const [detail, setDetail] = useState<DictionaryRecord>()
  const [rows, setRows] = useState<DictionaryRecord[]>([])
  const [total, setTotal] = useState(0)
  const [rightLoading, setRightLoading] = useState(false)
  const [rightError, setRightError] = useState<string>()
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<EditorTarget>()
  const [drawer, setDrawer] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [syncError, setSyncError] = useState<string>()
  const [navigationError, setNavigationError] = useState<string>()
  const navigationPending = useRef(false)
  const visibleType = useRef(selected)
  const active = usePageActive()
  const store = useDictionaryStore()
  const [confirmation, confirmationContext] = Modal.useModal()
  /** 地址提交前先更新 ref，使自己的查询参数变化不再触发一次确认。 */
  function commitSelection(id: number | undefined, replace = false) {
    selectedRef.current = id; setSelected(id); setDetail(undefined); setRows([]); setTotal(0); setRightError(undefined); setRightQuery({ page: 1, pageSize: 20 }); setInvalidRoute(false); setEditor(undefined); setDrawer(false)
    setParams(id ? { type_id: String(id) } : {}, { replace })
  }
  /** 同步失败与保存失败分开反馈，缓存写入失败不会导致重复提交管理操作。 */
  async function syncSnapshot() { setSyncError(undefined); try { await store?.refresh(true) } catch { setSyncError('修改已保存，可用字典同步失败，请重试同步。') } }
  const mutation = useDurableMutation<DictionaryWrite, DictionaryResult>({ storageKey: 'liteoms.dictionaries.requests.v1:' + username, parse: parseDictionaryWrite, execute: writeDictionary, onSuccess: (value) => {
    setNotice('字典修改已保存；若当前筛选不匹配，新记录可能不在列表中显示。'); setRevision((n) => n + 1)
    if (value.type) { if (selectedRef.current !== value.type.id) commitSelection(value.type.id); else setDetail(value.type) }
    if (value.item?.type_id && selectedRef.current !== value.item.type_id) commitSelection(value.item.type_id)
    else if (value.item && editor?.kind === 'item' && !editor.id) setRightQuery((query) => ({ ...query, page: 1 }))
    void syncSnapshot()
  } })
  const blocked = mutation.busy || !!mutation.pending
  /** 类型切换，包括浏览器返回，必须经过同一草稿和在途写入保护。 */
  async function selectType(id: number | undefined, replace = false) {
    if (id === selectedRef.current && !invalidRoute) { setDrawer(false); return }
    if (navigationPending.current) return
    if (blocked) { setNavigationError('请先等待提交完成或确认原操作结果，再切换类型。'); return }
    navigationPending.current = true
    try {
      if (document.querySelector('[data-dictionary-editor] [data-page-dirty="true"]') && !await confirmation.confirm({ title: '放弃当前编辑并切换字典类型？', okText: '放弃并切换', cancelText: '保留编辑' })) return
      commitSelection(id, replace); setNavigationError(undefined)
    } finally { navigationPending.current = false }
  }
  useEffect(() => {
    const id = parseType(rawType)
    if (rawType && !id) { setInvalidRoute(true); return }
    setInvalidRoute(false)
    if (id !== selectedRef.current) {
      // 先恢复已接受的地址，确认通过后再提交目标地址，防止返回绕过编辑保护。
      setParams(selectedRef.current ? { type_id: String(selectedRef.current) } : {}, { replace: true })
      void selectType(id ?? types[0]?.id, true)
    }
    // 地址导航只由 URL 变化触发，状态变化不重复执行相同命令。
  }, [rawType])
  useEffect(() => {
    const controller = new AbortController(); setLeftLoading(true); setLeftError(undefined)
    void listDictionaries(leftQuery, controller.signal).then((page) => { if (!controller.signal.aborted) { setTypes(page.items); setTypeTotal(page.total); const last = Math.max(1, Math.ceil(page.total / leftQuery.pageSize)); if (leftQuery.page > last) setLeftQuery({ ...leftQuery, page: last }) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setLeftError(getRequestError(failure, '类型加载失败，请重试。')) }).finally(() => { if (!controller.signal.aborted) setLeftLoading(false) })
    return () => controller.abort()
  }, [leftQuery, revision])
  useEffect(() => { if (!selected && !rawType && !leftLoading && !leftError && types[0] && !invalidRoute && !blocked) commitSelection(types[0].id, true) }, [types, selected, rawType, leftLoading, leftError, invalidRoute, blocked])
  useEffect(() => {
    if (!selected) return
    const controller = new AbortController(); setRightLoading(true); setRightError(undefined)
    if (visibleType.current !== selected) { visibleType.current = selected; setRows([]); setTotal(0); setDetail(undefined) }
    void Promise.all([getDictionary(selected, controller.signal), listDictionaries(rightQuery, controller.signal, selected)]).then(([type, page]) => { if (!controller.signal.aborted) { setDetail(type); setRows(page.items); setTotal(page.total) } }).catch((failure: unknown) => { if (!controller.signal.aborted) setRightError(getRequestError(failure, '类型不存在、无权访问或读取失败，请重试或返回可用类型。')) }).finally(() => { if (!controller.signal.aborted) setRightLoading(false) })
    return () => controller.abort()
  }, [selected, rightQuery, revision])
  /** 写入均包含原记录版本，停用类型不会改写子项自身状态。 */
  function statusAction(record: DictionaryRecord, kind: 'type' | 'item') {
    const disabling = record.status === 'active'
    return <PagePopconfirm title={disabling ? '确认停用「' + (record.name ?? record.label) + '」？' : '确认启用「' + (record.name ?? record.label) + '」？'} description={kind === 'type' ? (disabling ? '新业务不能使用该类型，历史记录不受影响。' : '只恢复自身启用的选项，不会启用已停用的子项。') : '仅影响新业务选择，不改写历史单据。'} disabled={blocked} okButtonProps={{ danger: disabling, loading: mutation.busy, disabled: blocked }} cancelButtonProps={{ disabled: mutation.busy }} onConfirm={async () => { await mutation.submit({ kind, id: record.id, typeId: kind === 'item' ? selected : undefined, statusOnly: true, body: { request_id: crypto.randomUUID(), status: disabling ? 'inactive' : 'active', expected_version: record.version } }) }}><Button variant="text" size="small" color={disabling ? 'danger' : 'primary'} disabled={blocked || !record.capabilities.can_change_status}>{disabling ? '停用' : '启用'}</Button></PagePopconfirm>
  }
  const panel = <DictionaryTypePanel rows={types} total={typeTotal} query={leftQuery} selected={selected} loading={leftLoading} error={leftError} disabled={blocked} onQuery={setLeftQuery} onSelect={(id) => void selectType(id)} onCreate={() => { mutation.setError(undefined); setDrawer(false); setEditor({ kind: 'type' }) }} onRefresh={() => setRevision((n) => n + 1)} />
  return <div className="flex flex-col gap-4">
    {notice && <Alert type="success" title={notice} />}{navigationError && <Alert type="warning" title={navigationError} />}
    {syncError && <Alert type="warning" title={syncError} action={<Button onClick={() => void syncSnapshot()}>重试同步</Button>} />}
    {!editor && mutation.error && <Alert type="error" title={mutation.error} />}
    {mutation.pending && !mutation.busy && <Alert type="warning" title="有一笔字典操作结果待确认" action={<Button onClick={() => { if (mutation.pending) void mutation.submit(mutation.pending) }}>确认原操作结果</Button>} />}
    <div className="flex flex-wrap gap-3"><Button className="xl:hidden" onClick={() => setDrawer(true)}>选择字典类型</Button><Button onClick={() => void syncSnapshot()}>同步可用字典</Button></div>
    <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="hidden xl:block">{panel}</aside>
      <section className="min-w-0"><div className="flex flex-col gap-4">
        {invalidRoute ? <Result status="warning" title="字典类型标识无效" extra={<Button onClick={() => { setInvalidRoute(false); commitSelection(types[0]?.id, true) }}>返回可用类型</Button>} /> : !selected ? <Empty description={leftLoading ? '正在读取类型' : '请先新建或选择字典类型'} /> : <>
          {rightError && !detail && <Alert type="error" title={rightError} action={<Button onClick={() => { setInvalidRoute(false); commitSelection(types[0]?.id, true); setRevision((n) => n + 1) }}>返回可用类型</Button>} />}
          {!detail && rightLoading && <Spin />}
          {detail && <Card><div className="flex flex-wrap items-start justify-between gap-3"><div><Typography.Text strong>{detail.name}</Typography.Text><p><Typography.Text copyable>{detail.code}</Typography.Text></p><Tag>{detail.source === 'builtin' ? '内置' : '自定义'}</Tag><Tag color={detail.status === 'active' ? 'success' : 'default'}>{detail.status === 'active' ? '启用' : '停用'}</Tag>{detail.description && <p className="mt-3 wrap-anywhere">{detail.description}</p>}</div><div><Button variant="text" size="small" color="primary" disabled={blocked || !detail.capabilities.can_edit} onClick={() => { mutation.setError(undefined); setEditor({ kind: 'type', id: detail.id }) }}>编辑类型</Button>{statusAction(detail, 'type')}</div></div>
            {!types.some((type) => type.id === selected) && !leftLoading && <Alert className="mt-4" type="info" title="当前类型不在当前列表中，右侧仍保持该类型。" />}
            {detail.status === 'inactive' && <Alert className="mt-4" type="warning" title="当前类型已停用，可继续维护选项；选项不会提供给新业务，历史单据不受影响。" />}
          </Card>}
          {detail && <SearchTable<DictionaryRecord, { keyword?: string; status?: string }> key={selected} rowKey="id" dataSource={rows} loading={rightLoading} error={rightError} total={total} page={rightQuery.page} pageSize={rightQuery.pageSize} scroll={{ x: 1000 }} onPageChange={(page, pageSize) => setRightQuery({ ...rightQuery, page, pageSize })} onSearch={(values) => setRightQuery({ ...values, page: 1, pageSize: rightQuery.pageSize })} onReset={() => setRightQuery({ page: 1, pageSize: rightQuery.pageSize })} onRefresh={() => setRevision((n) => n + 1)} toolbar={<Button type="primary" disabled={blocked} onClick={() => { mutation.setError(undefined); setEditor({ kind: 'item', typeId: selected }) }}>新建字典项</Button>} searchColumns={[
            { key: 'keyword', label: '选项名称 / 编码', element: <Input allowClear />, rules: [{ max: 100 }] }, { key: 'status', label: '选项状态', element: <Select allowClear className="w-full min-w-0" options={[{ value: 'active', label: '启用' }, { value: 'inactive', label: '停用' }]} /> },
          ]} columns={[
            { title: '名称', dataIndex: 'label' }, { title: '编码', render: (_, row) => <Typography.Text copyable>{row.code}</Typography.Text> }, { title: '排序', dataIndex: 'sort_order' }, { title: '状态', render: (_, row) => <Tag color={row.status === 'active' ? 'success' : 'default'}>{row.status === 'active' ? '启用' : '停用'}</Tag> }, { title: '说明', dataIndex: 'description', ellipsis: true }, { title: '更新时间', render: (_, row) => new Date(row.updated_at).toLocaleString() },
            { title: '操作', fixed: 'right', width: 128, className: 'whitespace-nowrap', render: (_, row) => <><Button variant="text" size="small" color="primary" disabled={blocked || !row.capabilities.can_edit} onClick={() => { mutation.setError(undefined); setEditor({ kind: 'item', id: row.id, typeId: selected }) }}>编辑</Button>{statusAction(row, 'item')}</> },
          ]} tableProps={{ locale: { emptyText: rightQuery.keyword || rightQuery.status ? '没有符合条件的字典项，请重置查询。' : '暂无字典项，可以新建选项。' } }} />}
        </>}
      </div></section>
    </div>
    <Drawer title="选择字典类型" open={drawer && active} onClose={() => setDrawer(false)} destroyOnHidden getContainer={false}>{panel}</Drawer>
    {editor && <DictionaryEditorModal key={editor.kind + ':' + (editor.id ?? 'new') + ':' + (editor.typeId ?? '')} target={editor} typeName={detail?.name} busy={mutation.busy} error={mutation.error} onClose={() => { if (!mutation.busy) setEditor(undefined) }} onReload={() => mutation.setError(undefined)} onSubmit={mutation.submit} />}
    {confirmationContext}
  </div>
}
