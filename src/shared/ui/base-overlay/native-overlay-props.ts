import type { BaseOverlayProps } from './base-overlay-types'

/** 穷举公共属性，防止业务状态泄漏到原生弹层；新增公共属性必须同步登记。 */
const COMMON_KEYS: Record<keyof BaseOverlayProps, true> = {
  open: true,
  title: true,
  description: true,
  headerExtra: true,
  contentWidth: true,
  size: true,
  mode: true,
  sessionKey: true,
  children: true,
  submitting: true,
  loading: true,
  error: true,
  onRetry: true,
  submitDisabled: true,
  submitText: true,
  cancelText: true,
  showCancel: true,
  dirty: true,
  beforeClose: true,
  onRequestClose: true,
  onSubmit: true,
  submitFormId: true,
  footer: true,
  footerExtra: true,
  submitButtonProps: true,
  cancelButtonProps: true,
}
/** 只剥离已声明公共字段，返回值保持调用方原生属性类型。 */
export function nativeOverlayProps<T extends BaseOverlayProps>(
  props: T,
): Omit<T, keyof BaseOverlayProps> {
  return Object.fromEntries(
    Object.entries(props).filter(([key]) => !Object.hasOwn(COMMON_KEYS, key)),
  ) as Omit<T, keyof BaseOverlayProps>
}
