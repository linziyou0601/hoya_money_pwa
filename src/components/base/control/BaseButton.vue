<script setup lang="ts">
/** 按鈕：一個動作。高是按鈕與輸入框的高，名稱太長時省略；圖示平常空心、選取時實心；按了發出 press。有連到的路徑或網址時是一個連結，站內的路徑與錨點由路由換頁 */

import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import type { Level } from '@/types/lens'
import type { ButtonKind, ButtonProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseChip from '@/components/base/label/BaseChip.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'
import BaseKey from '@/components/base/label/BaseKey.vue'
import { inSite, tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<ButtonProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 每一顆都有的樣子：外觀、對齊、焦點框、停用時的游標，連結的字沒有底線 */
const BASE =
  'm-0 box-border max-w-full pressable appearance-none items-center justify-center gap-item border-0 whitespace-nowrap no-underline transition-[background] disabled:cursor-default'

/** 一般的按鈕的底：滑過與按下換底 */
const PLAIN = 'bg-fill hover:bg-fill-hover active:bg-fill-press'

/** 每一種按鈕的底：主要的是強調色，危險的是危急的底，透明的與外框的平常沒有底 */
const BACKS: Record<ButtonKind, string> = {
  danger: 'bg-critical-fill',
  ghost: 'ghost-fill',
  outline: 'bg-transparent shadow-[inset_0_0_0_1px_var(--color-line)] hover:bg-fill-hover',
  primary: 'bg-accent',
}

/** 照燈號的等級上色：嚴重與危急同一個顏色 */
const LEVELS: Partial<Record<Level, string>> = {
  critical: 'text-serious',
  good: 'text-good',
  serious: 'text-serious',
  warning: 'text-warning',
}

/** 框裡的小按鈕的高與最小的寬：按鈕的高減兩行 */
const INNER = 'min-h-inner min-w-inner'

/** 所在的地方：切換鈕裡照自己的寬，等寬的一起縮，排成格子的沒有左右的內距、數字等寬；連著的切換鈕裡沒有底，滑過與按下換底，焦點框畫在裡面，選取的底量好之後疊在它上面、選取的那一顆不畫底；一排按鈕裡等寬、最窄是字的寬，只有圖示的照自己的寬；期間的切換裡名稱那一顆可以縮、加粗、數字等寬；清單的列裡疊在撐滿整列的透明按鈕上面；空的狀態裡上面多一行的間距；提示訊息裡有名稱的動作不縮；搜尋清單的格子裡是正方形；標題列裡只有圖示的主要按鈕是強調色的圖示、不填底，滑過換底；面板與整頁的標題列最右邊的透明按鈕往外推，只有圖示的推到圖示和內容的右緣對齊 */
const PLACES = [
  '[[data-ui=switches]>&]:flex-none [[data-ui=switches][data-equal]>&]:min-w-0 [[data-ui=switches][data-equal]>&]:flex-[1_1_0] [[data-ui=switches][data-apart][data-columns]>&]:min-w-0 [[data-ui=switches][data-apart][data-columns]>&]:px-0 [[data-ui=switches][data-apart][data-columns]>&]:tabular-nums',
  '[[data-ui=switches]:not([data-apart])>&]:bg-transparent [[data-ui=switches]:not([data-apart])>&]:hover:bg-fill-hover [[data-ui=switches]:not([data-apart])>&]:active:bg-fill-press [[data-ui=switches]:not([data-apart])>&]:aria-pressed:bg-accent [[data-ui=switches]:not([data-apart])>&]:focus-visible:-outline-offset-(length:--ring)',
  '[[data-ui=switches]:has(>[data-thumb][data-ready])>&]:relative [[data-ui=switches]:has(>[data-thumb][data-ready])>&]:aria-pressed:bg-transparent',
  '[[data-ui=actions]>&:not([data-icon-only])]:min-w-max [[data-ui=actions]>&:not([data-icon-only])]:flex-[1_1_0] [[data-ui=actions]>&[data-icon-only]]:flex-none',
  '[[data-ui=period]>&:not([data-icon-only])]:min-w-0 [[data-ui=period]>&:not([data-icon-only])]:flex-[0_1_auto] [[data-ui=period]>&:not([data-icon-only])]:text-body-strong [[data-ui=period]>&:not([data-icon-only])]:tabular-nums',
  '[[data-ui=row]>[data-hit]~&]:relative [[data-ui=row]>[data-hit]~&]:z-1 [[data-ui=empty]>&]:mt-line',
  '[[data-ui=toast]>&:not([data-icon-only])]:flex-none',
  '[[data-ui=picker]_[data-grid]>&]:aspect-square',
  '[[data-ui=titlebar]_&[data-kind=primary][data-icon-only]]:bg-transparent [[data-ui=titlebar]_&[data-kind=primary][data-icon-only]]:text-accent [[data-ui=titlebar]_&[data-kind=primary][data-icon-only]]:hover:bg-fill-hover',
  '[:is([data-ui=panel]>header,[data-ui=page]>[data-ui=titlebar])>[data-actions]>&[data-kind=ghost]:last-child]:-me-item [:is([data-ui=panel]>header,[data-ui=page]>[data-ui=titlebar])>[data-actions]>&[data-kind=ghost][data-icon-only]:last-child]:me-[calc((var(--spacing-icon)-var(--spacing-control))/2)] [[data-ui=page]>[data-ui=titlebar]>[data-actions]>&[data-icon-only]:last-child]:me-[calc((var(--spacing-icon)-var(--spacing-control))/2)]',
]

/** 外框的小籤：框裡的小按鈕的高 */
const outline = computed(() => props.kind === 'outline')

/** 底：選取的一般按鈕是強調色；主要的與危險的停用時是按鈕的底 */
const back = computed(() => {
  const { disabled, kind, pressed } = props
  if (disabled && (kind === 'primary' || kind === 'danger')) return 'bg-fill'
  return kind ? BACKS[kind] : pressed ? 'bg-accent' : PLAIN
})

/** 字的顏色：停用的主要與危險按鈕最淡，選取的透明按鈕是強調色，再來是燈號的等級、危急、強調色上的字 */
const color = computed(() => {
  const { disabled, kind, level, pressed } = props
  if (disabled && (kind === 'primary' || kind === 'danger')) return 'text-faint'
  if (kind === 'ghost' && pressed) return 'text-accent'
  const byLevel = level && LEVELS[level]
  if (byLevel) return byLevel
  if (kind === 'danger') return 'text-critical-ink'
  return kind === 'primary' || pressed ? 'text-accent-ink' : 'text-text'
})

/** 停用時淡掉：主要的與危險的換成按鈕的底與最淡的字 */
const away = computed(
  () =>
    props.disabled &&
    props.kind !== 'primary' &&
    props.kind !== 'danger' &&
    'opacity-(--opacity-away)',
)

/** 大小與形狀：每一個屬性只有一個 class，內距、最小的高與寬、圓角、字、排法各取一種 */
const shape = computed(() => [
  props.iconOnly ? 'p-0' : outline.value ? 'px-item' : 'px-section',
  props.inner || outline.value ? INNER : 'min-h-control min-w-control',
  outline.value || props.float ? 'rounded-pill' : 'rounded-control',
  outline.value ? 'text-note-strong' : 'text-body',
  props.wide ? 'flex w-full' : 'inline-flex',
  props.float && 'shadow-panel',
  props.count && 'relative',
])

/** 只有圖示時的提示：名稱與快捷鍵 */
const tip = computed(() =>
  props.iconOnly ? tipOf([props.shortcut ? [props.name, props.shortcut] : props.name]) : undefined,
)

/** 元素與它的屬性：連到站內的是路由的連結，連到站外的是一般的連結，其餘是按鈕，停用時不能按 */
const element = computed(() => {
  const { disabled, href } = props
  if (!href) return { attrs: { disabled, type: 'button' }, tag: 'button' }
  return inSite(href) ? { attrs: { to: href }, tag: RouterLink } : { attrs: { href }, tag: 'a' }
})
</script>

<template>
  <component
    :is="element.tag"
    v-bind="element.attrs"
    :aria-label="iconOnly ? name : undefined"
    :aria-pressed="href ? undefined : pressed"
    :class="[BASE, back, color, away, shape, PLACES]"
    data-ui="button"
    :data-float="float ? '' : undefined"
    :data-icon-only="iconOnly ? '' : undefined"
    :data-inner="inner || outline ? '' : undefined"
    :data-kind="kind"
    :data-level="level"
    :data-tip="tip"
    :data-wide="wide ? '' : undefined"
    @click="emit('press')"
  >
    <!-- 圖示：選取的與實心的畫實心 -->
    <BaseIcon v-if="icon" :name="icon" :variant="pressed || solid ? 'fill' : 'line'" />
    <!-- 名稱：太長時省略 -->
    <span v-if="!iconOnly" class="min-w-0 overflow-hidden text-ellipsis">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 快捷鍵 -->
    <BaseKey v-if="shortcut && !iconOnly">{{ shortcut }}</BaseKey>
    <!-- 右上角的筆數 -->
    <BaseChip v-if="count" count hue="red" :name="String(count)" />
  </component>
</template>
