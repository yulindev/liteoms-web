import { PageModal as Modal } from '../../../shared/ui/PageModal'
import { Alert, Form, Input } from 'antd'
import { useLayoutEffect } from 'react'
import type { LoginCredentials } from '../../auth/api/auth-api'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import { SchemaForm } from '../../../shared/ui/SchemaForm'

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
  // Activity 保留字段 DOM；仅清 Form store 不足以清掉密码控件的内部值。
  useLayoutEffect(() => () => form.resetFields(), [form])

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
      <SchemaForm<LoginCredentials> form={form} formProps={{ name: 'create-operator', preserve: false, clearOnDestroy: true }}
        disabled={pending} onFinish={(values) => void onCreate(values)} actions={null} columns={[
          { key: 'username', label: '账号', element: <Input autoComplete="off" />, itemProps: { validateFirst: true }, rules: [
            { required: true, message: '请输入账号' },
            { pattern: /^\S(?:.*\S)?$/s, message: '账号开头和结尾不能有空白' },
            { transform: measureUtf8Bytes, type: 'number', max: 64, message: '账号不能超过 64 字节' },
          ] },
          { key: 'password', label: '密码', element: <Input.Password autoComplete="new-password" />, itemProps: { validateFirst: true }, rules: [
            { required: true, message: '请输入密码' },
            { transform: measureUtf8Bytes, type: 'number', min: 8, max: 72, message: '密码长度须为 8 至 72 字节' },
          ] },
        ]} />
    </Modal>
  )
}
