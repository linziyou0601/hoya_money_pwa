<template>
  <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
  <div class="flex flex-col gap-4 h-full px-2 lg:px-4">
    <!-- Spacing Skeleton -->
    <div class="top-inner-nav-spacing" />

    <!-- Report Header -->
    <div class="flex flex-col md:flex-row justify-between items-center gap-2">
      <!-- Report Display -->
      <div class="flex justify-center items-center gap-4">
        <div class="flex justify-center items-center">
          <div 
            class="w-10 h-10 rounded-2xl flex items-center justify-center"
            :class="getBgColorClass(reportData?.hierarchy?.colorType ?? 'yellow')"
          >
            <UIcon 
              name="i-heroicons-document-chart-bar-solid" 
              class="w-6 h-6"
              :class="getColorClass(reportData?.hierarchy?.colorType ?? 'yellow')"
            />
          </div>
        </div>

        <div class="flex flex-col">
          <div class="text-2xs text-muted">{{ $t('report.type.title') }}</div>
          <div class="text-sm font-bold">
            {{ report.groupType === 'ACCOUNT' ? $t('report.type.account_view') : $t('report.type.category_view') }} • 
            {{ report.periodType === 'MONTHLY' ? $t('report.type.monthly') : $t('report.type.yearly') }} • 
            {{ getCurrency }}
          </div>
        </div>
      </div>

      <!-- Period Navigation & Collapse/Expand -->
      <div class="flex flex-col md:flex-row justify-center items-center gap-2">
        <!-- 忽略帳戶排除設定 / 轉移交易顯示淨值 -->
        <div class="flex justify-center items-center gap-2">
          <UButton
            size="sm" 
            variant="soft" 
            :icon="forceIncludeAccount ? 'i-heroicons-eye-solid' : 'i-heroicons-eye-slash-solid'"
            :label="$t(`report.type.force_include_account.${forceIncludeAccount}`)"
            @click="forceIncludeAccount = !forceIncludeAccount"
          />
          <UButton
            v-if="report.groupType === 'CATEGORY'" 
            size="sm" 
            variant="soft" 
            :icon="showTransferTxnNetAmount ? 'i-heroicons-arrow-trending-up-solid' : 'i-heroicons-banknotes-solid'"
            :label="$t(`report.type.show_transfer_txn_net_amount.${showTransferTxnNetAmount}`)"
            @click="showTransferTxnNetAmount = !showTransferTxnNetAmount"
          />
        </div>

        <div class="flex justify-center items-center gap-2">
          <!-- 期間 -->
          <UButton 
            size="sm" 
            variant="soft" 
            icon="i-heroicons-chevron-left-solid"
            @click="changePeriod(-1)"
          />
          <UButton 
            size="sm" 
            variant="soft" 
            icon="i-heroicons-chevron-right-solid"
            @click="changePeriod(1)"
          />
          <!-- 收合/展開 -->
          <UButton 
            size="sm" 
            variant="soft" 
            :disabled="showDepth <= 1"
            @click="collapse"
          >
            <UIcon name="i-heroicons-minus-solid" class="w-4 h-4 mr-1" />
            {{ $t('common.collapse') }}
          </UButton>
          <UButton 
            size="sm" 
            variant="soft" 
            :disabled="showDepth >= maxDepth"
            @click="expand"
          >
            <UIcon name="i-heroicons-plus-solid" class="w-4 h-4 mr-1" />
            {{ $t('common.expand') }}
          </UButton>
        </div>
      </div>
    </div>

    <!-- 期間選擇器 -->
    <div class="md:hidden min-h-10 flex gap-1 p-1 glass rounded-lg overflow-x-auto no-scrollbar">
      <div
        v-for="(label, index) in reportData.labels"
        :key="index"
        class="min-w-16 flex-1 flex items-center justify-center px-2 py-1 whitespace-nowrap text-xs font-medium rounded-md transition-all cursor-pointer"
        :class="currentPeriodIndex === index 
          ? 'bg-neutral-500/20 dark:bg-neutral-500/20 text-primary' 
          : 'text-muted'"
        @click="currentPeriodIndex = index"
      >
        {{ label }}
      </div>
    </div>

    <!-- Table View -->
    <div class="w-full min-h-0 overflow-auto">
      <ReportTable
        :report-data="reportData"
        :show-transfer-txn-net-amount="showTransferTxnNetAmount"
        :current-period-index="currentPeriodIndex"
      />
    </div>

    <!-- Spacing Skeleton -->
    <div class="bottom-inner-nav-spacing" />
  </div>
