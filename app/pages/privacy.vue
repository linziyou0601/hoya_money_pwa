<template>
  <IntroLayout :hidden-footer-links="['privacy']">
    <template #header-left>
      <UButton variant="ghost" @click="$router.back()">
        <UIcon name="i-heroicons-arrow-left-solid" class="w-5 h-5" />
      </UButton>
      <h1 class="text-xl font-bold">{{ $t('privacy.title') }}</h1>
    </template>

    <template #main>
      <div class="max-w-4xl mx-auto glass-sm rounded-xl p-6">
        <TextTreeTextList :text-items="privacyPolicyContent" />
      </div>
    </template>
  </IntroLayout>
</template>

<script lang="ts" setup>
import type { TextItem } from '~/types/item'
import { getPrivacyPolicy } from '~/utils/contentData'

const { locale } = useI18n()

const privacyPolicyContent = computed(() => {
  return getPrivacyPolicy(locale.value) as TextItem[]
})
</script>