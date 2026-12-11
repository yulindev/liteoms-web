import type { BaseOverlaySize } from './base-overlay-types'
/** 统一四档尺寸，避免各页面散落任意宽度。 */
export const BASE_OVERLAY_WIDTHS: Record<BaseOverlaySize, number> = {
  small: 480,
  medium: 640,
  large: 800,
  extraLarge: 960,
}

/** 特殊宽度仍受容器视口上限约束；无效配置回退语义尺寸。 */
export function overlayWidth(size: BaseOverlaySize, custom?: number) {
  return custom !== undefined && Number.isFinite(custom) && custom > 0
    ? custom
    : BASE_OVERLAY_WIDTHS[size]
}
