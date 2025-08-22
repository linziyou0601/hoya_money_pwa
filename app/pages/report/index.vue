<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    :header-title="headerTitle"
    :show-detail="showReportDetail"
    :full-detail-mode="showReportDetail && !isEditing"
    :detail-layout-class="showReportDetail && isEditing ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showReportDetail" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showCopyButton" variant="ghost" size="sm" class="p-2" @click="handleCopyReportCriterion">
        <UIcon name="i-heroicons-document-duplicate-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeleteReportCriterion">
        <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSaveReportCriterion">
        <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditReportCriterion(selectedReportCriterion!)">
        <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showReportDetail ? 'hidden md:block' : ''" @click="handleAddReportCriterion">
        <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Report Overview -->
        <div class="flex-[0_0_auto] flex flex-col gap-2 pt-4 overflow-x-auto">
          <!-- Total Reports -->
          <div class="flex justify-center items-center gap-2">
            <div class="flex flex-col">
              <div class="text-2xs text-muted">{{ $t('report.total_reports') }}</div>
              <div class="text-sm font-semibold">{{ $t('pages.report') }}</div>
            </div>
            <div class="flex flex-col">
              <p class="text-3xl font-bold text-amount-primary">{{ totalReports }}</p>
            </div>
          </div>
        </div>

        <!-- Reports List -->
        <template v-if="groupedReports.length > 0">
          <div class="flex-1 flex flex-col gap-2 bottom-nav-spacing">
            <div v-for="groupedReport in groupedReports" :key="groupedReport.group" class="flex flex-col gap-2">
              <div class="text-sm font-semibold text-muted px-2">{{ groupedReport.group }}</div>

              <div class="grid grid-cols-1 gap-2">
                <CardReport
                  v-for="report in groupedReport.items"
                  :key="report.id"
                  :report="report"
                  :selected="selectedReportCriterion?.id === report.id"
                  @click="handleClickReportCriterion(report)"
                />
              </div>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-document-chart-bar-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('report.no_report') }}</p>
          </div>
        </template>
      </div>
    </template>

    <template #detail>
      <!-- Report Edit View -->
      <PanelReportEdit
        v-if="isEditing" 
        :readonly="isReadonlyReport"
        :date="atMoment"
        :model-value="editingReportCriterion ?? {}"
        @update:model-value="editingReportCriterion = $event"
      />

      <!-- Report Info View -->
      <PanelReportInfo
        v-else-if="showReportData"
        :report="selectedReportCriterion!"
        :date="atMoment"
      />

      <!-- Empty State -->
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-document-chart-bar-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('report.no_selected_report') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>
</template>

<script lang="ts" setup>
import type { ReportCriterion, NewReportCriterion, Account, Category, Subcategory } from '~/database/schemas'
import type { ReportNodeColorType } from '~/types/report'

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { currentLedger } = useLedgers()
const { allAccountMap, getGroup } = useAccounts()
const { allCategoryMap, allSubcategoryMap } = useCategories()
const { allReportCriterionMap: _originalAllReportCriterionMap, addReportCriterion, updateReportCriterion, deleteReportCriterion } = useReports()

// 頁面元資料
definePageMeta({
  layout: false
})

// ---------- Default Data ----------
const defaultAccountReport = computed(() => {
  return _createDefaultAccountReportCriterion()
})
const defaultCategoryReport = computed(() => {
  return _createDefaultCategoryReportCriterion()
})

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  if (isEditing.value) {
    const readonlySuffix = isReadonlyReport.value ? ` (${$t('common.readonly')})` : ''
    return editingReportCriterion.value?.id ? $t('report.report_criterion_edit') + readonlySuffix : $t('report.report_criterion_add')
  }
  return selectedReportCriterion.value?.hierarchy?.name ?? $t('pages.report')
})
// 目前日期
const atMoment = new Date()
// 計算屬性
const totalReports = computed(() => {
  return Object.values(allReportCriterionMap.value).length
})
// 覆寫後的報表列表
const allReportCriterionMap = computed(() => {
  return Object.entries(_originalAllReportCriterionMap.value).reduce((acc, [key, value]) => {
    acc[key] = value
    return acc
  }, {
    'DEFAULT_ACCOUNT_REPORT': defaultAccountReport.value,
    'DEFAULT_CATEGORY_REPORT': defaultCategoryReport.value
  } as Record<string, ReportCriterion>)
})
// 分組後的報表列表
const groupedReports = computed(() => {
  // 按類型分組
  const groups = Object.values(allReportCriterionMap.value).reduce((acc, report) => {
    const groupName = report.periodType === 'MONTHLY' ? $t('report.type.monthly') : $t('report.type.yearly')
    if (!acc[groupName]) {
      acc[groupName] = []
    }
    acc[groupName].push(report)
    return acc
  }, {} as Record<string, ReportCriterion[]>)
  
  return Object.entries(groups).map(([group, items]) => ({
    group,
    items
  }))
})
// 是否顯示報表資料
const showReportData = computed(() => {
  return selectedReportCriterionId.value !== null && !isEditing.value
})
// 是否顯示報表詳細資訊面版
const showReportDetail = computed(() => {
  return showReportData.value || isEditing.value
})

