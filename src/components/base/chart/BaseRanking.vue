<script setup lang="ts">
/** 橫條排行：一排清單的列，照給的順序，第一行是名稱與值，第二行是和最大的那一項比的長條，最大的那一項畫滿 */

import { computed } from 'vue'

import type { RankingProps } from '@/types/parts'

import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import { ratiosOf } from '@/utils/parts/diagram'

/** 屬性 */
const props = defineProps<RankingProps>()

/** 每一項的長條：和最大的那一項比 */
const meters = computed(() => ratiosOf(props.items.map((it) => it.value)))
</script>

<template>
  <figure
    :aria-label="title"
    class="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-item text-body text-text"
    data-kind="ranking"
    data-ui="chart"
  >
    <BaseList>
      <BaseRow
        v-for="(item, i) in items"
        :key="i"
        :hue="item.hue"
        :meter="meters[i]"
        :name="item.name"
      >
        <template #tail>
          <BaseAmount :value="item.value" />
        </template>
      </BaseRow>
    </BaseList>
  </figure>
</template>
