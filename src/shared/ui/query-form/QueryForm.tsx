import { Alert, Col, Form, Row } from 'antd'
import type { FormItemProps } from 'antd'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { FormField } from '../form-fields/FormField'
import { isFieldVisible } from '../form-fields/form-field-types'
import { queryLayout, resolveSpan } from './query-layout'
import { QueryFormActions } from './QueryFormActions'
import { useQueryLayout } from './use-query-layout'
import type { QueryFormProps } from './query-form-types'

export type { QueryFormProps } from './query-form-types'

/** 可独立或嵌入 SearchTable，折叠字段挂载并保值，不标记编辑草稿。 */
export function QueryForm<T extends object>(props: QueryFormProps<T>) {
  const { i18n, t } = useTranslation()
  // 值、布局、折叠和提交互斥属于当前查询实例。
  const [internalForm] = Form.useForm<T>()
  const form = props.form ?? internalForm
  const id = useId()
  const [internalCollapsed, setCollapsed] = useState(props.defaultCollapsed ?? true)
  const collapsed = props.collapsed ?? internalCollapsed
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  const [errorField, setErrorField] = useState<FormItemProps['name']>()
  // 仅订阅业务可见性结果，普通输入不重排整个查询布局。
  Form.useWatch(
    (values: T) =>
      props.columns
        .filter((column) =>
          typeof column.visible === 'function'
            ? column.visible({ form, values })
            : column.visible !== false,
        )
        .map((column) => column.key)
        .join('|'),
    form,
  )
  const fields = props.columns.filter((column) => isFieldVisible(column, form))
  const { width, actionWidth, containerRef, actionsRef } = useQueryLayout(
    i18n.language.startsWith('en') ? 300 : 260,
  )
  const defaultSpan = width >= 1200 ? 6 : width >= 992 ? 8 : width >= 576 ? 12 : 24
  const spans = fields.map((column) =>
    resolveSpan(width, { ...props.grid?.column, ...column.colProps }, defaultSpan),
  )
  const gutter = props.grid?.gutter ?? [16, 16]
  const horizontal = Array.isArray(gutter) ? gutter[0] : gutter
  const gap = typeof horizontal === 'number' ? horizontal : 16
  const minActionSpan = Math.min(24, Math.ceil(((actionWidth + gap) * 24) / (width + gap)))
  const actionSpan = Math.max(
    minActionSpan,
    resolveSpan(width, undefined, props.grid?.actionSpan ?? defaultSpan),
  )
  const layout = queryLayout(spans, actionSpan, props.collapsedRows, collapsed)
  function changeCollapsed(next: boolean) {
    setCollapsed(next)
    props.onCollapsedChange?.(next)
  }
  useEffect(() => {
    if (errorField !== undefined && (!collapsed || !layout.needsCollapse)) {
      form.scrollToField(errorField, { focus: true })
    }
  }, [errorField, collapsed, layout.needsCollapse, form])
  async function search(values: T) {
    if (lock.current || props.disabled || props.loading) {
      return
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      await props.onSearch?.(values)
    } catch {
      setError(t('query.error'))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function reset() {
    if (lock.current || props.loading || props.disabled) {
      return
    }
    form.resetFields()
    props.onReset?.()
    if (props.searchOnReset !== false) {
      form.submit()
    }
  }
  return (
    <div
      ref={containerRef}
      className="min-w-0"
    >
      <Form<T>
        {...props.formProps}
        form={form}
        name={props.formProps?.name ?? `query-${id}`}
        initialValues={props.initialValues}
        layout={props.formProps?.layout ?? 'vertical'}
        disabled={props.disabled}
        onFinish={search}
        onFinishFailed={({ errorFields, outOfDate }) => {
          if (!outOfDate && errorFields[0]) {
            setErrorField(errorFields[0].name)
            changeCollapsed(false)
          }
        }}
      >
        {error && (
          <Alert
            type="error"
            showIcon
            title={error}
            className="mb-4"
          />
        )}
        <Row
          id={`query-fields-${id}`}
          gutter={gutter}
        >
          {fields.map((column, index) => (
            <Col
              key={column.key}
              data-query-field={column.key}
              span={spans[index]}
              style={{ display: index >= layout.visibleCount ? 'none' : undefined }}
            >
              <FormField
                column={column}
                form={form}
              />
            </Col>
          ))}
          <Col
            span={actionSpan}
            offset={layout.offset}
            data-query-actions="true"
          >
            <QueryFormActions
              options={props}
              actionsRef={actionsRef}
              collapsed={collapsed}
              needsCollapse={layout.needsCollapse}
              onToggle={() => changeCollapsed(!collapsed)}
              onReset={reset}
              loading={!!props.loading || busy}
              regionId={`query-fields-${id}`}
            />
          </Col>
        </Row>
      </Form>
    </div>
  )
}
