import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from 'antd'
import type { ButtonProps } from 'antd'
import type { BaseOverlayControls } from './base-overlay-types'

/** 表单通过上下文把操作区放到底部，保留React表单上下文，不复制字段或业务请求。 */
export interface BaseOverlayContextValue extends BaseOverlayControls {
  footerHost: HTMLDivElement | null
  layerToken: symbol
}
export const BaseOverlayContext = createContext<BaseOverlayContextValue | undefined>(undefined)
export const useBaseOverlay = () => useContext(BaseOverlayContext)

/** 自定义明细操作也可进入固定底部；原生提交按钮显式关联所在表单提交回调。 */
export function BaseOverlayActions({
  children,
  onSubmit,
}: {
  children: ReactNode
  onSubmit?: () => void
}) {
  const overlay = useBaseOverlay()
  if (!overlay) {
    return <>{children}</>
  }
  if (!overlay.footerHost) {
    return null
  }
  return createPortal(
    <div
      className="flex flex-wrap items-center justify-end gap-3"
      onClickCapture={(event) => {
        if (!(event.target instanceof Element)) {
          return
        }
        const button = event.target.closest('button')
        if (!button) {
          return
        }
        if (overlay.busy) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        if (button.type === 'submit' && onSubmit) {
          event.preventDefault()
          onSubmit()
        }
      }}
    >
      {children}
    </div>,
    overlay.footerHost,
  )
}
/** 自定义底部取消按钮必须通过统一关闭保护，不直接调用业务关闭。 */
export function BaseOverlayCloseButton(props: Omit<ButtonProps, 'onClick'>) {
  const overlay = useBaseOverlay()
  return (
    <Button
      {...props}
      disabled={props.disabled || overlay?.busy}
      onClick={() => {
        void overlay?.requestClose('cancel')
      }}
    />
  )
}
