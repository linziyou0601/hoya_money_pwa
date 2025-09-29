<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full p-2 lg:p-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <template v-if="isShowInfo">
      <!-- Periodic Display -->
      <div class="flex justify-center items-center gap-4">
        <div class="flex justify-center items-center">
          <ColorableIcon
            :icon-color-value="transactionInfo.iconColor"
            :icon-path-value="transactionInfo.iconPath"
            :size="10"
            :rounded="2"
          />
        </div>

        <div class="flex justify-center items-center">
          <div class="text-xl font-bold">{{ [transactionInfo.categoryName, transactionInfo.subCategoryName].filter(Boolean).join(' - ') }}</div>
        </div>
      </div>

      <!-- Amount Display -->
      <div class="flex justify-center items-center gap-2">
        <div class="flex flex-col">
          <div class="text-2xs text-muted">{{ $t('periodic.amount') }}</div>
          <div class="text-sm font-bold">{{ transactionInfo.currency }}</div>
        </div>
        <div class="flex flex-col">
          <p
            class="text-3xl font-bold"
            :class="amountClass"
          >{{ formatAmount({
            amount: transactionInfo.amount,
            currency: transactionInfo.currency!,
            withSymbol: false,
            compactDigits: 6
          }) }}</p>
        </div>
      </div>

      <!-- Additional Info -->
      <div class="flex flex-col gap-2">
        <div class="flex justify-between items-center gap-4">
          <span class="text-sm text-muted">{{ $t('periodic.frequency_text.from') }}</span>
          <span class="flex-1 text-sm font-medium text-right">{{ formatYYYYMMDDText(props.periodic.startDate) }}</span>
        </div>
        <div class="flex justify-between items-center gap-4">
          <span class="text-sm text-muted">{{ $t('periodic.frequency') }}</span>
          <span class="flex-1 text-sm font-medium text-right">{{ periodicDescription }}</span>
        </div>
        <div class="flex justify-between items-center gap-4">
          <span class="text-sm text-muted">{{ $t('periodic.frequency_text.until') }}</span>
          <span class="flex-1 text-sm font-medium text-right">{{ periodicFrequency.until ? formatYYYYMMDDText(periodicFrequency.until) : $t('periodic.frequency_text.infinity') }}</span>
        </div>
        <div v-if="nextExecution" class="flex justify-between items-center gap-4">
          <span class="text-sm text-muted">{{ $t('periodic.frequency_text.next') }}</span>
          <span class="flex-1 text-sm font-medium text-right">{{ formatYYYYMMDDText(nextExecution) }}</span>
        </div>
        <div v-if="periodic.savedTxnHeader.comment" class="flex justify-between items-center gap-4">
          <span class="text-sm text-muted">{{ $t('periodic.comment') }}</span>
          <span class="flex-1 text-sm font-medium text-right whitespace-nowrap truncate text-ellipsis">{{ periodic.savedTxnHeader.comment }}</span>
        </div>
      </div>
    </template>

    <!-- Date Period -->
    <div class="flex justify-between items-center">
      <ChoiceDatePeriod
        v-model:start-date-value="period.start"
        v-model:end-date-value="period.end"
        @previous="onMonthShift(-1)"
        @next="onMonthShift(1)"
      />

      <div class="">
        <UButton
          size="sm"
          variant="soft"
          @click="isShowInfo = !isShowInfo"
        >
          <UIcon
            :name="isShowInfo ? 'i-heroicons-chevron-double-up-solid' : 'i-heroicons-chevron-double-down-solid'"
            class="w-4 h-4"
          />
        </UButton>
      </div>
    </div>

    <!-- Transaction List -->
    <div v-if="transactionStatisticInfo.length > 0" v-bind="containerProps" class="flex-1">
      <div v-bind="wrapperProps" class="flex-1 flex flex-col gap-2">
        <div v-for="item in list" :key="item.index">
          <!-- Periodic Transaction -->
          <CardPeriodicTransaction
            :key="item.data.id"
            :transaction-info="item.data"
            :selected="false"
            @click="emit('select-transaction', item.data.txnHeader.id)"
          />
        </div>

        <!-- Spacing Skeleton -->
        <div class="bottom-inner-nav-spacing" />
      </div>
    </div>
    <div v-else class="flex flex-col gap-2 justify-center items-center h-full">
      <UIcon name="i-heroicons-banknotes-solid" class="w-16 h-16 text-muted" />
      <p class="text-muted">{{ $t('transaction.no_transactions') }}</p>
      <div class="bottom-inner-nav-spacing" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useVirtualList } from '@vueuse/core'
import type { ComposerTranslation } from 'vue-i18n'
import { useI18n } from 'vue-i18n'
import type { Periodic, TxnDetail } from '~/database/schemas'
import type { TransactionInfo } from '~/types/transaction'

const { t: $t } = useI18n()
const { parseRRule, getFrequencyFromRRule, getNextExecution, getRRuleDescription } = usePeriodics()
const { getHeaderTransactionStatisticInfo, getTransactionInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  periodic: Periodic
  date: Date
}

const props = withDefaults(defineProps<Props>(), {})

const emit = defineEmits<{
  'select-transaction': [transactionId?: string]
}>()

// ---------- Data ----------
// 是否顯示資訊
const isShowInfo = ref(true)
// 期間
const period = reactive<{
  start?: Date | null,
  end?: Date | null,
}>({
  start: null,
  end: null,
})
// 交易資訊
const transactionInfo: ComputedRef<TransactionInfo> = computed(() => {
  const fullTxn: StatisticFullTransaction = {
    ...props.periodic.savedTxnHeader,
    details: props.periodic.savedTxnHeader.txnDetails.map(detail => ({ ...detail })) as TxnDetail[]
  }
  return getTransactionInfo(fullTxn).value
})
// 金額類型
const amountClass = computed(() => {
  return transactionInfo.value.amountType === '轉移'
    ? 'text-amount-primary'
    : transactionInfo.value.amountType === '收入'
      ? 'text-amount-success'
      : 'text-amount-negative'
})
// 週期性頻率
const periodicFrequency = computed(() => {
  return getFrequencyFromRRule(parseRRule(props.periodic.rrule))
})
// 週期性描述
const periodicDescription = computed(() => {
  return getRRuleDescription($t as unknown as ComposerTranslation, props.periodic.rrule, true).value
})
// 下次執行日期
const nextExecution = computed(() => {
  return getNextExecution(props.periodic, props.date)
})
// 交易統計資訊
const transactionStatisticInfo = computed(() => {
  return getHeaderTransactionStatisticInfo((header, _) => {
    return header.periodicId === props.periodic.id
  }, period.start, period.end).value
})
const { list, containerProps, wrapperProps } = useVirtualList(transactionStatisticInfo, {
  itemHeight: 75,
})

// ---------- Function ----------
/**
 * 月份移動
 * @param delta 移動的月份數
 */
const onMonthShift = (delta: number) => {
  if (delta === 0) {
    return;
  }
  const dateShift = delta < 0
    ? getDateAddDays(period.start ?? new Date(), delta)
    : getDateAddDays(period.end ?? new Date(), delta)

  period.start = getStartDateOfMonth(dateShift)
  period.end = getEndOfDate(getEndDateOfMonth(dateShift))
}

// ---------- Lifecycle ----------
watch(() => props.periodic, () => {
  period.start = getStartDateOfMonth(props.date)
  period.end = getEndOfDate(getEndDateOfMonth(props.date))
}, { immediate: true })
</script>