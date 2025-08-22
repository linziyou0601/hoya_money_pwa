<template>
  <SimpleLayout>
    <template #header-left>
      <!-- Title -->
      <div class="flex items-center">
        <UButton variant="ghost" @click="$router.back()">
          <UIcon name="i-heroicons-arrow-left-solid" class="w-5 h-5" />
        </UButton>
        <div class="flex flex-col">
          <h1 class="text-xl font-bold">{{ currentSectionTitle }}</h1>
          <p class="text-sm text-muted">{{ currentSubsectionTitle }}</p>
        </div>
      </div>
    </template>

    <template #header-right> 
      <!-- Actions -->
      <div class="flex items-center gap-4">
        <!-- Language Selector -->
        <LanguageSelector />
        
        <!-- Theme Toggle -->
        <ColorModeButton />

        <!-- Navigation Dropdown -->
        <UDropdownMenu :items="navigationItems">
          <UButton variant="outline" trailing-icon="i-heroicons-chevron-down-20-solid">
            <UIcon name="i-heroicons-list-bullet-solid" class="w-4 h-4 mr-1" />
          </UButton>
        </UDropdownMenu>
      </div>
    </template>

    <template #main>
      <div class="max-w-4xl mx-auto flex flex-col gap-4">
        <!-- Breadcrumbs -->
        <nav>
          <ol class="flex items-center gap-2 text-sm">
            <li>
              <NuxtLink to="/guide" class="text-primary-600 dark:text-primary-500 hover:underline">
                {{ guideData.index.title }}
              </NuxtLink>
            </li>
            <li class="flex items-center gap-2">
              <UIcon name="i-heroicons-chevron-right-solid" class="w-4 h-4 text-gray-400" />
              <span class="text-muted">{{ currentSectionTitle }}</span>
            </li>
            <li class="flex items-center gap-2">
              <UIcon name="i-heroicons-chevron-right-solid" class="w-4 h-4 text-gray-400" />
              <span class="font-medium">{{ currentSubsectionTitle }}</span>
            </li>
          </ol>
        </nav>

        <!-- Content -->
        <div class="glass-sm rounded-xl p-6">
          <TextTreeTextList :text-items="content" />
        </div>

        <!-- Navigation -->
        <div class="flex justify-between items-center">
          <!-- Previous Item -->
          <NuxtLink
            v-if="previousItem"
            :to="previousItem.path"
            class="flex items-center gap-2 text-primary-600 dark:text-primary-500 hover:underline"
          >
            <UIcon name="i-heroicons-arrow-left-solid" class="w-4 h-4" />
            {{ previousItem.title }}
          </NuxtLink>
          <div v-else />

          <!-- Next Item -->
          <NuxtLink
            v-if="nextItem"
            :to="nextItem.path" 
            class="flex items-center gap-2 text-primary-600 dark:text-primary-500 hover:underline"
          >
            {{ nextItem.title }}
            <UIcon name="i-heroicons-arrow-right-solid" class="w-4 h-4" />
          </NuxtLink>
          <div v-else />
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
import type { TextItem, UserGuide, UserGuideIndexItem } from '~/types/item'
import { getUserGuide, getUserGuideContent } from '~/utils/contentData'

// 路由參數
const route = useRoute()
const section = computed(() => route.params.section as string)
const subsection = computed(() => route.params.subsection as string)

// 多語言設定
const { locale } = useI18n()

interface NavigationItem {
  id: string
  title: string
  path: string
  sectionTitle: string
}

// ---------- Properties ----------
definePageMeta({
  layout: false
})

// ---------- Data ----------
// 完整目錄結構
const guideData = computed<UserGuide>(() => {
  return getUserGuide(locale.value)
})

// 從目錄結構中取得本層(第一層)資訊
const currentSection = computed<UserGuideIndexItem | undefined>(() => {
  return guideData.value.index.items?.find(s => s.id === section.value)
})
const currentSectionTitle = computed<string>(() => {
  return currentSection.value?.title || ''
})
// 從目錄結構中取得本層(第二層)資訊
const currentSubsectionTitle = computed<string>(() => {
  return currentSection.value?.items?.find(item => item.id === subsection.value)?.title || ''
})

// 本層實際內容
const content = computed<TextItem[]>(() => {
  return getUserGuideContent(locale.value, section.value, subsection.value)
})

// 構建所有項目的列表用於顯示前後小節
const allItems = computed<NavigationItem[]>(() => {
  const sections: UserGuideIndexItem[] = guideData.value.index.items ?? [];

  // 遍歷所有章
  return sections.map(section => {
    // 遍歷所有節
    return (section.items ?? [])
      // 過濾掉 id 或 title 為空的項目
      .filter(item => item.id && item.title && section.id && section.title)
      // 將項目轉換為 { id, title, path, sectionTitle } 格式
      .map(item => ({
        id: item.id!,
        title: item.title!,
        path: `/guide/${section.id}/${item.id}`,
        sectionTitle: section.title!
      }))
  }).flat()
})

// 目前小節索引
const currentIndex = computed<number>(() => {
  return allItems.value.findIndex(item => 
    item.path === `/guide/${section.value}/${subsection.value}`
  )
})

// 上一個小節
const previousItem = computed<NavigationItem | null>(() => {
  const index = currentIndex.value
  return index > 0 ? allItems.value[index - 1]! : null
})

// 下一個小節
const nextItem = computed<NavigationItem | null>(() => {
  const index = currentIndex.value
  return index < allItems.value.length - 1 ? allItems.value[index + 1]! : null
})

// 導航下拉選單（以群組方式提供，符合 UDropdownMenu 的 items 結構）
const navigationItems = computed(() => {
  const sections: UserGuideIndexItem[] = guideData.value.index.items ?? []

  // 遍歷所有章
 return sections.map(section => {
    return [
      { label: section.title, disabled: true, class: 'font-semibold' },
      // 遍歷所有節
      ...(section.items ?? []).map(item => ({
        label: item.title,
        to: `/guide/${section.id}/${item.id}`
      }))
    ]
  })
})

// ---------- Life Cycle ----------
// 如果內容為空，導向 404
watch([content], () => {
  if (content.value.length === 0) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Guide section not found'
    })
  }
}, { immediate: true })
</script>