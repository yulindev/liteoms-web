import { Button, Dropdown, Tooltip } from 'antd'
import { MoreOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'
import { ThemeSwitch, useThemeMenu } from '../theme/ThemeSwitch'

import { LanguageSwitch, useLanguageMenu } from './LanguageSwitch'
import { UserMenu } from './UserMenu'

/** HeaderActions 的展示数据与交互回调，请求仍由所属业务管理。 */
interface HeaderActionsProps {
  user: SessionUser
  busy: boolean
  compact: boolean
  onPassword: () => void
  onLogout: () => void
}

/** 只组合头部工具；搜索扩展位置在主题前，首版不渲染空入口。 */
export function HeaderActions({ user, busy, compact, onPassword, onLogout }: HeaderActionsProps) {
  const { t } = useTranslation()
  const theme = useThemeMenu()
  const language = useLanguageMenu()
  return (
    <div className="flex shrink-0 items-center gap-1">
      {compact ? (
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              {
                key: 'theme',
                label: t('shell.theme'),
                children: theme.items.map((item) => ({ ...item, key: 'theme:' + item.key })),
              },
              {
                key: 'language',
                label: t('shell.language'),
                children: language.items.map((item) => ({ ...item, key: 'language:' + item.key })),
              },
            ],
            onClick: ({ key }) => {
              if (key.startsWith('theme:')) {
                theme.select(key.slice(6))
              }
              if (key.startsWith('language:')) {
                language.select(key.slice(9))
              }
            },
          }}
        >
          <Tooltip title={t('shell.more')}>
            <Button
              type="text"
              aria-label={t('shell.more')}
              icon={<MoreOutlined />}
            />
          </Tooltip>
        </Dropdown>
      ) : (
        <>
          <ThemeSwitch />
          <LanguageSwitch />
        </>
      )}
      <UserMenu
        user={user}
        busy={busy}
        onPassword={onPassword}
        onLogout={onLogout}
      />
    </div>
  )
}
