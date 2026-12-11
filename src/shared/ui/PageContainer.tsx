import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'

/** 页面容器只管理内容尺寸和间距，表格页铺满，设置页可选择限宽。 */
export function PageContainer({
  children,
  narrow = false,
}: {
  children: ReactNode
  narrow?: boolean
}) {
  // 订阅语言变化，更新界面文案但保留组件实例和草稿。
  useTranslation()

  return (
    <main
      className={
        narrow
          ? 'mx-auto w-full max-w-3xl p-3 wrap-anywhere lg:p-4 [&>:not(:first-child)]:mt-4'
          : 'w-full p-3 wrap-anywhere lg:p-4 [&>:not(:first-child)]:mt-4'
      }
    >
      {children}
    </main>
  )
}
