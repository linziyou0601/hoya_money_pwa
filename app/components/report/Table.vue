<template>
  <div 
    class="flex"
  >
    <!-- 左欄- Row標題 -->
    <div class="flex flex-col sticky left-0 z-50">
      <div 
        ref="leftColumnContainerEl"
        class="w-full flex flex-col"
      >
        <!-- 標題儲存格 -->
        <div class="flex-shrink-0 h-10 w-full sticky top-0 z-100 flex justify-center items-center font-semibold text-gray-800 dark:text-gray-100 bg-neutral-200/80 dark:bg-neutral-800/80 backdrop-blur-sm border-r border-gray-300/50 dark:border-gray-600/50 border-b-2 border-b-gray-200 dark:border-b-gray-700">
          <span>{{ reportData.title }}</span>
        </div>

        <!-- 子階層標題 -->
        <ReportTableTitleTree
          :item="reportData.hierarchy"
          :max-depth="reportData.showDepth"
        />
      </div>
    </div>

    <!-- 右欄- 資料 [Desktop] -->
    <div
      ref="rightColumnContainerEl"
      class="hidden md:flex flex-1 rounded-lg"
    >
      <div
        v-for="(columnData, columnIndex) in reportData.tableData"
        :key="columnIndex"
        class="flex flex-col flex-auto"
      >
        <!-- 欄標題 -->
        <div class="flex-shrink-0 h-10 w-full sticky top-0 z-0 flex justify-center items-center font-semibold text-gray-800 dark:text-gray-100 bg-neutral-200/80 dark:bg-neutral-800/80 backdrop-blur-sm border-r last:border-r-0 border-gray-300/50 dark:border-gray-600/50 border-b-2 border-b-gray-200 dark:border-b-gray-700">
          <span>{{ reportData.labels[columnIndex] }}</span>
        </div>

        <!-- 欄資料 (儲存格) -->
        <div
          v-for="(cellData, rowIndex) in columnData"
          :key="rowIndex"
          class="flex-shrink-0 h-10 w-full px-2 flex flex-col justify-center items-center text-center border-r border-b border-gray-300/70 dark:border-gray-600/70 whitespace-nowrap last:border-r-0"
          :class="getCellClass(cellData)"
        >
          <template v-if="cellData.displayAmount">
            <span v-if="cellData.amount !== 0" class="text-xs text-muted/75">({{ $t('report.diff_exist') + ' &nbsp;' + formatAmount({
              amount: cellData.amount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}) </span>
            <span>{{ formatAmount({
              amount: cellData.displayAmount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}</span>
          </template>
          <template v-else>
            <span>{{ formatAmount({
              amount: cellData.amount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}</span>
          </template>
        </div>
      </div>
    </div>

    <!-- 右欄- 資料 [Mobile] -->
    <div
      ref="mobileRightTableContainerEl"
      class="flex md:hidden flex-1"
    >
      <div class="flex flex-col flex-auto">
        <!-- 欄標題 -->
        <div class="flex-shrink-0 h-10 w-full sticky top-0 flex justify-center items-center font-semibold text-gray-800 dark:text-gray-100 bg-neutral-200/80 dark:bg-neutral-800/80 backdrop-blur-sm border-r border-gray-300/50 dark:border-gray-600/50 border-b-2 border-b-gray-200 dark:border-b-gray-700 last:border-r-0">
          <span>{{ reportData.labels[currentPeriodIndex] }}</span>
        </div>

        <!-- 欄資料 (儲存格) -->
        <div
          v-for="(cellData, rowIndex) in reportData.tableData[currentPeriodIndex]"
          :key="rowIndex"
          class="flex-shrink-0 h-10 w-full px-2 flex flex-col justify-center items-center text-center border-r border-b border-gray-300/70 dark:border-gray-600/70 whitespace-nowrap last:border-r-0"
          :class="getCellClass(cellData)"
        >
          <template v-if="cellData.displayAmount">
            <span v-if="cellData.amount !== 0" class="text-xs text-muted/75">({{ $t('report.diff_exist') + ' &nbsp;' + formatAmount({
              amount: cellData.amount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}) </span>
            <span>{{ formatAmount({
              amount: cellData.displayAmount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}</span>
          </template>
          <template v-else>
            <span>{{ formatAmount({
              amount: cellData.amount,
              currency: getCurrency,
              withSymbol: false,
              compactDigits: 0
            }) }}</span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { ReportData } from '~/types/report';

const { getCurrency } = useProfile()

// ---------- Properties ----------
interface Props {
  reportData: ReportData,
  currentPeriodIndex: number
}

defineProps<Props>()

// ---------- Data ----------
// 同步左右滾動
const leftColumnContainerEl = ref<HTMLElement | null>(null)
const rightColumnContainerEl = ref<HTMLElement | null>(null)
const mobileRightTableContainerEl = ref<HTMLElement | null>(null)

// ---------- Functions ----------
/**
 * 取得儲存格樣式
 * @param cellData 儲存格資料
 * @returns 儲存格樣式
 */
const getCellClass = (cellData: { cellType: string, cellColor: string }) => {
  const baseClasses = []
  
  // 根據 cellType 添加樣式
  if (cellData.cellType === 'total') {
    baseClasses.push('font-semibold')
  }
  
  // 現代四色配色系統 - 每色分一般和總計兩種層次
  const isTotal = cellData.cellType === 'total'
  
  // 總計的特殊樣式
  if (isTotal) {
    baseClasses.push('font-semibold')
  }
  
  switch (cellData.cellColor) {
    case 'green':
      if (isTotal) {
        baseClasses.push('text-emerald-900 dark:text-emerald-100 bg-emerald-100/80 dark:bg-emerald-900/35')
      } else {
        baseClasses.push('text-emerald-800 dark:text-emerald-200 bg-emerald-50/25 dark:bg-emerald-950/10')
      }
      break
    case 'red':
      if (isTotal) {
        baseClasses.push('text-rose-900 dark:text-rose-100 bg-rose-100/80 dark:bg-rose-900/35')
      } else {
        baseClasses.push('text-rose-800 dark:text-rose-200 bg-rose-50/25 dark:bg-rose-950/10')
      }
      break
    case 'blue':
      if (isTotal) {
        baseClasses.push('text-blue-900 dark:text-blue-100 bg-blue-100/80 dark:bg-blue-900/35')
      } else {
        baseClasses.push('text-blue-800 dark:text-blue-200 bg-blue-50/25 dark:bg-blue-950/10')
      }
      break
    case 'yellow':
      if (isTotal) {
        baseClasses.push('text-amber-900 dark:text-amber-100 bg-amber-100/80 dark:bg-amber-900/35')
      } else {
        baseClasses.push('text-amber-800 dark:text-amber-200 bg-amber-50/25 dark:bg-amber-950/10')
      }
      break
    default:
      if (isTotal) {
        baseClasses.push('text-slate-900 dark:text-slate-100 bg-slate-100/80 dark:bg-slate-700/35')
      } else {
        baseClasses.push('text-slate-800 dark:text-slate-200 bg-white/80 dark:bg-gray-900/80')
      }
  }
  
  baseClasses.push('transition-colors duration-150')
  return baseClasses.join(' ')
}

// ---------- Life Cycle ----------
onMounted(() => {
  const leftContainerEl = leftColumnContainerEl.value
  const rightContainerEl = rightColumnContainerEl.value
  const mobileRightContainerEl = mobileRightTableContainerEl.value
  if (leftContainerEl && rightContainerEl) {
    leftContainerEl.addEventListener('scroll', () => {
      rightContainerEl.scrollTop = leftContainerEl.scrollTop
    })
    rightContainerEl.addEventListener('scroll', () => {
      leftContainerEl.scrollTop = rightContainerEl.scrollTop
    })
  }
  if (leftContainerEl && mobileRightContainerEl) {
    leftContainerEl.addEventListener('scroll', () => {
      mobileRightContainerEl.scrollTop = leftContainerEl.scrollTop
    })
    mobileRightContainerEl.addEventListener('scroll', () => {
      leftContainerEl.scrollTop = mobileRightContainerEl.scrollTop
    })
  }
})
</script>