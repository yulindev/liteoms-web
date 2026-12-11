import { Alert, Form } from 'antd'
import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useBaseOverlay } from '../base-overlay/base-overlay-context'
import { FormFields } from '../form-fields/FormFields'
import type { SchemaFormProps } from './schema-form-types'

export type { SchemaFormProps } from './schema-form-types'
export type { FormColumn, FormGrid } from '../form-fields/form-field-types'

/** 无按钮的提交表单；校验通过后进入互斥保护，外部只需 form.submit。 */
export function SchemaForm<T extends object>({
  columns,
  form,
  initialValues,
  onFinish,
  grid,
  layout = 'vertical',
  disabled,
  submitting,
  trackDraft = true,
  children,
  formProps,
}: SchemaFormProps<T>) {
  const { t } = useTranslation()
  // 名称、字段、草稿及提交锁只属于当前实例。
  const formId = useId()
  const [internalForm] = Form.useForm<T>()
  const actualForm = form ?? internalForm
  const overlay = useBaseOverlay()
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string>()
  async function finish(values: T) {
    if (lock.current || disabled || submitting || overlay?.busy) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      if (overlay) {
        await overlay.runSubmit(() => onFinish(values))
      } else {
        await onFinish(values)
      }
    } catch {
      setError(t('overlay.submitError'))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <Form<T>
      {...formProps}
      form={actualForm}
      name={formProps?.name ?? `liteoms-${formId}`}
      initialValues={initialValues}
      layout={layout}
      disabled={disabled || submitting || busy || overlay?.busy}
      data-page-dirty={trackDraft && dirty ? 'true' : undefined}
      scrollToFirstError={formProps?.scrollToFirstError ?? { focus: true }}
      onValuesChange={(changed, values) => {
        if (trackDraft) {
          setDirty(true)
        }
        formProps?.onValuesChange?.(changed, values)
      }}
      onFinish={finish}
    >
      {error && (
        <Alert
          type="error"
          showIcon
          title={error}
          className="mb-4"
        />
      )}
      <FormFields
        columns={columns}
        form={actualForm}
        grid={grid}
      />
      {children}
    </Form>
  )
}
