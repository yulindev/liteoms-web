import { AccessContext } from '../shared/access/access'
import { UserScopeContext } from '../shared/hooks/user-scope'
import { useTranslation } from 'react-i18next'
import { Button, Result, Space, Spin } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'

import { t } from '../shared/i18n'
import { getSessionUser, login, logout } from '../features/auth/api/auth-api'
import type { LoginCredentials, SessionUser } from '../features/auth/api/auth-api'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { getRequestError, HttpError, sessionEvents } from '../shared/api/http-client'
import { DictionaryProvider } from '../shared/dictionaries/use-dictionary'
import { clearCurrentDictionaryCache } from '../shared/dictionaries/store'

import { clearNavigation } from './navigation/navigation-selectors'
import { AdminLayout } from './AdminLayout'
import { clearTabPaths } from './workspace/tab-storage'

/** 区分会话检查期间、检查失败以及已确认的登录状态。 */
type SessionState =
  { status: 'checking' | 'unavailable' | 'guest' } | { status: 'authenticated'; user: SessionUser }

/** 将登录请求错误转为可安全展示的提示。 */
function getLoginError(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.status === 400) {
      return t('登录请求无效，请检查输入后重试。')
    }
    if (error.status === 401) {
      return t('账号或密码错误。')
    }
  }

  return getRequestError(error, t('暂时无法登录，请稍后重试。'))
}

