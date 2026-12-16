<script setup lang="ts">
/** 提示訊息：做完一件事之後在畫面下方出現一下的一塊，等級的圖示、一句名稱、選填的一句說明、選填的動作與關閉；名稱與說明太長時換行；圖示預設照等級，可以換，等級的圖示與顏色和提醒框相同 */

import { useI18n } from 'vue-i18n'

import type { ToastProps } from '@/types/parts'

import BaseButton from '@/components/base/control/BaseButton.vue'
import BaseLevelIcon from '@/components/base/icon/BaseLevelIcon.vue'
import BaseFractions from '@/components/base/label/BaseFractions.vue'

/** 屬性 */
withDefaults(defineProps<ToastProps>(), { level: 'neutral' })

/** 事件 */
const emit = defineEmits<{
  /** 按了關閉 */
  close: []
}>()

/** 一塊：一行按鈕高加上下各一行的間距，細框、面板的底，最寬一個視窗寬，面板的陰影與後面的模糊，右邊讓給關閉 */
const BASE =
  'box-border flex min-h-[calc(var(--spacing-control)+2*var(--spacing-line))] w-full max-w-pane items-center gap-item rounded-control border border-line bg-surface py-line ps-section pe-line text-text shadow-panel [backdrop-filter:var(--blur-panel)]'

/** 語系 */
const { t } = useI18n()
</script>

<template>
  <div :class="BASE" :data-level="level" data-ui="toast" role="status">
    <!-- 等級的圖示 -->
    <BaseLevelIcon :icon="icon" :level="level" />
    <!-- 名稱與說明 -->
    <p class="m-0 grid min-w-0 flex-1 py-line text-body-strong">
      <span
        ><BaseFractions>{{ name }}</BaseFractions></span
      >
      <small v-if="note" class="text-note text-dim"
        ><BaseFractions>{{ note }}</BaseFractions></small
      >
    </p>
    <!-- 動作 -->
    <slot name="action" />
    <!-- 關閉 -->
    <BaseButton
      icon="ph:x"
      icon-only
      kind="ghost"
      :name="t('common.close')"
      @press="emit('close')"
    />
  </div>
</template>
