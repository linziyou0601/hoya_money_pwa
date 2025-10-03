<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showStatisticDetail"
    :detail-layout-class="showStatisticDetail ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showStatisticDetail" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showSelectButton" variant="ghost" size="sm" class="p-2" :class="showStatisticDetail ? 'hidden md:block' : ''" @click="handleSelectStatisticSetting">
        <UIcon name="i-heroicons-list-bullet-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showCopyButton" variant="ghost" size="sm" class="p-2" @click="handleCopyStatisticSetting">
        <UIcon name="i-heroicons-document-duplicate-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeleteStatisticSetting">
        <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSaveStatisticSetting">
        <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditStatisticSetting(selectedStatisticSetting!)">
        <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showStatisticDetail ? 'hidden md:block' : ''" @click="handleAddStatisticSetting">
        <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Date Period -->
        <ChoiceDatePeriod
          v-model:start-date-value="period.start"
          v-model:end-date-value="period.end"
          @previous="onMonthShift(-1)"
          @next="onMonthShift(1)"
        />

        <!-- Statistics Chart -->
        <div class="flex">
          <ChartComponent
            type="horizontal-bar"
            :labels="[]"
            :data-groups="chartDataGroups"
          />
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-2 gap-2">
          <div class="text-center">
            <div class="text-xs text-muted">{{ $t('statistic.net_amount') }}</div>
            <p class="text-lg font-bold" :class="netAmount >= 0 ? 'text-amount-success' : 'text-amount-negative'">
              {{ formatAmount({
                amount: netAmount,
                currency: getCurrency,
                withSymbol: false,
                compactDigits: 6
              }) }}
            </p>
          </div>
          <div class="text-center">
            <div class="text-xs text-muted">{{ $t('statistic.savings_rate') }}</div>
            <p class="text-lg font-bold text-amount-primary">{{ savingsRate }}%</p>
          </div>
        </div>

        <!-- Transaction Details -->
        <div class="glass-sm rounded-xl p-4 cursor-pointer glass-hoverable" @click="showTransactionDetail">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3">
              <ColorableIcon
                :icon-color-value="'#00aec466'"
                :icon-path-value="'i-heroicons-banknotes-solid'"
                :size="10"
                :rounded="2"
              />
              <div>
                <h3 class="font-medium">{{ $t('statistic.transaction_detail') }}</h3>
                <p class="text-sm text-muted">{{ $t('statistic.transaction_count', { count: totalTxnHeaders }) }}</p>
              </div>
            </div>
            <UIcon name="i-heroicons-chevron-right-solid" class="w-5 h-5 text-muted" />
          </div>
        </div>

        <!-- Top 3 Categories -->
        <div class="flex flex-col gap-2 bottom-nav-spacing">
          <template
            v-for="[categoryGroup, categoryGroupData] in Object.entries(top3CategoryAmountMap)"
            :key="categoryGroup"
          >
            <!-- Title -->
            <div class="flex justify-between items-center gap-2 px-2">
              <div class="flex items-center gap-2">
                <UIcon :name="categoryGroupData.icon" class="w-5 h-5" :class="categoryGroupData.color" />
                <h2 class="text-lg font-semibold">Top 3 {{ categoryGroupData.label }}</h2>
              </div>
              <UButton variant="ghost" size="sm" class="p-2" @click="showCategoryDetail(categoryGroup as 'expense' | 'income')">
                <UIcon name="i-heroicons-chevron-right-solid" class="w-5 h-5 text-muted" />
              </UButton>
            </div>

            <!-- Categories -->
            <div class="grid grid-cols-3 gap-2">
              <div 
                v-for="index in 3"
                :key="index"
                class="flex flex-col justify-center items-center gap-1 p-2 min-h-30 glass-sm rounded-xl"
              >
                <template v-if="categoryGroupData.categories[index - 1]">
                  <ColorableIcon
                    :icon-color-value="categoryGroupData.categories[index - 1]!.color"
                    :icon-path-value="categoryGroupData.categories[index - 1]!.icon"
                    :size="10"
                    :rounded="2"
                  />
                  <h3 class="font-medium text-sm truncate">{{ categoryGroupData.categories[index - 1]!.name }}</h3>
                  <p class="text-xs text-muted">{{ categoryGroupData.categories[index - 1]!.percentage }}%</p>
                  <p class="font-semibold" :class="categoryGroupData.color">{{ formatAmount({
                    amount: categoryGroupData.categories[index - 1]!.amount,
                    currency: getCurrency,
                    withSymbol: false,
                    compactDigits: 6
                  }) }}</p>
                </template>
                <template v-else>
                  <ColorableIcon
                    :icon-color-value="'#45454566'"
                    :icon-path-value="'i-heroicons-tag-solid'"
                    :size="10"
                    :rounded="2"
                  />
                  <p class="font-medium text-sm">{{ $t('statistic.no_data') }}</p>
                </template>
              </div>
            </div>
          </template>
        </div>
      </div>
    </template>

    <template #detail>
      <!--  Statistic Setting Edit View -->
      <PanelStatisticSettingEdit
        v-if="isEditing"
        :editable="true"
        :model-value="editingStatisticSetting ?? {}"
        @update:model-value="editingStatisticSetting = $event"
      />

      <!-- Transaction Detail View -->
      <PanelStatisticSettingTxnInfo
        v-else-if="currentView === 'detail'"
        :statistic-setting="selectedStatisticSetting"
        :transaction-statistic-info="transactionStatisticInfo"
        :start-date="period.start"
        :end-date="period.end"
        @select-transaction="selectedTransactionId = $event"
      />

      <!-- Expense / Income Detail View -->
      <PanelStatisticSettingCategoryInfo
        v-else-if="currentView === 'expense' || currentView === 'income'"
        :statistic-setting="selectedStatisticSetting"
        :cagetory-amount-map="cagetoryAmountMap"
        :view-type="currentView"
        :transaction-statistic-info="transactionStatisticInfo"
        @select-transaction="selectedTransactionId = $event"
      />

      <!-- Empty State -->
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-chart-pie-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('statistic.no_selected_metric') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>

  <ChoiceStatisticSettingModal
    v-if="showStatisticSettingModal"
    :model-value="selectedStatisticSetting?.id"
    @update:model-value="selectStatisticSetting($event as string)"
    @close="showStatisticSettingModal = false"
  />
