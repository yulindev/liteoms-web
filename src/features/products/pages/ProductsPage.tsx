import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, Select, Tag } from 'antd'
import type { TableColumnsType } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { PagePopconfirm as Popconfirm } from '../../../shared/ui/page-popconfirm/PagePopconfirm'
import { ProductEditorModal } from '../components/ProductEditorModal'
import { ProductSKUsModal } from '../components/ProductSKUsModal'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { createProduct, listProducts, setProductStatus, updateProduct } from '../api/product-api'
import type { Product, ProductInput, ProductStatus } from '../api/product-api'

/** 商品状态对应的显示文字。 */
const STATUS_LABELS: Record<ProductStatus, string> = {
  draft: '草稿',
  active: '已上架',
  inactive: '已下架',
}

/** 按具体能力展示商品查询及维护操作。 */
export function ProductsPage({ canEdit }: { canEdit: boolean }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 已提交的筛选、分页和刷新版本。
  const [query, setQuery] = useState({ page: 1, pageSize: 20, name: '', status: '' })
  const [revision, setRevision] = useState(0)
  // 商品列表及请求状态。
  const [rows, setRows] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [feedback, setFeedback] = useState<string>()
  // 编辑目标为空表示新建，写请求互斥。
  const [editing, setEditing] = useState<Product | null>(null)
  const [skuProduct, setSKUProduct] = useState<number>()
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
        if (controller.signal.aborted) {
          return
        }
        setRows(result.items)
        setTotal(result.total)
        setLoading(false)
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setError(getRequestError(failure, t('商品加载失败，请重试。')))
        setLoading(false)
      })
    return () => controller.abort()
  }, [query, revision])

  /** 重新查询当前页。 */
  function reload() {
    setRevision((value) => value + 1)
  }

  /** 打开新建或编辑表单。 */
  function openEditor(product: Product | null) {
    setEditing(product)
    setFormError(undefined)
    setOpen(true)
  }

  /** 保存商品；失败保留输入，超时不自动重试。 */
  async function save(values: ProductInput) {
    if (pending.current) {
      return
    }
    pending.current = true
    setSaving(true)
    setFormError(undefined)
    try {
      const input = { ...values, description: values.description ?? '' }
      if (editing) {
        await updateProduct(editing.id, input)
      } else {
        await createProduct(input)
      }
      setOpen(false)
      setFeedback(editing ? t('商品已保存。') : t('商品已创建为草稿。'))
      reload()
    } catch (failure) {
      setFormError(
        failure instanceof HttpError && failure.status === 409
          ? t('商品编号或 SKU 编号已存在。')
          : getRequestError(failure, t('保存未成功确认，请检查输入或刷新列表确认结果。')),
      )
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  /** 确认后更新上下架状态。 */
  async function changeStatus(product: Product, status: ProductStatus) {
    if (pending.current) {
      return
    }
    pending.current = true
    setSaving(true)
    setError(undefined)
    setFeedback(undefined)
    try {
      await setProductStatus(product.id, status)
      setFeedback(t('商品状态已更新。'))
      reload()
    } catch (failure) {
      setError(getRequestError(failure, t('操作未成功确认，请刷新列表检查结果。')))
    } finally {
      pending.current = false
      setSaving(false)
    }
  }

  // 表格显示商品、默认规格及按能力开放的操作。
  const columns: TableColumnsType<Product> = [
    { width: 170, key: 'product_code', title: t('商品编号'), dataIndex: 'product_code' },
    { width: 180, key: 'name', title: t('商品名称'), dataIndex: 'name' },
    { width: 170, key: 'sku_code', title: t('SKU 编号'), dataIndex: 'sku_code' },
    {
      width: 140,
      key: 'column-3',
      title: t('价格'),
      render: (_, p) => `¥${Math.floor(p.price / 100)}.${String(p.price % 100).padStart(2, '0')}`,
    },
    {
      width: 130,
      key: 'column-4',
      title: t('状态'),
      render: (_, p) => (
        <Tag color={p.status === 'active' ? 'success' : 'default'}>
          {t(STATUS_LABELS[p.status])}
        </Tag>
      ),
    },
    { width: 240, key: 'description', title: t('描述'), dataIndex: 'description', ellipsis: true },
    {
      key: 'column-6',
      fixed: 'right' as const,
      width: 104,
      className: 'whitespace-nowrap',
      title: t('规格维护'),
      render: (_: unknown, product: Product) => (
        <Button
          size="small"
          variant="text"
          color="primary"
          onClick={() => setSKUProduct(product.id)}
        >
          {t('查看规格')}
        </Button>
      ),
    },
    ...(canEdit
      ? [
          {
            fixed: 'right' as const,
            width: 120,
            className: 'whitespace-nowrap',
            title: t('操作'),
            render: (_: unknown, p: Product) => (
              <>
                <PermissionGate permission="product:update">
                  <Button
                    variant="text"
                    color="primary"
                    size="small"
                    disabled={saving}
                    onClick={() => openEditor(p)}
                  >
                    {t('编辑')}
                  </Button>
                </PermissionGate>
                <PermissionGate permission="product:status">
                  <Popconfirm
                    title={p.status === 'active' ? t('确认下架商品？') : t('确认上架商品？')}
                    description={
                      p.status === 'active'
                        ? t('下架「{{value0}}」后禁止新销售，已有订单仍按业务规则处理。', {
                            value0: p.name,
                          })
                        : t('确认允许销售「{{value0}}」？', { value0: p.name })
                    }
                    disabled={saving || loading}
                    okButtonProps={{
                      danger: p.status === 'active',
                      loading: saving,
                      disabled: saving || loading,
                    }}
                    cancelButtonProps={{ disabled: saving }}
                    onConfirm={() => changeStatus(p, p.status === 'active' ? 'inactive' : 'active')}
                  >
                    <Button
                      variant="text"
                      color={p.status === 'active' ? 'danger' : 'primary'}
                      size="small"
                      loading={saving}
                      disabled={saving || loading}
                    >
                      {p.status === 'active' ? t('下架') : t('上架')}
                    </Button>
                  </Popconfirm>
                </PermissionGate>
              </>
            ),
          },
        ]
      : []),
  ]

  return (
    <>
      {skuProduct && (
        <ProductSKUsModal
          productId={skuProduct}
          canEdit={canEdit}
          onClose={() => {
            setSKUProduct(undefined)
            reload()
          }}
        />
      )}
      <SearchTable<Product, { name?: string; status?: string }>
        pagination={{
          current: query.page,
          pageSize: query.pageSize,
          total: total,
          onChange: (page, pageSize) => setQuery({ ...query, page, pageSize }),
        }}
        options={{ columnSettings: true }}
        tableKey="ProductsPage-0"
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}

        error={error}
        scroll={{ x: 1254 }}
        notice={
          feedback && (
            <Alert
              type="success"
              showIcon
              title={feedback}
            />
          )
        }
        onRefresh={reload}

        onSearch={(values) =>
          setQuery({ ...query, page: 1, name: values.name ?? '', status: values.status ?? '' })
        }
        searchProps={{ formProps: { name: 'product-filters' } }}
        searchColumns={[
          {
            key: 'name',
            label: t('商品名称'),
            element: <Input allowClear />,
            rules: [{ max: 200, message: t('名称不能超过 200 个字符') }],
          },
          {
            key: 'status',
            label: t('状态'),
            element: (
              <Select
                allowClear
                placeholder={t('全部状态')}
                className="w-full min-w-0"
                options={Object.entries(STATUS_LABELS).map(([value, label]) => ({
                  value,
                  label: t(label),
                }))}
              />
            ),
          },
        ]}
        header={{
          actions: canEdit && (
            <PermissionGate permission="product:create">
              <Button
                type="primary"
                onClick={() => openEditor(null)}
                disabled={saving}
              >
                {t('新建商品')}
              </Button>
            </PermissionGate>
          ),
        }}
        tableProps={{ tableLayout: 'fixed' }}
      />
      {open && (
        <ProductEditorModal
          editing={editing}
          saving={saving}
          formError={formError}
          onClose={() => setOpen(false)}
          onSave={save}
        />
      )}
    </>
  )
}
