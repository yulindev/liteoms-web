import { Menu, Select } from 'antd'
import { useTranslation } from 'react-i18next'

import type { SessionUser } from '../../features/auth/api/auth-api'
import { visibleModules } from '../navigation/navigation-selectors'
import type { ModuleId } from '../router/route-metadata'

/** ModuleNavigation 的展示数据与交互回调，请求仍由所属业务管理。 */
interface ModuleNavigationProps {
  user: SessionUser
  selected?: ModuleId
  compact: boolean
  onSelect: (id: ModuleId) => void
}

/** 宽屏完整展示；空间不足使用原生选择器，避免英文导航挤压头部工具。 */
export function ModuleNavigation({ user, selected, compact, onSelect }: ModuleNavigationProps) {
  const { t } = useTranslation()
  const modules = visibleModules(user)
  if (compact) {
    return (
      <Select
        aria-label={t('shell.navigation')}
        placeholder={t('shell.navigation')}
        className="w-44 min-w-0 max-w-full"
        value={selected}
        options={modules.map((module) => ({ value: module.id, label: t(module.titleKey) }))}
        onChange={onSelect}
      />
    )
  }
  return (
    <Menu
      aria-label={t('shell.navigation')}
      mode="horizontal"
      selectedKeys={selected ? [selected] : []}
      className="min-w-0 flex-1 border-b-0 bg-transparent"
      items={modules.map((module) => ({ key: module.id, label: t(module.titleKey) }))}
      onClick={({ key }) => {
        const module = modules.find((item) => item.id === key)
        if (module) {
          onSelect(module.id)
        }
      }}
    />
  )
}