</template>

<script lang="ts" setup>
import type { NewStatisticSetting, StatisticSetting } from '~/database/schemas'
import type { CategoryStat } from '~/types/transaction'

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { getCurrency } = useProfile()
const { currentLedger } = useLedgers()
const { 
  allStatisticSettingMap,
  addStatisticSetting,
  updateStatisticSetting,
  deleteStatisticSetting
} = useReports()
const { getDetailTransactionStatisticInfoByCriteria, getCagetoryAmountMapByStatisticInfo } = useTransactionStatistics()

// 頁面元資料
definePageMeta({
  layout: false
})

// ---------- App Data ----------
// 選中的交易資訊
const selectedTransactionId = ref<string | undefined>(undefined)

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  if (isEditing.value) {
    return editingStatisticSetting.value?.id ? $t('statistic.statistic_setting_edit') : $t('statistic.statistic_setting_add')
  }
  switch (currentView.value) {
    case 'detail': return $t('statistic.transaction_detail')
    case 'expense': return $t('statistic.expense_analysis')
    case 'income': return $t('statistic.income_analysis')
    default: return selectedStatisticSetting.value?.name ?? $t('pages.statistic')
  }
})
// 分組後的專案列表
const currentView = ref<'overview' | 'detail' | 'expense' | 'income'>('overview')
// 是否顯示統計詳細資訊面版
const showStatisticDetail = computed(() => {
  return currentView.value !== 'overview' || isEditing.value
})
// 是否顯示統計設定選擇彈窗
const showStatisticSettingModal = ref(false)
// 期間
const period = reactive<{
  start?: Date | null,
  end?: Date | null,
}>({
  start: null,
  end: null,
})

// ---------- Data for Detail ----------
// 注意：Statistic 使用 selectedId + computed selected + editing 的三分離模式
// 原因：編輯時不能影響日期計算參照和統計資料顯示，需要保持選中設定的穩定性
// 這與 Account/Project/Periodic 的直接物件編輯模式不同

// 選中的統計設定 ID
const selectedStatisticSettingId = ref<string | null>(null)
// 選中的統計設定（用於日期計算和統計參照）
const selectedStatisticSetting: ComputedRef<StatisticSetting | null> = computed(() => {
  return selectedStatisticSettingId.value
    ? allStatisticSettingMap.value[selectedStatisticSettingId.value] ?? null
    : null
})
// 編輯中的統計設定（獨立的編輯空間，不影響日期和統計計算）
const editingStatisticSetting = ref<Partial<StatisticSetting> | null>(null)
// 編輯狀態切換
const isEditing = computed(() => {
  return editingStatisticSetting.value !== null
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !isEditing.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return selectedStatisticSetting.value && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return isEditing.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return isEditing.value && !!editingStatisticSetting.value?.id
})
// 是否顯示選擇按鈕
const showSelectButton = computed(() => {
  return !isEditing.value
})
// 是否顯示複製按鈕
const showCopyButton = computed(() => {
  return isEditing.value && !!editingStatisticSetting.value?.id
})

// ---------- Data for Statistic ----------
// 交易統計資訊
const transactionStatisticInfo = computed(() => {
  return getDetailTransactionStatisticInfoByCriteria(
    selectedStatisticSetting.value?.searchText ?? undefined,
    selectedStatisticSetting.value?.txnFilterCriterion ?? undefined,
    period.start,
    period.end
  ).value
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

/**
 * 點擊返回按鈕
 */
const handleBackClick = () => {
  if (isEditing.value) {
    editingStatisticSetting.value = null
  } else {
    currentView.value = 'overview'
  }
}

/**
 * 顯示交易明細
 */
const showTransactionDetail = () => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  currentView.value = 'detail'
}

/**
 * 顯示支出分析
 * @param categoryGroupKey 分類群組類型
 */
const showCategoryDetail = (categoryGroupKey: 'expense' | 'income') => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  currentView.value = categoryGroupKey
}

