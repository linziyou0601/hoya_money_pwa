<template>
  <div class="my-2 flex flex-col">
    <div class="flex justify-start" :class="textClassMap[textItem.type]">
      <div v-if="textItem.type === 'list'" class="mt-2 w-1.5 h-1.5 rounded-full bg-primary-600 dark:bg-primary-500 flex-none mr-2"/>
      <div class="flex-1 break-words">
        {{ textItem.content }}
      </div>
    </div>
    <div v-if="(textItem?.children?.length ?? 0) > 0" class="ml-8">
      <TextTreeTextList :text-items="textItem.children ?? []" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { TextItem } from '~/types/item'

interface Props {
  textItem: TextItem
}

defineProps<Props>()

// 文本類型對應的 TailwindCSS 類名映射
const textClassMap: Record<TextItem['type'], string> = {
  headline: 'text-xl font-bold mb-2',
  paragraph: ' leading-relaxed indent-8',
  list: ' leading-relaxed'
}
</script>