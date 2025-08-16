<template>
  <div class="relative w-full h-48 glass-sm rounded-xl overflow-hidden">
    <!-- 選中項目指示器 -->
    <div class="absolute inset-x-2 top-1/2 -translate-y-1/2 h-8 bg-neutral-400/20 dark:bg-neutral-500/20 rounded-lg z-10 flex items-center justify-center" />

    <!-- 滾動列表 -->
    <div 
      ref="container"
      class="h-full py-20 overflow-y-auto snap-y snap-mandatory no-scrollbar"
      @scroll="onScroll"
    >
      <div 
        v-for="(item, i) in items" 
        :key="i"
        class="h-8 flex items-center justify-center text-default snap-center cursor-pointer"
        :class="{
          'text-primary font-bold': item.value === modelValue
        }"
        @click="scrollToItem(i)"
      >
        {{ item.text }}
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
// ---------- Properties ----------
interface Props {
  items?: { text: string, value: number }[]
  modelValue?: number
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  modelValue: () => 0
})
const emit = defineEmits<{
  'update:modelValue': [modelValue: number]
}>()

// ---------- Data ----------
// 容器
const container = ref()
// 項目高度
const itemHeight = 32 // h-8 = 0.25rem * 8 * 16px = 32px

// ---------- Function ----------
/**
 * 滾動到指定項目
 * @param index 項目索引
 */
const scrollToItem = (index: number) => {
  if (container.value) {
    container.value.scrollTop = index * itemHeight
  }
}
/**
 * 滾動事件處理
 */
const onScroll = () => {
  if (!container.value) return
  const index = Math.round(container.value.scrollTop / itemHeight)
  const item = props.items[index]
  if (item && item.value !== props.modelValue) {
    emit('update:modelValue', item.value)
  }
}

// ---------- Life Cycle ----------
// 初始化位置
onMounted(() => {
  const index = props.items.findIndex(item => item.value === props.modelValue)
  if (index >= 0) scrollToItem(index)
})
// 監聽外部值變化
watch(() => props.modelValue, (newVal) => {
  const index = props.items.findIndex(item => item.value === newVal)
  if (index >= 0) scrollToItem(index)
})
</script>
