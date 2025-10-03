<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 md:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Title -->
    <div class="flex justify-center items-center gap-4 pt-2">
      <div class="flex justify-center items-center">
        <ColorableIcon
          :icon-color-value="periodicTransactionInfo!.iconColor"
          :icon-path-value="periodicTransactionInfo!.iconPath"
          :size="10"
          :rounded="2"
        />
      </div>

      <div class="flex justify-center items-center">
        <div class="text-xl font-bold">{{ [periodicTransactionInfo!.categoryName, periodicTransactionInfo!.subCategoryName].filter(Boolean).join(' - ') }}</div>
      </div>
    </div>

    <!-- Balance -->
    <div class="flex justify-center items-center gap-2 pb-2">
      <div class="flex flex-col">
        <div class="text-2xs text-muted">{{ $t('periodic.amount') }}</div>
        <div class="text-sm font-bold">{{ periodicTransactionInfo!.currency }}</div>
      </div>
      <div class="flex flex-col">
        <p
          class="text-3xl font-bold"
          :class="amountClass"
        >{{ formatAmount({
          amount: periodicTransactionInfo!.amount,
          currency: periodicTransactionInfo!.currency!,
          withSymbol: false,
          compactDigits: 6
        }) }}</p>
      </div>
    </div>

    <!-- Form Fields - Start Date -->
    <InputFieldGroup :label="$t('periodic.start_date')">
      <UPopover class="flex-1">
        <UButton
          variant="soft"
          :block="true"
          icon="i-heroicons-calendar-solid"
          class="flex-1 cursor-pointer"
          :ui="{ base: 'ring-input!' }" 
        >
          {{ startDate ? formatYYYYMMDDText(startDate.toDate(getLocalTimeZone())) : $t('periodic.start_date') }}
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

    <!-- Frequency Trigger under Start Date (置中顯示) -->
    <div class="flex flex-col gap-2 items-center">
      <UButton
        variant="soft"
        :block="true"
        icon="i-heroicons-clock-solid"
        class="flex-1 cursor-pointer"
        @click="showFrequencySelector = true"
      >
        {{ rruleFullText }}
      </UButton>
    </div>

    <!-- Form Fields - Comment -->
    <div class="flex flex-col gap-2">
      <UTextarea
        v-model="formData.savedTxnHeader!.comment"
        :placeholder="$t('account.enter_comment')"
        :rows="3"
        class="flex-1"
        :ui="{ base: 'ring-input!' }" 
      />
      <div v-if="tags.length > 0" class="flex flex-wrap gap-1">
        <div v-for="tag in tags" :key="tag" class="bg-neutral-400/20 dark:bg-neutral-500/20 rounded-md px-3 py-1 text-xs text-primary-600 dark:text-primary-500">
          {{ tag }}
        </div>
      </div>
    </div>

    <!-- Transaction List -->
    <div class="flex-1 flex flex-col gap-2 min-h-0 overflow-y-auto">
      <div v-for="(item, index) in periodicTransactionDetailInfo" :key="index">
        <!-- Date Transaction -->
        <CardTransaction
          :key="index"
          :transaction-info="item"
          :selected="false"
        />
      </div>
    </div>

    <!-- Spacing Skeleton -->
    <div class="bottom-inner-nav-spacing" />
  </div>

  <ChoicePeriodicModal
    v-if="showFrequencySelector"
    :rrule-string="formData.rrule"
    @close="showFrequencySelector = false"
    @submit="onSubmitRRule"
  />
</template>

<script lang="ts" setup>
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'
import type { ComposerTranslation } from 'vue-i18n';
import type { Periodic, TxnDetail } from '~/database/schemas'

const { locale, t: $t } = useI18n()
const { getRRuleDescription } = usePeriodics()
const { getTransactionDetailInfo, getTransactionInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  modelValue: Partial<Periodic>
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'update:modelValue': [modelValue: Partial<Periodic>]
}>()

// ---------- Data ----------
// 使用共用的 Choice Periodic Modal
const formData = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})
// 目前交易資訊
const periodicTransactionInfo = computed(() => {
  if (!formData.value.savedTxnHeader) return null
  const fullTxn: StatisticFullTransaction = {
    ...formData.value.savedTxnHeader,
    datetime: new Date(),
    details: formData.value.savedTxnHeader.txnDetails.map(detail => ({ ...detail })) as TxnDetail[]
  }
  return getTransactionInfo(fullTxn).value
})
// 目前交易資訊明細
const periodicTransactionDetailInfo = computed(() => {
  if (!periodicTransactionInfo.value) return []
  return getTransactionDetailInfo(periodicTransactionInfo.value).value
})
// 金額類型
const amountClass = computed(() => {
  return periodicTransactionInfo.value?.amountType === '轉移'
    ? 'text-amount-primary'
    : periodicTransactionInfo.value?.amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-negative'
})
// 開始日期
const startDate = computed({
  get: () => {
    const date = getDateFromIsoString(formData.value.startDate)
    if (!date) return undefined
    return new CalendarDate(date.getFullYear(), date.getMonth() + 1, date.getDate())
  },
  set: (value) => {
    formData.value.startDate = value ? new Date(value.year, value.month - 1, value.day) : new Date()
  }
})
// 是否顯示頻率選擇器
const showFrequencySelector = ref(false)
// RRule 完整文字
const rruleFullText = computed(() => getRRuleDescription($t as unknown as ComposerTranslation, formData.value.rrule, false).value)
// 標籤
const tags = computed(() => {
  return extractTags(formData.value.savedTxnHeader?.comment ?? '')
})


// ---------- Functions ----------
/**
 * 更新開始日期到今天
 */
const updateStartDateToToday = () => {
  const dt = new Date()
  startDate.value = new CalendarDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())
}

/**
 * 提交頻率文字時
 * @param rruleString 頻率字串
 */
const onSubmitRRule = (rruleString: string | null) => {
  formData.value.rrule = rruleString || ''
  showFrequencySelector.value = false
}
</script>