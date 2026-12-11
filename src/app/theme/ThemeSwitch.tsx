import { Button, Dropdown, Tooltip } from 'antd'
import { BulbOutlined, MoonOutlined, SunOutlined, DesktopOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'

import { useAppTheme } from './ThemeProvider'

/** 桌面按钮与移动端更多菜单共用选项及验证，不接受任意存储值作为主题。 */
export function useThemeMenu() {
  const { t } = useTranslation()
  const { mode, dark, setMode } = useAppTheme()
  const items = [
    { key: 'light', icon: <SunOutlined />, label: t('shell.light') },
    { key: 'dark', icon: <MoonOutlined />, label: t('shell.dark') },
    { key: 'system', icon: <DesktopOutlined />, label: t('shell.system') },
  ]
  function select(key: string) {
    if (key === 'light' || key === 'dark' || key === 'system') {
      setMode(key)
    }
  }
  return { mode, dark, items, select }
}
export function ThemeSwitch() {
  const { t } = useTranslation()
  const menu = useThemeMenu()
  return (
    <Dropdown
      trigger={['click']}
      menu={{
        selectedKeys: [menu.mode],
        items: menu.items,
        onClick: ({ key }) => menu.select(key),
      }}
    >
      <Tooltip title={t('shell.theme')}>
        <Button
          type="text"
          aria-label={t('shell.theme')}
          icon={menu.dark ? <MoonOutlined /> : <BulbOutlined />}
        />
      </Tooltip>
    </Dropdown>
  )
}
