import { useId, useLayoutEffect, useRef } from 'react'
import { Form } from 'antd'
import type { FormInstance } from 'antd'
import { BaseModal } from '../../../shared/ui/base-modal/BaseModal'
import { SchemaForm } from '../../../shared/ui/schema-form/SchemaForm'
import type { FormColumn } from '../../../shared/ui/schema-form/SchemaForm'
import type { ReactNode } from 'react'

/** 简单资料编辑复用公共弹层和表单，授权树等复杂内容使用独立抽屉。 */
export function AccessEditorModal<T extends object>({
  title,
  initialValues,
  columns,
  busy,
  error,
  onClose,
  onSubmit,
  sensitiveFields,
}: {
  title: string
  initialValues: Partial<T>
  columns: FormColumn<T>[]
  busy: boolean
  error?: ReactNode
  onClose: () => void
  onSubmit: (values: T) => Promise<void>
  sensitiveFields?: Parameters<FormInstance<T>['resetFields']>[0]
}) {
  const formId = useId()
  // Activity 隐藏会清理布局副作用，只重置明确声明的敏感字段，保留其他草稿。
  const [form] = Form.useForm<T>()
  const sensitive = useRef(sensitiveFields)
  sensitive.current = sensitiveFields
  useLayoutEffect(
    () => () => {
      if (sensitive.current?.length) {
        form.resetFields(sensitive.current)
      }
    },
    [form],
  )
  return (
    <BaseModal
      open
      mode="edit"
      size="medium"
      title={title}
      submitting={busy}
      submitFormId={formId}
      onRequestClose={onClose}
    >
      {error}
      <SchemaForm<T>
        form={form}
        formProps={{ id: formId }}
        initialValues={initialValues}
        columns={columns}
        disabled={busy}
        onFinish={onSubmit}
      />
    </BaseModal>
  )
}
