import { useId, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, Form, Input } from 'antd'

import { t } from '../../../shared/i18n'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import type { LoginCredentials } from '../../auth/api/auth-api'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'

/** 新建业务员对话框的可见性、提交状态和回调。 */
interface CreateOperatorModalProps {
  open: boolean
  pending: boolean
  error?: string
  onClose: () => void
  onCreate: (credentials: LoginCredentials) => Promise<void>
}

/** 使用 Ant Design 内置规则完成表单校验，并在关闭时丢弃密码。 */
export function CreateOperatorModal({
  open,
  pending,
  error,
  onClose,
  onCreate,
}: CreateOperatorModalProps) {
  // 原生表单 ID 关联弹层底部保存按钮，提交保护在校验通过后开始。
  const formId = useId()

  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 对话框确定按钮通过表单实例触发内置校验。
  const [form] = Form.useForm<LoginCredentials>()
  // Activity 保留字段 DOM；仅清 Form store 不足以清掉密码控件的内部值。
  useLayoutEffect(() => () => form.resetFields(), [form])

  return (
    <BaseModal
      submitFormId={formId}
      size="medium"
      mode="edit"
      title={t('新建业务员')}
      open={open}
      destroyOnHidden
      submitting={pending}
      closable={!pending}
      keyboard={!pending}
      cancelButtonProps={{ disabled: pending }}
      onRequestClose={onClose}
      submitText={t('创建')}
    >
      {error && (
        <Alert
          className="mb-4"
          type="error"
          showIcon
          title={error}
        />
      )}
      <SchemaForm<LoginCredentials>
        form={form}
        formProps={{ name: 'create-operator', preserve: false, clearOnDestroy: true, id: formId }}
        disabled={pending}
        onFinish={(values) => onCreate(values)}
        columns={[
          {
            key: 'username',
            label: t('账号'),
            element: <Input autoComplete="off" />,
            itemProps: { validateFirst: true },
            rules: [
              { required: true, message: t('请输入账号') },
              { pattern: /^\S(?:.*\S)?$/s, message: t('账号开头和结尾不能有空白') },
              {
                transform: measureUtf8Bytes,
                type: 'number',
                max: 64,
                message: t('账号不能超过 64 字节'),
              },
            ],
          },
          {
            key: 'password',
            label: t('密码'),
            element: <Input.Password autoComplete="new-password" />,
            itemProps: { validateFirst: true },
            rules: [
              { required: true, message: t('请输入密码') },
              {
                transform: measureUtf8Bytes,
                type: 'number',
                min: 8,
                max: 72,
                message: t('密码长度须为 8 至 72 字节'),
              },
            ],
          },
        ]}
      />
    </BaseModal>
  )
}
