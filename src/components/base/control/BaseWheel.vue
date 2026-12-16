<script setup lang="ts">
/** 滾輪：一欄裡選一格。由上到下是往前一格的按鈕、看得到三格的窗、往後一格的按鈕，窗裡會捲的那一條一個選項一格，正中間那一格加粗。第一次量得到高時選了的那一格捲到正中間，捲動停下時停在哪一格就發出那一格的 pick，和原本選的相同時不發。往前、往後的按鈕與鍵盤的上下鍵一次一格，Page Up、Page Down 一次五格，Home、End 到頭，點窗裡別的格捲到那一格，捲到頭時那一邊的按鈕停用 */

import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import type { WheelProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = defineProps<WheelProps>()

/** 事件 */
const emit = defineEmits<{
  /** 捲動停下：停在的那一格的鍵 */
  pick: [key: string]
}>()

/** 鍵盤的鍵一次捲幾格 */
const KEY_STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }

/** 沒有 scrollend 的瀏覽器：捲動之後多久沒有再捲就算停下，單位是毫秒 */
const QUIET_MS = 150

/** 窗：三格高，至少兩顆按鈕寬，正中間那一格的後面是按鈕的底與圓角，標出現在選的位置 */
const WINDOW =
  'relative grid h-[calc(var(--spacing-control)*3)] min-w-[calc(var(--spacing-control)*2)] before:pointer-events-none before:absolute before:inset-x-0 before:inset-y-control before:rounded-control before:bg-fill'

/** 會捲的那一條：撐滿窗，上下各留一格，左右一個項目的間距，捲完停在一格上，不畫捲軸，焦點框畫在窗的裡面 */
const TRACK =
  'relative box-border h-full snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-control px-item py-control [scrollbar-width:none] focus-visible:focus-ring-inset [&::-webkit-scrollbar]:hidden'

/** 一格：按鈕的高，字置中、不換行、數字等寬 */
const CELL =
  'grid h-control cursor-pointer snap-center place-items-center whitespace-nowrap tabular-nums'

/** 捲動之後還沒停下的計時 */
let quiet: ReturnType<typeof setTimeout> | undefined

/** 第一次量得到高之前看著窗的大小 */
let seen: ResizeObserver | undefined

/** 窗裡會捲的那一條 */
const track = useTemplateRef<HTMLElement>('track')

/** 正中間那一格是第幾格 */
const now = ref(pickedAt())

/**
 * 選了的那一格。
 * @returns 第幾格，沒有選時是第一格
 */
function pickedAt(): number {
  return Math.max(
    0,
    props.options.findIndex((option) => option.key === props.picked),
  )
}

/**
 * 收進第一格到最後一格之間。
 * @param index 第幾格
 * @returns 收好的第幾格
 */
function clamp(index: number): number {
  return Math.max(0, Math.min(props.options.length - 1, index))
}

/**
 * 一格的高：照畫出來的量，量不到時是 1。
 * @returns 像素
 */
function pitch(): number {
  return track.value?.querySelector('span')?.offsetHeight || 1
}

/**
 * 正中間那一格：照捲到的位置算。
 * @returns 第幾格
 */
function nowAt(): number {
  const el = track.value
  return el ? clamp(Math.round(el.scrollTop / pitch())) : now.value
}

/**
 * 捲到一格。
 * @param index 第幾格，超出時收回第一格或最後一格
 * @param smooth 用捲動的動畫
 */
function go(index: number, smooth = true): void {
  track.value?.scrollTo({ behavior: smooth ? 'smooth' : 'instant', top: clamp(index) * pitch() })
}

/**
 * 停下：停在的那一格和選了的不同時發出它的鍵。
 */
function settle(): void {
  const index = nowAt()
  const option = props.options[index]
  if (index !== pickedAt() && option) emit('pick', option.key)
}

/**
 * 捲動中：標出正中間那一格，沒有 scrollend 的瀏覽器在一段時間沒有再捲時算停下。
 */
function scrolled(): void {
  now.value = nowAt()
  if ('onscrollend' in window) return
  clearTimeout(quiet)
  quiet = setTimeout(settle, QUIET_MS)
}

/**
 * 鍵盤：上下鍵一次一格，Page Up、Page Down 一次五格，Home、End 到頭，其餘的鍵不接。
 * @param event 鍵盤的事件
 */
function keyed(event: KeyboardEvent): void {
  const by = KEY_STEPS[event.key]
  const to =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? props.options.length - 1
        : by === undefined
          ? undefined
          : nowAt() + by
  if (to === undefined) return
  event.preventDefault()
  go(to)
}

// 換了選的那一格：還沒在正中間時直接捲過去，不要動畫
watch(pickedAt, (index) => {
  now.value = index
  if (nowAt() !== index) go(index, false)
})

// 放上畫面：第一次量得到高時，把選了的那一格捲到正中間，不要動畫
onMounted(() => {
  const el = track.value
  if (!el) return
  seen = new ResizeObserver(() => {
    if (!el.clientHeight) return
    seen?.disconnect()
    go(pickedAt(), false)
  })
  seen.observe(el)
})

// 離開畫面：不再看大小，停下的計時取消
onBeforeUnmount(() => {
  seen?.disconnect()
  clearTimeout(quiet)
})
</script>

<template>
  <div class="grid justify-items-center gap-hair" data-ui="wheel">
    <!-- 往前一格：到頭時停用 -->
    <BaseButton
      :disabled="now === 0"
      icon="ph:caret-up"
      icon-only
      kind="ghost"
      :name="$t('parts.wheel.prev', { name })"
      @press="go(nowAt() - 1)"
    />
    <!-- 窗：看得到三格 -->
    <div :class="WINDOW" data-window>
      <!-- 會捲的那一條 -->
      <div
        ref="track"
        :aria-label="name"
        :aria-valuemax="options.length - 1"
        aria-valuemin="0"
        :aria-valuenow="now"
        :aria-valuetext="options[now]?.name ?? ''"
        :class="TRACK"
        data-track
        role="spinbutton"
        tabindex="0"
        @keydown="keyed"
        @scroll="scrolled"
        @scrollend="settle"
      >
        <!-- 每一格：正中間那一格是加粗的本文字，其餘是最弱的字，點了捲到它 -->
        <span
          v-for="(option, i) in options"
          :key="option.key"
          :aria-selected="i === now ? 'true' : undefined"
          :class="[CELL, i === now ? 'text-body-strong text-text' : 'text-body text-faint']"
          :data-key="option.key"
          @click="go(i)"
        >
          <BaseFractions>{{ option.name }}</BaseFractions>
        </span>
      </div>
    </div>
    <!-- 往後一格：到頭時停用 -->
    <BaseButton
      :disabled="now === options.length - 1"
      icon="ph:caret-down"
      icon-only
      kind="ghost"
      :name="$t('parts.wheel.next', { name })"
      @press="go(nowAt() + 1)"
    />
  </div>
</template>
