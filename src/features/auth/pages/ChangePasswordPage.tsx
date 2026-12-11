import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Input, Typography } from 'antd'
import { useRef, useState } from 'react'

import { t } from '../../../shared/i18n'
import { changePassword } from '../api/auth-api'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'

/** 修改密码表单字段。 */
interface PasswordValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

/** 修改密码后通知应用清除登录状态。 */
export function ChangePasswordPage({ onSuccess }: { onSuccess: () => void }) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 请求状态和提示仅保存在当前页面。
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const pending = useRef(false)

  /** 提交密码修改，成功时返回登录页。 */
  async function handleSubmit(values: PasswordValues) {
    if (pending.current) {
      return
    }
    pending.current = true
    setLoading(true)
    setError(undefined)
    try {
      await changePassword(values.currentPassword, values.newPassword)
      onSuccess()
    } catch (failure) {
      setError(
        failure instanceof HttpError && failure.status === 400
          ? t('当前密码错误或新密码格式无效。')
          : getRequestError(failure, t('暂时无法确认修改结果，请重新登录后检查。')),
      )
    } finally {
      pending.current = false
      setLoading(false)
    }
  }

  return (
    <Card
      title={t('修改密码')}
      className="w-full max-w-[520px]"
    >
      <Typography.Paragraph>
        {t('修改后所有会话将退出，请使用新密码重新登录。')}
      </Typography.Paragraph>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          className="mb-4"
        />
      )}
      <SchemaForm<PasswordValues>
        trackDraft={true}
        submitting={loading}
        formProps={{
          id: 'change-password-form',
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
      <Button
        form="change-password-form"
        className="mt-4"
        type="primary"
        htmlType="submit"
        loading={loading}
      >
        {t('保存密码')}
      </Button>
    </Card>
  )
}
