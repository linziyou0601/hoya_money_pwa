<script setup lang="ts">
/** 徽章的一塊：框、貼著底形的裝飾、角落的記號或記號裡的小圖示，顏色照用途 */

import { computed } from 'vue'

import type { BadgePieceProps, BadgePieceRole, BadgeShape } from '@/types/parts'

import { useIcons } from '@/composables/useIcons'
import { BADGE_OUTLINE } from '@/constants/badges'

/** 屬性 */
const props = defineProps<BadgePieceProps>()

/** 每一種用途的顏色：框是主色或輔色的線，裝飾是主色或輔色，角落的記號的底是字的顏色，小圖示是表面的底色 */
const PAINTS: Record<BadgePieceRole, string> = {
  deco: 'fill-(--color-hue)',
  pip: 'fill-(--color-text)',
  pipMain: 'fill-(--color-surface-solid)',
  ring: 'fill-none stroke-(color:--color-hue)',
}

/** 壓在底形前面的裝飾的框：表面的底色，畫在填色的後面 */
const OUTLINE = 'stroke-(color:--color-surface-solid) [stroke-linejoin:round] [paint-order:stroke]'

/** 讀圖示的形狀 */
const shapeOf = useIcons()

/** 這一塊是一個元素時的形狀：框是底形加上框的屬性 */
const element = computed<BadgeShape | undefined>(() => {
  const { base, piece } = props
  if (piece.kind === 'shape') return piece.shape
  if (piece.kind === 'base' && base)
    return { tag: base.tag, attrs: { ...base.attrs, ...piece.attrs } }
  return undefined
})

/** 這一塊是圖示時的形狀 */
const glyph = computed(() =>
  props.piece.kind === 'glyph' ? shapeOf(props.piece.name, 'fill') : undefined,
)

/** 帶輔色時，框、裝飾與角落的記號畫成輔色 */
const hue = computed(() => (props.piece.role === 'pipMain' ? undefined : props.secondary))

/** 沿外形描框：畫在底形前面的裝飾 */
const outlined = computed(() => props.front && props.piece.role === 'deco')

/** 顏色與框的 class */
const paint = computed(() => [
  hue.value && props.piece.role === 'pip' ? 'fill-(--color-hue)' : PAINTS[props.piece.role],
  outlined.value && OUTLINE,
])

/** 框的粗細：圖示畫在自己的見方裡，照它畫出來的寬換算 */
const outlineWidth = computed(() => {
  if (!outlined.value) return undefined
  const { piece } = props
  return piece.kind === 'glyph' && glyph.value
    ? (BADGE_OUTLINE * glyph.value.box) / piece.size
    : BADGE_OUTLINE
})

/** 元素的屬性：沿外形描框時加上框的粗細 */
const attrs = computed(() =>
  element.value && outlineWidth.value !== undefined
    ? { ...element.value.attrs, 'stroke-width': outlineWidth.value }
    : element.value?.attrs,
)
</script>

<template>
  <!-- 縮小的框：外面包一層 g -->
  <g v-if="piece.kind === 'base' && piece.transform && element" :transform="piece.transform">
    <component
      :is="element.tag"
      v-bind="attrs"
      :class="paint"
      :data-hue="hue"
      :data-role="piece.role"
    />
  </g>
  <!-- 一個元素：框、裝飾或角落的記號 -->
  <component
    :is="element.tag"
    v-else-if="element"
    v-bind="attrs"
    :class="paint"
    :data-hue="hue"
    :data-role="piece.role"
  />
  <!-- 一個實心的圖示 -->
  <svg
    v-else-if="piece.kind === 'glyph' && glyph"
    :class="paint"
    :data-hue="hue"
    :data-role="piece.role"
    :height="piece.size"
    :stroke-width="outlineWidth"
    :viewBox="`0 0 ${glyph.box} ${glyph.box}`"
    :width="piece.size"
    :x="piece.x"
    :y="piece.y"
  >
    <path v-for="(path, i) in glyph.paths" :key="i" :d="path.d" :fill-rule="path.fillRule" />
  </svg>
</template>
