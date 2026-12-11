import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ConfigProvider, Input } from 'antd'
import { StrictMode, useState } from 'react'
import type { ReactNode } from 'react'

import { BaseModal } from '../base-modal/BaseModal'
import { BaseDrawer } from '../base-drawer/BaseDrawer'
import { SchemaForm } from '../schema-form/SchemaForm'
import { PageLifecycleContext } from '../../hooks/page-lifecycle'

/** 关闭动效不参与业务断言，使用真实原生容器、表单与Portal。 */
function mount(children: ReactNode) {
  return render(
    <StrictMode>
      <ConfigProvider theme={{ token: { motion: false } }}>{children}</ConfigProvider>
    </StrictMode>,
  )
}
it('弹层按钮关联无按钮表单，校验和提交共用原表单，提交中防止重复与关闭', async () => {
  let finish!: () => void
  const save = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      }),
  )
  const close = vi.fn()
  mount(
    <BaseModal
      open
      title="编辑资料"
      submitFormId="overlay-test-form"
      size="small"
      onRequestClose={close}
    >
      <SchemaForm<{ name: string }>
        formProps={{ id: 'overlay-test-form' }}
        onFinish={save}
        columns={[
          {
            key: 'name',
            label: '资料名称',
            element: <Input />,
            rules: [{ required: true, message: '请输入资料名称' }],
          },
        ]}
      />
    </BaseModal>,
  )
  const submit = await screen.findByRole('button', { name: '保存' })
  expect(submit.closest('[data-base-overlay-footer]')).not.toBeNull()
  expect(submit.closest('form')).toBeNull()
  fireEvent.click(submit)
  await screen.findByText('请输入资料名称')
  expect(save).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('资料名称'), { target: { value: '保留值' } })
  fireEvent.click(submit)
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
  fireEvent.click(submit)
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  expect(close).not.toHaveBeenCalled()
  expect(save).toHaveBeenCalledWith({ name: '保留值' })
  await act(async () => finish())
  expect((screen.getByLabelText('资料名称') as HTMLInputElement).value).toBe('保留值')
})
it('草稿关闭先确认，保留编辑和确认放弃都走统一入口', async () => {
  const close = vi.fn()
  mount(
    <BaseModal
      open
      title="资料"
      onRequestClose={close}
    >
      <div data-page-dirty="true">
        <Input
          aria-label="草稿"
          defaultValue="原文"
        />
      </div>
    </BaseModal>,
  )
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  await screen.findAllByText('放弃未保存的编辑？')
  expect(close).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: '保留编辑' }))
  await waitFor(() => expect(screen.queryAllByText('放弃未保存的编辑？')).toHaveLength(0))
  expect((screen.getByLabelText('草稿') as HTMLInputElement).value).toBe('原文')
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  fireEvent.click(await screen.findByRole('button', { name: '放弃并继续' }))
  await waitFor(() => expect(close).toHaveBeenCalledWith('cancel'))
})
it('异步关闭检查后重新校验提交状态，不关闭已经开始提交的弹层', async () => {
  let resolve!: (value: boolean) => void
  const check = vi.fn(
    () =>
      new Promise<boolean>((done) => {
        resolve = done
      }),
  )
  const close = vi.fn()
  const page = (submitting: boolean) => (
    <StrictMode>
      <ConfigProvider theme={{ token: { motion: false } }}>
        <BaseModal
          open
          title="关闭检查"
          submitting={submitting}
          beforeClose={check}
          onRequestClose={close}
        />
      </ConfigProvider>
    </StrictMode>
  )
  const view = render(page(false))
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  expect(check).toHaveBeenCalledTimes(1)
  view.rerender(page(true))
  await act(async () => resolve(true))
  expect(close).not.toHaveBeenCalled()
})
it('更换会话标识使旧的异步关闭结果失效', async () => {
  let resolve!: (value: boolean) => void
  const check = () =>
    new Promise<boolean>((done) => {
      resolve = done
    })
  const close = vi.fn()
  const view = render(
    <BaseModal
      open
      title="会话"
      sessionKey="first"
      beforeClose={check}
      onRequestClose={close}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  view.rerender(
    <BaseModal
      open
      title="会话"
      sessionKey="second"
      beforeClose={check}
      onRequestClose={close}
    />,
  )
  await act(async () => resolve(true))
  expect(close).not.toHaveBeenCalled()
})
it('隐藏页面不触发取消、不销毁编辑字段，恢复后保留输入', async () => {
  const close = vi.fn()
  const page = (active: boolean) => (
    <PageLifecycleContext value={{ active }}>
      <BaseDrawer
        open
        title="抽屉编辑"
        onRequestClose={close}
      >
        <Input aria-label="抽屉草稿" />
      </BaseDrawer>
    </PageLifecycleContext>
  )
  const view = render(page(true))
  fireEvent.change(await screen.findByLabelText('抽屉草稿'), { target: { value: '必须保留' } })
  view.rerender(page(false))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(close).not.toHaveBeenCalled()
  view.rerender(page(true))
  expect(((await screen.findByLabelText('抽屉草稿')) as HTMLInputElement).value).toBe('必须保留')
})
it('嵌套弹层仅最上层可以申请关闭，关闭子层后父层恢复', async () => {
  const outerClose = vi.fn()
  function Nested() {
    const [child, setChild] = useState(true)
    return (
      <BaseModal
        open
        title="外层"
        mode="view"
        onRequestClose={outerClose}
      >
        {child && (
          <BaseDrawer
            open
            title="内层"
            mode="view"
            onRequestClose={() => setChild(false)}
          />
        )}
      </BaseModal>
    )
  }
  mount(<Nested />)
  const outer = within((await screen.findByText('外层')).closest('[role="dialog"]') as HTMLElement)
  const inner = within((await screen.findByText('内层')).closest('[role="dialog"]') as HTMLElement)
  fireEvent.click(outer.getByRole('button', { name: '关闭' }))
  expect(outerClose).not.toHaveBeenCalled()
  fireEvent.click(inner.getByRole('button', { name: '关闭' }))
  await waitFor(() => expect(screen.getAllByRole('button', { name: '关闭' })).toHaveLength(1))
  fireEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(outerClose).toHaveBeenCalledTimes(1)
})
it('提交异常保留内容并安全反馈，不自动关闭或重试', async () => {
  const save = vi.fn(async () => {
    throw new Error('internal-sensitive')
  })
  const close = vi.fn()
  mount(
    <BaseModal
      open
      title="失败保留"
      onSubmit={save}
      onRequestClose={close}
    >
      <Input
        aria-label="保留内容"
        defaultValue="输入"
      />
    </BaseModal>,
  )
  fireEvent.click(screen.getByRole('button', { name: '保存' }))
  await screen.findByText('操作结果尚未确认，请核对原操作结果，不要创建新的重复请求。')
  expect(screen.queryByText('internal-sensitive')).toBeNull()
  expect((screen.getByLabelText('保留内容') as HTMLInputElement).value).toBe('输入')
  expect(close).not.toHaveBeenCalled()
  expect(save).toHaveBeenCalledTimes(1)
})
it('切换编辑对象后不展示旧提交的异常信息', async () => {
  // 保持旧写入执行，但新会话不得接收旧对象的错误提示。
  let reject!: (error: Error) => void
  const pending = new Promise<void>((_, fail) => {
    reject = fail
  })
  const page = (sessionKey: string) => (
    <BaseModal
      open
      title="切换编辑对象"
      sessionKey={sessionKey}
      onSubmit={() => pending}
    />
  )
  const view = render(page('first'))
  fireEvent.click(await screen.findByRole('button', { name: '保存' }))
  view.rerender(page('second'))
  await act(async () => reject(new Error('old-request-error')))
  expect(
    screen.queryByText('操作结果尚未确认，请核对原操作结果，不要创建新的重复请求。'),
  ).toBeNull()
  await waitFor(() => {
    expect((screen.getByRole('button', { name: '保存' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
it('详情不设置保存按钮，导航抽屉可以取消整个底部', async () => {
  const close = vi.fn()
  const view = render(
    <BaseDrawer
      open
      title="只读"
      mode="view"
      onRequestClose={close}
    >
      <p>详情内容</p>
    </BaseDrawer>,
  )
  expect(await screen.findByText('详情内容')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '保存' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(close).toHaveBeenCalledTimes(1)
  view.rerender(
    <BaseDrawer
      open
      title="导航"
      mode="navigation"
      footer={null}
    >
      <p>菜单</p>
    </BaseDrawer>,
  )
  expect(within(screen.getByRole('dialog')).queryByRole('button', { name: '关闭' })).toBeNull()
})
