<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Setting Display -->
    <div class="w-full flex flex-col">
      <UInput
        v-model="formData.name"
        :placeholder="$t('statistic.name')"
        :ui="{ base: 'ring-input! text-xl font-bold text-center' }"
        required
      />
    </div>

    <!-- Search Text -->
    <UInput 
      v-model="formData.searchText"
      icon="i-heroicons-magnifying-glass-solid"
      :placeholder="$t('transaction.filter.search_text')"
      class="w-full"
      :ui="{
        base: 'ring-input! text-center',
      }"
    />

    <!-- Filter Criteria -->
    <div class="flex justify-center items-center gap-2">
      <div class="text-lg font-semibold">{{ $t('statistic.criteria') }}</div>
    </div>
    <TransactionFilterComponent
      :model-value="(formData.txnFilterCriterion as TransactionFilterCriteria)"
      @update:model-value="formData.txnFilterCriterion = $event"
    />

    <!-- Bottom spacing for mobile navigation -->
    <div class="bottom-inner-nav-spacing" />
  </div>
</template>

<script lang="ts" setup>
import type { StatisticSetting } from '~/database/schemas'
import type { TransactionFilterCriteria } from '~/types/transaction';

// ---------- Properties ----------
interface Props {
  modelValue: Partial<StatisticSetting>
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<StatisticSetting>]
}>()

// ---------- Data ----------
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
</script>