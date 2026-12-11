import { describe, expect, it } from 'vitest'

import { queryLayout, resolveSpan } from './query-layout'

describe('查询布局', () => {
  it('两行包含操作区，展开后保留全部字段并计算最后一行偏移', () => {
    expect(queryLayout(Array(8).fill(6), 6)).toMatchObject({
      visibleCount: 7,
      hiddenCount: 1,
      rows: 2,
      offset: 0,
    })
    expect(queryLayout(Array(8).fill(6), 6, 2, false)).toMatchObject({
      visibleCount: 8,
      rows: 3,
      offset: 18,
    })
    expect(queryLayout([6, 6], 6)).toMatchObject({ needsCollapse: false, offset: 6 })
  })
  it('跨列及整行按实际占位排布，操作区放不下时换行', () => {
    expect(queryLayout([12, 8], 6)).toMatchObject({ rows: 2, offset: 18 })
    expect(queryLayout([24, 12, 12], 8)).toMatchObject({
      visibleCount: 2,
      offset: 4,
      needsCollapse: true,
    })
    expect(queryLayout([24], 24, 1)).toMatchObject({ visibleCount: 0, rows: 1, offset: 0 })
    expect(queryLayout([], 8)).toMatchObject({ visibleCount: 0, offset: 16 })
  })
  it('响应式 span 按容器宽度选择，未指定的断点继承前一档', () => {
    const columns = { xs: 24, sm: 12, xl: { span: 6 } }
    expect(resolveSpan(380, columns)).toBe(24)
    expect(resolveSpan(1024, columns)).toBe(12)
    expect(resolveSpan(1440, columns)).toBe(6)
  })
})
