import { DownOutlined, ReloadOutlined, SearchOutlined, UpOutlined } from '@ant-design/icons'
import { Button, Tooltip } from 'antd'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { QueryFormProps } from './query-form-types'

/** 操作区保持单行并测量宽度，中英文按钮不会挤出所在栅格。 */
export function QueryFormActions<T extends object>({
  options,
  actionsRef,
  collapsed,
  needsCollapse,
  onToggle,
  onReset,
  loading,
  regionId,
}: {
  options: QueryFormProps<T>
  actionsRef: RefObject<HTMLDivElement | null>
  collapsed: boolean
  needsCollapse: boolean
  onToggle: () => void
  onReset: () => void
  loading: boolean
  regionId: string
}) {
  const { t } = useTranslation()
  const label = collapsed ? t('query.expand') : t('query.collapse')
  return (
    <div className="flex h-full items-end justify-end">
      <div
        ref={actionsRef}
        className="flex w-max items-center justify-end gap-3"
      >
        <Button
          {...options.searchButtonProps}
          type="primary"
          icon={<SearchOutlined />}
          htmlType="submit"
          autoInsertSpace={false}
          aria-label={
            options.searchButtonProps?.['aria-label'] ??
            (typeof options.searchButtonProps?.children === 'string'
              ? options.searchButtonProps.children
              : t('查询'))
          }
          loading={loading}
          disabled={options.disabled || loading}
        >
          {options.searchButtonProps?.children ?? t('查询')}
        </Button>
        <Button
          {...options.resetButtonProps}
          icon={<ReloadOutlined />}
          htmlType="button"
          autoInsertSpace={false}
          aria-label={
            options.resetButtonProps?.['aria-label'] ??
            (typeof options.resetButtonProps?.children === 'string'
              ? options.resetButtonProps.children
              : t('重置'))
          }
          disabled={options.disabled || loading}
          onClick={onReset}
        >
          {options.resetButtonProps?.children ?? t('重置')}
        </Button>
        {needsCollapse && (
          <Tooltip title={label}>
            <Button
              type="text"
              icon={collapsed ? <DownOutlined /> : <UpOutlined />}
              aria-label={label}
              aria-expanded={!collapsed}
              aria-controls={regionId}
              onClick={onToggle}
              disabled={options.disabled}
            />
          </Tooltip>
        )}
      </div>
    </div>
  )
}
