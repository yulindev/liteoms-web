import { useBaseOverlay } from './base-overlay-context'
import { Modal } from 'antd'
import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { usePageActive } from '../../hooks/page-lifecycle'
import type { BaseOverlayProps, BaseCloseReason } from './base-overlay-types'

/** 全部自定义容器共用栈；底层原生组件仍负责遮罩、焦点和键盘事件。 */
const layers: { token: symbol; parent?: symbol }[] = []
/** 只管理本次弹层会话；隐藏不等于关闭，不取消写入，不自动重试。 */
export function useBaseOverlayController(props: BaseOverlayProps) {
  const { t } = useTranslation()
  const active = usePageActive()
  const parentToken = useBaseOverlay()?.layerToken
  const bodyRef = useRef<HTMLDivElement>(null)
  const identity = useRef(Symbol('overlay'))
  const generation = useRef(0)
  const closePending = useRef(false)
  const submitPending = useRef(false)
  const [localSubmitting, setLocalSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string>()
  const [footerHost, setFooterHost] = useState<HTMLDivElement | null>(null)
  const [modal, contextHolder] = Modal.useModal()
  const confirmationRef = useRef<{ destroy: () => void } | undefined>(undefined)
  const latest = useRef({ props, active })
  latest.current = { props, active }
  const busy = !!props.submitting || localSubmitting
  useLayoutEffect(() => {
    const token = identity.current
    if (props.open && active) {
      // 子层的Layout Effect先执行；父层随后注册时插在子层之前，保证最上层正确。
      const childIndex = layers.findIndex((layer) => layer.parent === token)
      const layer = { token, parent: parentToken }
      if (childIndex >= 0) {
        layers.splice(childIndex, 0, layer)
      } else {
        layers.push(layer)
      }
    }
    return () => {
      const index = layers.findIndex((layer) => layer.token === token)
      if (index >= 0) {
        layers.splice(index, 1)
      }
    }
  }, [props.open, active, parentToken])
  useEffect(() => {
    const epoch = ++generation.current
    closePending.current = false
    if (!props.open || !active) {
      confirmationRef.current?.destroy()
    }
    return () => {
      generation.current = epoch + 1
      confirmationRef.current?.destroy()
    }
  }, [props.open, props.sessionKey, active])
  function hasChanges() {
    const current = latest.current.props
    if (typeof current.dirty === 'function') {
      return current.dirty()
    }
    if (typeof current.dirty === 'boolean') {
      return current.dirty
    }
    if (current.mode === 'view' || current.mode === 'navigation') {
      return false
    }
    return !!bodyRef.current?.querySelector('[data-page-dirty="true"]')
  }
  async function requestClose(reason: BaseCloseReason = 'cancel') {
    if (
      closePending.current ||
      submitPending.current ||
      latest.current.props.submitting ||
      !latest.current.props.open ||
      !latest.current.active ||
      layers.at(-1)?.token !== identity.current
    ) {
      return
    }
    closePending.current = true
    const started = generation.current
    try {
      if (hasChanges()) {
        const confirmation = modal.confirm({
          title: t('放弃未保存的编辑？'),
          content: t('overlay.discardDescription'),
          okText: t('放弃并继续'),
          cancelText: t('保留编辑'),
          okButtonProps: { danger: true },
        })
        confirmationRef.current = confirmation
        const discard = await confirmation
        confirmationRef.current = undefined
        if (!discard) {
          return
        }
      }
      if (
        started !== generation.current ||
        latest.current.props.submitting ||
        submitPending.current
      ) {
        return
      }
      if (latest.current.props.beforeClose && !(await latest.current.props.beforeClose(reason))) {
        return
      }
      if (
        started !== generation.current ||
        latest.current.props.submitting ||
        submitPending.current ||
        !latest.current.props.open ||
        !latest.current.active ||
        layers.at(-1)?.token !== identity.current
      ) {
        return
      }
      latest.current.props.onRequestClose?.(reason)
    } catch {
      if (started === generation.current) {
        setSubmitError(t('overlay.closeError'))
      }
    } finally {
      if (started === generation.current) {
        closePending.current = false
      }
    }
  }
  async function runSubmit(action = latest.current.props.onSubmit) {
    if (
      !action ||
      submitPending.current ||
      latest.current.props.submitting ||
      !latest.current.props.open ||
      !latest.current.active
    ) {
      return
    }
    submitPending.current = true
    // 隐藏页面仍接收当前操作结果，但切换编辑对象后不展示旧会话的错误。
    const submittedSession = latest.current.props.sessionKey
    setLocalSubmitting(true)
    setSubmitError(undefined)
    try {
      await action()
    } catch {
      if (submittedSession === latest.current.props.sessionKey) {
        setSubmitError(t('overlay.submitError'))
      }
    } finally {
      submitPending.current = false
      setLocalSubmitting(false)
    }
  }
  return {
    active,
    layerToken: identity.current,
    visible: props.open && active,
    busy,
    bodyRef,
    footerHost,
    setFooterHost,
    requestClose,
    runSubmit,
    contextHolder,
    submitError,
  }
}
