/** 網頁的標題與語言：標題照目前的頁面與語系，有名稱的頁是頁面的名稱接產品的名稱，其餘只寫產品的名稱；html 的 lang 照語系，切語言時隨著換；元件在 setup 裡呼叫 */

import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import { PAGE_TITLES } from '@/constants/site'
import { pickLocale } from '@/locales'

/**
 * 接上網頁的標題與語言。
 */
export function useDocumentHead(): void {
  const route = useRoute()
  const { locale, t } = useI18n()

  // 頁面或語系換了，重寫標題與 lang
  watchEffect(() => {
    const key = Object.entries(PAGE_TITLES).find(([path]) => path === route.path)?.[1]
    document.documentElement.lang = pickLocale([locale.value])
    document.title = key
      ? t('site.pageTitle', { name: t('site.name'), page: t(`site.${key}`) })
      : t('site.name')
  })
}
