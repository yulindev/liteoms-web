import { t } from '../../../shared/i18n'
import { Alert, Button, Input } from 'antd'
import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { UserScopeContext } from '../../../shared/hooks/user-scope'
import { getRequestError, HttpError } from '../../../shared/api/http-client'
import { record } from '../../../shared/api/validation'
import { writeAccess } from '../api/access-api'
import type { AccessWrite } from '../api/access-api'

/** 恢复记录严格限制路径、方法与幂等键，密码仅保留当前内存。 */
function parse(value: unknown): AccessWrite | undefined {
  if (
    record(value) &&
    typeof value.path === 'string' &&
    /^\/(users|roles|menus)(\/\d+(\/(roles|permissions|status|password-resets))?)?$/.test(
      value.path,
    ) &&
    (value.method === 'POST' || value.method === 'PUT' || value.method === 'DELETE') &&
    record(value.body) &&
    typeof value.body.request_id === 'string' &&
    (value.secretRequired === undefined || typeof value.secretRequired === 'boolean')
  ) {
    return {
      path: value.path,
      method: value.method,
      body: { ...value.body, request_id: value.body.request_id },
      secretRequired: value.secretRequired,
    }
  }
}
/** 管理写入串行化，未知结果只允许原请求恢复；失败授权不自动重试。 */
export function useAccessMutation(onSuccess: () => void, namespace: string) {
  const scope = useContext(UserScopeContext)
  const key = 'liteoms.access.pending.v1:' + scope + ':' + namespace
  const [pending, setPending] = useState<AccessWrite | undefined>(() => {
    if (!scope) {
      return undefined
    }
    try {
      return parse(JSON.parse(sessionStorage.getItem(key) ?? 'null'))
    } catch {
      return undefined
    }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [password, setPassword] = useState('')
  const lock = useRef(false)
  useLayoutEffect(
    () => () => {
      setPassword('')
      setPending((prior) => {
        if (!prior || !('password' in prior.body)) {
          return prior
        }
        const body = { ...prior.body }
        delete body.password
        return { ...prior, body, secretRequired: true }
      })
    },
    [],
  )
  async function submit(input: AccessWrite) {
    if (!scope) {
      setError(t('账号作用域未建立，请重新登录后重试。'))
      return false
    }
    if (lock.current) {
      return false
    }
    lock.current = true
    setBusy(true)
    setError(undefined)
    try {
      const saved = { ...input, body: { ...input.body } }
      if ('password' in saved.body) {
        delete saved.body.password
        saved.secretRequired = true
      }
      sessionStorage.setItem(key, JSON.stringify(saved))
      setPending(input)
      await writeAccess(input)
      sessionStorage.removeItem(key)
      setPending(undefined)
      setPassword('')
      onSuccess()
      return true
    } catch (failure) {
      if (
        failure instanceof HttpError &&
        failure.status !== undefined &&
        [400, 403, 404, 409].includes(failure.status)
      ) {
        sessionStorage.removeItem(key)
        setPending(undefined)
      }
      setError(
        getRequestError(failure, t('操作未确认，请使用原请求重试；版本冲突请刷新后重新核对。')),
      )
      return false
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const notice = (
    <>
      {error && (
        <Alert
          type="error"
          title={error}
        />
      )}{' '}
      {pending && (
        <Alert
          type="warning"
          title={t('存在待确认操作，新操作已暂时禁用')}
          description={
            <div className="flex flex-wrap items-center gap-3">
              {pending.secretRequired && (
                <Input.Password
                  aria-label={t('原操作密码')}
                  placeholder={t('重新输入原操作中的密码')}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
              <Button
                loading={busy}
                disabled={!!pending.secretRequired && !password}
                onClick={() =>
                  void submit({
                    ...pending,
                    body: { ...pending.body, ...(pending.secretRequired ? { password } : {}) },
                  })
                }
              >
                {t('使用原请求确认结果')}
              </Button>
            </div>
          }
        />
      )}
    </>
  )
  return { busy, blocked: busy || !!pending, pending, error, submit, notice }
}
