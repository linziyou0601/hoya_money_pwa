<script setup lang="ts">
/** 切換鈕：一組按鈕裡選一個，選取的那一顆是強調色。連著的是一條有底的軌道，每一顆是框裡的小按鈕，選取的底量好之後由原本那一顆滑過來，放不下時橫向捲動、還有東西的那一頭淡出；分開的是一顆一顆有底的按鈕，放不下時換行，可以排成等寬的格子。按了一顆發出 pick */

import { computed, ref, useTemplateRef, watch } from 'vue'

import type { SwitchesProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import { useFade } from '@/composables/useFade'

/** 屬性 */
const props = defineProps<SwitchesProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了一顆：第幾顆 */
  pick: [index: number]
}>()

/** 每一組都有的樣子：按鈕疊在選取的底上面，最寬是所在的地方的寬 */
const BASE = 'relative box-border max-w-full'

/** 連著的軌道：按鈕的底與圓角，內距一行的間距，放不下時橫向捲動、捲軸不畫，還有東西的那一頭淡出 */
const TRACK = 'overflow-x-auto rounded-control bg-fill p-line [scrollbar-width:none] fade-x'

/** 選取的底：強調色、按鈕的圓角，位置與寬照選取的那一顆，量到之前看不見，由左緣縮放 */
const THUMB =
  'absolute top-line bottom-line left-0 w-[calc(var(--w)*1px)] origin-left translate-x-[calc(var(--x)*1px)] rounded-control bg-accent will-change-transform not-data-ready:invisible'

/** 這一組 */
const row = useTemplateRef<HTMLElement>('row')

/** 選取的底 */
const thumb = useTemplateRef<HTMLElement>('thumb')

// 放不下時橫向捲動：還有東西的那一頭淡出，第一次量得到寬時選取的那一顆捲進看得到的範圍
useFade(row)

/** 選取的底的位置與寬：量到之前沒有 */
const thumbBox = ref<{ w: number; x: number }>()

/** 每一顆的選取：選項自己寫了選取時照它，其餘是選取的那一個的鍵 */
const pressed = computed(() =>
  props.options.map(
    (option) => option.selected ?? (props.picked !== undefined && option.key === props.picked),
  ),
)

/** 選取的底在第幾顆：分開的與沒有選取的時候是 -1 */
const thumbAt = computed(() => {
  if (props.apart) return -1
  return props.picked !== undefined
    ? props.options.findIndex((option) => option.key === props.picked)
    : props.options.findIndex((option) => option.selected)
})

/** 排法：分開的放不下時換行、按鈕之間一行的間距，等寬的撐滿、不換行，排成格子的是一片等寬的格子、按鈕之間是細縫；連著的是軌道 */
const layout = computed(() => {
  const { apart, columns, equal } = props
  if (apart && columns) return 'grid grid-cols-[repeat(var(--columns),minmax(0,1fr))] gap-hair'
  if (apart) return [equal ? 'flex w-full' : 'inline-flex flex-wrap', 'gap-line']
  return [equal ? 'flex w-full' : 'inline-flex', TRACK]
})

/**
 * 選取的底放到選取的那一顆：量那一顆在這一組裡的位置與寬，這一組量不到寬時不放。
 * @param slide 由原本的位置與寬滑過來，動畫只動 transform
 */
function place(slide: boolean): void {
  const el = thumb.value
  const group = row.value
  const now = group?.querySelector<HTMLElement>(':scope > [aria-pressed="true"]')
  if (!el || !group?.clientWidth || !now) return
  const from = thumbBox.value
  thumbBox.value = { w: now.offsetWidth, x: now.offsetLeft }
  if (!slide || !from || (from.x === now.offsetLeft && from.w === now.offsetWidth)) return

  // 由原本的位置與寬滑過來，時間與緩動讀樣式表的設計變數
  const style = getComputedStyle(group)
  el.animate(
    [
      {
        transform: `translateX(${((from.x - now.offsetLeft) / now.offsetWidth) * 100}%) scaleX(${from.w / now.offsetWidth})`,
      },
      { transform: 'none' },
    ],
    {
      duration: parseFloat(style.getPropertyValue('--duration-quick')) * 1000 || 0,
      easing: style.getPropertyValue('--ease-out').trim() || 'ease-out',
    },
  )
}

// 選取的底放上畫面時：量這一組的大小，量得到寬時與大小改變時放到選取的那一顆
watch(
  thumb,
  (el, before, onCleanup) => {
    const group = row.value
    if (!el || !group) return
    const watcher = new ResizeObserver(() => place(false))
    watcher.observe(group)
    onCleanup(() => watcher.disconnect())
  },
  { flush: 'post' },
)

// 換選取時：放到新的那一顆，由原本的位置與寬滑過來
watch(pressed, () => place(true), { flush: 'post' })
</script>

<template>
  <div
    ref="row"
    :class="[BASE, layout]"
    :data-apart="apart ? '' : undefined"
    :data-columns="columns ? '' : undefined"
    :data-equal="equal ? '' : undefined"
    data-ui="switches"
    role="group"
    :style="columns ? { '--columns': columns } : undefined"
  >
    <!-- 選取的底 -->
    <i
      v-if="thumbAt >= 0"
      ref="thumb"
      aria-hidden="true"
      :class="THUMB"
      :data-ready="thumbBox ? '' : undefined"
      data-thumb
      :style="thumbBox && { '--w': thumbBox.w, '--x': thumbBox.x }"
    />
    <!-- 每一個選項 -->
    <BaseButton
      v-for="(option, i) in options"
      :key="option.key ?? i"
      :disabled="option.disabled"
      :icon="option.icon"
      :icon-only="option.iconOnly"
      :inner="!apart"
      :name="option.name"
      :pressed="pressed[i]"
      :shortcut="option.shortcut"
      @press="emit('pick', i)"
    />
  </div>
</template>
