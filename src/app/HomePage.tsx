import { Button, Card, Descriptions, Space, Tag, Typography } from 'antd'
import { useState } from 'react'
import type { SessionUser } from '../features/auth/api/auth-api'
import { requestJson } from '../shared/api/http-client'

/** 显示会话账号并按需检查 API 可达性。 */
export function HomePage({ user }: { user: SessionUser }) {
  // 健康检查仅在用户主动触发时发出。
  const [health, setHealth] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle')

  /** 检查后端 HTTP 服务是否可以正常响应。 */
  async function checkHealth() {
    setHealth('checking')
    try {
      // 健康接口只返回 HTTP 服务自身状态。
      const result = await requestJson('/health')
      setHealth(
        typeof result === 'object' && result !== null && 'status' in result && result.status === 'ok'
          ? 'available'
          : 'unavailable',
      )
    } catch {
      setHealth('unavailable')
    }
  }

  return (
    <>
      <Typography.Title level={2}>工作台</Typography.Title>
      <Card title="当前账号">
        <Descriptions
          column={1}
          items={[
            { key: 'username', label: '账号', children: user.username },
            { key: 'role', label: '角色', children: user.role === 'admin' ? '管理员' : '业务员' },
            {
              key: 'health',
              label: 'API 健康检查',
              children: (
                <Space wrap>
                  <Button loading={health === 'checking'} onClick={() => void checkHealth()}>检查连接</Button>
                  <span role="status">
                    {health === 'available' && <Tag color="success">服务可响应</Tag>}
                    {health === 'unavailable' && <Tag color="error">服务不可用</Tag>}
                  </span>
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </>
  )
}
