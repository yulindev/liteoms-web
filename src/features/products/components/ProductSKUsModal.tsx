import { PermissionGate } from '../../../shared/access/PermissionGate'
import { useId, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Input, InputNumber, Select } from 'antd'

import { t } from '../../../shared/i18n'
import { BaseDrawer } from '../../../shared/ui/base-drawer/BaseDrawer'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { SearchTable } from '../../../shared/ui/search-table/SearchTable'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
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
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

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
    <BaseDrawer
      size="extraLarge"
      mode="view"
      open
      title={t('商品规格')}
      onRequestClose={onClose}
    >
      <SearchTable<SKU, object>
        pagination={{
          ...{ showSizeChanger: false },
          current: page,
          pageSize: 20,
          total: total,
          onChange: setPage,
        }}
        container="plain"
        rowKey="id"
        dataSource={rows}

        loading={loading}
        error={error}

        onRefresh={() => setRevision((value) => value + 1)}
        header={{
          actions: canEdit && (
            <PermissionGate permission="sku:write">
              <Button onClick={() => setEditing(null)}>{t('新增 SKU')}</Button>
            </PermissionGate>
          ),
        }}
        columns={[
          {
            minWidth: 170,
            className: '[overflow-wrap:anywhere]',
            key: 'sku_code',
            title: t('编码'),
            dataIndex: 'sku_code',
          },
          {
            minWidth: 180,
            className: '[overflow-wrap:anywhere]',
            key: 'name',
            title: t('规格'),
            dataIndex: 'name',
          },
          {
            width: 120,
            key: 'column-2',
            title: t('单价（元）'),
            render: (_, row) => (row.price / 100).toFixed(2),
          },
          {
            minWidth: 130,
            className: '[overflow-wrap:anywhere]',
            key: 'column-3',
            title: t('状态'),
            render: (_, row) => (row.status === 'active' ? t('可销售') : t('停售')),
          },
          {
            width: 128,
            key: 'actions',
            title: t('操作'),
            render: (_, row) =>
              canEdit && (
                <PermissionGate permission="sku:write">
                  <Button
                    size="small"
                    variant="text"
                    color="primary"
                    onClick={() => setEditing(row)}
                  >
                    {t('编辑规格')}
                  </Button>
                </PermissionGate>
              ),
          },
        ]}
        scroll={{ x: 728 }}
        tableProps={{ tableLayout: 'auto' }}
      />
      {editing !== undefined && (
        <BaseModal
          submitText={t('保存规格')}
          submitFormId={formId}
          sessionKey={editing?.id ?? 'new'}
          size="medium"
          mode="edit"
          submitting={busy}
          open
          title={editing ? t('编辑 SKU') : t('新增 SKU')}
          onRequestClose={() => {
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
            formProps={{ id: formId }}
            disabled={busy}
            initialValues={editing ?? { sku_code: '', name: '', price: 0, status: 'active' }}
            onFinish={(values) => save(values)}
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
          />
        </BaseModal>
      )}
    </BaseDrawer>
  )
}
