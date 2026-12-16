<script setup lang="ts">
/** 總數的一段：名稱、大的數字或一句字，下面弱化的說明；說明寫成算式時畫成算式的籤 */

import type { TotalSection } from '@/types/sections'

import BaseTotal from '@/components/base/label/BaseTotal.vue'
import FormulaView from '@/components/formula/FormulaView.vue'

/** 屬性 */
defineProps<{
  /** 這一段 */
  section: TotalSection
}>()
</script>

<template>
  <BaseTotal
    :amount="section.amount"
    :data-key="section.key"
    :name="section.name"
    :note="section.note"
    :value="section.value"
  >
    <template v-if="section.parts" #body>
      <FormulaView :parts="section.parts" />
    </template>
  </BaseTotal>
</template>
