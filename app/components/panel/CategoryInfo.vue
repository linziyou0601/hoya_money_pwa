<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full p-2 md:p-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <template v-if="isShowInfo">
      <!-- Project Display -->
      <div class="flex justify-center items-center gap-4">
        <div class="flex justify-center items-center">
          <ColorableIcon
            :icon-color-value="category.iconColor!"
            :icon-path-value="category.iconPath!"
            :size="10"
            :rounded="2"
          />
        </div>

        <div class="flex justify-center items-center">
          <div class="text-xl font-bold">{{ category.name }}</div>
        </div>
      </div>

      <!-- Balance Display -->
      <div class="flex justify-center items-center gap-2">
        <div class="flex flex-col">
          <div class="text-2xs text-muted">{{ $t('category.total') }}</div>
          <div class="text-sm font-bold">{{ getCurrency }}</div>
        </div>
        <div class="flex flex-col">
          <p
            class="text-3xl font-bold"
            :class="lastMomentBalance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
          >{{ formatAmount({
            amount: lastMomentBalance,
            currency: getCurrency || 'TWD',
            withSymbol: false,
            compactDigits: 6
          }) }}</p>
        </div>
      </div>

      <!-- Chart -->
      <SwipeCarousel
          :items="[0, 1]"
        >
        <template #default="{ index }">
          <ChartComponent
            v-if="index === 0"
            type="bar"
            :labels="chartData.labels"
            :data-groups="barChartData.dataGroups"
          />
          <ChartComponent
            v-if="index === 1"
            type="line"
            :labels="chartData.labels"
            :data-groups="lineChartData.dataGroups"
          />
        </template>
      </SwipeCarousel>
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
          <!-- Date Header -->
          <div class="flex items-center justify-between px-2 pb-1">
            <p class="text-xs">{{ formatYYYYMMDDEEEEHHmmText(locale, item.data.txnHeader.datetime) }}</p>
            <p
              class="text-xs"
            >{{ formatAmount({
              amount: item.data.balance,
              currency: item.data.currency,
              withSymbol: true,
            }) }}</p>
          </div>

          <!-- Date Transaction -->
          <CardTransaction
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
import type { Category } from '~/database/schemas'
import type { ChartData } from '~/types/chart'

const { locale, t: $t } = useI18n()
const { getCurrency } = useProfile()
const { getDetailTransactionStatisticInfo, getChartDataByStatisticInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  category: Category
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
// 最後一筆交易的餘額
const lastMomentBalance = computed(() => {
  const lastTransaction = transactionStatisticInfo.value[0]
  return lastTransaction?.balance ?? 0
})
// 交易統計資訊
const transactionStatisticInfo = computed(() => {
  return getDetailTransactionStatisticInfo((detail, _) => detail.categoryId === props.category.id, period.start, period.end).value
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
watch(() => props.category, () => {
  period.start = getStartDateOfMonth(props.date)
  period.end = getEndOfDate(getEndDateOfMonth(props.date))
}, { immediate: true })

// ---------- Charts ----------
// 圖表資料
const chartData = computed<{
  labels: string[],
  data: {
    balance: number[],
    expense: number[],
    income: number[],
  }
}>(() => {
  return getChartDataByStatisticInfo({
    data: props.category,
    statisticInfo: transactionStatisticInfo.value,
    start: period.start,
    end: period.end,
    checkPeriodChanged: () => false,
    getAtMomentBalance: () => 0,
  }).value;
});
// 圖表資料 (長條圖)
const barChartData = computed<ChartData>(() => {
  const expense = chartData.value.data.expense.reduce((acc, value) => acc + value, 0);
  const income = chartData.value.data.income.reduce((acc, value) => acc + value, 0);
  return {
    labels: chartData.value.labels,
    dataGroups: [
      {
        label: $t('chart.expense'),
        data: Object.values(chartData.value.data.expense).map((value: number) => value),
        color: '--color-amount-warning',
        legend: `${$t('chart.expense')} ${formatDecimal({ value: expense })}`,
      },
      {
        label: $t('chart.income'),
        data: Object.values(chartData.value.data.income).map((value: number) => value),
        color: '--color-amount-primary',
        legend: `${$t('chart.income')} ${formatDecimal({ value: income })}`,
      },
    ],
  };
});
// 圖表資料 (折線圖)
const lineChartData = computed<ChartData>(() => {
  const balance = chartData.value.data.balance[chartData.value.data.balance.length - 1] ?? 0;
  return {
    labels: chartData.value.labels,
    dataGroups: [
      {
        label: $t('chart.total'),
        data: Object.values(chartData.value.data.balance).map((value: number) => value),
        color: '--color-amount-primary',
        legend: `${$t('chart.total')} ${formatDecimal({ value: balance })}`,
      },
    ]
  };
});
</script>
