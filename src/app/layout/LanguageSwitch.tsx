import { Button, Dropdown, Tooltip } from 'antd'
import { GlobalOutlined } from '@ant-design/icons'
import { useTranslation } from 'react-i18next'

import { changeLanguage } from '../../shared/i18n'

/** 语言名称使用自身语言，方便用户切回；这里只改变界面偏好。 */
export function useLanguageMenu() {
  const { i18n } = useTranslation()
  const items = [
    { key: 'zh-CN', label: '简体中文' },
    { key: 'en-US', label: 'English' },
  ]
  function select(key: string) {
    if (key === 'zh-CN' || key === 'en-US') {
      void changeLanguage(key)
    }
  }
  return { language: i18n.language, items, select }
}
export function LanguageSwitch() {
  const { t } = useTranslation()
  const menu = useLanguageMenu()
  return (
    <Dropdown
      trigger={['click']}
      menu={{
        selectedKeys: [menu.language],
        items: menu.items,
        onClick: ({ key }) => menu.select(key),
      }}
    >
      <Tooltip title={t('shell.language')}>
        <Button
          type="text"
          aria-label={t('shell.language')}
          icon={<GlobalOutlined />}
        />
      </Tooltip>
    </Dropdown>
  )
}
