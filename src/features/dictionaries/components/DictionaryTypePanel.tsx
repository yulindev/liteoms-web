import { Button, Card, Form, Input, List, Pagination, Select, Tag, Alert } from 'antd'
import { useEffect } from 'react'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import type { DictionaryQuery, DictionaryRecord } from '../api/dictionary-api'
/** 左侧查询与当前选中独立，翻页不会自动改变右侧业务对象。 */
export function DictionaryTypePanel({ rows, total, query, selected, loading, error, disabled, onQuery, onSelect, onCreate, onRefresh }: {
  rows: DictionaryRecord[]; total: number; query: DictionaryQuery; selected?: number; loading: boolean; error?: string; disabled: boolean
  onQuery: (query: DictionaryQuery) => void; onSelect: (id: number) => void; onCreate: () => void; onRefresh: () => void
}) {
  const [form] = Form.useForm<{ keyword?: string; status?: string; source?: string }>()
  // 抽屉与宽屏面板共用已提交条件，切换屏宽后不显示过期筛选。
  useEffect(() => { form.setFieldsValue({ keyword: query.keyword, status: query.status, source: query.source }) }, [form, query])
  return <Card title="字典类型"><div className="flex flex-col gap-4">
    <SchemaForm<{ keyword?: string; status?: string; source?: string }> form={form} trackDraft={false} disabled={disabled} grid={{ column: { span: 24 } }} initialValues={query} onFinish={(values) => onQuery({ ...values, page: 1, pageSize: query.pageSize })} onReset={() => onQuery({ page: 1, pageSize: query.pageSize })} actions={<Form.Item className="mb-0"><div className="flex gap-3"><Button type="primary" htmlType="submit">查询</Button><Button onClick={() => { form.setFieldsValue({ keyword: '', status: undefined, source: undefined }); onQuery({ page: 1, pageSize: query.pageSize }) }}>重置</Button></div></Form.Item>} columns={[
      { key: 'keyword', label: '类型名称 / 编码', element: <Input allowClear />, rules: [{ max: 100 }] },
      { key: 'status', label: '类型状态', element: <Select className="w-full min-w-0" allowClear options={[{ value: 'active', label: '启用' }, { value: 'inactive', label: '停用' }]} /> },
      { key: 'source', label: '类型来源', element: <Select className="w-full min-w-0" allowClear options={[{ value: 'builtin', label: '内置' }, { value: 'custom', label: '自定义' }]} /> },
    ]} />
    <div className="flex flex-wrap gap-3"><Button type="primary" disabled={disabled} onClick={onCreate}>新建类型</Button><Button disabled={loading} onClick={onRefresh}>刷新类型</Button></div>
    {error && <Alert type="error" title={error} />}
    <List loading={loading && rows.length === 0} dataSource={rows} locale={{ emptyText: '暂无匹配类型，请调整查询或新建类型。' }} renderItem={(type) => <List.Item key={type.id}>
      <button type="button" disabled={disabled} aria-pressed={type.id === selected} onClick={() => onSelect(type.id)} className={type.id === selected ? 'w-full cursor-pointer rounded border border-solid border-blue-300 bg-blue-50 p-3 text-left disabled:cursor-not-allowed' : 'w-full cursor-pointer rounded border border-solid border-transparent bg-transparent p-3 text-left hover:bg-gray-50 disabled:cursor-not-allowed'}>
        <span className="block font-medium">{type.id === selected ? '● ' : ''}{type.name}</span><span className="block text-xs wrap-anywhere">{type.code}</span>
        <span className="mt-2 block"><Tag>{type.source === 'builtin' ? '内置' : '自定义'}</Tag><Tag color={type.status === 'active' ? 'success' : 'default'}>{type.status === 'active' ? '启用' : '停用'}</Tag></span>
      </button>
    </List.Item>} />
    <Pagination size="small" current={query.page} pageSize={query.pageSize} total={total} showSizeChanger={false} disabled={disabled} onChange={(page) => onQuery({ ...query, page })} />
  </div></Card>
}
