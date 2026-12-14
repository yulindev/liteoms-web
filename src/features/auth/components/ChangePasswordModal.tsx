import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Form, Input } from 'antd'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { changePassword } from '../api/auth-api'
import { HttpError } from '../../../shared/api/http-client'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'

/** 修改密码表单字段。 */
interface PasswordValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

/** 修改密码后通知应用清除登录状态。 */
export function ChangePasswordModal({
  onSuccess,
  onClose,
  beforeSubmit,
  onSignIn,
}: {
  onSuccess: () => void
  onClose: () => void
  beforeSubmit: () => Promise<boolean>
  onSignIn: () => Promise<void>
}) {
  // 独立弹框实例不进入 Activity；关闭或隐藏生命周期清理密码。
  const formId = useId()
  const [form] = Form.useForm<PasswordValues>()
  const [unknown, setUnknown] = useState(false)
  useLayoutEffect(() => () => form.resetFields(), [form])
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 请求状态和提示仅保存在当前页面。
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const pending = useRef(false)
  // 全局弹框不依赖页面缓存；离开浏览器时保护提交，隐藏标签时清理闲置密码。
  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (pending.current || form.isFieldsTouched()) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    function visibilityChanged() {
      if (document.hidden && !pending.current) {
        form.resetFields()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    document.addEventListener('visibilitychange', visibilityChanged)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      document.removeEventListener('visibilitychange', visibilityChanged)
    }
  }, [form])

  /** 提交密码修改，成功时返回登录页。 */
  async function handleSubmit(values: PasswordValues) {
    if (pending.current || unknown) {
      return
    }
    pending.current = true
    setLoading(true)
    setError(undefined)
    try {
      if (!(await beforeSubmit())) {
        return
      }
      await changePassword(values.currentPassword, values.newPassword)
      onSuccess()
    } catch (failure) {
      if (failure instanceof HttpError && failure.status === 400) {
        setError(t('当前密码错误或新密码格式无效。'))
      } else {
        form.resetFields()
        setUnknown(true)
        setError(t('暂时无法确认修改结果，请重新登录后检查。'))
      }
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <BaseModal
      open
      mode="edit"
      size="small"
      title={t('修改密码')}
      description={t('修改后所有会话将退出，请使用新密码重新登录。')}
      submitFormId={formId}
      submitText={t('确认修改')}
      submitting={loading}
      submitDisabled={unknown}
      onRequestClose={onClose}
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          className="mb-4"
        />
      )}
      {unknown && <Button onClick={() => void onSignIn()}>{t('重新登录')}</Button>}
      <SchemaForm<PasswordValues>
        form={form}
        disabled={unknown}
        trackDraft={false}
        submitting={loading}
        formProps={{
          id: formId,
          name: 'change-password',
          autoComplete: 'off',
          preserve: false,
          clearOnDestroy: true,
        }}
        onFinish={handleSubmit}
        columns={[
          {
            key: 'currentPassword',
            label: t('当前密码'),
            rules: [{ required: true, message: t('请输入当前密码') }],
            element: <Input.Password autoComplete="current-password" />,
          },
          {
            key: 'newPassword',
            label: t('新密码'),
            rules: [
              { required: true, message: t('请输入新密码') },
              {
                validator: async (_, value: string) => {
                  const length = measureUtf8Bytes(value ?? '')
                  if (length < 8 || length > 72) {
                    throw new Error(t('新密码须为 8 至 72 字节'))
                  }
                },
              },
            ],
            element: <Input.Password autoComplete="new-password" />,
          },
          {
            key: 'confirmPassword',
            label: t('确认新密码'),
            dependencies: ['newPassword'],
            rules: [
              { required: true, message: t('请再次输入新密码') },
              ({ getFieldValue }) => ({
                validator: async (_, value: string) => {
                  if (value !== getFieldValue('newPassword')) {
                    throw new Error(t('两次输入的密码不一致'))
                  }
                },
              }),
            ],
            element: <Input.Password autoComplete="new-password" />,
          },
        ]}
      />
    </BaseModal>
  )
}
