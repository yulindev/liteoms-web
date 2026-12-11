import type { ReactNode } from 'react'
import type { ButtonProps, ModalProps, DrawerProps } from 'antd'

/** 尺寸是内容宽度预设，始终受视口可用宽度限制。 */
export type BaseOverlaySize = 'small' | 'medium' | 'large' | 'extraLarge'
export type BaseCloseReason = 'cancel' | 'dismiss' | 'escape'
export type BaseOverlayMode = 'edit' | 'view' | 'navigation'
/** 业务决定提交结果与是否关闭；容器只保证提交互斥和关闭检查。 */
export interface BaseOverlayProps {
  open: boolean
  title: ReactNode
  description?: ReactNode
  headerExtra?: ReactNode
  size?: BaseOverlaySize
  contentWidth?: number
  mode?: BaseOverlayMode
  sessionKey?: string | number
  children?: ReactNode
  submitting?: boolean
  loading?: boolean
  error?: ReactNode
  onRetry?: () => void
  submitDisabled?: boolean
  submitText?: ReactNode
  cancelText?: ReactNode
  showCancel?: boolean
  dirty?: boolean | (() => boolean)
  beforeClose?: (reason: BaseCloseReason) => boolean | Promise<boolean>
  onRequestClose?: (reason: BaseCloseReason) => void
  onSubmit?: () => void | Promise<unknown>
  /** 外部保存按钮关联原生表单；校验通过后由 SchemaForm 接管异步提交保护。 */
  submitFormId?: string
  footer?: ReactNode | ((controls: BaseOverlayControls) => ReactNode)
  footerExtra?: ReactNode
  submitButtonProps?: Omit<ButtonProps, 'onClick' | 'loading' | 'disabled' | 'htmlType'>
  cancelButtonProps?: Omit<ButtonProps, 'onClick' | 'loading'>
}
export interface BaseOverlayControls {
  busy: boolean
  requestClose: (reason?: BaseCloseReason) => Promise<void>
  runSubmit: (action?: () => void | Promise<unknown>) => Promise<void>
}
/** 原生外观和语义扩展保留，受控状态和保护回调不允许透传覆盖。 */
export type BaseModalProps = BaseOverlayProps &
  Omit<
    ModalProps,
    | keyof BaseOverlayProps
    | 'onCancel'
    | 'onOk'
    | 'confirmLoading'
    | 'okText'
    | 'okButtonProps'
    | 'width'
    | 'destroyOnClose'
  >
export type BaseDrawerProps = BaseOverlayProps &
  Omit<
    DrawerProps,
    keyof BaseOverlayProps | 'onClose' | 'size' | 'width' | 'height' | 'destroyOnClose'
  >
