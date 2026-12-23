<script setup lang="ts">
/** 票券：一張印好的票，由上到下是上聯、內容與下聯，聯和聯之間一條虛線的撕線，左右各缺一個半圓，上緣是面板的圓角，下緣是一排鋸齒 */

// 插槽
defineSlots<{
  /** 內容 × n */
  default?: () => unknown
  /** 上聯 × n */
  head?: () => unknown
  /** 下聯 × n */
  foot?: () => unknown
}>()

/** 缺口：半徑是一段的間距的一半，邊緣多半個像素讓它平滑。每一聯各缺自己那一邊的四分之一個圓，合起來是半圓 */
const NOTCH =
  '[--cut:transparent_var(--notch),black_calc(var(--notch)+0.5px)] [--notch:calc(var(--spacing-section)/2)]'

/** 每一聯：和長條、開關的軌道相同的底，左右一個項目的間距 */
const PART = 'bg-fill-press px-item'

/** 撕線：這一聯最上面的一條虛線，兩頭避開缺口 */
const SEAM =
  'relative before:absolute before:inset-x-section before:top-0 before:border-t before:border-dashed before:border-faint'

/** 上聯：下面的左右角各缺一塊 */
const HEAD =
  'rounded-t-panel pt-panel pb-section [mask:radial-gradient(circle_at_bottom_left,var(--cut))_intersect,radial-gradient(circle_at_bottom_right,var(--cut))]'

/** 內容：每一個角各缺一塊 */
const MAIN =
  'py-line [mask:radial-gradient(circle_at_top_left,var(--cut))_intersect,radial-gradient(circle_at_top_right,var(--cut))_intersect,radial-gradient(circle_at_bottom_left,var(--cut))_intersect,radial-gradient(circle_at_bottom_right,var(--cut))]'

/** 下聯：上面的左右角各缺一塊，最下面一個項目的間距高的是往下的鋸齒，和上面重疊一點，接起來不留縫 */
const FOOT =
  'pt-item pb-panel [mask:radial-gradient(circle_at_top_left,var(--cut))_intersect,radial-gradient(circle_at_top_right,var(--cut))_intersect,linear-gradient(black,black)_top/100%_calc(100%-var(--spacing-item)+1px)_no-repeat,conic-gradient(from_-45deg_at_bottom,black_90deg,transparent_0)_bottom/var(--spacing-section)_var(--spacing-item)_repeat-x]'
</script>

<template>
  <div :class="['min-w-0', NOTCH]" data-ui="ticket">
    <!-- 上聯 -->
    <div :class="[PART, HEAD]">
      <slot name="head" />
    </div>
    <!-- 內容 -->
    <div :class="[PART, MAIN, SEAM]">
      <slot />
    </div>
    <!-- 下聯 -->
    <div :class="[PART, FOOT, SEAM]">
      <slot name="foot" />
    </div>
  </div>
</template>
