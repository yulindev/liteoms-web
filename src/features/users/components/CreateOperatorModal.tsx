import { Alert, Form, Input, Modal } from 'antd'
import type { LoginCredentials } from '../../auth/api/auth-api'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'

/** 新建业务员对话框的可见性、提交状态和回调。 */
interface CreateOperatorModalProps {
  open: boolean
  pending: boolean
  error?: string
  onClose: () => void
  onCreate: (credentials: LoginCredentials) => Promise<void>
}

/** 使用 Ant Design 内置规则完成表单校验，并在关闭时丢弃密码。 */
export function CreateOperatorModal({ open, pending, error, onClose, onCreate }: CreateOperatorModalProps) {
  // 对话框确定按钮通过表单实例触发内置校验。
  const [form] = Form.useForm<LoginCredentials>()

  return (
    <Modal
      title="新建业务员"
      open={open}
      destroyOnHidden
      confirmLoading={pending}
      closable={!pending}
      keyboard={!pending}
      mask={{ closable: !pending }}
      cancelButtonProps={{ disabled: pending }}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="创建"
    >
      {error && <Alert className="dashboard-error" type="error" showIcon title={error} />}
      <Form name="create-operator" form={form} layout="vertical" preserve={false} disabled={pending} onFinish={onCreate}>
        <Form.Item
          name="username"
          label="账号"
          validateFirst
          rules={[
            { required: true, message: '请输入账号' },
            { pattern: /^\S(?:.*\S)?$/s, message: '账号开头和结尾不能有空白' },
            { transform: measureUtf8Bytes, type: 'number', max: 64, message: '账号不能超过 64 字节' },
          ]}
        >
          <Input autoComplete="off" />
        </Form.Item>
        <Form.Item
          name="password"
          label="密码"
          validateFirst
          rules={[
            { required: true, message: '请输入密码' },
            { transform: measureUtf8Bytes, type: 'number', min: 8, max: 72, message: '密码长度须为 8 至 72 字节' },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
