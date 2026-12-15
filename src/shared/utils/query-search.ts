/** 业务查询条件编码：空值不进入 URL，不序列化表单对象或敏感正文。 */
export function encodeQuery(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value))
    }
  }
  params.sort()
  return params.size ? '?' + params.toString() : ''
}
