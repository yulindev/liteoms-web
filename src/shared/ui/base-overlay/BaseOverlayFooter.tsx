import { Button } from 'antd'
import { useTranslation } from 'react-i18next'
import type { BaseOverlayProps, BaseOverlayControls } from './base-overlay-types'

interface BaseOverlayFooterProps {
  options: BaseOverlayProps
  controls: BaseOverlayControls
  setHost: (host: HTMLDivElement | null) => void
}
/** 标准按钮固定右侧；表单或业务动作通过宿主进入同一操作区。 */
export function BaseOverlayFooter({ options, controls, setHost }: BaseOverlayFooterProps) {
  const { t } = useTranslation()
  if (options.footer === null) {
    return null
  }
  if (options.footer !== undefined) {
    return typeof options.footer === 'function' ? options.footer(controls) : options.footer
  }
  return (
    <div
      data-base-overlay-footer="true"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <div className="min-w-0 text-[var(--app-text-secondary)]">{options.footerExtra}</div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {options.showCancel !== false && (
          <Button
            autoInsertSpace={false}
            {...options.cancelButtonProps}
            disabled={controls.busy || options.cancelButtonProps?.disabled}
            onClick={() => {
              void controls.requestClose('cancel')
            }}
          >
            {options.cancelText ??
              t(
                options.mode === 'view' || options.mode === 'navigation' ? 'overlay.close' : '取消',
              )}
          </Button>
        )}
        <fieldset
          className="m-0 min-w-0 border-0 p-0"
          disabled={controls.busy || options.submitDisabled || options.loading}
        >
          <div ref={setHost} />
        </fieldset>
        {(options.onSubmit || options.submitFormId) && (
          <Button
            autoInsertSpace={false}
            {...options.submitButtonProps}
            aria-label={
              options.submitButtonProps?.['aria-label'] ??
              (typeof options.submitText === 'string'
                ? options.submitText
                : options.submitText === undefined
                  ? t('保存')
                  : undefined)
            }
            aria-busy={controls.busy}
            type="primary"
            htmlType={options.submitFormId ? 'submit' : 'button'}
            form={options.submitFormId}
            loading={controls.busy}
            disabled={controls.busy || options.submitDisabled || options.loading}
            onClick={() => {
              if (!options.submitFormId) {
                void controls.runSubmit()
              }
            }}
          >
            {options.submitText ?? t('保存')}
          </Button>
        )}
      </div>
    </div>
  )
}
