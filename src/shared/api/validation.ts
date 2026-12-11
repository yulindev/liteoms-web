import { HttpError } from './http-client'

/** 外部 JSON 对象的基础收窄，不接受数组。 */
export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
/** 校验非负安全整数。 */
export function integer(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}
/** 校验可用于路径的非零标识。 */
export function id(value: unknown): value is number {
  return integer(value) && value > 0
}
/** 校验分页数组，保留接口边界对未知数据的检查。 */
export function parsePage<T>(
  value: unknown,
  guard: (item: unknown) => item is T,
): { items: T[]; total: number } {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(guard) ||
    !integer(value.total)
  ) {
    throw new HttpError('invalid-response')
  }
  return { items: value.items, total: value.total }
}