// ---------- Data for Detail ----------
// 注意：Report 使用 selectedId + computed selected + editing 的三分離模式
// 原因：編輯時不能影響報表計算和顯示，需要保持選中報表的計算參照穩定
// 這與 Account/Project/Periodic 的直接物件編輯模式不同
// 選中的報表 ID
const selectedReportCriterionId = ref<string | null>(null)
// 選中的報表（用於穩定的計算參照）
const selectedReportCriterion: ComputedRef<ReportCriterion | null> = computed(() => {
  return selectedReportCriterionId.value
    ? allReportCriterionMap.value[selectedReportCriterionId.value] ?? null
    : null
})
// 編輯中的報表（獨立的編輯空間，不影響顯示和計算）
const editingReportCriterion = ref<Partial<ReportCriterion> | null>(null)
// 是否為預設報表 (唯讀)
const isReadonlyReport = computed(() => {
  if (!editingReportCriterion.value?.id) return false
  return ['DEFAULT_ACCOUNT_REPORT', 'DEFAULT_CATEGORY_REPORT'].includes(editingReportCriterion.value.id)
})
// 編輯狀態切換
const isEditing = computed(() => {
  return editingReportCriterion.value !== null
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !isEditing.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return selectedReportCriterion.value && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return isEditing.value && !isReadonlyReport.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return isEditing.value && !!editingReportCriterion.value?.id && !isReadonlyReport.value
})
// 是否顯示複製按鈕
const showCopyButton = computed(() => {
  return isEditing.value && !!editingReportCriterion.value?.id
})

// ---------- Functions ----------
/**
 * 點擊返回按鈕
 */
const handleBackClick = (): void => {
  if (isEditing.value) {
    editingReportCriterion.value = null
  } else {
    selectedReportCriterionId.value = null
  }
}

/**
 * 點擊報表
 * @param report 點擊的報表
 */
const handleClickReportCriterion = (report: ReportCriterion) => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  selectedReportCriterionId.value = report.id
}

/**
 * 編輯報表
 * @param report 報表
 */
const handleEditReportCriterion = (report: Partial<ReportCriterion>) => {
  editingReportCriterion.value = {
    id: report.id,
    ledgerId: report.ledgerId ?? currentLedger.value?.id,
    hierarchy: report.hierarchy ?? {
      name: 'Report',
      colorType: 'yellow',
      children: []
    },
    periodType: report.periodType ?? 'YEARLY',
    groupType: report.groupType ?? 'ACCOUNT',
    forceIncludeAccount: report.forceIncludeAccount ?? true,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  }
  selectedReportCriterionId.value = null
}

/**
 * 新增報表
 */
const handleAddReportCriterion = (): void => {
  handleEditReportCriterion({})
}

/**
 * 點擊儲存報表
 */
