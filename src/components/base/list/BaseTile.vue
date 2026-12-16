<script setup lang="ts">
/** 格子：一顆按鈕，徽章或 art 的 slot 的縮圖在上、名稱在下，名稱太長時省略，按了發出 press。選取的底是選取的列的底、名稱加粗，打勾的選取時右上角一個強調色的勾，淡掉的整格淡掉 */

import { computed } from 'vue'

import type { TileProps } from '@/types/parts'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = defineProps<TileProps>()

/** 事件 */
const emit = defineEmits<{
  /** 按了 */
  press: []
}>()

/** 每一格都有的樣子：至少一顆按鈕寬與高，焦點框畫在格子的裡面 */
const BASE =
  'relative m-0 box-border grid min-h-control min-w-control cursor-pointer appearance-none justify-items-center gap-line rounded-control border-0 p-line text-text focus-visible:focus-ring-inset'

/** 沒有選取的：滑過與按下換底，名稱是說明的字 */
const PLAIN = 'bg-transparent text-note hover:bg-fill-hover active:bg-fill-press'

/** 選取的：選取的列的底與加粗的名稱，滑過與按下時同一個底 */
const PICKED = 'bg-picked text-note-strong'

/** 所在的地方給的排法：選擇外觀的一排裡照自己的寬，兩格並排時內距與間距是一個項目 */
const PLACES =
  '[[data-ui=look-pick]>[data-strip]>&]:flex-none [[data-ui=look-pick]>[data-pair]>&]:gap-item [[data-ui=look-pick]>[data-pair]>&]:p-item'

/** 格子的 class：底與字照選取，淡掉時裡面每一樣淡掉 */
const classes = computed(() => [
  BASE,
  props.selected ? PICKED : PLAIN,
  props.away && '[&>*]:opacity-(--opacity-away)',
  PLACES,
])
</script>

<template>
  <button
    :aria-pressed="selected ? 'true' : undefined"
    :class="classes"
    :data-away="away ? '' : undefined"
    :data-hue="hue"
    data-ui="tile"
    type="button"
    @click="emit('press')"
  >
    <!-- 徽章或縮圖 -->
    <slot name="art">
      <BaseBadge v-bind="{ hue, name, ...badge }" />
    </slot>
    <!-- 名稱：太長時省略 -->
    <span class="max-w-full truncate">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
    <!-- 選取時右上角的勾 -->
    <BaseIcon
      v-if="check && selected"
      class="absolute top-line right-line text-accent"
      name="ph:check-circle"
      variant="fill"
    />
  </button>
</template>
