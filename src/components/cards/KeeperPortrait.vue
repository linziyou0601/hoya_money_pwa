<script setup lang="ts">
/** 島主的頭像：一張可以按的卡，頭在正中間，至少是頭像的邊長加內距、和放它的那一列一樣高；頭照引擎的頭像拍法對準頭部、幾乎平視，滑過寫提示，按了送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { KeeperProps } from '@/types/widgets'

import BaseCard from '@/components/base/container/BaseCard.vue'
import SceneKeeper from '@/components/scene/SceneKeeper.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
const props = defineProps<{
  /** 島主 */
  keeper: KeeperProps
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出島主的事件 */
  send: [event: AppEvent]
}>()

/**
 * 按了頭像：送出它的事件。
 */
function press(): void {
  emit('send', props.keeper.on.press)
}
</script>

<template>
  <div class="grid" :data-tip="tipOf(keeper.tip)" data-ui="portrait">
    <BaseCard
      :aria-label="keeper.name"
      class="box-border grid h-full min-h-[calc(var(--spacing-portrait)+var(--spacing-line)*2)] min-w-[calc(var(--spacing-portrait)+var(--spacing-line)*2)] place-items-center p-line"
      press
      @press="press"
    >
      <SceneKeeper :expression="keeper.expression" :look="keeper.look" :name="keeper.name" />
    </BaseCard>
  </div>
</template>
