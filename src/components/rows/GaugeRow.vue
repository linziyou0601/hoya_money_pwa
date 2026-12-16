<script setup lang="ts">
/** 等級的長條：一個量走到哪裡，第一行是名稱與靠右的值，第二行是長條，第三行是弱化的說明；名稱太長時省略，值不縮。有事件的整塊是一張可以按的卡，按了送出它的事件，滑過寫提示 */

import { computed } from 'vue'

import type { AppEvent } from '@/types/app'
import type { GaugeProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<{
  /** 這一條 */
  gauge: GaugeProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出這一條的事件 */
  send: [event: AppEvent]
}>()

/** 提示：沒有時沒有 */
const tip = computed(() => (props.gauge.tip ? tipOf(props.gauge.tip) : undefined))

/**
 * 按了這一條：有事件時送出它。
 */
function press(): void {
  if (props.gauge.on) emit('send', props.gauge.on.press)
}
</script>

<template>
  <div
    class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-line"
    :data-key="gauge.key"
    :data-tip="tip"
    data-ui="gauge"
  >
    <!-- 卡：有事件的整塊是一張可以按的卡，其餘直接排在這一塊裡 -->
    <component
      :is="gauge.on ? BaseCard : 'div'"
      :class="
        gauge.on
          ? 'box-border grid h-full grid-cols-[minmax(0,1fr)] content-center gap-line px-section py-item text-start'
          : 'contents'
      "
      v-bind="gauge.on ? { press: true } : {}"
      @press="press"
    >
      <!-- 第一行：名稱與靠右的值 -->
      <div class="flex min-w-0 items-baseline gap-item" data-line>
        <BaseText class="flex-[1_1_0]" clip>{{ gauge.name }}</BaseText>
        <BaseText class="flex-none whitespace-nowrap" numeric strong>{{ gauge.value }}</BaseText>
      </div>
      <!-- 長條 -->
      <BaseMeter :title="gauge.name" v-bind="gauge.meter" />
      <!-- 說明：弱化的一行 -->
      <BaseText v-if="gauge.note" clip numeric size="note" tone="dim">{{ gauge.note }}</BaseText>
    </component>
  </div>
</template>
