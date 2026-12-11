import { BaseOverlayHeader } from '../base-overlay/BaseOverlayHeader'
import { nativeOverlayProps } from '../base-overlay/native-overlay-props'
import { Drawer, Grid } from 'antd'
import { Fragment } from 'react'
import type { BaseDrawerProps } from '../base-overlay/base-overlay-types'
import { overlayWidth } from '../base-overlay/base-overlay-sizes'
import { useBaseOverlayController } from '../base-overlay/use-base-overlay'
import { BaseOverlayContext } from '../base-overlay/base-overlay-context'
import { BaseOverlayBody } from '../base-overlay/BaseOverlayBody'
import { BaseOverlayFooter } from '../base-overlay/BaseOverlayFooter'
export type { BaseDrawerProps } from '../base-overlay/base-overlay-types'

/** 编辑默认右侧向左展开；小屏只调整尺寸，不切换容器类型或重建会话。 */
export function BaseDrawer(props: BaseDrawerProps) {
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
  const { styles, destroyOnHidden = true, mask, ...native } = nativeOverlayProps(props)
  const controls = {
    busy: controller.busy,
    requestClose: controller.requestClose,
    runSubmit: controller.runSubmit,
  }
  const edit = mode !== 'view' && mode !== 'navigation'
  return (
    <>
      <Drawer
        {...native}
        open={controller.visible}
        placement={native.placement ?? 'right'}
        size={screens.sm === false ? '100%' : overlayWidth(size, contentWidth)}
        resizable={false}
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
        closable={!controller.busy && native.closable !== false ? { placement: 'end' } : false}
        mask={
          typeof mask === 'boolean'
            ? mask && { closable: !edit }
            : { ...mask, closable: edit ? false : (mask?.closable ?? true) }
        }
        onClose={(event) => {
          void controller.requestClose(event.type === 'keydown' ? 'escape' : 'dismiss')
        }}
        styles={(info) => {
          const custom = typeof styles === 'function' ? styles(info) : styles
          return {
            ...custom,
            wrapper: { ...custom?.wrapper, maxWidth: '100vw' },
            header: { padding, flexShrink: 0, ...custom?.header },
            body: {
              padding,
              ...custom?.body,
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
            },
            footer: { padding: `12px ${padding}px`, flexShrink: 0, ...custom?.footer },
          }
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
      </Drawer>
      {controller.contextHolder}
    </>
  )
}
