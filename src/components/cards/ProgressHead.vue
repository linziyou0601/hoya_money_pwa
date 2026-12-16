<script setup lang="ts">
/** 進展最上面那一張：一張卡分兩欄，左邊是時代的大字、起訖與走到哪裡的長條，右邊是財務自由的進度環，垂直置中 */

import type { ProgressHeadProps } from '@/types/widgets'

import BaseProgress from '@/components/base/chart/BaseProgress.vue'
import BaseCard from '@/components/base/container/BaseCard.vue'
import BaseMeter from '@/components/base/label/BaseMeter.vue'
import BaseTotal from '@/components/base/label/BaseTotal.vue'

/** 屬性 */
defineProps<{
  /** 時代與財務自由 */
  head: ProgressHeadProps
}>()
</script>

<template>
  <div data-ui="progress-head">
    <BaseCard class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-panel p-panel">
      <!-- 時代：大的字與下面的長條 -->
      <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item" data-era>
        <BaseTotal :name="head.era.name" :note="head.era.note" start :value="head.era.value" />
        <BaseMeter :title="head.era.name" :value="head.era.meter" />
      </div>
      <!-- 財務自由的進度環 -->
      <BaseProgress
        :level="head.freedom.level"
        :name="head.freedom.name"
        :note="head.freedom.note"
        :value="head.freedom.value"
      />
    </BaseCard>
  </div>
</template>
