import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'

/** 资源按业务文件拆分，在构建期加载；切换语言不触发网络请求或销毁页面。 */
const resources = import.meta.glob<Record<string, string>>('./locales/*/*.json', {
  eager: true,
  import: 'default',
})
export function messagesFor(language: Language): Record<string, string> {
  return Object.assign(
    {},
    ...Object.entries(resources)
      .filter(([path]) => path.startsWith('./locales/' + language + '/'))
      .map(([, messages]) => messages),
  )
}

/** 界面语言是浏览器长期偏好，不参与业务请求与幂等摘要。 */
export type Language = 'zh-CN' | 'en-US'
export const LANGUAGE_KEY = 'liteoms.language.v1'
/** 外部存储只接受支持的语言，读取失败回退中文。 */
export function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY)
    if (saved === 'zh-CN' || saved === 'en-US') {
      return saved
    }
  } catch {
    /* 浏览器禁止存储时仍允许切换。 */
  }
  return typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('en')
    ? 'en-US'
    : 'zh-CN'
}
void i18next.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: messagesFor('zh-CN') },
    'en-US': { translation: messagesFor('en-US') },
  },
  lng: readLanguage(),
  fallbackLng: 'zh-CN',
  interpolation: { escapeValue: false },
  keySeparator: false,
  nsSeparator: false,
  returnNull: false,
})
/** 写偏好失败时只降级持久化，不中断本次切换。 */
export function changeLanguage(language: Language) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language)
  } catch {
    /* 内存降级。 */
  }
  return i18next.changeLanguage(language)
}
export { i18next }
export const t = (key: string, values: Record<string, unknown> = {}): string =>
  String(i18next.t(key, values))
