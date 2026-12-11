import { useTranslation } from 'react-i18next'
import { Popconfirm } from 'antd'
import type { PopconfirmProps } from 'antd'
import { useLayoutEffect, useState } from 'react'

import { usePageActive } from '../../hooks/page-lifecycle'

/** 临时确认层随页面隐藏关闭；确认动作和参数仍沿用原生组件。 */
export function PagePopconfirm(props: PopconfirmProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const active = usePageActive()
  const [open, setOpen] = useState(props.defaultOpen ?? false)
  // Activity 隐藏会执行清理；清掉临时展示状态，回到页面时不重新弹出。
  useLayoutEffect(() => () => setOpen(false), [])
  return (
    <Popconfirm
      {...props}
      open={active && (props.open ?? open)}
      onOpenChange={(value) => {
        setOpen(value)
        props.onOpenChange?.(value)
      }}
    />
  )
}
