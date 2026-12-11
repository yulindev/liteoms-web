import { Alert, Button, Card, Form, Input, Space, Typography } from 'antd'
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
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f5f5f5] p-4">
      <Card className="w-full max-w-[26rem]">
        <Space orientation="vertical" size={16} className="w-full">
          <header>
            <Typography.Title level={1} className="mb-0">
              LiteOMS 管理后台
            </Typography.Title>
          </header>
          {errorMessage && <Alert type="error" showIcon title={errorMessage} />}
          <Form<LoginCredentials>
            name="login"
            layout="vertical"
            requiredMark={false}
            disabled={isSubmitting}
            scrollToFirstError={{ focus: true }}
            onFinish={onLogin}
          >
            <Form.Item
              label="账号"
              name="username"
              rules={[
                { required: true, message: '请输入账号' },
                {
                  transform: measureUtf8Bytes,
                  type: 'number',
                  max: MAX_USERNAME_BYTES,
                  message: '账号不能超过 64 字节',
                },
              ]}
            >
              <Input autoComplete="username" autoFocus />
            </Form.Item>
            <Form.Item
              label="密码"
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                {
                  transform: measureUtf8Bytes,
                  type: 'number',
                  max: MAX_PASSWORD_BYTES,
                  message: '密码不能超过 72 字节',
                },
              ]}
            >
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            <Button block type="primary" htmlType="submit" loading={isSubmitting}>
              登录
            </Button>
          </Form>
        </Space>
      </Card>
    </main>
  )
}
