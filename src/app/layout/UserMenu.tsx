import { Button, Dropdown, Tooltip } from 'antd'
import { UserOutlined, LockOutlined, LogoutOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'

/** UserMenu 的展示数据与交互回调，请求仍由所属业务管理。 */
interface UserMenuProps {
  user: SessionUser
  busy: boolean
  onPassword: () => void
  onLogout: () => void
}

/** 账号信息仅在下拉中显示；修改密码与退出均调用工作区统一保护入口。 */
export function UserMenu({ user, busy, onPassword, onLogout }: UserMenuProps) {
  const { t } = useTranslation()
  return (
    <Dropdown
      disabled={busy}
      trigger={['click']}
      menu={{
        items: [
          {
            key: 'identity',
            disabled: true,
            label: (
              <div className="max-w-64">
                <div className="truncate">
                  {user.display_name === user.username
                    ? user.username
                    : `${user.display_name} (${user.username})`}
                </div>
                <small>
                  {user.is_super_admin
                    ? t('超级管理员')
                    : user.roles.map((role) => role.name).join(' / ') ||
                      t('access.unassignedRoles')}
                </small>
              </div>
            ),
          },
          { type: 'divider' },
          {
            key: 'password',
            icon: <LockOutlined />,
            label: t('route.password'),
            onClick: onPassword,
          },
          {
            key: 'logout',
            icon: <LogoutOutlined />,
            label: t('shell.logout'),
            danger: true,
            onClick: onLogout,
          },
        ],
      }}
    >
      <Tooltip title={t('shell.account')}>
        <Button
          type="text"
          aria-label={t('shell.account')}
          loading={busy}
          icon={<UserOutlined />}
        />
      </Tooltip>
    </Dropdown>
  )
}
