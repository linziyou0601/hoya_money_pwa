<template>
  <div>
    <UTabs
      v-model="categoryGroup"
      :ui="{ list: 'py-0.5' }"
      :content="false"
      :items="categoryGroups"
    >
      <template #content="{ item }">
        <div class="hidden"> {{ item.label }} </div>
      </template>
    </UTabs>
    <div class="category-grid-container no-scrollbar">
      <div
        v-for="category in categories"
        :key="category.id"
      >
        <div class="flex flex-col items-center justify-center gap-0.5">
          <ColorableIcon
            :icon-color-value="category.iconColor!"
            :icon-path-value="category.iconPath!"
            :size="12"
            :rounded="2.5"
            @click="emit('select-category', category)"
          />
          <div class="text-xs text-center whitespace-nowrap overflow-x-auto no-scrollbar max-w-13">{{ category.name }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui'
import type { Category } from '~/database/schemas';

const { locale } = useI18n()
const { allCategoryMap } = useCategories()

// ---------- Properties ----------
interface Props {
  groupValue: '支出' | '收入' | '轉移'
}

const props = withDefaults(defineProps<Props>(), {});
const emit = defineEmits<{
  'update:groupValue': [groupValue: '支出' | '收入' | '轉移']
  'select-category': [category: Category]
}>();

// ---------- Data ----------
// 分類群組
const categoryGroup = computed({
  get: () => props.groupValue,
  set: (value) => emit('update:groupValue', value)
})

// ---------- Option Data ----------
// 分類群組選項
const categoryGroups: ComputedRef<TabsItem[]> = computed(() =>
  Object.entries(CATEGORY_GROUP_MAP).map(([key, value]) => {
    const localeText = locale.value === "en"
      ? value.en : locale.value === "zh-CN"
      ? value.zh_CN : value.zh_TW;
    return {
      value: key,
      label: localeText!
    }
  })
)
// 分類列表
const categories = computed(() => {
  return Object.values(allCategoryMap.value)
    .filter(cat => cat.group === categoryGroup.value)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
})
</script>

<style scoped>
.category-grid-container {
  display: grid;
  grid-template-rows: repeat(2, 4rem); /* Two rows each sized at 50px */
  grid-auto-columns: min-content; /* Automatically adjust column width based on content */
  grid-auto-flow: column; /* Place items in a column layout */
  overflow-x: auto; /* Enable horizontal scrolling */
  grid-gap: 0.75rem 1.25rem;
  padding: 0.5rem 0;
}
</style>