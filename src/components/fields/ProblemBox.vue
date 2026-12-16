<script setup lang="ts">
/** 整筆的問題：危急的提醒框，一句一行。沒有問題時是一塊藏起來的空的元素 */

import BaseText from '@/components/base/label/BaseText.vue'
import BaseCallout from '@/components/base/menu/BaseCallout.vue'

/** 屬性 */
defineProps<{
  /** 每一句問題 */
  lines: string[]
}>()
</script>

<template>
  <!-- 有問題：危急的提醒框 -->
  <div v-if="lines.length" class="grid min-w-0" data-ui="problems" role="alert">
    <BaseCallout level="critical">
      <!-- 每一句問題 -->
      <ul class="m-0 grid min-w-0 list-none gap-line p-0">
        <!-- 一句 -->
        <li v-for="(line, i) in lines" :key="i">
          <BaseText size="note">{{ line }}</BaseText>
        </li>
      </ul>
    </BaseCallout>
  </div>
  <!-- 沒有問題：藏起來的空的一塊 -->
  <div v-else hidden />
</template>
