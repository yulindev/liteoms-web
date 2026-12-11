import type { ButtonProps, FormInstance, FormProps } from 'antd'
import type { FormColumn, FormGrid } from '../form-fields/form-field-types'

/** 查询区统一管理操作列，不开放外部 offset。 */
export interface QueryGrid extends FormGrid {
  actionSpan?: number
}
/** 查询只发出已校验条件，不内置请求、分页和存储。 */
export interface QueryFormProps<T extends object> {
  columns: FormColumn<T>[]
  form?: FormInstance<T>
  initialValues?: FormProps<T>['initialValues']
  onSearch?: (values: T) => void | Promise<unknown>
  onReset?: () => void
  searchOnReset?: boolean
  loading?: boolean
  disabled?: boolean
  collapsedRows?: number
  defaultCollapsed?: boolean
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  grid?: QueryGrid
  searchButtonProps?: Omit<ButtonProps, 'onClick' | 'htmlType' | 'loading' | 'disabled' | 'form'>
  resetButtonProps?: Omit<ButtonProps, 'onClick' | 'htmlType' | 'disabled' | 'form'>
  formProps?: Omit<
    FormProps<T>,
    | 'children'
    | 'form'
    | 'initialValues'
    | 'onFinish'
    | 'disabled'
    | 'onReset'
    | 'onFinishFailed'
    | 'scrollToFirstError'
  >
}
