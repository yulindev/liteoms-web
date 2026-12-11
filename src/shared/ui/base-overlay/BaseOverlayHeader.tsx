import { Typography } from 'antd'
import type { ReactNode } from 'react'

/** 标题只描述任务，说明与辅助动作单独排列，不重复占用正文。 */
export function BaseOverlayHeader({
  title,
  description,
  extra,
  busy,
}: {
  title: ReactNode
  description?: ReactNode
  extra?: ReactNode
  busy: boolean
}) {
  if (!description && !extra) {
    return <>{title}</>
  }
  return (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0 wrap-anywhere">
        <div>{title}</div>
        {description && (
          <Typography.Paragraph
            className="mb-0 mt-2 text-sm font-normal"
            type="secondary"
          >
            {description}
          </Typography.Paragraph>
        )}
      </div>
      {extra && (
        <fieldset
          className="m-0 shrink-0 border-0 p-0"
          disabled={busy}
        >
          {extra}
        </fieldset>
      )}
    </div>
  )
}
