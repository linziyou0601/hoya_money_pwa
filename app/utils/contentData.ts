import privacyPolicy from '~/assets/privacy_policy.json'
import termsOfService from '~/assets/terms_of_service.json'

export const getPrivacyPolicy = (locale: string) => {
  const localeKey = locale === 'en' ? 'en' : locale === 'zh-CN' ? 'zh_CN' : 'zh_TW'
  return privacyPolicy[localeKey] || privacyPolicy['zh_TW']
}

export const getTermsOfService = (locale: string) => {
  const localeKey = locale === 'en' ? 'en' : locale === 'zh-CN' ? 'zh_CN' : 'zh_TW'
  return termsOfService[localeKey] || termsOfService['zh_TW']
}