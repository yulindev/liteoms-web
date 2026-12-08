/** 计算 UTF-8 字节数，供表单使用内置数值规则。 */
export function measureUtf8Bytes(value: string): number {
  return new TextEncoder().encode(value).length
}