</template>

<script lang="ts" setup>
import type { ComposerTranslation } from 'vue-i18n'
import type { ReportCriterion } from '~/database/schemas'
import type { HierarchyNodeType, ReportData, ReportNodeColorType } from '~/types/report'
import { ReportTable } from '#components'

const { t: $t } = useI18n()
const { getCurrency } = useProfile()
const { getReportData } = useReportData()

// ---------- Properties ----------
interface Props {
  report: ReportCriterion
}

const props = defineProps<Props>()

// ---------- Data for Report ----------
// 報表基礎日期
const baseDate = ref<Date>(new Date())
// 是否計入排除總額的帳戶
const forceIncludeAccount = ref(false)
// 轉移交易顯示淨值
const showTransferTxnNetAmount = ref(false)
// 報表資料
const reportData = computed<ReportData>(() => {
  return getReportData({
    reportCriterion: props.report,
    baseDate: baseDate.value,
    forceIncludeAccount: forceIncludeAccount.value,
    translate: $t as unknown as ComposerTranslation,
    hideDepth: hideDepth.value
  })
})
// 計算報表階層的最大深度
const maxDepth = computed<number>(() => {
  /**
   * 遞迴計算報表階層的最大深度
   * @param group 報表階層資料
   * @returns 最大深度
   */
  const _recursiveGetMaxDepth: (group: HierarchyNodeType) => number = (group) => {
    if (group.children.length === 0) {
      return 0;
    } else {
      return 1 + Math.max(...(group.children as HierarchyNodeType[]).map((child) => _recursiveGetMaxDepth(child)));
    }
  };
  return reportData.value ? _recursiveGetMaxDepth(reportData.value.hierarchy) : 2;
})
// 計算報表階層的收合深度
const hideDepth = ref(0)
// 計算報表階層的顯示深度
const showDepth = computed(() => {
  return reportData.value?.showDepth ?? 0
})
// 目前期別的索引 (for Mobile 期間選擇器)
const currentPeriodIndex = ref(0)


// ---------- Functions ----------
/**
 * 切換期間
 * @param diff 
 */
const changePeriod = (diff: number) => {
  if (props.report.periodType === 'MONTHLY') {
    baseDate.value = new Date(baseDate.value.getFullYear(), baseDate.value.getMonth() + diff, 1)
  } else {
    baseDate.value = new Date(baseDate.value.getFullYear() + diff, 0, 1)
  }
}

/**
 * 展開報表階層
 */
const expand = () => {
  if (showDepth.value >= maxDepth.value) {
    return;
  }
  hideDepth.value--
}

/**
 * 收合報表階層
 */
const collapse = () => {
  if (showDepth.value <= 1) {
    return;
  }
  hideDepth.value++
}

/**
 * 取得顏色類別的 CSS 類別
 * @param colorType 顏色類別
 * @returns CSS 類別
 */
const getColorClass = (colorType: ReportNodeColorType): string => {
  switch (colorType) {
    case 'green': return 'bg-green-500'
    case 'red': return 'bg-red-500'
    case 'blue': return 'bg-blue-500'
    default: return 'bg-yellow-500'
  }
}

/**
 * 取得背景顏色類別的 CSS 類別
 * @param colorType 顏色類別
 * @returns CSS 類別
 */
 const getBgColorClass = (colorType: ReportNodeColorType): string => {
  switch (colorType) {
    case 'green': return 'bg-green-600/10'
    case 'red': return 'bg-red-600/10'
    case 'blue': return 'bg-blue-600/10'
    default: return 'bg-yellow-600/10'
  }
}
</script>