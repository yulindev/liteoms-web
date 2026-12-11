import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ModalProps } from 'antd'

import { BaseModal } from './BaseModal'

/** 间距接管后仍须完整保留原生语义节点、样式及关闭行为。 */
it.each(['object', 'callback'] as const)('BaseModal 兼容 %s 形式的语义样式扩展', async (mode) => {
  const cancel = vi.fn()
  const resolveClasses = vi.fn(() => ({ body: 'custom-body', header: 'custom-header' }))
  const classes: ModalProps['classNames'] = mode === 'callback' ? resolveClasses : resolveClasses()
  render(
    <BaseModal
      open
      title="扩展弹框"
      footer={null}
      classNames={classes}
      styles={{ body: { color: 'red' } }}
      onRequestClose={cancel}
    >
      <p>正文内容</p>
    </BaseModal>,
  )
  const content = await screen.findByText('正文内容')
  expect(content.closest('.custom-body')).not.toBeNull()
  expect((content.closest('.custom-body') as HTMLElement).style.color).toBe('red')
  expect(screen.getByText('扩展弹框').closest('.custom-header')).not.toBeNull()
  if (mode === 'callback') {
    expect(resolveClasses).toHaveBeenCalledWith(
      expect.objectContaining({ props: expect.objectContaining({ open: true }) }),
    )
  }
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(cancel).toHaveBeenCalledTimes(1)
})
