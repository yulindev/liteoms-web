import { useRef, useState } from 'react'

import { t } from '../i18n'
import { getRequestError, HttpError } from '../api/http-client'

/** 请求由调用方注入；共享 Hook 仅管理同标签页的原请求保存与恢复。 */
export function useDurableMutation<Input, Result>({
  storageKey,
  parse,
  execute,
  onSuccess,
}: {
  storageKey: string
  parse: (value: unknown) => Input | undefined
  execute: (value: Input) => Promise<Result>
  onSuccess: (value: Result) => void
}) {
  // 初始化只恢复当前协议，不自动发出写操作。
  const [pending, setPending] = useState<Input | undefined>(() => {
    try {
      return parse(JSON.parse(sessionStorage.getItem(storageKey) ?? 'null'))
    } catch {
      return
    }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const lock = useRef(false)
  /** true 表示成功或需要在外层继续确认，false 表示明确拒绝且应保留可修正表单。 */
  async function submit(input: Input): Promise<boolean> {
    if (lock.current) {
      return false
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    let saved = false
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(input))
      saved = true
      setPending(input)
      const result = await execute(input)
      sessionStorage.removeItem(storageKey)
      setPending(undefined)
      onSuccess(result)
      return true
    } catch (failure) {
      if (
        failure instanceof HttpError &&
        failure.status !== undefined &&
        [400, 403, 404, 409].includes(failure.status)
      ) {
        sessionStorage.removeItem(storageKey)
        setPending(undefined)
        setError(getRequestError(failure, t('请求被拒绝，请核对最新数据后重新确认。')))
        return false
      }
      if (!saved) {
        setError(t('无法保存原请求，请检查浏览器存储后重试。'))
        return false
      }
      setError(getRequestError(failure, t('结果待确认，请使用原请求重试，勿创建新的操作。')))
      return true
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { pending, busy, error, setError, submit }
}
