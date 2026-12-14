import { ColumnHeightOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import { Button, Dropdown, Popover, Tooltip } from 'antd'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { usePageActive } from '../../hooks/page-lifecycle'
import { ColumnSettings } from './ColumnSettings'
import type { ColumnChoice } from './table-columns'
import type { TableSettings } from './table-settings-storage'
import type { SearchTableOptions } from './search-table-types'

/** 工具弹出层随页签隐藏而销毁，偏好状态仍在外层保留。 */
function Tools({
  options,
  loading,
  onRefresh,
  choices,
  settings,
  update,
  defaultSize,
}: {
  options: SearchTableOptions
  loading: boolean
  onRefresh?: () => void
  choices: ColumnChoice[]
  settings: TableSettings
  update: (value: TableSettings) => void
  defaultSize?: TableSettings['size']
}) {
  const { t } = useTranslation()
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [densityOpen, setDensityOpen] = useState(false)
  return (
    <>
      {onRefresh && options.reload !== false && (
        <Tooltip title={t('刷新')}>
          <Button
            type="text"
            aria-label={t('刷新')}
            icon={<ReloadOutlined />}
            loading={loading}
            disabled={loading}
            onClick={onRefresh}
          />
        </Tooltip>
      )}
      {options.density !== false && (
        <Dropdown
          trigger={['click']}
          open={densityOpen}
          onOpenChange={(open) => {
            setDensityOpen(open)
            if (open) {
              setColumnsOpen(false)
            }
          }}
          menu={{
            selectable: true,
            selectedKeys: [settings.size],
            items: [
              { key: 'large', label: t('table.large') },
              { key: 'middle', label: t('table.middle') },
              { key: 'small', label: t('table.small') },
              { type: 'divider' },
              { key: 'reset', label: t('table.resetSettings') },
            ],
            onClick: ({ key }) => {
              if (key === 'large' || key === 'middle' || key === 'small') {
                update({ ...settings, size: key })
              } else if (key === 'reset') {
                update({ size: defaultSize ?? 'middle', hiddenKeys: [] })
              }
              setDensityOpen(false)
            },
          }}
        >
          <Button
            type="text"
            aria-label={t('table.density')}
            title={t('table.density')}
            icon={<ColumnHeightOutlined />}
          />
        </Dropdown>
      )}
      {options.columnSettings && choices.length > 0 && (
        <Popover
          trigger="click"
          placement="bottomRight"
          open={columnsOpen}
          onOpenChange={(open) => {
            setColumnsOpen(open)
            if (open) {
              setDensityOpen(false)
            }
          }}
          content={
            <ColumnSettings
              choices={choices}
              hiddenKeys={settings.hiddenKeys}
              onChange={(hiddenKeys) => update({ ...settings, hiddenKeys })}
            />
          }
        >
          <Button
            type="text"
            aria-label={t('table.columns')}
            title={t('table.columns')}
            icon={<SettingOutlined />}
          />
        </Popover>
      )}
    </>
  )
}
export function SearchTableToolbar(props: Parameters<typeof Tools>[0]) {
  const active = usePageActive()
  return active ? <Tools {...props} /> : null
}
