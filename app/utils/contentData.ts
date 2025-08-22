import privacyPolicy from '~/assets/privacy_policy.json'
import termsOfService from '~/assets/terms_of_service.json'
import userGuide from '~/assets/user_guide.json'
import type { TextItem, UserGuide } from '~/types/item'
import { isLevelArrayType, isLevelObjectType } from '~/types/item'

/**
 * 取得隱私政策內容
 * @param locale - 語言代碼
 * @returns 隱私政策內容
 */
export const getPrivacyPolicy = (locale: string) => {
  const localeKey = locale === 'en' ? 'en' : locale === 'zh-CN' ? 'zh_CN' : 'zh_TW'
  return privacyPolicy[localeKey] || privacyPolicy['zh_TW']
}

/**
 * 取得服務條款內容
 * @param locale - 語言代碼
 * @returns 服務條款內容
 */
export const getTermsOfService = (locale: string) => {
  const localeKey = locale === 'en' ? 'en' : locale === 'zh-CN' ? 'zh_CN' : 'zh_TW'
  return termsOfService[localeKey] || termsOfService['zh_TW']
}

/**
 * 取得使用者指南內容
 * @param locale - 語言代碼
 * @returns 使用者指南內容
 */
export const getUserGuide = (locale: string): UserGuide => {
  const localeKey = locale === 'en' ? 'en' : locale === 'zh-CN' ? 'zh_CN' : 'zh_TW'
  return (userGuide[localeKey] || userGuide['zh_TW']) as unknown as UserGuide
}

/**
 * 取得使用者指南內容
 * @param locale - 語言代碼
 * @param section - 章節名稱
 * @param subsection - 子章節名稱
 * @returns 使用者指南內容
 */
export const getUserGuideContent = (locale: string, section: string, subsection?: string): TextItem[] => {
  const guide = getUserGuide(locale)

  // 取得第一層
  const firstLevel: TextItem[] | Record<string, TextItem[]> | undefined = guide.content[section as keyof typeof guide.content]

  // 如果第一層不存在，則返回空陣列
  if (!firstLevel) {
    return []
  }

  // [第一層存在] 如果沒有指定 subsection，則返回第一層
  if (!subsection) {
    // 如果第一層是陣列，則返回第一層，否則返回空陣列
    return isLevelArrayType(firstLevel) ? firstLevel : []
  }

  // [第一層存在且有指定 subsection] 如果第一層不是物件，則返回空陣列
  if (!isLevelObjectType(firstLevel)) {
    return []
  }

  // 取得第二層
  const secondLevel: TextItem[] | undefined = firstLevel[subsection as keyof typeof firstLevel]

  // 如果第二層不存在，則返回空陣列
  if (!secondLevel) {
    return []
  }

  // [第一層存在且第二層存在] 如果第二層不是陣列，則返回空陣列
  return isLevelArrayType(secondLevel) ? secondLevel : []
}

