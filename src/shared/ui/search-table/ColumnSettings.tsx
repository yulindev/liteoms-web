import { Button, Checkbox } from 'antd'
import { useTranslation } from 'react-i18next'
import type { ColumnChoice } from './table-columns'

/** 立即应用列显示设置，必要列不可隐藏，最后一个普通数据列不能取消。 */
export function ColumnSettings({
  choices,
  hiddenKeys,
  onChange,
}: {
  choices: ColumnChoice[]
  hiddenKeys: string[]
  onChange: (hiddenKeys: string[]) => void
}) {
  const { t } = useTranslation()
  const visible = choices.filter((item) => !item.required && !hiddenKeys.includes(item.key))
  return (
    <div className="w-56 max-w-[calc(100vw-48px)]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span>{t('table.columns')}</span>
        <Button
          type="text"
          size="small"
          onClick={() => onChange([])}
        >
          {t('重置')}
        </Button>
      </div>
      <div className="flex max-h-72 flex-col gap-3 overflow-y-auto">
        {choices.map((item) => (
          <Checkbox
            key={item.key}
            checked={item.required || !hiddenKeys.includes(item.key)}
            disabled={item.required || (visible.length === 1 && visible[0].key === item.key)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? hiddenKeys.filter((key) => key !== item.key)
                  : [...hiddenKeys, item.key],
              )
            }
          >
            {item.label}
            {item.required && (
              <span className="ml-2 text-xs text-[var(--app-text-secondary)]">
                {t('table.required')}
              </span>
            )}
          </Checkbox>
        ))}
      </div>
    </div>
  )
}
