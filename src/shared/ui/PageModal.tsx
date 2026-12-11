import { useTranslation } from 'react-i18next'
import { Modal } from 'antd'
import type { ModalProps } from 'antd'

import { usePageActive } from '../hooks/page-lifecycle'

/** 沿用原生 Modal 配置；隐藏页面时释放焦点与滚动锁，保留普通表单草稿。 */
export function PageModal(props: ModalProps) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  const active = usePageActive()
  // 使用官方语义节点限定正文间距；调用方可以完整替换正文类名。
  return (
    <Modal
      {...props}
      open={!!props.open && active}
      classNames={(info) => {
        // 原生参数支持对象和回调，两种形式都保留其他语义节点配置。
        const classes =
          typeof props.classNames === 'function' ? props.classNames(info) : props.classNames
        return { ...classes, body: classes?.body ?? '[&>:not(:first-child)]:mt-4' }
      }}
    />
  )
}
