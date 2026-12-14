import { useTranslation } from 'react-i18next'
import { Button, Card, Descriptions, Space, Tag } from 'antd'
import { useState } from 'react'
import type { ReactNode } from 'react'

import { t } from '../../../shared/i18n'
import type { SessionUser } from '../../auth/api/auth-api'
import { requestJson } from '../../../shared/api/http-client'

/** HomePage 的展示数据与交互回调，请求仍由所属业务管理。 */
interface HomePageProps {
  user: SessionUser
  quickLinks: readonly { path: string; titleKey: string; icon: ReactNode }[]
  onNavigate: (path: string) => void
}

/** 显示会话账号并按需检查 API 可达性。 */
export function HomePage({ user, quickLinks, onNavigate }: HomePageProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 健康检查仅在用户主动触发时发出。
  const [health, setHealth] = useState<'idle' | 'checking' | 'available' | 'unavailable'>('idle')

  /** 检查后端 HTTP 服务是否可以正常响应。 */
  async function checkHealth() {
    setHealth('checking')
    try {
      // 健康接口只返回 HTTP 服务自身状态。
      const result = await requestJson('/health')
      setHealth(
        typeof result === 'object' &&
          result !== null &&
          'status' in result &&
          result.status === 'ok'
          ? 'available'
          : 'unavailable',
      )
    } catch {
      setHealth('unavailable')
    }
  }

  return (
    <>
      <Card title={t('dashboard.quick')}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quickLinks.map((link) => (
            <Button
              key={link.path}
              icon={link.icon}
              onClick={() => onNavigate(link.path)}
            >
              {t(link.titleKey)}
            </Button>
          ))}
        </div>
      </Card>
      <Card title={t('当前账号')}>
        <Descriptions
          column={1}
          items={[
            { key: 'username', label: t('账号'), children: user.username },
            {
              key: 'role',
              label: t('角色'),
              children: user.is_super_admin
                ? t('超级管理员')
                : user.roles.map((role) => role.name).join(' / ') || t('access.unassignedRoles'),
            },
            {
              key: 'health',
              label: t('API 健康检查'),
              children: (
                <Space wrap>
                  <Button
                    loading={health === 'checking'}
                    onClick={() => void checkHealth()}
                  >
                    {t('检查连接')}
                  </Button>
                  <span role="status">
                    {health === 'available' && <Tag color="success">{t('服务可响应')}</Tag>}
                    {health === 'unavailable' && <Tag color="error">{t('服务不可用')}</Tag>}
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
