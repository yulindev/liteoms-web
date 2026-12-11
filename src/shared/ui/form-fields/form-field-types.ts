import type { ColProps, FormInstance, FormItemProps, RowProps } from 'antd'
import type { ReactNode } from 'react'

/** 渲染函数只读取表单；请求和关联值清理由业务处理。 */
export interface FormFieldContext<T extends object> {
  form: FormInstance<T>
  values: T
}
/** 两类表单共享字段协议，保留原生绑定、校验和嵌套路径。 */
export interface FormColumn<T extends object> {
  key: string
  name?: FormItemProps['name']
  label: ReactNode
  element?: ReactNode
  render?: (context: FormFieldContext<T>) => ReactNode
  visible?: boolean | ((context: FormFieldContext<T>) => boolean)
  dependencies?: FormItemProps['dependencies']
  colProps?: ColProps
  rules?: FormItemProps['rules']
  extra?: ReactNode
  itemProps?: Omit<FormItemProps, 'name' | 'label' | 'children' | 'rules' | 'extra'>
}
/** 提交表单默认单列，间距统一由栅格管理。 */
export interface FormGrid {
  column?: ColProps
  gutter?: RowProps['gutter']
}
/** 业务可见性不等于查询折叠，不在渲染中清理关联值。 */
export function isFieldVisible<T extends object>(column: FormColumn<T>, form: FormInstance<T>) {
  return typeof column.visible === 'function'
    ? column.visible({ form, values: form.getFieldsValue(true) })
    : column.visible !== false
}
