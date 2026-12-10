import { Modal } from 'antd'
import type { ModalProps } from 'antd'
import { usePageActive } from '../hooks/page-lifecycle'
/** 沿用原生 Modal 配置；隐藏页面时释放焦点与滚动锁，保留普通表单草稿。 */
export function PageModal(props: ModalProps) {
  const active = usePageActive()
  return <Modal {...props} open={!!props.open && active} />
}
