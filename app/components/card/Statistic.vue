<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <div class="glass-sm rounded-xl p-4">
    <!-- Header -->
    <div class="flex items-center justify-between mb-3">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-full bg-primary-500 flex items-center justify-center">
          <UIcon name="i-heroicons-chart-pie-solid" class="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 class="font-medium">{{ titleText }}</h3>
          <p class="text-sm text-muted">{{ periodText }}</p>
        </div>
      </div>
    </div>

    <!-- Compact Stats -->
    <div class="grid grid-cols-3 gap-2 text-center text-xs">
      <div>
        <div class="text-muted">{{ $t('statistic.income') }}</div>
        <p class="font-semibold text-amount-success">{{ formatAmount({
          amount: totalIncome,
          currency: getCurrency,
          withSymbol: false,
          compactDigits: 6
        }) }}</p>
      </div>

      <div>
        <div class="text-muted">{{ $t('statistic.expense') }}</div>
        <p class="font-semibold text-amount-negative">{{ formatAmount({
          amount: totalExpense,
          currency: getCurrency,
          withSymbol: false,
          compactDigits: 6
        }) }}</p>
      </div>

      <div>
        <div class="text-muted">{{ $t('statistic.total') }}</div>
        <p class="font-semibold text-amount-primary">{{ $t('statistic.transaction_count', { count: totalTxnHeaders }) }}</p>
      </div>

      <div>
        <div class="text-muted">{{ $t('statistic.net_transfer') }}</div>
        <p class="font-semibold text-amount-primary">
          {{ formatAmount({
            amount: netTransfer,
            currency: getCurrency,
            withSymbol: false,
            compactDigits: 6
          }) }}
        </p>
      </div>

      <div>
        <div class="text-muted">{{ $t('statistic.net_amount') }}</div>
        <p class="font-semibold" :class="netAmount >= 0 ? 'text-amount-success' : 'text-amount-negative'">
          {{ formatAmount({
            amount: netAmount,
            currency: getCurrency,
            withSymbol: false,
            compactDigits: 6
          }) }}
        </p>
      </div>

      <div>
        <div class="text-muted">{{ $t('statistic.savings_rate') }}</div>
        <p class="font-semibold text-amount-primary">{{ savingsRate }}%</p>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { StatisticSetting } from '~/database/schemas'

const { t: $t } = useI18n()
const { getCurrency } = useProfile()
const { getDetailTransactionStatisticInfoByCriteria } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  statisticSetting: StatisticSetting | null,
  date?: Date
}

const props = withDefaults(defineProps<Props>(), {
  date: () => new Date()
})

// ---------- Data ----------
// 期間 - 開始日期
const startDate = computed(() => {
  if (!props.statisticSetting) {
    return getStartDateOfMonth(props.date)
  }
  return props.statisticSetting.txnFilterCriterion?.isRange
    ? getStartDateOfMonth(getDateAddDays(props.date, props.statisticSetting.txnFilterCriterion.dayRange ?? 0))
    : getStartOfDate(props.statisticSetting.txnFilterCriterion!.startDate!)
})
// 期間 - 結束日期
const endDate = computed(() => {
  if (!props.statisticSetting) {
    return getEndOfDate(getEndDateOfMonth(props.date))
  }
  return props.statisticSetting.txnFilterCriterion?.isRange
    ? null
    : getEndOfDate(props.statisticSetting.txnFilterCriterion!.endDate!)
})
// 期間文字
const periodText = computed(() => {
  const startText = startDate.value ? formatYYYYMMDDText(startDate.value) : $t('statistic.period.infinite')
  const endText = endDate.value ? formatYYYYMMDDText(endDate.value) : $t('statistic.period.infinite')
  return `${startText} ~ ${endText}`
})
// 標題文件
const titleText = computed(() => {
  return props.statisticSetting?.name ?? $t('statistic.period.this_month')
})

// ---------- Data for Statistic ----------
// 交易統計資訊
const transactionStatisticInfo = computed(() => {
  return getDetailTransactionStatisticInfoByCriteria(
    props.statisticSetting?.searchText ?? undefined,
    props.statisticSetting?.txnFilterCriterion ?? undefined,
    startDate.value,
    endDate.value
  ).value
})
// 總收入
const totalIncome = computed(() => {
  return transactionStatisticInfo.value.reduce((sum, stat) => sum + stat.income, 0)
})
// 總支出
const totalExpense = computed(() => {
  return transactionStatisticInfo.value.reduce((sum, stat) => sum + stat.expense, 0)
})
// 總轉入
const totalTransferIn = computed(() => {
  return transactionStatisticInfo.value.reduce((sum, stat) => sum + stat.transferIn, 0)
})
// 總轉出
const totalTransferOut = computed(() => {
  return transactionStatisticInfo.value.reduce((sum, stat) => sum + stat.transferOut, 0)
})
// 淨轉移
const netTransfer = computed(() => totalTransferIn.value - totalTransferOut.value)
// 淨額
const netAmount = computed(() => totalIncome.value - totalExpense.value + netTransfer.value)
// 儲蓄率
const savingsRate = computed(() => {
  if (totalIncome.value === 0) return 0
  return Math.round((netAmount.value / totalIncome.value) * 100)
})
// 總交易筆數
const totalTxnHeaders = computed(() => {
  const headerIds = new Set(transactionStatisticInfo.value.map(stat => stat.txnHeader.id))
  return headerIds.size
})
</script>