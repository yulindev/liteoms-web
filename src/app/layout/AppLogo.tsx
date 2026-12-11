import { Tooltip } from 'antd'
import { useTranslation } from 'react-i18next'

/** 品牌图形使用项目 SVG，与普通工具图标分开；点击通过工作区统一导航。 */
export function AppLogo({ onHome }: { onHome: () => void }) {
  const { t } = useTranslation()
  return (
    <Tooltip title={t('shell.brand')}>
      <button
        type="button"
        aria-label={t('shell.brand')}
        onClick={onHome}
        className="flex h-14 w-full cursor-pointer items-center justify-center border-0 bg-transparent"
      >
        <img
          src="/logo.svg"
          alt=""
          width={32}
          height={32}
        />
      </button>
    </Tooltip>
  )
}
