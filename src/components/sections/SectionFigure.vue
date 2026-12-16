<script setup lang="ts">
/** 一張插圖：一頁的主角，裡面的每一段照段的畫法直排，外面只有每一段自己的框，整張不能操作、不讀出來。有給最高的高時，照手機上的寬排好，整張縮放到剛好放進放得下的寬與那個高，放大有上限，要縮得太小時只畫有記號的那幾段，記號畫在縮放之後的位置。每一個記號用和達成的卡同一種細框與框外的柔光標出它對著的那一塊，顏色照這一張的色系，裡面不上色，被標的字、數字與徽章和沒標時一樣清楚；編號的徽章貼在左上角。有給走到第幾步時只畫到那一步，新的一個淡入，之前的退成淡的；滑過的記號亮回來、和滑過的直條一樣變亮；沒有給時全部畫出來。滑過一個記號時發出它對著的鍵，離開時發出沒有。系統要求減少動態時直接出現 */

import { computed, ref, useTemplateRef, watch } from 'vue'

import type { FigureSection } from '@/types/sections'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import PageContent from '@/components/blocks/PageContent.vue'
import { useMeasure } from '@/composables/useMeasure'

/** 屬性 */
const props = defineProps<{
  /** 這一段 */
  section: FigureSection
  /** 滑過而亮起的記號對著的鍵 */
  lit?: string
  /** 走到第幾步，由 1 起；沒有時全部畫出來 */
  step?: number
  /** 最高多高，單位是 px；有給時整張縮到放得進，沒有時照一般的排法 */
  fit?: number
}>()

/** 事件 */
const emit = defineEmits<{
  /** 滑過一個記號時是它對著的鍵，離開時沒有 */
  lit: [key: string | undefined]
}>()

/** 插圖裡的每一段：直排，段與段之間的間距和一頁裡相同，外面只有每一段自己的框 */
const BODY = 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-section'

/** 縮放的插圖：疊在框的左上角，由左上角縮放，寬是縮放之前的寬，照 --stage-w，沒有單位的數 */
const FITTED = 'absolute top-0 left-0 origin-top-left w-[calc(var(--stage-w)*1px)]'

/** 縮放時的框：縮放之後的大小，照 --frame-w 與 --frame-h，沒有單位的數 */
const SCALED = 'h-[calc(var(--frame-h)*1px)] w-[calc(var(--frame-w)*1px)]'

/** 插圖照手機上的寬排，單位是 px */
const PHONE = 360

/** 放得下時最多放大幾倍 */
const GROW = 1.25

/** 要縮到這個比例以下時，只畫有記號的那幾段 */
const SMALLEST = 0.7

/** 記號：疊在那一塊上，位置與大小照 --mark-x、--mark-y、--mark-w 與 --mark-h，沒有單位的數，圓角，和達成的卡同一種細框與柔光，框與光換成這一張的色系，淡掉的變化有轉場 */
const MARK =
  'absolute top-[calc(var(--mark-y)*1px)] left-[calc(var(--mark-x)*1px)] h-[calc(var(--mark-h)*1px)] w-[calc(var(--mark-w)*1px)] rounded-control glow-frame [--glow-light:var(--color-hue-glow)] [--glow-tone:var(--color-hue)] transition-[opacity,filter]'

/** 走過的那幾步的記號：整個淡掉，滑過時亮回來 */
const PAST = 'opacity-(--opacity-away)'

/** 滑過的記號：和滑過的直條一樣變亮 */
const LIT = '[filter:var(--filter-lit)]'

/** 畫出來時淡入 */
const APPEAR = 'animate-fade-in'

/** 整張插圖：量放得下的寬 */
const root = useTemplateRef('root')

/** 插圖的框：記號照它量位置 */
const frame = useTemplateRef('frame')

/** 插圖的那一層：量自然的高 */
const stage = useTemplateRef('stage')

