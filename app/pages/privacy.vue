<template>
  <SimpleLayout>
    <template #header-left>
      <!-- Title -->
      <div class="flex items-center">
        <UButton variant="ghost" @click="$router.back()">
          <UIcon name="i-heroicons-arrow-left-solid" class="w-5 h-5" />
        </UButton>
        <h1 class="text-xl font-bold">{{ $t('privacy.title') }}</h1>
      </div>
    </template>

    <template #header-right> 
      <!-- Actions -->
      <div class="flex items-center gap-4">
        <!-- Language Selector -->
        <LanguageSelector />
        
        <!-- Theme Toggle -->
        <ColorModeButton />
      </div>
    </template>

    <template #main>
      <div class="max-w-4xl mx-auto">
        <div class="glass-sm rounded-xl p-6">
          <TextTreeTextList :text-items="privacyPolicyContent" />
        </div>
      </div>
    </template>

    <template #footer-left> 
      <div class="flex items-center gap-4 mb-4 md:mb-0">
        <NuxtLink to="/welcome" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('common.back_to_home') }}
        </NuxtLink>
        <NuxtLink to="/terms" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('terms.title') }}
        </NuxtLink>
      </div>
    </template>
  </SimpleLayout>
</template>

<script lang="ts" setup>
import type { TextItem } from '~/types/item'
import { getPrivacyPolicy } from '~/utils/contentData'

// 頁面元資料
definePageMeta({
  layout: false
})

// 多語言設定
const { locale } = useI18n()

// 計算屬性
const privacyPolicyContent = computed(() => {
  return getPrivacyPolicy(locale.value) as TextItem[]
})
</script>