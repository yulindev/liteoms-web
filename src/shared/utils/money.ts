/** 金额使用整数分拆分显示，避免大金额先除以一百后产生浮点舍入偏差。 */
export function formatMoney(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`
}
