<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full p-2 lg:p-4">
    <!-- Chart -->
    <SwipeCarousel
         class="top-inner-nav-spacing"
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
import type { StatisticSetting } from '~/database/schemas'
import type { ChartData } from '~/types/chart'
import type { TransactionStatisticInfo } from '~/types/transaction'

const { locale, t: $t } = useI18n()
const { getChartDataByStatisticInfo } = useTransactionStatistics()

// ---------- Properties ----------
interface Props {
  statisticSetting: Partial<StatisticSetting> | null,
  transactionStatisticInfo: TransactionStatisticInfo[],
  startDate?: Date | null,
  endDate?: Date | null,
}

const props = withDefaults(defineProps<Props>(), {
  startDate: undefined,
  endDate: undefined,
})

const emit = defineEmits<{
  'select-transaction': [transactionId?: string]
}>()

// ---------- Data ----------
// 交易統計資訊
const { list, containerProps, wrapperProps } = useVirtualList(computed(() => props.transactionStatisticInfo), {
  itemHeight: 75,
})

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
    data: props.statisticSetting,
    statisticInfo: props.transactionStatisticInfo,
    start: props.startDate,
    end: props.endDate,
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
