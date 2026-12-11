import type { FormInstance, FormProps } from 'antd'
import type { ReactNode } from 'react'
import type { FormColumn, FormGrid } from '../form-fields/form-field-types'

/** 提交表单不生成操作按钮，外部通过 form.submit 触发校验。 */
export interface SchemaFormProps<T extends object> {
  columns: FormColumn<T>[]
  form?: FormInstance<T>
  initialValues?: FormProps<T>['initialValues']
  onFinish: (values: T) => void | Promise<unknown>
  grid?: FormGrid
  layout?: FormProps<T>['layout']
  disabled?: boolean
  submitting?: boolean
  trackDraft?: boolean
  children?: ReactNode
  formProps?: Omit<
    FormProps<T>,
    'children' | 'form' | 'onFinish' | 'initialValues' | 'disabled' | 'layout'
  >
}
