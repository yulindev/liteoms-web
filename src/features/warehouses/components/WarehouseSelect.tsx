import { Button, Select, Spin, Tag } from 'antd'
import { useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageActive } from '../../../shared/hooks/page-lifecycle'
import { useWarehouseOptions } from '../hooks/use-warehouse-options'
import type { Warehouse } from '../api/warehouse-api'

/** 业务仓库下拉：查询允许停用仓，清空表示全部；不在共享 UI 中绑定接口。 */
export function WarehouseSelect({
  value,
  onChange,
}: {
  value?: number
  onChange?: (value?: number) => void
}) {
  const { t } = useTranslation()
  const active = usePageActive()
  const [open, setOpen] = useState(false)
  // Activity 隐藏时关闭临时下拉，恢复后保留选择而不重新弹出。
  useLayoutEffect(() => () => setOpen(false), [])
  const [selected, setSelected] = useState<Warehouse>()
  const options = useWarehouseOptions(active && open)
  const rows =
    selected && selected.id === value && !options.items.some((row) => row.id === value)
      ? [selected, ...options.items]
      : options.items
  return (
    <Select
      aria-label={t('dash.warehouse')}
      className="w-full min-w-0 max-w-full sm:w-72"
      allowClear
      showSearch={{ filterOption: false, onSearch: options.search }}
      placeholder={t('dash.allWarehouses')}
      value={value}
      open={active && open}
      onOpenChange={setOpen}
      loading={options.loading}
      onChange={(id) => {
        setSelected(rows.find((row) => row.id === id))
        onChange?.(id)
      }}
      options={rows.map((row) => ({
        value: row.id,
        label: `${row.name} (${row.code})`,
        status: row.status,
      }))}
      optionRender={(option) => (
        <span>
          {option.label} {option.data.status === 'inactive' && <Tag>{t('dash.inactive')}</Tag>}
        </span>
      )}
      onPopupScroll={(event) => {
        const target = event.currentTarget
        if (target.scrollHeight - target.scrollTop - target.clientHeight < 24) {
          options.more()
        }
      }}
      popupRender={(menu) => (
        <>
          {menu}
          {options.loading && options.items.length > 0 && (
            <div className="flex justify-center p-2">
              <Spin size="small" />
            </div>
          )}
          {options.error && (
            <Button
              size="small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={options.retry}
            >
              {t('dash.optionsFailed')}
            </Button>
          )}
        </>
      )}
      notFoundContent={
        options.loading ? (
          <Spin size="small" />
        ) : options.error ? (
          t('dash.loadFailed')
        ) : (
          t('dash.noMatch')
        )
      }
    />
  )
}
