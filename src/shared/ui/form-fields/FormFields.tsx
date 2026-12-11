import { Col, Form, Row } from 'antd'
import type { FormInstance } from 'antd'

import { FormField } from './FormField'
import { isFieldVisible } from './form-field-types'
import type { FormColumn, FormGrid } from './form-field-types'

/** 普通表单字段集合；条件变化时重排栅格，不替换 Form 实例。 */
export function FormFields<T extends object>({
  columns,
  form,
  grid,
}: {
  columns: FormColumn<T>[]
  form: FormInstance<T>
  grid?: FormGrid
}) {
  const fields = () => (
    <Row gutter={grid?.gutter ?? [16, 16]}>
      {columns
        .filter((column) => isFieldVisible(column, form))
        .map((column) => (
          <Col
            key={column.key}
            span={24}
            {...grid?.column}
            {...column.colProps}
          >
            <FormField
              column={column}
              form={form}
            />
          </Col>
        ))}
    </Row>
  )
  if (!columns.some((column) => typeof column.visible === 'function')) {
    return fields()
  }
  return (
    <Form.Item
      noStyle
      shouldUpdate
    >
      {fields}
    </Form.Item>
  )
}
