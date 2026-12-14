import { Alert, Button } from 'antd'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** 错误与旧数据并存，刷新只读取原查询，不重放业务写入。 */
export function SearchTableFeedback({
  error,
  hasData,
  loading,
  onRefresh,
  notice,
}: {
  error?: string
  hasData: boolean
  loading: boolean
  onRefresh?: () => void
  notice?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <>
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          description={hasData ? t('当前保留上次加载的数据，请刷新确认最新状态。') : undefined}
          action={
            onRefresh && (
              <Button
                autoInsertSpace={false}
                disabled={loading}
                onClick={onRefresh}
              >
                {t('重试')}
              </Button>
            )
          }
        />
      )}
      {loading && hasData && (
        <span
          role="status"
          className="text-sm text-[var(--app-text-secondary)]"
        >
          {t('正在更新数据…')}
        </span>
      )}
      {notice}
    </>
  )
}
