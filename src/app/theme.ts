import type { ThemeConfig } from 'antd'

/** 内容区域以 12、16、20px 为主；图标、标签等控件内部微间距保留组件默认值。 */
export const APP_THEME: ThemeConfig = {
  token: {
    padding: 16,
    paddingLG: 20,
    paddingXL: 20,
    marginSM: 12,
    margin: 16,
    marginLG: 20,
    marginXL: 20,
    marginXXL: 20,
    marginXS: 10,
  },
  components: { Card: { bodyPadding: 16, headerPadding: 16 }, Form: { itemMarginBottom: 16 } },
}
