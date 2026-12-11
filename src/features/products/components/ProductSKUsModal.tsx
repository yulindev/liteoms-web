import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, InputNumber, Select, Space } from 'antd'
import { useEffect, useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { SearchTable } from '../../../shared/ui/SearchTable'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
import { getRequestError } from '../../../shared/api/http-client'
import { listSKUs, saveSKU } from '../api/sku-api'
import type { SKU, SKUInput } from '../api/sku-api'

/** ProductSKUsModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface ProductSKUsModalProps {
  productId: number
  canEdit: boolean
  onClose: () => void
}

/** 商品的多 SKU 维护独立于默认规格编辑，所有规格编号创建后保持不变。 */
export function ProductSKUsModal({ productId, canEdit, onClose }: ProductSKUsModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 列表分页、编辑目标和请求状态。
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<SKU[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const [editing, setEditing] = useState<SKU | null>()
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const lock = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(undefined)
    void listSKUs(page, '', controller.signal, productId)
      .then((result) => {
        if (!controller.signal.aborted) {
          setRows(result.items)
          setTotal(result.total)
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(getRequestError(failure, t('规格加载失败')))
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [page, productId, revision])
  /** 保存完整 SKU 表示；失败保留输入。 */
  async function save(values: SKUInput) {
    if (lock.current) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await saveSKU(productId, values, editing?.id)
      setEditing(undefined)
      setRevision((value) => value + 1)
    } catch (failure) {
      setError(getRequestError(failure, t('规格保存失败')))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <Modal
      open
      title={t('商品规格')}
      width={950}
      footer={null}
      onCancel={onClose}
    >
      <SearchTable<SKU, object>
        rowKey="id"
        dataSource={rows}
        total={total}
        loading={loading}
        error={error}
        page={page}
        pageSize={20}
        paginationOptions={{ showSizeChanger: false }}
        onPageChange={setPage}
        onRefresh={() => setRevision((value) => value + 1)}
        toolbar={canEdit && <Button onClick={() => setEditing(null)}>{t('新增 SKU')}</Button>}
        columns={[
          { title: t('编码'), dataIndex: 'sku_code' },
          { title: t('规格'), dataIndex: 'name' },
          { title: t('单价（元）'), render: (_, row) => (row.price / 100).toFixed(2) },
          {
            title: t('状态'),
            render: (_, row) => (row.status === 'active' ? t('可销售') : t('停售')),
          },
          {
            title: t('操作'),
            render: (_, row) =>
              canEdit && (
                <Button
                  size="small"
                  variant="text"
                  color="primary"
                  onClick={() => setEditing(row)}
                >
                  {t('编辑规格')}
                </Button>
              ),
          },
        ]}
      />
      {editing !== undefined && (
        <Modal
          open
          title={editing ? t('编辑 SKU') : t('新增 SKU')}
          footer={null}
          onCancel={() => {
            if (!busy) {
              setEditing(undefined)
            }
          }}
        >
          {error && (
            <Alert
              type="error"
              title={error}
            />
          )}
          <SchemaForm<SKUInput>
            disabled={busy}
            initialValues={editing ?? { sku_code: '', name: '', price: 0, status: 'active' }}
            onFinish={(values) => void save(values)}
            columns={[
              {
                key: 'sku_code',
                label: t('SKU 编码'),
                element: <Input disabled={!!editing} />,
                rules: [{ required: true, whitespace: true, max: 64 }],
              },
              {
                key: 'name',
                label: t('规格名称'),
                element: <Input />,
                rules: [{ required: true, whitespace: true, max: 200 }],
              },
              {
                key: 'price',
                label: t('单价（分）'),
                element: (
                  <InputNumber
                    min={0}
                    max={100000000000}
                    precision={0}
                  />
                ),
                rules: [{ required: true }, { type: 'integer', min: 0, max: 100000000000 }],
              },
              {
                key: 'status',
                label: t('销售状态'),
                element: (
                  <Select
                    options={[
                      { value: 'active', label: t('可销售') },
                      { value: 'inactive', label: t('停售') },
                    ]}
                  />
                ),
                rules: [{ required: true }],
              },
            ]}
            actions={
              <Space>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={busy}
                >
                  {t('保存规格')}
                </Button>
              </Space>
            }
          />
        </Modal>
      )}
    </Modal>
  )
}
