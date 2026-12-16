/** 語系：正體中文、简体中文、English 的字，與建好的 i18n */

import { createI18n } from 'vue-i18n'

import type { Locale } from '@/types/message'

import en from './en'
import zhCN from './zh-CN'
import zhTW from './zh-TW'

/** 語系的字的形狀，以正體中文為準 */
export type MessageSchema = typeof zhTW

/** 支援的語系，切換語言的選單照這個順序 */
export const LOCALES: Locale[] = ['zh-TW', 'zh-CN', 'en']

/** 每一種語言的名稱在語系裡的鍵：每一種語言寫它自己的名稱 */
export const LANGUAGE_NAMES = {
  en: 'site.languages.en',
  'zh-CN': 'site.languages.zhCN',
  'zh-TW': 'site.languages.zhTW',
} as const satisfies Record<Locale, string>

/** 整個應用程式共用的 i18n */
export const i18n = createI18n<[MessageSchema], Locale, false>({
  fallbackLocale: 'zh-TW',
  legacy: false,
  locale: 'zh-TW',
  messages: { en, 'zh-CN': zhCN, 'zh-TW': zhTW },
})

/** 寫繁體中文的地區與文字的寫法 */
const TRADITIONAL = new Set(['tw', 'hk', 'mo', 'hant'])

/**
 * 照偏好的語言挑支援的語系：完全相同的語系先用；繁體中文的地區是正體中文，其餘的中文是简体中文；其餘的語言是 English。
 * @param preferred 偏好的語言，由先到後
 * @returns 支援的語系，沒有任何偏好時是正體中文
 */
export function pickLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const exact = LOCALES.find((locale) => locale.toLowerCase() === tag.toLowerCase())
    if (exact) return exact
    const [language = '', ...rest] = tag.toLowerCase().split('-')
    if (language === 'zh') return rest.some((part) => TRADITIONAL.has(part)) ? 'zh-TW' : 'zh-CN'
    return 'en'
  }
  return 'zh-TW'
}
