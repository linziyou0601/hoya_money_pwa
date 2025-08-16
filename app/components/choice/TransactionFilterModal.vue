<template>
  <TemplateModal
    icon="i-heroicons-funnel-solid"
    :title="$t('statistic.criteria')"
    :actions="[
      {
        label: $t('common.close'),
        icon: 'i-heroicons-x-circle-solid',
        color: 'gray',
        onClick: () => emit('close')
      },
    ]"
  >
    <template #content>
      <TransactionFilterComponent
        v-model="formData"
      />
    </template>
  </TemplateModal>
</template>

<script lang="ts" setup>
import type { TransactionFilterCriteria } from '~/types/transaction';

// ---------- Properties ----------
interface Props {
  modelValue?: TransactionFilterCriteria
}
const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({
    isRange: true,
    dayRange: 30,
    startDate: null,
    endDate: null,
    accountIds: [],
    categoryIds: [],
    projectIds: []
  }),
});
const emit = defineEmits<{
  'update:modelValue': [modelValue: TransactionFilterCriteria]
  'close': []
}>();

// ---------- Data ----------
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => {
    emit('update:modelValue', value)
  }
})
</script>
