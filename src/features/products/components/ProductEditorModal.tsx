import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Form, Input, InputNumber } from 'antd'
import { SchemaForm } from '../../../shared/ui/SchemaForm'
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
export function ProductEditorModal({ editing, saving, formError, onClose, onSave }: ProductEditorModalProps) {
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
  return <Modal title={editing ? '编辑商品' : '新建商品'} open onCancel={onClose} onOk={() => form.submit()} confirmLoading={saving} closable={!saving} keyboard={!saving} mask={{ closable: !saving }} cancelButtonProps={{ disabled: saving }}>
    {formError && <Alert type="error" showIcon title={formError} />}
    <SchemaForm<ProductInput> form={form} formProps={{ name: 'product-editor' }}
      initialValues={initialValues} onFinish={onSave} actions={null} disabled={saving}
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
  </Modal>
}
