import { useTranslation } from 'react-i18next'
import { Button, Col, Form, Row, Space } from 'antd'
import type { FormInstance, FormItemProps, FormProps, ColProps, RowProps } from 'antd'
import type { ReactNode } from 'react'
import { useId, useState } from 'react'

import { t } from '../i18n'

/** 字段配置：沿用 Ant Design 校验规则，自定义控件通过 element 传入。 */
export interface FormColumn<T> {
  /** 栅格启用时可覆盖单个字段宽度，例如备注类长字段占两列。 */
  colProps?: ColProps
  key: keyof T & string
  label: ReactNode
  element: ReactNode
  rules?: FormItemProps['rules']
  extra?: ReactNode
  /** 透传字段展示和校验选项，例如 validateFirst、dependencies 和 tooltip。 */
  itemProps?: Omit<FormItemProps, 'name' | 'label' | 'children' | 'rules' | 'extra'>
}

/** 栅格布局仅管理宽度和间距，字段值及校验仍由 Form 负责。 */
export interface FormGrid {
  column?: ColProps
  actions?: ColProps
  gutter?: RowProps['gutter']
}

/** 配置表单的外部状态；组件不持有业务请求。 */
export interface SchemaFormProps<T extends object> {
  /** 搜索表单不跟踪编辑草稿；业务编辑默认开启关闭保护。 */
  trackDraft?: boolean
  grid?: FormGrid
  columns: FormColumn<T>[]
  form?: FormInstance<T>
  initialValues?: FormProps<T>['initialValues']
  onFinish: (values: T) => void
  disabled?: boolean
  layout?: FormProps<T>['layout']
  actions?: ReactNode
  onReset?: () => void
  /** 透传表单原生选项；受控字段由组件明确管理，避免被覆盖。 */
  formProps?: Omit<
    FormProps<T>,
    'children' | 'form' | 'onFinish' | 'initialValues' | 'disabled' | 'layout'
  >
}

/** 根据 columns 渲染搜索或编辑表单，支持自定义操作区域。 */
export function SchemaForm<T extends object>({
  columns,
  form,
  initialValues,
  onFinish,
  disabled,
  layout = 'vertical',
  actions,
  onReset,
  formProps,
  grid,
  trackDraft = true,
}: SchemaFormProps<T>) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 搜索区和嵌套弹框可能拥有同名字段；独立表单名避免标签指向另一表单的控件。
  const formId = useId()
  // 用户输入后才标记草稿，接口回填不会触发。
  const [dirty, setDirty] = useState(false)
  /** 字段绑定只渲染一次，普通编辑表单和响应式搜索共用。 */
  function renderColumn(column: FormColumn<T>) {
    return (
      <Form.Item<Record<string, unknown>>
        {...column.itemProps}
        className={[grid && 'mb-0 min-w-0', column.itemProps?.className].filter(Boolean).join(' ')}
        key={column.key}
        name={column.key}
        label={column.label}
        rules={column.rules}
        extra={column.extra}
      >
        {column.element}
      </Form.Item>
    )
  }
  // 操作栏作为独立栅格列，随条件换行，避免与输入框挤在一起。
  const actionContent =
    actions === undefined ? (
      <Form.Item className={grid ? 'mb-0 min-w-0' : undefined}>
        <Space
          wrap
          size={12}
        >
          <Button
            type="primary"
            htmlType="submit"
          >
            {t('提交')}
          </Button>
          {onReset && <Button onClick={onReset}>{t('重置')}</Button>}
        </Space>
      </Form.Item>
    ) : (
      actions
    )
  return (
    <Form<T>
      {...formProps}
      data-page-dirty={trackDraft && dirty ? 'true' : undefined}
      onValuesChange={(changed, values) => {
        if (trackDraft) {
          setDirty(true)
        }
        formProps?.onValuesChange?.(changed, values)
      }}
      className={formProps?.className}
      name={formProps?.name ?? `liteoms-${formId}`}
      form={form}
      initialValues={initialValues}
      onFinish={onFinish}
      disabled={disabled}
      layout={layout}
    >
      {grid ? (
        <Row gutter={grid.gutter ?? [16, 16]}>
          {columns.map((column) => (
            <Col
              key={column.key}
              {...(grid.column ?? { span: 24 })}
              {...column.colProps}
            >
              {renderColumn(column)}
            </Col>
          ))}
          {actionContent != null && (
            <Col
              {...grid.column}
              {...grid.actions}
            >
              <div className="flex h-full items-end">{actionContent}</div>
            </Col>
          )}
        </Row>
      ) : (
        <>
          {columns.map(renderColumn)}
          {actionContent}
        </>
      )}
    </Form>
  )
}
