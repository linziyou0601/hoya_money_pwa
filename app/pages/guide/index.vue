<template>
  <SimpleLayout>
    <template #header-left>
      <!-- Title -->
      <div class="flex items-center">
        <UButton variant="ghost" @click="$router.back()">
          <UIcon name="i-heroicons-arrow-left-solid" class="w-5 h-5" />
        </UButton>
        <h1 class="text-xl font-bold">{{ $t('guide.title') }}</h1>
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
        <!-- Introduction (前言) -->
        <div class="glass-sm rounded-xl p-6 mb-8">
          <TextTreeTextList :text-items="introContent" />
        </div>

        <!-- Sections (目錄結構) -->
        <div class="space-y-6">
          <div 
            v-for="section in guideData.index.items" 
            :key="section.id"
            class="glass-sm rounded-xl p-6"
          >
            <!-- Section Title -->
            <div class="mb-4">
              <h2 class="text-2xl font-bold mb-2">{{ section.title }}</h2>
              <p class="text-muted leading-relaxed">{{ section.description }}</p>
            </div>

            <!-- Section Items -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <NuxtLink
                v-for="item in section.items"
                :key="item.id" 
                :to="`/guide/${section.id}/${item.id}`"
                class="block"
              >
                <!-- Item (Subsection) -->
                <div class="glass glass-hoverable rounded-xl p-6 transition-shadow duration-200 h-full">
                  <div class="flex flex-col gap-1 h-full">
                    <!-- Item (Subsection) Title -->
                    <h3 class="text-lg font-semibold text-primary-600 dark:text-primary-500">
                      {{ item.title }}
                    </h3>

                    <!-- Item (Subsection) Subtitle -->
                    <p class="text-sm text-muted flex-1">{{ item.description }}</p>

                    <!-- Arrow -->
                    <div class="flex justify-end">
                      <UIcon name="i-heroicons-arrow-right-solid" class="w-4 h-4 text-primary-600 dark:text-primary-500" />
                    </div>
                  </div>
                </div>
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template #footer-left> 
      <div class="flex items-center gap-4 mb-4 md:mb-0">
        <NuxtLink to="/welcome" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('common.back_to_home') }}
        </NuxtLink>
        <NuxtLink to="/privacy" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('privacy.title') }}
        </NuxtLink>
        <NuxtLink to="/terms" class="text-muted hover:text-primary-600 dark:hover:text-primary-500 transition-colors">
          {{ $t('terms.title') }}
        </NuxtLink>
      </div>
    </template>
  </SimpleLayout>
</template>

<script lang="ts" setup>
import type { TextItem, UserGuide } from '~/types/item'
import { getUserGuide, getUserGuideContent } from '~/utils/contentData'

// 頁面元資料
definePageMeta({
  layout: false
})

// 多語言設定
const { locale } = useI18n()

// 完整目錄結構
const guideData = computed<UserGuide>(() => {
  return getUserGuide(locale.value)
})

// 前言內容
const introContent = computed<TextItem[]>(() => {
  return getUserGuideContent(locale.value, 'intro')
})
</script>