import { Alert, Button, Skeleton } from 'antd'
import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { BaseOverlayProps } from './base-overlay-types'

/** 内容反馈与重试保留原输入；读取状态与提交状态互相独立。 */
export function BaseOverlayBody({
  options,
  bodyRef,
  submitError,
  children,
}: {
  options: BaseOverlayProps
  bodyRef: RefObject<HTMLDivElement | null>
  submitError?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div
      data-base-overlay-body="true"
      ref={bodyRef}
      className="min-w-0 [&>:not(:first-child)]:mt-4"
    >
      {(options.error || submitError) && (
        <Alert
          type="error"
          showIcon
          title={options.error ?? submitError}
          action={options.onRetry && <Button onClick={options.onRetry}>{t('重试')}</Button>}
        />
      )}
      {options.loading ? <Skeleton active /> : children}
    </div>
  )
}
