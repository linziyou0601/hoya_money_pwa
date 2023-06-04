import { createI18n } from 'vue-i18n'
import zh_TW from '~/locales/zh_TW.js'
import zh_CN from '~/locales/zh_CN.js'
import en from '~/locales/en.js'

export default defineNuxtPlugin(({ vueApp }) => {
  const i18n = createI18n({
    legacy: false,
    globalInjection: true,
    locale: 'zh-TW',
    messages: {
      'zh-TW': zh_TW,
      'zh-CN': zh_CN,
      'en': en
    },
    strategy: 'no_prefix'
  })

  vueApp.use(i18n)
})