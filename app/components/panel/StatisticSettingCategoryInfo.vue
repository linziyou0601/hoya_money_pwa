<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full p-2 lg:p-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Chart -->
    <div>
      <ChartComponent
        v-if="currentCategoryPieChartData.labels.length > 0"
        type="pie"
        :labels="currentCategoryPieChartData.labels"
        :data-groups="currentCategoryPieChartData.dataGroups"
      />
    </div>

    <!-- Category List -->
    <div class="flex-1 flex flex-col gap-2">
      <div
        v-for="category in currentCategorAmountMap"
        :key="category.id"
        class="glass-sm rounded-lg p-3"
        @click="selectedCategoryStat = category"
      >
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-3">
            <ColorableIcon
              :icon-color-value="category.color"
              :icon-path-value="category.icon"
              :size="10"
              :rounded="2"
            />
            <span class="font-medium">{{ category.name }}</span>
          </div>
          <div class="text-right">
            <p class="font-semibold" :class="category.color">{{ formatAmount({
              amount: category.amount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 6
            }) }}</p>
            <p class="text-xs text-muted">{{ category.percentage }}%</p>
          </div>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-2">
          <div 
            class="h-2 rounded-full transition-all duration-300" 
            :style="{ width: `${category.percentage}%`, backgroundColor: category.color }"
          />
        </div>
      </div>

      <!-- Spacing Skeleton -->
      <div class="bottom-inner-nav-spacing" />
    </div>
  </div>
  
  <PanelStatisticSettingCategoryTxnInfo
    v-if="selectedCategoryStat"
    :category-stat="selectedCategoryStat"
    :transaction-statistic-info="props.transactionStatisticInfo"
    @select-transaction="emit('select-transaction', $event)"
    @close="selectedCategoryStat = null"
  />
</template>

<script lang="ts" setup>
import type { StatisticSetting } from '~/database/schemas'
import type { ChartData } from '~/types/chart'
import type { CategoryStat, TransactionStatisticInfo } from '~/types/transaction'

const { t: $t } = useI18n()
const { getCurrency } = useProfile()

// ---------- Properties ----------
interface Props {
  statisticSetting: Partial<StatisticSetting> | null,
  cagetoryAmountMap: Record<string, CategoryStat[]>,
  viewType: 'expense' | 'income' | 'transfer',
  transactionStatisticInfo: TransactionStatisticInfo[],
}

const props = withDefaults(defineProps<Props>(), {})
const emit = defineEmits<{
  'select-transaction': [transactionId?: string],
}>()

// ---------- Data ----------
// 目前類別群組
const currentCategoryGroup = computed(() => {
  return props.viewType === 'expense' ? '支出' : props.viewType === 'income' ? '收入' : '轉移'
})
// 
const selectedCategoryStat = ref<CategoryStat | null>(null)

// ---------- Charts ----------
// 目前顯示的類別群組
const currentCategorAmountMap = computed(() => {
  return props.cagetoryAmountMap[currentCategoryGroup.value] ?? []
})
// 目前類別群組的圖表資料
const currentCategoryPieChartData = computed<ChartData>(() => {
  const balance = currentCategorAmountMap.value.reduce((sum, cat) => sum + cat.amount, 0)
  // 扇形只畫淨額為正的類別，負值類別仍列在下方清單
  const pieCategories = currentCategorAmountMap.value.filter(cat => cat.amount > 0)
  return {
    labels: pieCategories.map(cat => cat.name),
    dataGroups: [
      {
        label: currentCategoryGroup.value,
        data: pieCategories.map(cat => cat.amount),
        color: pieCategories.map(cat => cat.color),
        legend: `${$t('chart.total')} ${formatDecimal({ value: balance })}`,
      }
    ]
  }
})
</script>
