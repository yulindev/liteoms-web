import { Button, Form, Space } from 'antd'
import type { FormInstance, FormItemProps, FormProps } from 'antd'
import type { ReactNode } from 'react'

/** 字段配置：沿用 Ant Design 校验规则，自定义控件通过 element 传入。 */
export interface FormColumn<T> {
  key: keyof T & string
  label: ReactNode
  element: ReactNode
  rules?: FormItemProps['rules']
  extra?: ReactNode
  /** 透传字段展示和校验选项，例如 validateFirst、dependencies 和 tooltip。 */
  itemProps?: Omit<FormItemProps, 'name' | 'label' | 'children' | 'rules' | 'extra'>
}

/** 配置表单的外部状态；组件不持有业务请求。 */
export interface SchemaFormProps<T extends object> {
  columns: FormColumn<T>[]
  form?: FormInstance<T>
  initialValues?: FormProps<T>['initialValues']
  onFinish: (values: T) => void
  disabled?: boolean
  layout?: FormProps<T>['layout']
  actions?: ReactNode
  onReset?: () => void
  /** 透传表单原生选项；受控字段由组件明确管理，避免被覆盖。 */
  formProps?: Omit<FormProps<T>, 'children' | 'form' | 'onFinish' | 'initialValues' | 'disabled' | 'layout'>
}

/** 根据 columns 渲染搜索或编辑表单，支持自定义操作区域。 */
export function SchemaForm<T extends object>({ columns, form, initialValues, onFinish, disabled, layout = 'vertical', actions, onReset, formProps }: SchemaFormProps<T>) {
  return <Form<T> {...formProps} form={form} initialValues={initialValues} onFinish={onFinish} disabled={disabled} layout={layout}>
    {columns.map((column) => <Form.Item<Record<string, unknown>> {...column.itemProps} key={column.key} name={column.key} label={column.label} rules={column.rules} extra={column.extra}>
      {column.element}
    </Form.Item>)}
    {actions === undefined ? <Form.Item><Space>
      <Button type="primary" htmlType="submit">提交</Button>
      {onReset && <Button onClick={onReset}>重置</Button>}
    </Space></Form.Item> : actions}
  </Form>
}
