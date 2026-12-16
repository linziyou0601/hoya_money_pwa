<script setup lang="ts">
/** 勾選框：幾個裡選幾個，和開關一樣高的一顆按鈕，裡面一個鍵帽大的方框。勾了與一半是強調色的底、裡面是打勾或一橫。看得到的名稱由放它的列寫，寫出名稱的寫在框的右邊。值是 v-model:checked，一半的按了是勾了 */

import { computed } from 'vue'

import type { CheckboxProps } from '@/types/parts'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
const props = defineProps<Omit<CheckboxProps, 'checked'>>()

/** 勾選：true、false 或 mixed */
const checked = defineModel<boolean | 'mixed'>('checked', { default: false })

/** 每一顆都有的樣子：按鈕與輸入框的高的透明按鈕，焦點框畫在方框上，停用時淡掉 */
const BASE =
  'group m-0 box-border inline-flex min-h-control min-w-control cursor-pointer appearance-none items-center rounded-control border-0 bg-transparent focus-visible:outline-none disabled:cursor-default disabled:opacity-(--opacity-away)'

/** 方框：鍵帽大、鍵帽的圓角、粗的框線，換底有過場，焦點框畫在外面 */
const BOX =
  'box-border grid size-key place-items-center rounded-key border-(length:--stroke-line) border-solid transition-[background] group-focus-visible:focus-ring'

/** 排法與字：寫出名稱的靠左、名稱在方框右邊隔一行的間距、右邊留一個項目的內距、本文字；其餘方框在正中間 */
const layout = computed(() =>
  props.label
    ? 'justify-start gap-line py-0 ps-0 pe-item text-body whitespace-nowrap text-text'
    : 'justify-center p-0 text-accent-ink',
)

/** 方框的底與框線：勾了與一半是強調色，其餘滑過換底 */
const paint = computed(() =>
  checked.value
    ? 'border-accent bg-accent text-accent-ink'
    : 'border-line group-hover:bg-fill-hover',
)
</script>

<template>
  <button
    :aria-checked="checked"
    :aria-label="label ? undefined : name"
    :class="[BASE, layout]"
    :data-label="label ? '' : undefined"
    data-ui="checkbox"
    :disabled="disabled"
    role="checkbox"
    type="button"
    @click="checked = checked !== true"
  >
    <!-- 方框：勾了是打勾，一半是一橫 -->
    <i :class="[BOX, paint]">
      <BaseIcon v-if="checked" :name="checked === 'mixed' ? 'ph:minus' : 'ph:check'" size="small" />
    </i>
    <!-- 寫出來的名稱 -->
    <span v-if="label">
      <BaseFractions>{{ name }}</BaseFractions>
    </span>
  </button>
</template>
