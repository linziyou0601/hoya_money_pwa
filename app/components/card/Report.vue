<template>
  <div
    class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col gap-3 p-4 transition-all duration-200"
    :class="[
      selected ? 'ring-2 ring-primary-500 bg-primary-50 dark:bg-primary-950/20' : '',
      !report.id ? 'opacity-75' : ''
    ]"
    @click="$emit('click')"
  >
    <!-- Header with Icon -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <div 
          class="w-10 h-10 rounded-2xl flex items-center justify-center"
          :class="getBgColorClass(report.hierarchy?.colorType ?? 'yellow')"
        >
          <UIcon 
            name="i-heroicons-document-chart-bar-solid" 
            class="w-6 h-6"
            :class="getColorClass(report.hierarchy?.colorType ?? 'yellow')"
          />
        </div>
        <div class="flex flex-col">
          <h3 class="text-base font-semibold line-clamp-1">
            {{ report.hierarchy?.name || $t('report.new_report') }}
          </h3>
          <div class="text-2xs text-muted">
            {{ report.groupType === 'ACCOUNT' ? $t('report.type.account_view') : $t('report.type.category_view') }} • 
            {{ report.periodType === 'MONTHLY' ? $t('report.type.monthly') : $t('report.type.yearly') }}
          </div>
          <div v-if="report.groupType === 'CATEGORY'" class="text-2xs text-muted">
            {{ $t(`report.type.force_include_account.${report.forceIncludeAccount}_desc`) }}
          </div>
        </div>
      </div>
    </div>

    <!-- Hierarchy Preview -->
    <div v-if="report.hierarchy?.children?.length" class="flex items-center gap-2 text-xs text-muted">
      <UIcon name="i-heroicons-queue-list-solid" class="w-4 h-4" />
      <span>{{ $t('report.data_items_count', { count: getDataItemsCount(report.hierarchy) }) }}</span>
    </div>
  </div>
</template>

<script lang="ts" setup>
import type { ReportCriterion } from '~/database/schemas'
import type { HierarchyNodeType, ReportNodeColorType } from '~/types/report'

const { t: $t } = useI18n()

interface Props {
  report: Partial<ReportCriterion>
  selected?: boolean
}

withDefaults(defineProps<Props>(), {
  selected: false
})

defineEmits<{
  click: []
}>()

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

/**
 * 遞迴計算階層中所有資料項目的數量 (有 dataId 的葉子節點)
 * @param hierarchy 階層節點
 * @returns 資料項目數量
 */
const getDataItemsCount = (hierarchy: HierarchyNodeType): number => {
  /**
   * 遞迴計算資料項目數量
   * @param node 階層節點
   */
  const countRecursive = (node: HierarchyNodeType): number => {
    if (!node.children.length) {
      return 1
    }
    return node.children.reduce((acc, child) => acc + countRecursive(child), 0)
  }

  return countRecursive(hierarchy)
}
</script>

