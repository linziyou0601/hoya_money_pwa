<template>
  <div class="flex flex-col gap-2">
    <div 
      ref="container"
      class="w-full overflow-x-auto no-scrollbar cursor-grab active:cursor-grabbing select-none"
      :class="{ 'snap-x snap-mandatory': !isDragging }"
      @scroll="onScroll"
      @mousedown="onMouseDown"
    >
      <div class="flex gap-2">
        <div 
          v-for="(_, index) in items"
          :key="index"
          class="w-full flex-shrink-0 snap-center"
        >
          <slot :index="index" />
        </div>
      </div>
    </div>

    <div v-if="showIndicators" class="flex justify-center items-center gap-1">
      <div
        v-for="(_, index) in items"
        :key="index"
        class="w-1.5 h-1.5 rounded-sm cursor-pointer transition-colors"
        :class="index === activeIndex ? 'bg-gray-300' : 'bg-gray-300/30'"
        @click="scrollToItem(index)"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
interface Props {
  items: number[] // 項目數量陣列
  showIndicators?: boolean // 是否顯示指示器
}

const props = withDefaults(defineProps<Props>(), {
  showIndicators: true
})

const emit = defineEmits<{
  slideChange: [index: number]
}>()

const activeIndex = ref(0) // 目前啟用的投影片索引
const container = ref<HTMLElement>() // 滾動容器元素

// 滑鼠拖拽相關狀態（僅電腦版）
const isDragging = ref(false)
const dragStartX = ref(0)
const initialScrollLeft = ref(0)

/**
 * 滾動到指定項目
 * @param index 項目索引
 */
const scrollToItem = (index: number) => {
  if (!container.value) return
  const clampedIndex = Math.max(0, Math.min(index, props.items.length - 1))
  const scrollLeft = clampedIndex * container.value.offsetWidth
  container.value.scrollTo({
    left: scrollLeft,
    behavior: 'smooth'
  })
}

/**
 * 滾動事件處理 - 自動黏性效果
 */
const onScroll = () => {
  if (!container.value || isDragging.value) return
  
  // 計算目前最接近的項目索引
  const scrollLeft = container.value.scrollLeft
  const itemWidth = container.value.offsetWidth
  const newIndex = Math.round(scrollLeft / itemWidth)
  
  // 更新啟用索引
  if (newIndex !== activeIndex.value && newIndex >= 0 && newIndex < props.items.length) {
    activeIndex.value = newIndex
    emit('slideChange', activeIndex.value)
  }
}

/**
 * 滑鼠按下事件處理（僅電腦版）
 */
const onMouseDown = (e: MouseEvent) => {
  // 只處理滑鼠左鍵
  if (e.button !== 0 || !container.value) return
  
  isDragging.value = true
  dragStartX.value = e.clientX
  initialScrollLeft.value = container.value.scrollLeft
  
  // 添加全域事件監聽器（使用 passive: false 以及更精確的事件處理）
  document.addEventListener('mousemove', onMouseMove, { passive: false })
  document.addEventListener('mouseup', onMouseUp, { passive: false })
  document.addEventListener('selectstart', preventDefault, { passive: false })
  
  // 阻止 mousedown 的預設行為，例如拖曳圖片
  e.preventDefault() 
  // e.stopPropagation() // 通常不需要在這裡阻止冒泡，除非有特殊需求
}

/**
 * 滑鼠移動事件處理
 */
const onMouseMove = (e: MouseEvent) => {
  if (!isDragging.value || !container.value) return
  
  const deltaX = e.clientX - dragStartX.value
  container.value.scrollLeft = initialScrollLeft.value - deltaX
  
  // 移除這裡的 e.preventDefault()，避免影響全域滾動
  // e.preventDefault() 
  // e.stopPropagation() // 通常不需要在這裡阻止冒泡
}

/**
 * 滑鼠釋放事件處理
 */
const onMouseUp = (e?: MouseEvent) => {
  if (!isDragging.value || !container.value) return
  
  isDragging.value = false
  
  // 移除全域事件監聽器
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
  document.removeEventListener('selectstart', preventDefault)
  
  // 放手時執行 snap 對齊
  const scrollLeft = container.value.scrollLeft
  const itemWidth = container.value.offsetWidth
  const targetIndex = Math.round(scrollLeft / itemWidth)
  const clampedIndex = Math.max(0, Math.min(targetIndex, props.items.length - 1))
  
  // 使用 smooth 滾動到最近的項目
  container.value.scrollTo({
    left: clampedIndex * itemWidth,
    behavior: 'smooth'
  })
  
  if (e) {
    // e.preventDefault() // 通常不需要在這裡阻止預設行為
    // e.stopPropagation() // 通常不需要在這裡阻止冒泡
  }
}

/**
 * 防止選取文字
 */
const preventDefault = (e: Event) => {
  e.preventDefault()
}

/**
 * 移動到下一張投影片
 */
const next = () => scrollToItem(activeIndex.value + 1)

/**
 * 移動到上一張投影片
 */
const prev = () => scrollToItem(activeIndex.value - 1)

/**
 * 滑動到指定的投影片索引
 * @param index 目標投影片索引
 */
const slideTo = (index: number) => scrollToItem(index)

// 初始化位置
onMounted(() => {
  scrollToItem(0)
})

// 組件卸載時清理事件監聽器
onUnmounted(() => {
  // 確保清理所有全域事件監聽器
  document.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('mouseup', onMouseUp)
  document.removeEventListener('selectstart', preventDefault)
})

defineExpose({ next, prev, slideTo, activeIndex: readonly(activeIndex) })
</script>