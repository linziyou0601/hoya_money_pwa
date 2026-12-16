<script setup lang="ts">
/** 徽章：疊層的圖，底形、主體與裝飾。主體是實心的圖示，沒有填寫時是名稱的第一個字；主色是底形的色系，輔色是每一種裝飾的色系 */

import { computed, useId } from 'vue'

import type { BadgeProps } from '@/types/parts'

import { useIcons } from '@/composables/useIcons'
import { BADGE_BASES, BADGE_SEAM, BADGE_TRIMS, LAUREL_REACH } from '@/constants/badges'

import BaseBadgePiece from './BaseBadgePiece.vue'

/** 屬性 */
const props = withDefaults(defineProps<BadgeProps>(), { base: 'circle', trim: 'none' })

/** 每一種大小的邊長：小的是圖示的邊長，預設是按鈕與輸入框的高，大的是標題旁邊大的徽章 */
const SIZES = { control: 'size-control', large: 'size-face', small: 'size-icon' }

/** 讀圖示的形狀 */
const shapeOf = useIcons()

/** 這一個徽章的識別 */
const id = useId()

/** 這一個徽章的遮罩的識別 */
const maskId = computed(() => `badge-seam-${id}`)

/** 底形的畫法 */
const base = computed(() => BADGE_BASES[props.base])

/** 裝飾的畫法：小的徽章看不清楚裝飾，只畫底形與主體 */
const trim = computed(() => BADGE_TRIMS[props.size === 'small' ? 'none' : props.trim])

/** 輔色：none 是沒有輔色 */
const secondary = computed(() => (props.secondary === 'none' ? undefined : props.secondary))

/** 角落的記號：和底形之間由遮罩挖出一道縫 */
const pips = computed(() =>
  trim.value.front.flatMap((piece) =>
    piece.kind === 'shape' && piece.role === 'pip' ? [piece.shape] : [],
  ),
)

/** 底形與主體的 transform：照裝飾縮小、往下移，月桂照底形的最外緣縮 */
const transform = computed(() => {
  const { drop, scale } = trim.value
  const ratio = scale === 'laurel' ? LAUREL_REACH / base.value.reach : scale
  return `translate(50 ${50 + drop}) scale(${+ratio.toFixed(4)}) translate(-50 -50)`
})

/** 主體的位置：邊長是底形的 room，往上移 lift */
const box = computed(() => {
  const { lift, room } = base.value
  return { at: 50 - room / 2, room, top: 50 - room / 2 - lift }
})

/** 主體的圖示的形狀 */
const main = computed(() => (props.main ? shapeOf(props.main, 'fill') : undefined))

/** 名稱的第一個字 */
const initial = computed(() => [...(props.name ?? '')][0] ?? '')

/** 主體的顏色：表面的底色，沒有底形時是主色 */
const mainPaint = computed(() =>
  props.base === 'none'
    ? 'fill-(--color-hue) text-(--color-hue)'
    : 'fill-(--color-surface-solid) text-(--color-surface-solid)',
)
</script>

<template>
  <svg
    aria-hidden="true"
    :class="['inline-block flex-none overflow-visible align-middle', SIZES[size ?? 'control']]"
    :data-base="props.base"
    :data-hue="hue ?? 'ink'"
    :data-size="size"
    data-ui="badge"
    viewBox="0 0 100 100"
  >
    <!-- 縫：角落的記號外面一圈，由底形挖掉 -->
    <defs v-if="pips.length">
      <mask :id="maskId" height="200" mask-units="userSpaceOnUse" width="200" x="-50" y="-50">
        <rect fill="white" height="200" width="200" x="-50" y="-50" />
        <component
          :is="pip.tag"
          v-for="(pip, i) in pips"
          :key="i"
          v-bind="pip.attrs"
          fill="black"
          stroke="black"
          stroke-linejoin="round"
          :stroke-width="2 * BADGE_SEAM"
        />
      </mask>
    </defs>
    <!-- 襯在底形後面的裝飾 -->
    <BaseBadgePiece
      v-for="(piece, i) in trim.back"
      :key="`back-${i}`"
      :base="base.shape"
      :front="false"
      :piece="piece"
      :secondary="secondary"
    />
    <!-- 底形與主體 -->
    <g :mask="pips.length ? `url(#${maskId})` : undefined" :transform="transform">
      <component
        :is="base.shape.tag"
        v-if="base.shape"
        v-bind="base.shape.attrs"
        class="fill-(--color-hue) stroke-(color:--color-hue)"
        data-role="base"
        stroke-linejoin="round"
        stroke-width="6"
      />
      <svg
        v-if="main"
        :class="mainPaint"
        data-role="main"
        :height="box.room"
        :viewBox="`0 0 ${main.box} ${main.box}`"
        :width="box.room"
        :x="box.at"
        :y="box.top"
      >
        <path v-for="(path, i) in main.paths" :key="i" :d="path.d" :fill-rule="path.fillRule" />
      </svg>
      <text
        v-else
        :class="mainPaint"
        data-role="main"
        dominant-baseline="central"
        :font-size="box.room * 0.78"
        font-weight="700"
        text-anchor="middle"
        x="50"
        :y="box.top + box.room / 2"
      >
        {{ initial }}
      </text>
    </g>
    <!-- 畫在底形前面的裝飾 -->
    <BaseBadgePiece
      v-for="(piece, i) in trim.front"
      :key="`front-${i}`"
      :base="base.shape"
      :front="true"
      :piece="piece"
      :secondary="secondary"
    />
  </svg>
</template>
