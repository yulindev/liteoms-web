import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Form, Input, InputNumber } from 'antd'

import { t } from '../../../shared/i18n'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import type { Product, ProductInput } from '../api/product-api'

/** 弹框只接收编辑快照及提交状态，请求由商品页负责。 */
interface ProductEditorModalProps {
  editing: Product | null
  saving: boolean
  formError?: string
  onClose: () => void
  onSave: (values: ProductInput) => Promise<void>
}

/** 每次打开时创建独立表单，关闭即销毁实例，避免旧商品值影响下次编辑或新建。 */
export function ProductEditorModal({
  editing,
  saving,
  formError,
  onClose,
  onSave,
}: ProductEditorModalProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 表单随弹框挂载；不使用 clearOnDestroy，避免 StrictMode 模拟清理时抹掉初始值。
  const [form] = Form.useForm<ProductInput>()
  // 显式映射可编辑字段，价格为整数分；新建使用完整空值，保留合法的零价格。
  const initialValues: ProductInput = {
    product_code: editing?.product_code ?? '',
    name: editing?.name ?? '',
    sku_code: editing?.sku_code ?? '',
    price: editing?.price ?? 0,
    description: editing?.description ?? '',
  }
  return (
    <BaseModal
      submitFormId={formId}
      sessionKey={editing?.id ?? 'new'}
      size="medium"
      mode="edit"
      title={editing ? t('编辑商品') : t('新建商品')}
      open
      onRequestClose={onClose}
      submitting={saving}
      closable={!saving}
      keyboard={!saving}
      cancelButtonProps={{ disabled: saving }}
    >
      {formError && (
        <Alert
          type="error"
          showIcon
          title={formError}
        />
      )}
      <SchemaForm<ProductInput>
        form={form}
        formProps={{ name: 'product-editor', id: formId }}
        initialValues={initialValues}
        onFinish={onSave}
        disabled={saving}
        columns={[
          {
            key: 'product_code',
            label: t('商品编号'),
            element: <Input disabled={!!editing} />,
            rules: [
              { required: true, whitespace: true, max: 64 },
              {
                validator: async (_, v: string) => {
                  if (v && v.trim() !== v) {
                    throw new Error(t('不能包含首尾空格'))
                  }
                },
              },
            ],
          },
          {
            key: 'name',
            label: t('商品名称'),
            element: <Input />,
            rules: [
              { required: true, whitespace: true, max: 200 },
              {
                validator: async (_, v: string) => {
                  if (v && v.trim() !== v) {
                    throw new Error(t('不能包含首尾空格'))
                  }
                },
              },
            ],
          },
          {
            key: 'sku_code',
            label: t('默认 SKU 编号'),
            element: <Input disabled={!!editing} />,
            rules: [
              { required: true, whitespace: true, max: 64 },
              {
                validator: async (_, v: string) => {
                  if (v && v.trim() !== v) {
                    throw new Error(t('不能包含首尾空格'))
                  }
                },
              },
            ],
          },
          {
            key: 'price',
            label: t('销售价格（分）'),
            element: (
              <InputNumber
                min={0}
                max={100000000000}
                precision={0}
              />
            ),
            rules: [
              { required: true, type: 'number', min: 0, max: 100000000000 },
              {
                validator: async (_, v: number) => {
                  if (!Number.isSafeInteger(v)) {
                    throw new Error(t('请输入整数分'))
                  }
                },
              },
            ],
          },
          {
            key: 'description',
            label: t('商品描述'),
            element: <Input.TextArea rows={3} />,
            rules: [{ max: 4000 }],
          },
        ]}
      />
    </BaseModal>
  )
}
