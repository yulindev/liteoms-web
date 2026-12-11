import { i18next } from './index'
/** 展示语言不改变业务时区：接口UTC时间统一按上海时区展示，空值安全回退。 */
export function formatDateTime(value: string | number | Date): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(i18next.language, {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}
/** 数量使用语言分组格式；订单和库存提交仍使用原整数。 */
export function formatQuantity(value: number): string {
  return new Intl.NumberFormat(i18next.language, { maximumFractionDigits: 0 }).format(value)
}
