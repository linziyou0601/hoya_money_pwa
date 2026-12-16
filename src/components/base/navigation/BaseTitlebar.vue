<script setup lang="ts">
/** 標題列：手機上整頁的表單或往下一層的頁面最上面的一列，高是按鈕與輸入框的高。三欄：開頭是返回或關閉的透明按鈕，名稱在正中間、太長時省略，右邊是 actions 的 slot 裡的動作。按了開頭發出 lead */

import { useI18n } from 'vue-i18n'

import type { IconId, TitlebarLead, TitlebarProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
withDefaults(defineProps<TitlebarProps>(), { lead: 'back' })

/** 事件 */
const emit = defineEmits<{
  /** 按了開頭的返回或關閉 */
  lead: []
}>()

/** 每一種開頭的圖示 */
const ICONS: Record<TitlebarLead, IconId> = {
  back: 'ph:caret-left',
  close: 'ph:x',
}

/** 每一種開頭的名稱在語系裡的鍵：關閉和提示訊息、視窗共用 */
const NAMES = {
  back: 'parts.back',
  close: 'common.close',
} as const satisfies Record<TitlebarLead, string>

/** 每一列都有的樣子：三欄，兩邊至少一顆按鈕寬、平分剩下的寬，名稱因此在正中間 */
const BASE = 'bar-columns'

/** 所在的地方：整頁裡不縮，左右各一個面板的內距 */
const PLACES = '[[data-ui=page]>&]:flex-none [[data-ui=page]>&]:mx-panel'

/** 開頭的按鈕：靠左，整頁裡往外推到圖示和內容的左緣對齊 */
const LEAD =
  'justify-self-start [[data-ui=page]>[data-ui=titlebar]>&]:ms-[calc((var(--spacing-icon)-var(--spacing-control))/2)]'

/** 語系 */
const { t } = useI18n()
</script>

<template>
  <header :class="[BASE, PLACES]" data-ui="titlebar">
    <!-- 開頭：返回或關閉 -->
    <BaseButton
      :class="LEAD"
      :icon="ICONS[lead]"
      icon-only
      kind="ghost"
      :name="t(NAMES[lead])"
      @press="emit('lead')"
    />
    <!-- 名稱：標題字，太長時省略 -->
    <h2 class="m-0 min-w-0 truncate text-center text-title">
      <BaseFractions>{{ name }}</BaseFractions>
    </h2>
    <!-- 動作：靠右 -->
    <span class="flex justify-end gap-line" data-actions>
      <slot name="actions" />
    </span>
  </header>
</template>
