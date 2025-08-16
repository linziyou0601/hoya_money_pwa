<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Category Icon -->
    <div class="flex justify-center items-center">
      <ColorableIcon
        v-model:icon-color-value="formData.iconColor!"
        v-model:icon-path-value="formData.iconPath!"
        :editable="editable"
        :size="16"
      />
    </div>

    <!-- Type Display -->
    <div class="flex justify-center items-center gap-2 py-2">
      <div class="flex flex-col">
        <div class="text-2xs text-muted">{{ $t('category.group') }}</div>
        <div class="text-sm font-bold">{{ categoryLabel }}</div>
      </div>
      <div class="w-60 flex flex-col">
        <UInput 
          v-model="formData.name" 
          :disabled="!editable"
          :placeholder="$t('category.name')"
          :ui="{  base: `ring-input! text-3xl font-bold text-center ${categoryColor}` }" 
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { Category } from '~/database/schemas'

const { locale } = useI18n()

// ---------- Properties ----------
interface Props {
  modelValue: Partial<Category>
  editable: boolean
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<Category>]
}>();

// ---------- Data ----------
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 分類類型
const categoryType = computed(() => {
  return CATEGORY_GROUP_MAP[formData.value.group!]
})
// 分類標籤
const categoryLabel = computed(() => {
  const localeText = locale.value === "en"
    ? categoryType.value?.en : locale.value === "zh-CN"
    ? categoryType.value?.zh_CN : categoryType.value?.zh_TW;
  return localeText
})
// 分類顏色
const categoryColor = computed(() => {
  return categoryType.value?.zh_TW === '收入'
    ? 'text-amount-success'
    : categoryType.value?.zh_TW === '支出'
      ? 'text-amount-negative'
      : 'text-amount-primary'
})
</script>
