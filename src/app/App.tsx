import { Button, Result, Space, Spin } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { getSessionUser, login, logout } from '../features/auth/api/auth-api'
import type { LoginCredentials, SessionUser } from '../features/auth/api/auth-api'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { getRequestError, HttpError, sessionEvents } from '../shared/api/http-client'
import { AdminLayout } from './AdminLayout'
import { DictionaryProvider } from '../shared/dictionaries/use-dictionary'
import { clearCurrentDictionaryCache } from '../shared/dictionaries/store'
import { clearTabPaths } from './route-tabs/tab-storage'

/** 区分会话检查期间、检查失败以及已确认的登录状态。 */
type SessionState =
  | { status: 'checking' | 'unavailable' | 'guest' }
  | { status: 'authenticated'; user: SessionUser }

/** 将登录请求错误转为可安全展示的提示。 */
function getLoginError(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.status === 400) return '登录请求无效，请检查输入后重试。'
    if (error.status === 401) return '账号或密码错误。'
  }

  return getRequestError(error, '暂时无法登录，请稍后重试。')
}

/** 建立会话守卫，并根据服务端会话展示登录页或后台首页。 */
export function App() {
  // 会话和错误仅保存在当前页面内存中。
  const [session, setSession] = useState<SessionState>({ status: 'checking' })
  const [errorMessage, setErrorMessage] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  // 重试序号用于重新执行会话检查。
  const [checkAttempt, setCheckAttempt] = useState(0)
  // 同步拦截同一次渲染内连续触发的写请求。
  const mutationPending = useRef(false)

  useEffect(() => {
    /** 已登录业务请求返回 401 时，移除受保护页面并提示重新登录。 */
    function handleExpired() {
      clearCurrentDictionaryCache()
      setSession({ status: 'guest' })
      setErrorMessage('会话已失效，请重新登录。')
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
        if (!controller.signal.aborted) setSession({ status: 'unavailable' })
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
    if (mutationPending.current) return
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
          setErrorMessage('无法建立登录会话，请确认浏览器允许 Cookie 后重试。')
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
    if (mutationPending.current) return
    mutationPending.current = true
    setIsSubmitting(true)
    setErrorMessage(undefined)
    try {
      await logout()
      clearCurrentDictionaryCache()
      if (session.status === 'authenticated') clearTabPaths(session.user.username)
      setSession({ status: 'guest' })
    } catch {
      setErrorMessage('暂时无法确认是否已退出，请重试。')
    } finally {
      mutationPending.current = false
      setIsSubmitting(false)
    }
  }

  if (session.status === 'checking') {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#f5f5f5] p-4" role="status">
        <Space><Spin aria-hidden />正在检查会话</Space>
      </main>
    )
  }

  if (session.status === 'unavailable') {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#f5f5f5] p-4">
        <Result
          status="error"
          title="暂时无法确认会话"
          subTitle="请稍后重试。"
          extra={<Button type="primary" onClick={retrySessionCheck}>重试</Button>}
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
            <Navigate to="/" replace />
          ) : (
            <LoginPage onLogin={handleLogin} isSubmitting={isSubmitting} errorMessage={errorMessage} />
          )
        }
      />
      <Route path="/*" element={session.status === 'authenticated' ? (
        <DictionaryProvider key={session.user.username + ':' + session.user.role} scope={session.user.username + ':' + session.user.role}><AdminLayout key={session.user.username + ':' + session.user.role} user={session.user} isLoggingOut={isSubmitting} errorMessage={errorMessage} onLogout={handleLogout}
          onPasswordChanged={() => { clearCurrentDictionaryCache(); clearTabPaths(session.user.username); setErrorMessage('密码修改成功，请重新登录。'); setSession({ status: 'guest' }) }} /></DictionaryProvider>
      ) : <Navigate to="/login" replace />} />
    </Routes>
  )
}
