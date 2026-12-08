import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Tag, Typography } from 'antd'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import type { TableColumnsType } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { createProduct, listProducts, setProductStatus, updateProduct } from '../api/product-api'
import type { Product, ProductInput, ProductStatus } from '../api/product-api'

/** 商品状态对应的显示文字。 */
const STATUS_LABELS: Record<ProductStatus, string> = { draft: '草稿', active: '已上架', inactive: '已下架' }

/** 商品查询和管理员维护页面。 */
export function ProductsPage({ canEdit }: { canEdit: boolean }) {
  // 已提交的筛选、分页和刷新版本。
  const [query, setQuery] = useState({ page: 1, pageSize: 20, name: '', status: '' })
  const [revision, setRevision] = useState(0)
  const [form] = Form.useForm<ProductInput>()
  // 商品列表及请求状态。
  const [rows, setRows] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  // 编辑目标为空表示新建，写请求互斥。
  const [editing, setEditing] = useState<Product | null>(null)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string>()
  const pending = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listProducts(query.page, query.pageSize, query.name, query.status, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        setRows(result.items)
        setTotal(result.total)
        setLoading(false)
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return
        setRows([])
        setTotal(0)
        setError(getRequestError(failure, '商品加载失败，请重试。'))
        setLoading(false)
      })
    return () => controller.abort()
  }, [query, revision])

  /** 重新查询当前页。 */
  function reload() { setRevision((value) => value + 1) }

  /** 打开新建或编辑表单。 */
  function openEditor(product: Product | null) {
    setEditing(product)
    setFormError(undefined)
    setOpen(true)
  }

  /** 保存商品；失败保留输入，超时不自动重试。 */
  async function save(values: ProductInput) {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    setFormError(undefined)
    try {
      const input = { ...values, description: values.description ?? '' }
      if (editing) await updateProduct(editing.id, input)
      else await createProduct(input)
      setOpen(false)
      setFeedback(editing ? '商品已保存。' : '商品已创建为草稿。')
      reload()
    } catch (failure) {
      setFormError(failure instanceof HttpError && failure.status === 409
        ? '商品编号或 SKU 编号已存在。'
        : getRequestError(failure, '保存未成功确认，请检查输入或刷新列表确认结果。'))
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  /** 确认后更新上下架状态。 */
  async function changeStatus(product: Product, status: ProductStatus) {
    if (pending.current) return
    pending.current = true
    setSaving(true)
    setError(undefined)
    setFeedback(undefined)
    try {
      await setProductStatus(product.id, status)
      setFeedback('商品状态已更新。')
      reload()
    } catch (failure) {
      setError(getRequestError(failure, '操作未成功确认，请刷新列表检查结果。'))
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  // 表格显示商品、默认规格及管理员操作。
  const columns: TableColumnsType<Product> = [
    { title: '商品编号', dataIndex: 'product_code' },
    { title: '商品名称', dataIndex: 'name' },
    { title: 'SKU 编号', dataIndex: 'sku_code' },
    { title: '价格', render: (_, p) => `¥${Math.floor(p.price / 100)}.${String(p.price % 100).padStart(2, '0')}` },
    { title: '状态', render: (_, p) => <Tag color={p.status === 'active' ? 'success' : 'default'}>{STATUS_LABELS[p.status]}</Tag> },
    { title: '描述', dataIndex: 'description', ellipsis: true },
    ...(canEdit ? [{
      title: '操作',
      render: (_: unknown, p: Product) => <Space>
        <Button size="small" disabled={saving} onClick={() => openEditor(p)}>编辑</Button>
        <Popconfirm title={p.status === 'active' ? '确认下架商品？' : '确认上架商品？'}
          onConfirm={() => changeStatus(p, p.status === 'active' ? 'inactive' : 'active')}>
          <Button size="small" disabled={saving}>{p.status === 'active' ? '下架' : '上架'}</Button>
        </Popconfirm>
      </Space>,
    }] : []),
  ]

  return <>
    <Typography.Title level={2}>商品管理</Typography.Title>
    <SearchTable<Product, { name?: string; status?: string }>
      rowKey="id" columns={columns} dataSource={rows} loading={loading}
      page={query.page} pageSize={query.pageSize} total={total} error={error} scroll={{ x: 900 }}
      notice={feedback && <Alert type="success" showIcon title={feedback} />}
      onRefresh={reload}
      onPageChange={(page, pageSize) => setQuery({ ...query, page, pageSize })}
      onSearch={(values) => setQuery({ ...query, page: 1, name: values.name ?? '', status: values.status ?? '' })}
      onReset={() => setQuery({ ...query, page: 1, name: '', status: '' })}
      searchFormProps={{ name: 'product-filters', className: 'users-filters' }}
      searchColumns={[
        { key: 'name', label: '商品名称', element: <Input allowClear />, rules: [{ max: 200, message: '名称不能超过 200 个字符' }] },
        { key: 'status', label: '状态', element: <Select allowClear placeholder="全部状态" className="users-status-filter"
          options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} /> },
      ]}
      toolbar={canEdit && <Button type="primary" onClick={() => openEditor(null)} disabled={saving}>新建商品</Button>}
    />
    {open && <Modal title={editing ? '编辑商品' : '新建商品'} open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} confirmLoading={saving} closable={!saving} keyboard={!saving} mask={{ closable: !saving }} cancelButtonProps={{ disabled: saving }}>
      {formError && <Alert type="error" showIcon title={formError} />}
      <SchemaForm<ProductInput> form={form} formProps={{ name: 'product-editor', preserve: false, clearOnDestroy: true }}
        initialValues={editing ?? { description: '', price: 0 }} onFinish={save} actions={null} disabled={saving}
        columns={[
          { key: 'product_code', label: '商品编号', element: <Input disabled={!!editing} />, rules: [{ required: true, whitespace: true, max: 64 },
            { validator: async (_, v: string) => { if (v && v.trim() !== v) throw new Error('不能包含首尾空格') } }] },
          { key: 'name', label: '商品名称', element: <Input />, rules: [{ required: true, whitespace: true, max: 200 },
            { validator: async (_, v: string) => { if (v && v.trim() !== v) throw new Error('不能包含首尾空格') } }] },
          { key: 'sku_code', label: '默认 SKU 编号', element: <Input disabled={!!editing} />, rules: [{ required: true, whitespace: true, max: 64 },
            { validator: async (_, v: string) => { if (v && v.trim() !== v) throw new Error('不能包含首尾空格') } }] },
          { key: 'price', label: '销售价格（分）', element: <InputNumber min={0} max={100000000000} precision={0} />,
            rules: [{ required: true, type: 'number', min: 0, max: 100000000000 }, { validator: async (_, v: number) => { if (!Number.isSafeInteger(v)) throw new Error('请输入整数分') } }] },
          { key: 'description', label: '商品描述', element: <Input.TextArea rows={3} />, rules: [{ max: 4000 }] },
        ]} />
    </Modal>}
  </>
}
