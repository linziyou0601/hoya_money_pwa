<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showPeriodicDetail"
    :detail-layout-class="showPeriodicDetail ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showPeriodicDetail" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeletePeriodic">
        <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSavePeriodic">
        <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditPeriodic">
        <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
      </UButton>
      <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showPeriodicDetail ? 'hidden md:block' : ''" @click="handleAddPeriodic">
        <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Periodic Overview -->
        <div class="flex flex-col gap-2">
          <div class="grid grid-cols-2 gap-2">
            <div
              class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col items-center justify-center p-2"
              :class="{ active: activeTab === '進行中' }"
              @click="activeTab = '進行中'"
            >
              <p class="text-2xs text-muted">{{ $t('periodic.active') }}</p>
              <p class="text-lg font-bold text-amount-success">{{ activePeriodics.length }}</p>
            </div>
            <div
              class="glass rounded-xl glass-hoverable cursor-pointer flex flex-col items-center justify-center p-2"
              :class="{ active: activeTab === '已結束' }"
              @click="activeTab = '已結束'"
            >
              <p class="text-2xs text-muted">{{ $t('periodic.completed') }}</p>
              <p class="text-lg font-bold text-primary-500">{{ completedPeriodics.length }}</p>
            </div>
          </div>
        </div>

        <!-- Periodic List -->
        <template v-if="periodics.length > 0">
          <div class="flex-1 flex flex-col gap-2 bottom-nav-spacing">
            <CardPeriodic
              v-for="periodic in periodics" 
              :key="periodic.id"
              :periodic="periodic"
              :date="atMoment"
              :selected="selectedPeriodic?.id === periodic.id"
              @click="handlePeriodicClick(periodic)"
            />
          </div>
        </template>
        <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-clock-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('periodic.no_periodics') }}</p>
          </div>
        </template>
      </div>
    </template>

    <template #detail>
      <PanelPeriodicEdit
        v-if="showPeriodicEdit" 
        :model-value="selectedPeriodic ?? {}"
        @update:model-value="selectedPeriodic = $event"
      />
      <PanelPeriodicInfo
        v-else-if="showPeriodicDetail"
        :periodic="(selectedPeriodic as Periodic)"
        :date="atMoment"
        @select-transaction="selectedTransactionId = $event"
      />
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-clock-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('periodic.no_selected_periodic') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import type { Periodic, NewPeriodic, TxnDetail } from '~/database/schemas'

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { getCurrency } = useProfile()
const { currentLedger } = useLedgers()
const { allPeriodicMap, add, update, remove, getNextExecution } = usePeriodics()
const { getTransactionInfo } = useTransactionStatistics()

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
  if (showPeriodicEdit.value) {
    return selectedPeriodic.value?.id ? $t('periodic.periodic_edit') : $t('periodic.periodic_add')
  }
  if (showPeriodicDetail.value) {
    const castedPeriodic = selectedPeriodic.value as Periodic
    const fullTxn: StatisticFullTransaction = {
      ...castedPeriodic.savedTxnHeader,
      details: castedPeriodic.savedTxnHeader.txnDetails.map(detail => ({ ...detail })) as TxnDetail[]
    }
    const transactionInfo = getTransactionInfo(fullTxn).value
    return [transactionInfo.categoryName, transactionInfo.subCategoryName].filter(Boolean).join(' - ')
  }
  return $t('pages.periodic')
})
// 目前日期
const atMoment = new Date()
// 目前選中的分頁
const activeTab = ref('進行中')
// 週期性交易列表
const periodics: ComputedRef<Periodic[]> = computed(() => {
  return {
    '進行中': activePeriodics.value,
    '已結束': completedPeriodics.value
  }[activeTab.value] ?? []
})
// 進行中的週期性交易
const activePeriodics = computed(() => 
  Object.values(allPeriodicMap.value).filter(p => getNextExecution(p) !== null)
)
// 已完成的週期性交易
const completedPeriodics = computed(() => 
  Object.values(allPeriodicMap.value).filter(p => getNextExecution(p) === null)
)

// ---------- Data for Detail ----------
// 選中的週期交易
const selectedPeriodic = ref<Partial<Periodic> | null>(null)
// 編輯狀態切換
const isEditing = ref(false)
// 是否顯示週期交易詳細資訊
const showPeriodicDetail = computed(() => {
  return selectedPeriodic.value !== null
})
// 是否顯示週期交易編輯區域
const showPeriodicEdit = computed(() => {
  return showPeriodicDetail.value && isEditing.value
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !showPeriodicEdit.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return showPeriodicDetail.value && !!selectedPeriodic.value?.id && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return showPeriodicEdit.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return showPeriodicEdit.value && !!selectedPeriodic.value?.id
})

// ---------- Functions ----------
/**
 * 點擊返回按鈕
 */
const handleBackClick = (): void => {
  selectedPeriodic.value = null
  isEditing.value = false
}

/**
 * 點擊週期交易
 * @param periodic 點擊的週期交易
 */
const handlePeriodicClick = (periodic: Partial<Periodic>): void => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  selectedPeriodic.value = {
    id: periodic.id,
    ledgerId: periodic.ledgerId ?? currentLedger.value?.id,
    rrule: periodic.rrule ?? '',
    startDate: periodic.startDate ?? new Date(),
    savedTxnHeader: periodic.savedTxnHeader ?? {
      name: '',
      iconPath: 'assets/accounts/coins.png',
      iconColor: '#00aec4',
      datetime: new Date(),
      comment: '',
      settlementCurrency: getCurrency.value,
      exRateMap: {},
      txnDetails: []
    },
    createdAt: periodic.createdAt,
    updatedAt: periodic.updatedAt,
  }
}

/**
 * 新增週期交易
 */
const handleAddPeriodic = (): void => {
  handlePeriodicClick({})
  isEditing.value = true
}

/**
 * 編輯週期交易
 */
const handleEditPeriodic = (): void => {
  isEditing.value = true
}

/**
 * 點擊儲存週期交易
 */
const handleSavePeriodic = async (): Promise<void> => {
  try {
    showLoading()
    if (selectedPeriodic.value?.id) {
      await update(selectedPeriodic.value.id!, selectedPeriodic.value)
    } else {
      await add(selectedPeriodic.value as NewPeriodic)
    }
    selectedPeriodic.value = null
    isEditing.value = false
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 點擊刪除週期交易
 */
const handleDeletePeriodic = async (): Promise<void> => {
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('periodic.confirm_delete_periodic', { name: selectedPeriodic.value?.savedTxnHeader?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (selectedPeriodic.value?.id) {
        try {
          await remove(selectedPeriodic.value.id)
          selectedPeriodic.value = null
          isEditing.value = false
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
</script>