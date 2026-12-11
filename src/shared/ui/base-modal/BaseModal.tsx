import { BaseOverlayHeader } from '../base-overlay/BaseOverlayHeader'
import { nativeOverlayProps } from '../base-overlay/native-overlay-props'
import { Grid, Modal } from 'antd'
import { Fragment } from 'react'
import type { BaseModalProps } from '../base-overlay/base-overlay-types'
import { overlayWidth } from '../base-overlay/base-overlay-sizes'
import { useBaseOverlayController } from '../base-overlay/use-base-overlay'
import { BaseOverlayContext } from '../base-overlay/base-overlay-context'
import { BaseOverlayBody } from '../base-overlay/BaseOverlayBody'
import { BaseOverlayFooter } from '../base-overlay/BaseOverlayFooter'
export type { BaseModalProps } from '../base-overlay/base-overlay-types'

/** 居中公共容器；Ant Design继续负责遮罩和焦点，业务决定提交结果及关闭。 */
export function BaseModal(props: BaseModalProps) {
  const controller = useBaseOverlayController(props)
  const screens = Grid.useBreakpoint()
  const padding = screens.sm === false ? 16 : 20
  const {
    open,
    title,
    description,
    headerExtra,
    contentWidth,
    size = 'medium',
    mode,
    sessionKey,
    children,
    footer,
  } = props
  const { styles, classNames, destroyOnHidden = true, mask, ...native } = nativeOverlayProps(props)
  const controls = {
    busy: controller.busy,
    requestClose: controller.requestClose,
    runSubmit: controller.runSubmit,
  }
  const edit = mode !== 'view' && mode !== 'navigation'
  // 受保护字段放在透传之后；页面临时隐藏时禁止销毁表单。
  return (
    <>
      <Modal
        {...native}
        open={controller.visible}
        centered={native.centered ?? true}
        width={overlayWidth(size, contentWidth)}
        style={{ ...native.style, maxWidth: 'calc(100vw - 32px)' }}
        title={
          <BaseOverlayHeader
            title={title}
            description={description}
            extra={headerExtra}
            busy={controller.busy}
          />
        }
        footer={
          footer === null ? null : (
            <BaseOverlayFooter
              options={props}
              controls={controls}
              setHost={controller.setFooterHost}
            />
          )
        }
        destroyOnHidden={destroyOnHidden && !open}
        keyboard={!controller.busy && native.keyboard !== false}
        closable={!controller.busy && native.closable !== false}
        mask={
          typeof mask === 'boolean'
            ? mask && { closable: !edit }
            : { ...mask, closable: edit ? false : (mask?.closable ?? true) }
        }
        onCancel={(event) => {
          void controller.requestClose(event.type === 'keydown' ? 'escape' : 'dismiss')
        }}
        styles={(info) => {
          const custom = typeof styles === 'function' ? styles(info) : styles
          return {
            ...custom,
            container: {
              ...custom?.container,
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'calc(100dvh - 32px)',
              padding: 0,
            },
            header: {
              padding: `${padding}px 48px 16px ${padding}px`,
              margin: 0,
              flexShrink: 0,
              ...custom?.header,
            },
            body: {
              padding,
              ...custom?.body,
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            },
            footer: {
              margin: 0,
              padding: `12px ${padding}px`,
              borderTop: '1px solid var(--app-border)',
              flexShrink: 0,
              ...custom?.footer,
            },
          }
        }}
        classNames={(info) => {
          const custom = typeof classNames === 'function' ? classNames(info) : classNames
          return { ...custom }
        }}
      >
        <BaseOverlayContext
          value={{
            ...controls,
            footerHost: controller.footerHost,
            layerToken: controller.layerToken,
          }}
        >
          <Fragment key={sessionKey}>
            <BaseOverlayBody
              options={props}
              bodyRef={controller.bodyRef}
              submitError={controller.submitError}
            >
              {children}
            </BaseOverlayBody>
          </Fragment>
        </BaseOverlayContext>
      </Modal>
      {controller.contextHolder}
    </>
  )
}
