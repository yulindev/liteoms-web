import type { ColProps } from 'antd'

/** 按容器宽度选择原生断点，避免大屏窄抽屉沿用整屏四列。 */
const BREAKPOINTS = [
  ['xs', 0],
  ['sm', 576],
  ['md', 768],
  ['lg', 992],
  ['xl', 1200],
  ['xxl', 1600],
] as const
/** 解析当前有效 span；查询布局不采用人工 offset/order。 */
export function resolveSpan(width: number, props?: ColProps, fallback = 24) {
  let span = props?.span ?? fallback
  for (const [name, min] of BREAKPOINTS) {
    if (width < min) {
      break
    }
    const config = props?.[name]
    if (typeof config === 'number') {
      span = config
    } else if (typeof config === 'object' && config?.span !== undefined) {
      span = config.span
    }
  }
  return Math.min(24, Math.max(1, Math.floor(Number(span) || fallback)))
}
/** 顺序模拟 Row 换行，支持长字段跨列及完整占行。 */
function arrange(spans: number[], actionSpan: number) {
  let row = 1
  let used = 0
  for (const span of spans) {
    if (used + span > 24) {
      row++
      used = 0
    }
    used += span
  }
  if (used + actionSpan > 24) {
    row++
    used = 0
  }
  return { rows: row, offset: 24 - used - actionSpan }
}
/** 折叠保留有序前缀并预留操作区，两者共用同一套排布结果。 */
export function queryLayout(
  spans: number[],
  actionSpan: number,
  collapsedRows = 2,
  collapsed = true,
) {
  const limit = Math.max(1, Math.floor(collapsedRows) || 2)
  const all = arrange(spans, actionSpan)
  const needsCollapse = all.rows > limit
  let visibleCount = spans.length
  if (collapsed && needsCollapse) {
    visibleCount = 0
    for (let count = 1; count <= spans.length; count++) {
      if (arrange(spans.slice(0, count), actionSpan).rows > limit) {
        break
      }
      visibleCount = count
    }
  }
  return {
    ...arrange(spans.slice(0, visibleCount), actionSpan),
    visibleCount,
    needsCollapse,
    hiddenCount: spans.length - visibleCount,
  }
}
