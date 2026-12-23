<script setup lang="ts">
/** 一筆交易的收據的一段：畫成一張票券，上聯是大的徽章、名稱、時間與照打的換行的備註，由規則入帳的右上角印上規則的戳記；內容是分錄的表；下聯是總計、標籤與入帳的規則。按了分錄的一列或規則送出它的事件 */

import type { AppEvent } from '@/types/app'
import type { SlipSection } from '@/types/sections'

import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import BaseTicket from '@/components/base/container/BaseTicket.vue'
import BaseAmount from '@/components/base/label/BaseAmount.vue'
import BaseText from '@/components/base/label/BaseText.vue'
import BaseList from '@/components/base/list/BaseList.vue'
import BaseRow from '@/components/base/list/BaseRow.vue'
import ResultTable from '@/components/results/ResultTable.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: SlipSection
}>()

/** 事件 */
const emit = defineEmits<{
  /** 送出一列的事件 */
  send: [event: AppEvent]
}>()

/** 規則的戳記：紅色的粗框與字，微微轉向左邊，浮在右上角，旁邊的字繞過它 */
const STAMP =
  'float-end ms-item -rotate-8 rounded-control border-(length:--stroke-line) border-current px-item whitespace-nowrap'
</script>

<template>
  <BaseTicket :data-key="section.key">
    <!-- 上聯：徽章在左，戳記、名稱、時間與備註在右 -->
    <template #head>
      <div class="flex items-start gap-section px-item">
        <BaseBadge
          v-bind="{ hue: section.hue, name: section.name, ...section.badge }"
          size="large"
        />
        <div class="min-w-0 flex-[1_1_0]">
          <BaseText v-if="section.stamp" caption :class="STAMP" hue="red" size="micro" strong>{{
            section.stamp
          }}</BaseText>
          <BaseText class="block" strong>{{ section.name }}</BaseText>
          <BaseText class="block" numeric size="note" tone="dim">{{ section.when }}</BaseText>
          <BaseText
            v-if="section.note"
            class="mt-line block wrap-anywhere whitespace-pre-line"
            size="note"
            >{{ section.note }}</BaseText
          >
        </div>
      </div>
    </template>
    <!-- 內容：分錄 -->
    <ResultTable :table="section.table" @send="emit('send', $event)" />
    <!-- 下聯：總計、標籤與入帳的規則 -->
    <template #foot>
      <BaseList>
        <BaseRow data-key="total" :name="section.total.name" still>
          <template #name>
            <BaseText class="block" strong>{{ section.total.name }}</BaseText>
            <BaseText class="block" size="micro" tone="dim">{{ section.count }}</BaseText>
          </template>
          <template #tail>
            <BaseAmount v-bind="section.total.amount" size="large" />
          </template>
        </BaseRow>
        <BaseRow
          v-for="row in section.rows"
          :key="row.key"
          :data-key="row.key"
          :go="Boolean(row.on)"
          :name="row.name"
          :still="!row.on"
          wrap
          @press="row.on && emit('send', row.on.press)"
        >
          <!-- 名稱與值放在同一格：靠右的數字那一格不換行，長的值會超出票券 -->
          <template #name>
            <span class="flex justify-between gap-section">
              <BaseText class="flex-none" size="note" tone="dim">{{ row.name }}</BaseText>
              <BaseText class="text-end wrap-anywhere" size="note">{{ row.value }}</BaseText>
            </span>
          </template>
        </BaseRow>
      </BaseList>
    </template>
  </BaseTicket>
</template>