const handleSaveReportCriterion = async (): Promise<void> => {
  try {
    showLoading()
    if (editingReportCriterion.value?.id) {
      await updateReportCriterion(editingReportCriterion.value.id!, editingReportCriterion.value)
    } else {
      await addReportCriterion(editingReportCriterion.value as NewReportCriterion)
    }
    editingReportCriterion.value = null
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 點擊刪除報表
 */
const handleDeleteReportCriterion = async (): Promise<void> => {
  editingReportCriterion.value = null
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('report.confirm_delete_report', { name: selectedReportCriterion.value?.hierarchy?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (editingReportCriterion.value?.id) {
        try {
          await deleteReportCriterion(editingReportCriterion.value.id)
          editingReportCriterion.value = null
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
 * 複製報表
 */
const handleCopyReportCriterion = () => {
  // 清除自身需要被新增的ID
  if (editingReportCriterion.value?.id) {
    editingReportCriterion.value.id = undefined
    editingReportCriterion.value.hierarchy!.name = (editingReportCriterion.value.hierarchy!.name ?? '') + ' (Copy)'
    editingReportCriterion.value.createdAt = new Date()
    editingReportCriterion.value.updatedAt = new Date()
  }
}

/**
 * 建立預設的帳戶報表
 */
const _createDefaultAccountReportCriterion = (): ReportCriterion => {
  const groupOrderList = Object.keys(ACCOUNT_GROUP_MAP)
  const groupedAccounts: {
    group: string
    accounts: Account[]
  }[] = (() => {
    const grouped = Object.values(allAccountMap.value).reduce((acc, account) => {
      const group = getGroup(account)
      if (!acc[group]) {
        acc[group] = []
      }
      acc[group].push(account)
      return acc
    }, {} as Record<string, Account[]>)

    return Object.entries(grouped).map(([group, accounts]) => ({
      group,
      accounts: accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    })).filter(item => item.group !== '封存').sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []
  })()

  return {
    id: 'DEFAULT_ACCOUNT_REPORT',
    ledgerId: currentLedger.value?.id ?? '',
    periodType: 'YEARLY',
    groupType: 'ACCOUNT',
    hierarchy: {
      name: $t('report.default_account_report'),
      colorType: 'yellow' as ReportNodeColorType,
      children: groupedAccounts.map(({ group, accounts }) => {
        if (group === '封存' || group === '不計入總額') return null
        return {
          name: group,
          colorType: 'green' as ReportNodeColorType,
          children: accounts.map((account) => {
            return {
              dataId: account.id,
              name: account.name,
              colorType: 'green' as ReportNodeColorType,
              children: []
            }
          })
        }
      }).filter(item => item !== null)
    },
    forceIncludeAccount: true,
    createdAt: new Date(),
    updatedAt: new Date()
  }
}

/**
 * 建立預設的類別報表
 */
const _createDefaultCategoryReportCriterion = (): ReportCriterion => {
  const groupOrderList = Object.keys(CATEGORY_GROUP_MAP)
  const groupedCategories: {
    group: string
    categories: Category[]
  }[] = (() => {
    const grouped = Object.values(allCategoryMap.value).reduce((acc, category) => {
      const group = category.group ?? '轉移'
      if (!acc[group]) {
        acc[group] = []
      }
      acc[group].push(category)
      return acc
    }, {} as Record<string, Category[]>)

    return Object.entries(grouped).map(([group, categories]) => ({
      group,
      categories: categories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    })).sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []
  })()
  const subcategoryMap: {
    [categoryId: string]: Subcategory[]
  } = (() => {
    const grouped = Object.values(allSubcategoryMap.value).reduce((acc, subcategory) => {
      acc[subcategory.categoryId ?? ''] ??= []
      acc[subcategory.categoryId ?? '']?.push(subcategory)
      return acc
    }, {} as Record<string, Subcategory[]>)

    return Object.fromEntries(Object.entries(grouped).map(([categoryId, subcategories]) => {
      const allSubcategories = [
        ...subcategories,
        {
          id: `${categoryId}_NOSUB`,
          name: $t("transaction.no_category"),
          order: -1,
          categoryId: categoryId,
        } as Subcategory,
      ]
      return [
        categoryId,
        allSubcategories.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      ]
    }))
  })()

  return {
    id: 'DEFAULT_CATEGORY_REPORT',
    ledgerId: currentLedger.value?.id ?? '',
    periodType: 'YEARLY',
    groupType: 'CATEGORY',
    hierarchy: {
      name: $t('report.default_category_report'),
      colorType: 'yellow' as ReportNodeColorType,
      children: groupedCategories.map(({ group, categories }) => {
        if (group === '封存' || group === '不計入總額') return null
        return {
          name: group,
          colorType: group === '支出' ? 'red' : group === '收入' ? 'green' : 'blue' as ReportNodeColorType,
          children: categories.map((category) => {
            return {
              dataId: (subcategoryMap[category.id]?.length ?? 0) > 0 ? undefined : category.id,
              name: category.name,
              colorType: category.group === '支出' ? 'red' : category.group === '收入' ? 'green' : 'blue' as ReportNodeColorType,
              children: subcategoryMap[category.id]?.map((subcategory) => {
                return {
                  dataId: subcategory.id,
                  name: subcategory.name,
                  colorType: category.group === '支出' ? 'red' : category.group === '收入' ? 'green' : 'blue' as ReportNodeColorType,
                  children: []
                }
              }) ?? []
            }
          })
        }
      }).filter(item => item !== null)
    },
    forceIncludeAccount: true,
    createdAt: new Date(),
    updatedAt: new Date()
  }
}
</script>