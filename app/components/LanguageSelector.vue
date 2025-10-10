<template>
  <UButton
    icon="i-heroicons-language-solid"
    :label="currentLanguageCode"
    variant="ghost"
    size="sm"
    :aria-label="$t('other.setting.general.language')"
    @click="toggleLanguage"
  />
</template>

<script lang="ts" setup>
const { locale, setLocale } = useI18n()

const LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'zh-TW', label: '繁' },
  { code: 'zh-CN', label: '简' }
] as const

const currentLanguageCode = computed<string>(() => {
  const language = LANGUAGES.find(lang => lang.code === locale.value)
  return language?.label || 'EN'
})

/**
 * 切換語言
 */
const toggleLanguage = (): void => {
  const currentIndex = LANGUAGES.findIndex(lang => lang.code === locale.value)
  const nextIndex = (currentIndex + 1) % LANGUAGES.length
  const nextLanguage = LANGUAGES[nextIndex]
  if (nextLanguage) {
    setLocale(nextLanguage.code)
  }
}
</script>