import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import { useTranslation } from 'react-i18next'
import { Alert, Button, Card, Input, Space, Typography } from 'antd'

import { t } from '../../../shared/i18n'
import { measureUtf8Bytes } from '../../../shared/utils/utf8'
import type { LoginCredentials } from '../api/auth-api'

/** 登录页的提交动作及反馈状态。 */
interface LoginPageProps {
  onLogin: (credentials: LoginCredentials) => Promise<void>
  isSubmitting: boolean
  errorMessage?: string
}

// Go 接口按 UTF-8 字节计数，输入原值仍由 Form 交给提交回调。
const MAX_USERNAME_BYTES = 64
const MAX_PASSWORD_BYTES = 72

/** 显示认证表单，仅在 Form 校验通过后提交。 */
export function LoginPage({ onLogin, isSubmitting, errorMessage }: LoginPageProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <main className="grid min-h-dvh place-items-center bg-[var(--app-bg)] p-4">
      <Card className="w-full max-w-[26rem]">
        <Space
          orientation="vertical"
          size={16}
          className="w-full"
        >
          <header>
            <Typography.Title
              level={1}
              className="mb-0"
            >
              {t('LiteOMS 管理后台')}
            </Typography.Title>
          </header>
          {errorMessage && (
            <Alert
              type="error"
              showIcon
              title={errorMessage}
            />
          )}
          <SchemaForm<LoginCredentials>
            trackDraft={false}
            submitting={isSubmitting}
            formProps={{
              id: 'login-form',
              name: 'login',
              requiredMark: false,
              preserve: false,
              clearOnDestroy: true,
            }}
            onFinish={onLogin}
            columns={[
              {
                label: t('账号'),
                key: 'username',
                rules: [
                  { required: true, message: t('请输入账号') },
                  {
                    transform: measureUtf8Bytes,
                    type: 'number',
                    max: MAX_USERNAME_BYTES,
                    message: t('账号不能超过 64 字节'),
                  },
                ],
                element: (
                  <Input
                    autoComplete="username"
                    autoFocus
                  />
                ),
              },
              {
                label: t('密码'),
                key: 'password',
                rules: [
                  { required: true, message: t('请输入密码') },
                  {
                    transform: measureUtf8Bytes,
                    type: 'number',
                    max: MAX_PASSWORD_BYTES,
                    message: t('密码不能超过 72 字节'),
                  },
                ],
                element: <Input.Password autoComplete="current-password" />,
              },
            ]}
          />
          <Button
            form="login-form"
            block
            type="primary"
            htmlType="submit"
            loading={isSubmitting}
          >
            {t('登录')}
          </Button>
        </Space>
      </Card>
    </main>
  )
}
