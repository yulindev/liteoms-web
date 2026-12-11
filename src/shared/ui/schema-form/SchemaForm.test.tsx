import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Button, Form, Input, Select } from 'antd'
import { expect, it, vi } from 'vitest'

import { SchemaForm } from './SchemaForm'

it('不生成按钮，外部 Form 实例提交嵌套字段并保留字段校验', async () => {
  const save = vi.fn()
  function Page() {
    const [form] = Form.useForm<{ recipient: { phone: string } }>()
    return (
      <>
        <SchemaForm
          form={form}
          onFinish={save}
          columns={[
            {
              key: 'phone',
              name: ['recipient', 'phone'],
              label: '收件电话',
              element: <Input />,
              rules: [{ required: true, message: '请填写电话' }],
            },
          ]}
        />
        <Button onClick={() => form.submit()}>业务保存</Button>
      </>
    )
  }
  render(<Page />)
  expect(screen.getAllByRole('button')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: '业务保存' }))
  await screen.findByText('请填写电话')
  fireEvent.change(screen.getByLabelText('收件电话'), { target: { value: '12345678' } })
  fireEvent.click(screen.getByRole('button', { name: '业务保存' }))
  await waitFor(() => expect(save).toHaveBeenCalledWith({ recipient: { phone: '12345678' } }))
})

it('字段依赖驱动条件显示、控件属性及重新校验，不自动清理业务字段', async () => {
  const save = vi.fn()
  render(
    <>
      <SchemaForm<{ kind: string; password: string; confirm: string }>
        onFinish={save}
        initialValues={{ kind: 'normal', password: 'first' }}
        formProps={{ id: 'linked-form' }}
        grid={{ column: { span: 12 } }}
        columns={[
          { key: 'kind', label: '类型', element: <Input /> },
          { key: 'password', label: '密码', element: <Input /> },
          {
            key: 'confirm',
            label: '确认密码',
            dependencies: ['password'],
            visible: ({ values }) => values.kind === 'secure',
            render: ({ values }) => <Input placeholder={`匹配${values.password}`} />,
            rules: [
              ({ getFieldValue }) => ({
                validator: async (_, value) => {
                  if (value !== getFieldValue('password')) {
                    throw new Error('密码不一致')
                  }
                },
              }),
            ],
          },
          { key: 'status', label: '可选状态', element: <Select options={[]} />, visible: false },
        ]}
      />
      <Button
        htmlType="submit"
        form="linked-form"
      >
        业务保存
      </Button>
    </>,
  )
  expect(screen.queryByLabelText('确认密码')).toBeNull()
  fireEvent.change(screen.getByLabelText('类型'), { target: { value: 'secure' } })
  const confirm = await screen.findByLabelText('确认密码')
  expect((confirm as HTMLInputElement).placeholder).toBe('匹配first')
  fireEvent.change(confirm, { target: { value: 'first' } })
  fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'second' } })
  await screen.findByText('密码不一致')
  expect((screen.getByLabelText('确认密码') as HTMLInputElement).placeholder).toBe('匹配second')
  fireEvent.click(screen.getByRole('button', { name: '业务保存' }))
  expect(save).not.toHaveBeenCalled()
})
