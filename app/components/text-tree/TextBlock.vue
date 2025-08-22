<template>
  <div class="my-2 flex flex-col">
    <!-- Image -->
    <div v-if="textItem.type === 'image'" class="flex justify-center">
      <img 
        :src="imageSrc"
        :alt="textItem.alt || textItem.content"
        :style="{ maxWidth: textItem.maxWidth || '640px' }"
        class="rounded-lg shadow-sm"
      >
    </div>

    <!-- Alert -->
    <div v-else-if="textItem.type === 'alert'">
      <UAlert 
        :color="alertColorMap[textItem.alertType || 'info']"
        :variant="'soft'"
        :description="textItem.content"
        orientation="horizontal"
        :actions="alertActions"
      />
    </div>

    <!-- Text -->
    <div v-else class="flex justify-start" :class="textClassMap[textItem.type as keyof typeof textClassMap]">
      <div v-if="textItem.type === 'list'" class="mt-2 w-1.5 h-1.5 rounded-full bg-primary-600 dark:bg-primary-500 flex-none mr-2"/>
      <div class="flex-1 break-words">
        {{ textItem.content }}
      </div>
    </div>

    <!-- Text List -->
    <div v-if="textItem.type !== 'imageGrid' && (textItem?.children?.length ?? 0) > 0" class="ml-8">
      <TextTreeTextList :text-items="textItem.children ?? []" />
    </div>
    <div v-if="textItem.type === 'imageGrid'" class="flex justify-center gap-4 flex-wrap">
      <TextTreeTextBlock
        v-for="(child, index) in textItem.children"
        :key="index"
        :text-item="child"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { TextItem } from '~/types/item'

interface Props {
  textItem: TextItem
}

const props = defineProps<Props>()

// 多語言和主題設定
const { locale, t: $t } = useI18n()
const colorMode = useColorMode()

// 計算圖片路徑
const imageSrc = computed(() => {
  if (!props.textItem.src) return ''
  
  // 確定語言後綴
  const localeSuffix = locale.value === 'en' ? 'en' : 'zh'
  // 確定主題後綴
  const themeSuffix = colorMode.value === 'dark' ? 'dark' : 'light'
  
  // 如果是動態路徑，替換語言和主題變數
  if (props.textItem.src.includes('{locale}') || props.textItem.src.includes('{theme}')) {
    return props.textItem.src
      .replace('{locale}', localeSuffix)
      .replace('{theme}', themeSuffix)
  }
  
  return props.textItem.src
})

// Alert Actions
const alertActions = computed(() => {
  return (props.textItem?.alertActions ?? []).map(action => ({
    label: $t(action.label),
    color: alertColorMap[props.textItem.alertType || 'info'],
    variant: 'outline' as const,
    onClick: () => {
      if (action.type === 'link' && action.to) {
        navigateTo(action.to)
      }
    }
  })) 
})

// 文本類型對應的 TailwindCSS 類名映射
const textClassMap: Record<Exclude<TextItem['type'], 'image' | 'alert' | 'imageGrid'>, string> = {
  subject: 'text-2xl font-bold mb-4 text-center',
  headline: 'text-xl font-bold mt-4',
  paragraph: ' leading-relaxed indent-8',
  list: ' leading-relaxed'
}

// 警告框類型對應的顏色映射（使用 Nuxt UI 支援的標準色）
const alertColorMap: Record<NonNullable<TextItem['alertType']>, 'info' | 'warning' | 'success' | 'error'> = {
  info: 'info',
  warning: 'warning',
  success: 'success',
  error: 'error'
}
</script>