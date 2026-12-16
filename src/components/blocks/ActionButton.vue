<script setup lang="ts">
/** 動作的按鈕：一塊裡的一個動作畫成零件的按鈕，等級、浮起來、按下與數量照動作的屬性；按了送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { ActionProps } from '@/types/page'

import BaseButton from '@/components/base/control/BaseButton.vue'

/** 屬性 */
defineProps<{
  /** 這一個動作 */
  action: ActionProps
  /** 一律寫名稱，只有圖示的動作也寫 */
  named?: boolean
  /** 只有圖示的動作沒有種類時畫成透明的 */
  ghost?: boolean
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出動作的事件 */
  send: [event: AppEvent]
}>()
</script>

<template>
  <BaseButton
    :count="action.count"
    :data-key="action.key"
    :disabled="action.disabled"
    :float="action.float"
    :icon="action.icon"
    :icon-only="action.iconOnly && !named"
    :kind="action.kind ?? (ghost && action.iconOnly ? 'ghost' : undefined)"
    :level="action.level"
    :name="action.name"
    :pressed="action.pressed"
    :shortcut="action.shortcut"
    @press="emit('send', action.on.press)"
  />
</template>
