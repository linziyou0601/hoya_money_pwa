<script setup lang="ts">
/** 一串箭頭：一樣東西一站一站換過去，一站一個箭頭由左到右，箭頭的尖插進下一站的凹口。每一站上面是名稱，中間是值，下面是一行說明，說明太長時省略；終點那一站是強調色。站可以帶提示，放不下時橫向捲動、捲軸藏起來 */

import type { ChainProps } from '@/types/parts'

import BaseFractions from '@/components/base/label/BaseFractions.vue'
import { tipOf } from '@/utils/parts/format'

/** 屬性 */
defineProps<ChainProps>()

/** 一站：照內容的寬、最窄與最寬，按鈕的底，右邊是尖、左邊是凹口 */
const STEP =
  'box-border grid max-w-[calc(var(--spacing-control)*6)] min-w-[calc(var(--spacing-control)*2.5)] flex-[1_0_auto] content-center gap-hair py-line'

/** 每一種站的位置：第一站沒有凹口、左邊是按鈕的圓角，其餘往左疊進上一站的尖 */
const PLACES = {
  first:
    'rounded-l-control ps-section pe-[calc(var(--tip)+var(--spacing-item))] [clip-path:polygon(0_0,calc(100%-var(--tip))_0,100%_50%,calc(100%-var(--tip))_100%,0_100%)]',
  next: 'ms-[calc(var(--tip)*-1+var(--spacing-hair))] px-[calc(var(--tip)+var(--spacing-item))] [clip-path:polygon(0_0,calc(100%-var(--tip))_0,100%_50%,calc(100%-var(--tip))_100%,0_100%,var(--tip)_50%)]',
}

/** 每一種站的底與字的顏色：一般的站是按鈕的底，名稱與說明弱化；終點是強調色的底與上面的字 */
const LOOKS = {
  end: {
    back: 'bg-accent',
    name: 'text-accent-ink',
    note: 'text-accent-ink',
    value: 'text-accent-ink',
  },
  plain: { back: 'bg-fill', name: 'text-dim', note: 'text-dim', value: 'text-text' },
}
</script>

<template>
  <div
    :aria-label="name"
    class="flex min-w-0 overflow-x-auto [scrollbar-width:none] [--tip:var(--spacing-section)]"
    data-ui="chain"
    role="group"
  >
    <div
      v-for="(station, i) in stations"
      :key="station.key ?? i"
      :class="[
        STEP,
        PLACES[i ? 'next' : 'first'],
        LOOKS[i === stations.length - 1 ? 'end' : 'plain'].back,
      ]"
      :data-end="i === stations.length - 1 ? '' : undefined"
      :data-first="i ? undefined : ''"
      data-step
      :data-tip="station.tip ? tipOf(station.tip) : undefined"
    >
      <b
        :class="[
          'text-note whitespace-nowrap',
          LOOKS[i === stations.length - 1 ? 'end' : 'plain'].name,
        ]"
      >
        <BaseFractions>{{ station.name }}</BaseFractions>
      </b>
      <span
        :class="[
          'text-body-strong whitespace-nowrap tabular-nums',
          LOOKS[i === stations.length - 1 ? 'end' : 'plain'].value,
        ]"
      >
        <BaseFractions>{{ station.value ?? '-' }}</BaseFractions>
      </span>
      <small
        v-if="station.note"
        :class="[
          'min-w-0 truncate text-micro',
          LOOKS[i === stations.length - 1 ? 'end' : 'plain'].note,
        ]"
      >
        <BaseFractions>{{ station.note }}</BaseFractions>
      </small>
    </div>
  </div>
</template>