/** 量到的：放得下的寬、自然的寬與高，每一個記號相對框的位置，找不到它對著的那一塊時沒有 */
const seen = useMeasure(root, (el) => {
  const room = el.clientWidth
  const base = frame.value?.getBoundingClientRect()
  const boxes = (props.section.marks ?? []).flatMap((mark, i) => {
    const at = mark.key ? stage.value?.querySelector(`[data-key="${CSS.escape(mark.key)}"]`) : null
    if (!(at instanceof HTMLElement) || !base) return []
    const box = at.getBoundingClientRect()
    return [
      {
        height: box.height,
        key: mark.key,
        left: box.left - base.left,
        n: i + 1,
        top: box.top - base.top,
        width: box.width,
      },
    ]
  })
  return { boxes, height: stage.value?.offsetHeight ?? 0, room, width: Math.min(room, PHONE) }
})

/** 只畫有記號的那幾段 */
const trimmed = ref(false)

/** 畫出來的每一段：只畫有記號的那幾段時照它們的鍵挑 */
const body = computed(() => {
  const { body: all, focus } = props.section
  return trimmed.value && focus ? all.filter((s) => focus.includes(s.key)) : all
})

/** 縮放：有給最高的高時，照手機上的寬排好，整張縮放到剛好放進放得下的寬與那個高，放大有上限 */
const scale = computed(() => {
  const { height = 0, room = 0, width = 0 } = seen.value ?? {}
  if (props.fit === undefined || height <= 0 || width <= 0) return 1
  return Math.min(GROW, room / width, props.fit / height)
})

/** 縮放時框的大小與插圖的寬與縮放，量到之前照一般的排法 */
const fitted = computed(() => {
  const { height = 0, width = 0 } = seen.value ?? {}
  if (props.fit === undefined || !seen.value) return undefined
  return {
    frame: { '--frame-h': height * scale.value, '--frame-w': width * scale.value },
    stage: { '--stage-w': width, transform: `scale(${scale.value})` },
  }
})

/** 畫出來的記號：有給走到第幾步時只到那一步 */
const shown = computed(() =>
  (seen.value?.boxes ?? []).filter((box) => box.n <= (props.step ?? box.n)),
)

/**
 * 一個記號淡掉了沒有：有給走到第幾步時，走過的那幾步淡掉，滑過的亮回來。
 * @param box 記號
 * @param box.key 對著的鍵
 * @param box.n 編號
 * @returns 淡掉時是 true
 */
function isPast(box: { key: string; n: number }): boolean {
  return props.step !== undefined && box.n < props.step && props.lit !== box.key
}

// 整張要縮得太小、又有記號以外的段時，只畫有記號的那幾段
watch(seen, (now) => {
  const { body: all, focus } = props.section
  if (trimmed.value || props.fit === undefined || !now || now.height <= 0) return
  if (props.fit / now.height < SMALLEST && focus && focus.length < all.length) trimmed.value = true
})

// 換了一張插圖或最高的高時，先照整張畫
watch(
  () => [props.section, props.fit],
  () => {
    trimmed.value = false
  },
)
</script>

<template>
  <figure
    ref="root"
    :class="['m-0 grid min-w-0', fitted && 'justify-items-center']"
    :data-key="section.key"
    data-figure
  >
    <!-- 框：縮放時是縮放之後的大小，記號畫在裡面 -->
    <div ref="frame" :class="['relative min-w-0', fitted && SCALED]" :style="fitted?.frame">
      <!-- 插圖：每一段照段的畫法，縮放時由左上角整張縮放 -->
      <div
        ref="stage"
        aria-hidden="true"
        :class="[BODY, fitted && FITTED]"
        inert
        :style="fitted?.stage"
      >
        <PageContent :content="{ body }" />
      </div>
      <!-- 記號：細的框線與外光標出那一塊，左上角是編號，滑過時亮起 -->
      <div
        v-for="box in shown"
        :key="box.n"
        aria-hidden="true"
        :class="[MARK, APPEAR, isPast(box) && PAST, lit === box.key && LIT]"
        :data-hue="section.hue"
        :data-lit="lit === box.key ? '' : undefined"
        :data-past="isPast(box) ? '' : undefined"
        data-mark
        :style="{
          '--mark-h': box.height,
          '--mark-w': box.width,
          '--mark-x': box.left,
          '--mark-y': box.top,
        }"
        @pointerenter="emit('lit', box.key)"
        @pointerleave="emit('lit', undefined)"
      >
        <BaseBadge
          class="absolute top-0 left-0 -translate-1/2"
          :hue="section.hue"
          :name="String(box.n)"
          size="small"
        />
      </div>
    </div>
  </figure>
</template>
