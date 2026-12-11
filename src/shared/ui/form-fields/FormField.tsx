import { Form } from 'antd'
import type { FormInstance } from 'antd'

import type { FormColumn } from './form-field-types'

/** 依赖声明控制局部渲染，校验和值绑定仍交给原生 Form.Item。 */
export function FormField<T extends object>({
  column,
  form,
}: {
  column: FormColumn<T>
  form: FormInstance<T>
}) {
  // 外层依赖用于更新控件属性，内层依赖用于原生关联校验。
  const { itemProps, dependencies } = column
  const dependencyPaths = dependencies ?? itemProps?.dependencies
  const item = () => (
    <Form.Item
      {...itemProps}
      className={['mb-0 min-w-0', itemProps?.className].filter(Boolean).join(' ')}
      name={column.name ?? column.key}
      label={column.label}
      rules={column.rules}
      extra={column.extra}
      dependencies={dependencyPaths}
    >
      {column.render ? column.render({ form, values: form.getFieldsValue(true) }) : column.element}
    </Form.Item>
  )
  if (!column.render) {
    return item()
  }
  return (
    <Form.Item
      noStyle
      dependencies={dependencyPaths}
      shouldUpdate={dependencyPaths ? undefined : true}
    >
      {item}
    </Form.Item>
  )
}