/**
 * 顯示統計設定選擇彈窗
 */
const handleSelectStatisticSetting = () => {
  showStatisticSettingModal.value = true
}

/**
 * 選擇統計設定
 * @param id 統計設定 ID
 */
const selectStatisticSetting = (id: string | null) => {
  selectedStatisticSettingId.value = id ?? null
}

/**
 * 編輯統計設定
 * @param statisticSetting 統計設定
 */
const handleEditStatisticSetting = (statisticSetting: Partial<StatisticSetting>) => {
  editingStatisticSetting.value = { 
    id: statisticSetting.id,
    ledgerId: statisticSetting.ledgerId ?? currentLedger.value?.id,
    name: statisticSetting.name ?? '',
    searchText: statisticSetting.searchText,
    txnFilterCriterion: JSON.parse(JSON.stringify(statisticSetting.txnFilterCriterion ?? {
      isRange: false,
      dayRange: 0,
      startDate: null,
      endDate: null,
      accountIds: [],
      categoryIds: [],
      projectIds: [],
      lowerBound: null,
      upperBound: null,
    })),
    createdAt: statisticSetting.createdAt,
    updatedAt: statisticSetting.updatedAt,
  }
}

/**
 * 新增統計設定
 */
const handleAddStatisticSetting = () => {
  handleEditStatisticSetting({})
}

/**
 * 儲存統計設定
 */
const handleSaveStatisticSetting = async (): Promise<void> => {
  try {
    // 檢查並拋出錯誤
    if (!editingStatisticSetting.value?.name) {
      throw new Error('statistic.please_set_name')
    }

    // 儲存統計設定
    showLoading()
    if (editingStatisticSetting.value?.id) {
      await updateStatisticSetting(editingStatisticSetting.value.id!, editingStatisticSetting.value)
    } else {
      await addStatisticSetting(editingStatisticSetting.value as NewStatisticSetting)
    }
    editingStatisticSetting.value = null
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 刪除統計設定
 */
const handleDeleteStatisticSetting = () => {
  editingStatisticSetting.value = null
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('statistic.confirm_delete_statistic_setting', { name: selectedStatisticSetting.value?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (editingStatisticSetting.value?.id) {
        try {
          await deleteStatisticSetting(editingStatisticSetting.value.id!)
          editingStatisticSetting.value = null
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideYesNo()
        }
      }
    }
  })
}

/**
 * 複製統計設定
 */
const handleCopyStatisticSetting = () => {
  // 清除自身需要被新增的ID
  if (editingStatisticSetting.value?.id) {
    editingStatisticSetting.value.id = undefined
    editingStatisticSetting.value.name = (editingStatisticSetting.value.name ?? '') + ' (Copy)'
    editingStatisticSetting.value.createdAt = new Date()
    editingStatisticSetting.value.updatedAt = new Date()
  }
}

// ---------- Lifecycle ----------
watch(() => selectedStatisticSetting.value, () => {
  const setting = selectedStatisticSetting.value
  if (setting) {
    period.start = setting.txnFilterCriterion?.isRange
      ? getStartDateOfMonth(getDateAddDays(new Date(), -1 * setting.txnFilterCriterion.dayRange!))
      : getStartOfDate(setting.txnFilterCriterion!.startDate!)
    period.end = setting.txnFilterCriterion?.isRange
      ? null
      : getEndOfDate(setting.txnFilterCriterion!.endDate!)
  } else {
    period.start = getStartDateOfMonth(new Date())
    period.end = getEndOfDate(getEndDateOfMonth(new Date()))
  }
}, { immediate: true })

// ---------- Charts for Overview ----------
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
// 淨額
const netAmount = computed(() => totalIncome.value - totalExpense.value + totalTransferIn.value - totalTransferOut.value)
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
// 圖表資料
const chartDataGroups = computed(() => [
  { label: $t('statistic.expense'), data: [totalExpense.value], color: '--color-amount-negative' },
  { label: $t('statistic.income'), data: [totalIncome.value], color: '--color-amount-success' },
  { label: $t('statistic.transfer_out'), data: [totalTransferOut.value], color: '--color-amount-warning' },
  { label: $t('statistic.transfer_in'), data: [totalTransferIn.value], color: '--color-amount-primary' }
])

// ---------- Charts for Expense ----------
// 類別金額對應表
const cagetoryAmountMap: ComputedRef<Record<string, CategoryStat[]>> = computed(() => {
  return getCagetoryAmountMapByStatisticInfo({
    statisticInfo: transactionStatisticInfo.value,
  }).value
})
// 支出、收入 Top 3 類別
const top3CategoryAmountMap = computed(() => {
  return {
    'expense': {
      label: $t('category.expense'),
      icon: 'i-heroicons-arrow-trending-down-solid',
      color: 'text-amount-negative',
      categories: cagetoryAmountMap.value['支出']!.slice(0, 3)
    },
    'income': {
      label: $t('category.income'),
      icon: 'i-heroicons-arrow-trending-up-solid',
      color: 'text-amount-success',
      categories: cagetoryAmountMap.value['收入']!.slice(0, 3)
    }
  }
})
</script>