/** 建立会话守卫，并根据服务端会话展示登录页或后台首页。 */
export function App() {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  // 会话和错误仅保存在当前页面内存中。
  const [session, setSession] = useState<SessionState>({ status: 'checking' })
  const [errorMessage, setErrorMessage] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  // 重试序号用于重新执行会话检查。
  const [checkAttempt, setCheckAttempt] = useState(0)
  // 同步拦截同一次渲染内连续触发的写请求。
  const mutationPending = useRef(false)
  const [accessLoading, setAccessLoading] = useState(false)

  const sessionUserRef = useRef<SessionUser | undefined>(undefined)
  sessionUserRef.current = session.status === 'authenticated' ? session.user : undefined
  useEffect(() => {
    let controller: AbortController | undefined
    let disposed = false
    function refreshAccess() {
      if (!sessionUserRef.current) {
        return
      }
      controller?.abort()
      controller = new AbortController()
      const current = controller
      setAccessLoading(true)
      void getSessionUser(current.signal)
        .then((value) => {
          if (!disposed && !current.signal.aborted) {
            setSession((prior) =>
              prior.status === 'authenticated'
                ? value
                  ? { status: 'authenticated', user: value }
                  : { status: 'guest' }
                : prior,
            )
          }
        })
        .catch(() => {
          if (!disposed && !current.signal.aborted) {
            setSession({ status: 'unavailable' })
          }
        })
        .finally(() => {
          if (!disposed && !current.signal.aborted) {
            setAccessLoading(false)
          }
        })
    }
    window.addEventListener('liteoms:access-changed', refreshAccess)
    window.addEventListener('focus', refreshAccess)
    return () => {
      disposed = true
      controller?.abort()
      window.removeEventListener('liteoms:access-changed', refreshAccess)
      window.removeEventListener('focus', refreshAccess)
    }
  }, [])
  useEffect(() => {
    /** 已登录业务请求返回 401 时，移除受保护页面并提示重新登录。 */
    function handleExpired() {
      if (sessionUserRef.current) {
        clearTabPaths(sessionUserRef.current)
        clearNavigation(sessionUserRef.current)
      }
      clearCurrentDictionaryCache()
      setSession({ status: 'guest' })
      setErrorMessage(t('会话已失效，请重新登录。'))
    }

    sessionEvents.addEventListener('expired', handleExpired)
    return () => sessionEvents.removeEventListener('expired', handleExpired)
  }, [])

  useEffect(() => {
    // 清理时取消旧查询，避免页面卸载或重试后应用过时结果。
    const controller = new AbortController()

    void getSessionUser(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted) {
          setSession(user ? { status: 'authenticated', user } : { status: 'guest' })
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSession({ status: 'unavailable' })
        }
      })

    return () => controller.abort()
  }, [checkAttempt])

  /** 重新检查服务端会话，无需再次提交密码。 */
  function retrySessionCheck() {
    setSession({ status: 'checking' })
    setCheckAttempt((attempt) => attempt + 1)
  }

  /** 登录后查询用户，确认 Cookie 可用才进入后台。 */
  async function handleLogin(credentials: LoginCredentials) {
    if (mutationPending.current) {
      return
    }
    mutationPending.current = true
    setIsSubmitting(true)
    setErrorMessage(undefined)
    try {
      await login(credentials)
      try {
        // 登录接口仅设置 Cookie，当前用户以会话查询结果为准。
        const user = await getSessionUser()
        if (user) {
          setSession({ status: 'authenticated', user })
        } else {
          setErrorMessage(t('无法建立登录会话，请确认浏览器允许 Cookie 后重试。'))
        }
      } catch {
        setSession({ status: 'unavailable' })
      }
    } catch (error) {
      setErrorMessage(getLoginError(error))
    } finally {
      mutationPending.current = false
      setIsSubmitting(false)
    }
  }

  /** 退出成功或会话已失效时清理界面，未知结果保留重试入口。 */
  async function handleLogout() {
    if (mutationPending.current) {
      return
    }
    mutationPending.current = true
    setIsSubmitting(true)
    setErrorMessage(undefined)
    try {
      await logout()
      clearCurrentDictionaryCache()
      if (session.status === 'authenticated') {
        clearTabPaths(session.user)
        clearNavigation(session.user)
      }
      setSession({ status: 'guest' })
    } catch {
      setErrorMessage(t('暂时无法确认是否已退出，请重试。'))
    } finally {
      mutationPending.current = false
      setIsSubmitting(false)
    }
  }

  if (session.status === 'checking') {
    return (
      <main
        className="grid min-h-dvh place-items-center bg-[var(--app-bg)] p-4"
        role="status"
      >
        <Space>
          <Spin aria-hidden />
          {t('正在检查会话')}
        </Space>
      </main>
    )
  }

  if (session.status === 'unavailable') {
    return (
      <main className="grid min-h-dvh place-items-center bg-[var(--app-bg)] p-4">
        <Result
          status="error"
          title={t('暂时无法确认会话')}
          subTitle={t('请稍后重试。')}
          extra={
            <Button
              type="primary"
              onClick={retrySessionCheck}
            >
              {t('重试')}
            </Button>
          }
        />
      </main>
    )
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          session.status === 'authenticated' ? (
            <Navigate
              to="/"
              replace
            />
          ) : (
            <LoginPage
              onLogin={handleLogin}
              isSubmitting={isSubmitting}
              errorMessage={errorMessage}
            />
          )
        }
      />
      <Route
        path="/*"
        element={
          session.status === 'authenticated' ? (
            <UserScopeContext value={String(session.user.id)}>
              <AccessContext value={session.user.access}>
                <div inert={accessLoading}>
                  <DictionaryProvider
                    key={String(session.user.id)}
                    scope={String(session.user.id)}
                  >
                    <AdminLayout
                      key={String(session.user.id)}
                      user={session.user}
                      isLoggingOut={isSubmitting}
                      errorMessage={errorMessage}
                      onLogout={handleLogout}
                      onPasswordChanged={() => {
                        clearCurrentDictionaryCache()
                        clearTabPaths(session.user)
                        clearNavigation(session.user)
                        setErrorMessage(t('密码修改成功，请重新登录。'))
                        setSession({ status: 'guest' })
                      }}
                    />
                  </DictionaryProvider>
                </div>
                {accessLoading && (
                  <div
                    className="fixed inset-0 z-50 grid place-items-center bg-black/10"
                    role="status"
                  >
                    <Spin />
                  </div>
                )}
              </AccessContext>
            </UserScopeContext>
          ) : (
            <Navigate
              to="/login"
              replace
            />
          )
        }
      />
    </Routes>
  )
}
