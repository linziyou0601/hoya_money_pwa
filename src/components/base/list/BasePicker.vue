<script setup lang="ts" generic="T">
/** 搜尋清單：由很多個裡挑一個。上面是搜尋框，下面是符合的項目，每一個由 item 的 slot 畫，一列一個或一格一個。打字就重新篩選，不打字也看得到全部，不打字而且有分段時一段一段排，每一段一行小標。項目多時先畫一批，最後一個捲到快看得到時再畫下一批，一路捲得到最後一個。沒有符合的時候寫一句話 */

import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import type { PickerGroup, PickerProps } from '@/types/parts'

import BaseSearch from '@/components/base/control/BaseSearch.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import { search } from '@/utils/parts/format'

/** 屬性 */
const props = withDefaults(defineProps<PickerProps<T>>(), { query: '', step: 120 })

// 插槽
defineSlots<{
  /** 一個項目：項目與打的字 */
  item: (scope: { item: T; query: string }) => unknown
}>()

/** 一欄由上到下：搜尋框、項目與沒有符合的一句，之間一個項目的間距 */
const COLUMN = 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item'

/** 一格一個的格子：每一格至少按鈕與輸入框的高，格和格之間一行的間距 */
const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(var(--spacing-control),1fr))] gap-line'

/** 捲到快看得到：離看得到的範圍還有半個畫面 */
const NEAR = '50%'

/** 等最後一個捲到快看得到 */
let seen: IntersectionObserver | undefined

/** 符合的項目 */
const body = useTemplateRef<HTMLElement>('body')

/** 打的字 */
const typed = ref(props.query)

/** 畫到第幾個 */
const limit = ref(props.step)

/** 符合的項目：比對每一個項目交出的字 */
const found = computed(() =>
  search(
    props.items ?? (props.groups ?? []).flatMap((part) => part.items),
    typed.value,
    props.textOf,
  ),
)

/** 要排的每一段：打字時或沒有分段時是符合的全部，其餘照分段，沒有項目的段不排 */
const parts = computed<PickerGroup<T>[]>(() =>
  (typed.value || !props.groups ? [{ items: found.value }] : props.groups).filter(
    (part) => part.items.length,
  ),
)

/** 畫出來的每一段：照順序畫到第幾個為止 */
const shown = computed(() => {
  let left = limit.value
  return parts.value.flatMap((part) => {
    if (left <= 0) return []
    const items = part.items.slice(0, left)
    left -= items.length
    return [{ ...part, items }]
  })
})

/**
 * 還有沒畫的：等最後一個捲到快看得到時畫下一批，畫完了不等。
 */
function later(): void {
  seen?.disconnect()
  if (limit.value >= found.value.length) return
  const last = body.value?.lastElementChild?.lastElementChild?.lastElementChild
  if (!last) return
  seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      seen?.disconnect()
      limit.value += props.step
    },
    { rootMargin: NEAR },
  )
  seen.observe(last)
}

// 換了關鍵字：放進打字的地方
watch(
  () => props.query,
  (query) => {
    typed.value = query
  },
)

// 打字：由第一批重新畫
watch(typed, () => {
  limit.value = props.step
})

// 畫完一批：還有沒畫的時候等最後一個捲到快看得到
watch(shown, later, { flush: 'post' })

// 放上畫面：第一批畫好之後開始等
onMounted(later)

// 離開畫面：不再等
onBeforeUnmount(() => seen?.disconnect())
</script>

<template>
  <div :class="COLUMN" :data-count="found.length" data-ui="picker">
    <!-- 搜尋框 -->
    <BaseSearch v-model:query="typed" :hint="hint" />
    <!-- 符合的項目：一段一個 section，段和段隔一個段落的間距 -->
    <div
      v-if="shown.length"
      ref="body"
      class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-section"
      data-items
    >
      <!-- 一段：有名稱時一行小標，底下是清單或格子 -->
      <section v-for="(part, i) in shown" :key="part.key ?? i" :class="COLUMN">
        <!-- 小標 -->
        <BaseText v-if="part.name" as="h4" caption size="note" tone="dim">{{ part.name }}</BaseText>
        <!-- 格子：一格一個 -->
        <div v-if="grid" :class="GRID" data-grid>
          <template v-for="(item, k) in part.items" :key="k">
            <!-- 一個項目 -->
            <slot :item="item" name="item" :query="typed" />
          </template>
        </div>
        <!-- 清單：一列一個 -->
        <BaseList v-else>
          <template v-for="(item, k) in part.items" :key="k">
            <!-- 一個項目 -->
            <slot :item="item" name="item" :query="typed" />
          </template>
        </BaseList>
      </section>
    </div>
    <!-- 沒有符合的時候 -->
    <p v-if="!found.length" class="m-0 text-note text-dim">
      <BaseFractions>{{ $t('parts.picker.none') }}</BaseFractions>
    </p>
  </div>
</template>
