<script setup lang="ts">
/** 開關：是或否，按了就生效。按鈕本身是按得到的範圍、看不見，裡面是軌道，開的時候軌道是強調色、圓鈕移到另一頭。看得到的名稱由放它的列寫，值是 v-model:on */

import { computed } from 'vue'

import type { ToggleProps } from '@/types/parts'

/** 屬性 */
defineProps<Omit<ToggleProps, 'on'>>()

/** 開 */
const on = defineModel<boolean>('on', { default: false })

/** 按得到的範圍：按鈕與輸入框的高的透明按鈕，焦點框畫在軌道上，停用時淡掉 */
const BASE =
  'group m-0 box-border inline-flex min-h-control min-w-control cursor-pointer appearance-none items-center justify-center rounded-control border-0 bg-transparent p-0 focus-visible:outline-none disabled:cursor-default disabled:opacity-(--opacity-away)'

/** 軌道：兩端全圓、裡面留細縫，圓鈕是軌道裡的正圓，換底與圓鈕移動都有過場，焦點框畫在外面 */
const TRACK =
  'box-border flex h-key w-control rounded-pill p-hair transition-[background] group-focus-visible:focus-ring before:aspect-square before:h-full before:rounded-pill before:transition-[margin]'

/** 所在的地方：一欄裡靠左，照自己的寬 */
const PLACES = '[[data-ui=field]>&]:justify-self-start'

/** 軌道與圓鈕的顏色：開的時候軌道是強調色、圓鈕在另一頭，關的時候滑過換底 */
const paint = computed(() =>
  on.value
    ? 'bg-accent before:ms-auto before:bg-accent-ink'
    : 'bg-fill-press group-hover:bg-line before:bg-text',
)
</script>

<template>
  <button
    :aria-checked="on"
    :aria-label="name"
    :class="[BASE, PLACES]"
    data-ui="toggle"
    :disabled="disabled"
    role="switch"
    type="button"
    @click="on = !on"
  >
    <i :class="[TRACK, paint]" />
  </button>
</template>
