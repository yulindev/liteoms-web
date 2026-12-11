import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Select, Space } from 'antd'

import { t } from '../../../shared/i18n'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { admitInventory } from '../api/inventory-api'
import { getRequestError } from '../../../shared/api/http-client'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { SKUPickerModal } from '../../products/components/SKUPickerModal'
import type { SKU } from '../../products/api/sku-api'
import type { Warehouse } from '../../warehouses/api/warehouse-api'

/** AdmitStockModal 的展示数据与交互回调，请求仍由所属业务管理。 */
interface AdmitStockModalProps {
  warehouses: Warehouse[]
  onClose: () => void
  onSuccess: () => void
}

/** 显式加入仓库只创建零库存，重复提交不会补货。 */
export function AdmitStockModal({ warehouses, onClose, onSuccess }: AdmitStockModalProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 当前选择和写请求互斥状态，SKU 选择由商品公共业务组件处理。
  const [sku, setSKU] = useState<SKU>()
  const [picking, setPicking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** 创建零库存，原组合已存在时后端返回原库存 ID。 */
  async function submit(values: { warehouse_id: number }) {
    if (lock.current) {
      return
    }
    if (!sku) {
      setError(t('请选择 SKU'))
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await admitInventory(values.warehouse_id, sku.id)
      onSuccess()
    } catch (failure) {
      setError(getRequestError(failure, t('加入仓库失败，请重试')))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <BaseModal
      submitFormId={formId}
      size="medium"
      mode="edit"
      submitting={busy}
      open
      title={t('SKU 加入仓库')}
      onRequestClose={() => {
        if (!busy) {
          onClose()
        }
      }}
    >
      <p>{t('只建立零库存；初始数量请通过补货登记。')}</p>
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}
      <Space data-page-dirty={sku ? 'true' : undefined}>
        <span>{sku ? `${sku.product_name} / ${sku.sku_code}` : t('尚未选择 SKU')}</span>
        <Button
          disabled={busy}
          onClick={() => setPicking(true)}
        >
          {t('选择 SKU')}
        </Button>
      </Space>
      <SchemaForm<{ warehouse_id: number }>
        formProps={{ id: formId }}
        disabled={busy}
        initialValues={{
          warehouse_id: warehouses.find((item) => item.is_default && item.status === 'active')?.id,
        }}
        onFinish={(values) => submit(values)}
        columns={[
          {
            key: 'warehouse_id',
            label: t('仓库'),
            element: (
              <Select
                options={warehouses
                  .filter((item) => item.status === 'active')
                  .map((item) => ({ value: item.id, label: item.name }))}
              />
            ),
            rules: [{ required: true }],
          },
        ]}
      />
      {picking && (
        <SKUPickerModal
          onClose={() => setPicking(false)}
          onSelect={(item) => {
            setSKU(item)
            setPicking(false)
          }}
        />
      )}
    </BaseModal>
  )
}
