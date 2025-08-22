<template>
  <div class="flex flex-col gap-4">
    <!-- 日期模式選擇 -->
    <div>
      <UTabs
        :ui="{ list: 'py-0.5' }"
        :content="false"
        :items="dateModeTabs"
        :model-value="formData.isRange ? 'relative' : 'specific'"
        @update:model-value="updateDateMode($event as string)"
      >
        <template #content="{ item }">
          <div class="hidden"> {{ item.label }} </div>
        </template>
      </UTabs>
    </div>

    <!-- 相對天數輸入 -->
    <InputFieldGroup v-if="showRangeArea" :label="$t('transaction.filter.in_days')">
      <UInput
        v-model="formData.dayRange"
        type="number"
        step="1"
        :min="0"
        :placeholder="$t('transaction.filter.in_days')"
        class="flex-1"
        :ui="{  base: 'ring-input! text-center' }"
      />
    </InputFieldGroup>

    <!-- 特定日期範圍-開始日期 -->
    <InputFieldGroup v-if="showStartDateArea" :label="$t('transaction.filter.start_date')">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          icon="i-heroicons-calendar-solid"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input!' }" 
        >
          {{ startDate ? formatYYYYMMDDText(startDate.toDate(getLocalTimeZone())) : $t('transaction.filter.start_date') }}
        </UButton>

        <template #content>
          <UCalendar v-model="startDate" class="p-2" :locale="locale" />
          <div class="flex justify-between pl-2 pr-2 pb-2">
            <UButton variant="soft" :block="true" @click="updateStartDateToToday">
              {{ $t('common.today') }}
            </UButton>
          </div>
        </template>
      </UPopover>
    </InputFieldGroup>

    <!-- 特定日期範圍-結束日期 -->
    <InputFieldGroup v-if="showEndDateArea" :label="$t('transaction.filter.end_date')">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          icon="i-heroicons-calendar-solid"
          class="flex-1 cursor-pointer"
          :ui="{  base: 'ring-input!' }" 
        >
          {{ endDate ? formatYYYYMMDDText(endDate.toDate(getLocalTimeZone())) : $t('transaction.filter.end_date') }}
        </UButton>

        <template #content>
          <UCalendar v-model="endDate" class="p-2" :locale="locale" />
          <div class="flex justify-between pl-2 pr-2 pb-2">
            <UButton variant="soft" :block="true" @click="updateEndDateToToday">
              {{ $t('common.today') }}
            </UButton>
          </div>
        </template>
      </UPopover>
    </InputFieldGroup>

    <!-- 帳戶篩選 -->
    <InputFieldGroup :label="$t('transaction.filter.account')">
      <UButton
        variant="soft"
        :block="true"
        :label="formData.accountIds.length > 0 ? $t('transaction.number_of_accounts', { count: formData.accountIds.length }) : $t('transaction.filter.all')"
        class="flex-1 cursor-pointer"
        :ui="{  base: 'ring-input!' }" 
        @click="showAccountModal = true"
      />
    </InputFieldGroup>

    <!-- 類別篩選 -->
    <InputFieldGroup :label="$t('transaction.filter.category')">
      <UButton
        variant="soft"
        :block="true"
        :label="formData.categoryIds.length > 0 ? $t('transaction.number_of_categories', { count: formData.categoryIds.length }) : $t('transaction.filter.all')"
        class="flex-1 cursor-pointer"
        :ui="{  base: 'ring-input!' }" 
        @click="showCategoryModal = true"
      />
    </InputFieldGroup>

    <!-- 專案篩選 -->
    <InputFieldGroup :label="$t('transaction.filter.project')">
      <UButton
        variant="soft"
        :block="true"
        :label="formData.projectIds.length > 0 ? $t('transaction.number_of_projects', { count: formData.projectIds.length }) : $t('transaction.filter.all')"
        class="flex-1 cursor-pointer"
        :ui="{  base: 'ring-input!' }" 
        @click="showProjectModal = true"
      />
    </InputFieldGroup>

    <!-- 金額範圍篩選 - 下限 -->
    <InputFieldGroup :label="$t('transaction.filter.amount_lower_bound')">
      <UInput
        v-model="formData.lowerBound"
        type="number"
        step="1"
        :placeholder="$t('transaction.filter.no_limit')"
        class="flex-1"
        :ui="{  base: 'ring-input! text-center' }"
      />
    </InputFieldGroup>

    <!-- 金額範圍篩選 - 上限 -->
    <InputFieldGroup :label="$t('transaction.filter.amount_upper_bound')">
      <UInput
        v-model="formData.upperBound"
        type="number"
        step="1"
        :placeholder="$t('transaction.filter.no_limit')"
        class="flex-1"
        :ui="{  base: 'ring-input! text-center' }"
      />
    </InputFieldGroup>
  </div>

  <!-- 帳戶選擇器 -->
  <ChoiceAccountModal
    v-if="showAccountModal"
    v-model="formData.accountIds"
    multi-select
    @close="showAccountModal = false"
  />

  <!-- 類別選擇器 -->
  <ChoiceCategoryModal
    v-if="showCategoryModal"
    v-model="formData.categoryIds"
    multi-select
    @close="showCategoryModal = false"
  />

  <!-- 專案選擇器 -->
  <ChoiceProjectModal
    v-if="showProjectModal"
    v-model="formData.projectIds"
    multi-select
    @close="showProjectModal = false"
  />
</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui';
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'
import type { TransactionFilterCriteria } from '~/types/transaction'

const { locale, t: $t } = useI18n()

// ---------- Props ----------
interface Props {
  modelValue: TransactionFilterCriteria
}

const props = withDefaults(defineProps<Props>(), {})

const emit = defineEmits<{
  'update:modelValue': [value: TransactionFilterCriteria]
  'update:searchText': [value: string]
}>()

// ---------- Data ----------
// 表單資料
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 是否顯示區間
const showRangeArea = computed(() => {
  return formData.value.isRange
})
// 是否顯示開始日期
const showStartDateArea = computed(() => {
  return !formData.value.isRange
})
// 是否顯示結束日期
const showEndDateArea = computed(() => {
  return !formData.value.isRange
})
// 是否顯示帳戶選擇器
const showAccountModal = ref(false)
// 是否顯示類別選擇器
const showCategoryModal = ref(false)
// 是否顯示專案選擇器
const showProjectModal = ref(false)
// 開始日期
const startDate = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.startDate)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    formData.value.startDate = value ? new Date(value.year, value.month - 1, value.day) : undefined
  }
})
// 結束日期
const endDate = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.endDate)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    formData.value.endDate = value ? getEndOfDate(new Date(value.year, value.month - 1, value.day)) : undefined
  }
})

// ---------- Option Data ----------
// 日期模式選擇器選項
const dateModeTabs: TabsItem[] = [
  { value: 'specific', label: $t("transaction.filter.specific_dates") },
  { value: 'relative', label: $t("transaction.filter.relative_days") },
];

// ---------- Methods ----------
/**
 * 更新日期模式
 * @param value 日期模式
 */
const updateDateMode = (value: string) => {
  if (value === 'relative') {
    formData.value.isRange = true
    formData.value.startDate = null
    formData.value.endDate = null
  } else {
    formData.value.isRange = false
    formData.value.dayRange = 0
  }
}

/**
 * 更新開始日期為今天
 */
const updateStartDateToToday = () => {
  const dt = new Date()
  startDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

/**
 * 更新結束日期為今天
 */
const updateEndDateToToday = () => {
  const dt = new Date()
  endDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}
</script>
