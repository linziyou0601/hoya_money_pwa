<template>
  <div class="app-layout h-full">
    <!-- Loading State -->
    <div v-if="isInitializing" class="h-full flex items-center justify-center">
      <div class="flex flex-col items-center gap-3">
        <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
        <p class="text-gray-600">{{ initializingText || $t('common.initializing_app') }}</p>
      </div>
    </div>
    
    <!-- Error State -->
    <div v-else-if="initializationError" class="h-full flex items-center justify-center">
      <div class="flex flex-col items-center gap-3 p-4">
        <div class="text-secondary text-6xl">⚠️</div>
        <p class="text-secondary">{{ $t('common.initialization_error') }}</p>
        <p class="text-gray-600 text-sm">{{ initializationError.message }}</p>
        <UButton variant="solid" color="primary" class="w-full flex items-center justify-center" @click="reloadApp">
          <UIcon name="i-heroicons-arrow-path-solid" class="w-5 h-5" />
          {{ $t('common.retry') }}
        </UButton>
        <UButton variant="outline" color="error" class="w-full flex items-center justify-center" @click="resetAppDataAndReload">
          <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
          {{ $t('common.reset_app') }}
        </UButton>
      </div>
    </div>
    
    <!-- App Content (only show when initialized) -->
    <div v-else-if="isAppInitialized" class="h-full">
      <!-- Mobile Layout -->
      <div class="lg:hidden h-full">
        <!-- Header -->
        <header class="fixed top-0 z-50 flex-none w-full px-4 pt-4 pb-0">
          <div class="glass rounded-xl px-4 py-2">
            <div class="flex items-center justify-between">
              <slot name="header-left" />
              <h1 v-if="headerTitle" class="text-lg font-semibold">
                {{ headerTitle }}
              </h1>
              <slot name="header-right" />
            </div>
          </div>
        </header>

        <!-- Main Content -->
        <main class="h-full px-2">
          <slot />
        </main>

        <!-- Bottom Navigation -->
        <nav class="bottom-nav-item-container fixed bottom-0 z-50 flex-none w-full px-4 pb-4 pt-0 flex gap-2">
          <div class="flex-1 glass rounded-full flex items-center justify-around p-1 gap-1">
            <NuxtLink
              v-for="item in mobileNavItems"
              :key="item.name"
              :to="item.to"
              class="bottom-nav-item"
              :class="{
                active: $route.name === item.routeName || (mobileOtherRouteNames.includes($route.name as string) && item.routeName === 'other')
              }"
            >
              <UIcon :name="item.icon" class="w-6 h-6" />
              <span>{{ $t(item.label) }}</span>
            </NuxtLink>
          </div>
          <div class="w-14 glass rounded-full  flex items-center justify-around p-1 gap-1">
            <NuxtLink
              :to="mobileDashboardNavItem.to"
              class="bottom-nav-item"
              @click="mobileDashboardNavItem.action"
            >
              <UIcon :name="mobileDashboardNavItem.icon" class="w-6 h-6" />
            </NuxtLink>
          </div>
        </nav>
      </div>

      <!-- Desktop/Tablet Layout -->
      <div class="hidden lg:flex h-full p-4 gap-4">
        <!-- Sidebar -->
        <aside class="flex-none w-48 glass rounded-xl">
          <div class="flex flex-col h-full">
            <!-- Logo/Header -->
            <div class="flex-none p-4 border-b border-default">
              <div class="flex justify-center items-center gap-2">
                <div class="h-6 flex items-center justify-center">
                  <img src="~/assets/img/icon.png" alt="icon" class="w-full h-full rounded-lg">
                </div>
                <h1 class="text-lg font-bold">Hoya</h1>
                <UBadge color="primary" variant="solid" size="xs" class="text-2xs py-0">v2</UBadge>
              </div>
            </div>

            <!-- Main Navigation -->
            <nav class="flex-1 flex flex-col gap-2 p-4">
              <div v-for="item in sidebarNavItems" :key="item.name">
                <NuxtLink
                  :to="item.to"
                  class="sidebar-item"
                  :class="{ active: $route.name === item.routeName }"
                >
                  <UIcon :name="item.icon" class="w-5 h-5" />
                  <span class="font-medium">{{ $t(item.label) }}</span>
                </NuxtLink>
              </div>
            </nav>

            <!-- Bottom Actions -->
            <div class="flex-none p-4 border-t border-default flex flex-col gap-2">
              <!-- Add Transaction Button -->
              <UButton
                variant="solid"
                color="primary"
                size="lg"
                class="w-full justify-center"
                @click="handleAddTransaction"
              >
                <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
                {{ $t('common.add_transaction') }}
              </UButton>

              <!-- Auth Button -->
              <UPopover
                v-if="authUser"
                :content="{
                  align: 'center',
                  side: 'right',
                  sideOffset: 8
                }"
              >
                <UButton variant="ghost">
                  <UAvatar
                    :src="authUser?.photoURL"
                    :alt="authUser?.displayName"
                    class="w-5 h-5"
                  />
                  <span>{{ authUser?.displayName }}</span>
                </UButton>
                <template #content>
                  <div class="flex flex-col gap-2">
                    <UButton variant="ghost" size="sm" class="w-full justify-center" @click="signOutFromGoogle()">
                      <UIcon name="i-heroicons-arrow-left-start-on-rectangle-solid" class="w-5 h-5" />
                      {{ $t('common.sign_out') }}
                    </UButton>
                  </div>
                </template>
              </UPopover>
              <UButton v-else variant="ghost"  @click="signInWithGoogle()">
                <UAvatar
                  icon="i-heroicons-user-solid"
                  class="w-5 h-5"
                />
                <span>{{ $t('common.sign_in') }}</span>
              </UButton>
            </div>
          </div>
        </aside>

        <!-- Main Content Area -->
        <div class="flex-1 overflow-y-auto">
          <div class="h-full">
            <!-- Header -->
            <header class="fixed top-0 z-50 flex-none left-[calc(1rem+12rem)] right-0 px-4 pt-4 pb-0">
              <div class="glass rounded-xl px-4 py-2">
                <div class="flex items-center justify-between">
                  <slot name="header-left" />
                  <h1 v-if="headerTitle" class="text-lg font-bold">
                    {{ headerTitle }}
                  </h1>
                  <slot name="header-right" />
                </div>
              </div>
            </header>

            <!-- Content Area -->
            <main class="h-full">
              <slot />
            </main>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Transaction and Edit Modal -->
  <TransactionEditModal
    v-if="editingTransaction"
    v-model="editingTransaction"
    @close="editingTransaction = null"
    @save="handleSaveTransaction"
    @delete="handleDeleteTransaction"
    @copy="handleCopyTransaction"
  />
  <TransactionInfoModal
    v-if="selectedTransactionInfo"
    :transaction-info="selectedTransactionInfo"
    :copyable="true"
    :mergeable="true"
    @copy="handleDirectCopyTransaction(selectedTransactionInfo)"
    @merge="handleMergeTransaction"
    @close="selectedTransactionId = undefined"
    @edit="handleEditTransaction(selectedTransactionInfo)"
  />

  <!-- Choice Merge Transaction Modal -->
  <ChoiceTransactionModal
    v-if="showSelectMergeTransactionModal"
    :exclude-ids="[selectedTransactionInfo?.txnHeader.id!]"
    @select="selectMergeTransaction"
    @close="showSelectMergeTransactionModal = false"
  />

  <!-- Transaction Merge Modal -->
  <DialogBaseYesNoModal
    v-if="pendingMergeTransactionId"
    :icon="'i-heroicons-arrow-path-solid'"
    :title="$t('transaction.confirm_merge_transaction')"
    main-action-color="red"
    @cancel="handleCancelMergeTransaction"
    @confirm="handleConfirmMergeTransaction"
  >
    <div class="flex flex-col gap-2">
      <CardTransaction :transaction-info="selectedTransactionInfo!" :selected="false" />
      <div class="flex items-center justify-center">
        <UIcon name="i-heroicons-arrow-down-solid" class="w-8 h-8 text-primary" />
      </div>
      <CardTransaction :transaction-info="pendingMergeTransactionInfo!" :selected="false" />
    </div>
  </DialogBaseYesNoModal>

  <!-- App Lock Screen -->
  <DialogLockScreen />
</template>

<script lang="ts" setup>
import type { Periodic, TxnDetail } from '~/database/schemas'
import type { TransactionInfo } from '~/types/transaction'
import { closeDatabase, deleteDatabase } from '~/database'
// import { useBackHandler } from '~/composables/useBackHandler'

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

// 初始化應用程式
const { 
  isAppInitialized,
  isInitializing,
  initializationError,
  initializeApp,
  initializingText
} = useAppInitializer()

// 初始化 App Lock
const { initialize: initializeAppLock } = useAppLock()

// auth 按鈕
const {
  authUser,
  signInWithGoogle,
  signOutFromGoogle,
} = useAuth()

// 在組件掛載時初始化
onMounted(async () => {
  try {
    // 初始化應用程式
    await initializeApp()
    // 初始化 App Lock 計時與狀態
    initializeAppLock()
  } catch (error) {
    console.error('Failed to initialize app:', error)
  }
})

// 路由
const route = useRoute()

// 資料表
const { getCurrency } = useProfile()
const { currentLedger } = useLedgers()
const { allCategoryMap } = useCategories()
const { allProjectMap, getPeriodInfo } = useProjects()
const { getFullTransaction, addOrUpdate: addOrUpdateTransaction, remove: deleteTransaction, mergeHeaders } = useTransactions()
const { update: updatePeriodic, add: addPeriodic } = usePeriodics()
const { getTransactionInfoByHeaderId } = useTransactionStatistics()

// ---------- Types ----------
interface NavItem {
  name: string
  to?: string
  action?: () => void
  routeName: string
  icon: string
  label: string
}

// ---------- Properties ----------
interface Props {
  selectedTransactionIdValue?: string
  headerTitle?: string
}

const props = withDefaults(defineProps<Props>(), {
  selectedTransactionIdValue: undefined,
  headerTitle: undefined
})

const emit = defineEmits<{
  'update:selectedTransactionIdValue': [selectedTransactionIdValue?: string]
}>()

// ---------- Data for Transaction ----------
// 選中的交易資訊 ID
const selectedTransactionId = computed<string | undefined>({
  get: () => props.selectedTransactionIdValue,
  set: (value) => emit('update:selectedTransactionIdValue', value)
})
// 選中的交易資訊
const selectedTransactionInfo = computed<TransactionInfo | null>(() => {
  if (!selectedTransactionId.value) return null
  return getTransactionInfoByHeaderId(selectedTransactionId.value).value
})
// 編輯中的交易
const editingTransaction = ref<UpsertFullTransaction | null>(null)
// 目前要處理的週期性交易ID
const currentPeriodicId = ref<string | null>(null)
// 暫存 rruleString 用於週期性更新確認彈窗
const tempRruleString = ref<string | null>(null)

// ---------- Data for Transaction Special Operations ----------
// 選中的待合併交易ID
const pendingMergeTransactionId = ref<string | null>(null)
const pendingMergeTransactionInfo = computed<TransactionInfo | null>(() => {
  if (!pendingMergeTransactionId.value) return null
  return getTransactionInfoByHeaderId(pendingMergeTransactionId.value).value
})
// 是否顯示選擇合併交易彈窗
const showSelectMergeTransactionModal = ref(false)

// ---------- Data for Navigation ----------
// 手機版導航項目 - 右方主按鈕
const mobileDashboardNavItem = computed(() => {
  const isHomePage = route.name === 'index' || route.name === 'dashboard'
  return {
    name: 'dashboard',
    to: isHomePage ? undefined : '/dashboard',
    action: isHomePage ? handleAddTransaction : undefined,
    routeName: isHomePage ? 'add' : 'dashboard',
    icon: isHomePage ? 'i-heroicons-plus-solid' : 'i-heroicons-home-solid',
    label: isHomePage ? 'pages.dashboard' : 'pages.dashboard'
  }
})
// 手機版導航項目 - 可歸類至Other的routeName
const mobileOtherRouteNames = ['category', 'periodic', 'report', 'other']
// 手機版導航項目 - 左方導航項目
const mobileNavItems = computed<NavItem[]>(() => {
  return [
    {
      name: 'account',
      to: '/account',
      routeName: 'account',
      icon: 'i-heroicons-wallet-solid',
      label: 'pages.account'
    },
    {
      name: 'project',
      to: '/project',
      routeName: 'project',
      icon: 'i-heroicons-folder-solid',
      label: 'pages.project'
    },
    {
      name: 'statistic',
      to: '/statistic',
      routeName: 'statistic',
      icon: 'i-heroicons-chart-pie-solid',
      label: 'pages.statistic'
    },
    {
      name: 'other',
      to: '/other',
      routeName: 'other',
      icon: 'i-heroicons-ellipsis-horizontal-solid',
      label: 'pages.other'
    }
  ]
})
// 桌面版導航項目
const sidebarNavItems = computed<NavItem[]>(() => [
  {
    name: 'dashboard',
    to: '/dashboard',
    routeName: 'dashboard',
    icon: 'i-heroicons-home-solid',
    label: 'pages.dashboard'
  },
  {
    name: 'account',
    to: '/account',
    routeName: 'account',
    icon: 'i-heroicons-wallet-solid',
    label: 'pages.account'
  },
  {
    name: 'project',
    to: '/project',
    routeName: 'project',
    icon: 'i-heroicons-folder-solid',
    label: 'pages.project'
  },
  {
    name: 'category',
    to: '/category',
    routeName: 'category',
    icon: 'i-heroicons-tag-solid',
    label: 'pages.category'
  },
  {
    name: 'periodic',
    to: '/periodic',
    routeName: 'periodic',
    icon: 'i-heroicons-clock-solid',
    label: 'pages.periodic'
  },
  {
    name: 'statistic',
    to: '/statistic',
    routeName: 'statistic',
    icon: 'i-heroicons-chart-pie-solid',
    label: 'pages.statistic'
  },
  {
    name: 'report',
    to: '/report',
    routeName: 'report',
    icon: 'i-heroicons-document-chart-bar-solid',
    label: 'pages.report'
  },
  {
    name: 'other',
    to: '/other',
    routeName: 'other',
    icon: 'i-heroicons-ellipsis-horizontal-solid',
    label: 'pages.other'
  }
])

// ---------- Functions ----------
/**
 * 建立 savedTxnHeader，統一處理複製邏輯
 */
const createSavedTxnHeader = (transaction: UpsertFullTransaction): Periodic['savedTxnHeader'] => {
  return {
    name: transaction.name!,
    iconPath: transaction.iconPath!,
    iconColor: transaction.iconColor!,
    datetime: transaction.datetime!,
    comment: transaction.comment ?? '',
    settlementCurrency: transaction.settlementCurrency!,
    exRateMap: Object.assign({
      [`${transaction.settlementCurrency}${transaction.settlementCurrency}`]: 1,
    }, transaction.exRateMap ?? {}),
    txnDetails: transaction.details.map(detail => ({
      amount: detail.amount!,
      currency: detail.currency!,
      toBeCounted: detail.toBeCounted!,
      categoryId: detail.categoryId!,
      subcategoryId: detail.subcategoryId ?? undefined,
      projectId: detail.projectId ?? undefined,
      accountInId: detail.accountInId ?? undefined,
      accountOutId: detail.accountOutId ?? undefined,
    }))
  }
}

/**
 * 編輯交易
 */
const handleEditTransaction = async (transaction?: TransactionInfo): Promise<void> => {
  selectedTransactionId.value = undefined
  const fullTransaction = transaction ? getFullTransaction(transaction.txnHeader.id!) : {}
  const defaultCurrency = fullTransaction.settlementCurrency ?? getCurrency.value;
  editingTransaction.value = {
    id: fullTransaction.id,
    ledgerId: fullTransaction.ledgerId ?? currentLedger.value!.id,
    periodicId: fullTransaction.periodicId,
    name: fullTransaction.name,
    iconPath: fullTransaction.iconPath,
    iconColor: fullTransaction.iconColor,
    datetime: fullTransaction.datetime ?? new Date(),
    comment: fullTransaction.comment ?? '',
    settlementCurrency: defaultCurrency,
    exRateMap: Object.assign({
      [`${defaultCurrency}${defaultCurrency}`]: 1,
    }, fullTransaction.exRateMap ?? {}),
    details: fullTransaction.details?.map(detail => ({
      id: detail.id,
      txnHeaderId: fullTransaction.id,
      amount: detail.amount ?? 0,
      currency: detail.currency ?? defaultCurrency,
      toBeCounted: detail.toBeCounted ?? true,
      categoryId: detail.categoryId,
      subcategoryId: detail.subcategoryId,
      projectId: detail.projectId,
      accountInId: detail.accountInId,
      accountOutId: detail.accountOutId,
      createdAt: detail.createdAt,
      updatedAt: detail.updatedAt,
    } as TxnDetail)) ?? [],
    createdAt: fullTransaction.createdAt,
    updatedAt: fullTransaction.updatedAt,
  }
}

/**
 * 新增交易
 */
const handleAddTransaction = async (): Promise<void> => {
  handleEditTransaction(undefined)
}

/**
 * 儲存交易
 */
const handleSaveTransaction = async (rruleString?: string | null): Promise<void> => {
  // 檢查是否為週期性交易且有進行修改
  if (editingTransaction.value?.periodicId && editingTransaction.value.id) {
    // 檢查並拋出錯誤
    if ((editingTransaction.value.details.length ?? 0) === 0) {
      throw new Error('transaction.please_add_details')
    }
    if (editingTransaction.value.details.some(detail => detail.categoryId === null)) {
      throw new Error('transaction.please_choose_category')
    }
    if (editingTransaction.value.details.some(detail => !detail.accountInId && !detail.accountOutId)) {
      throw new Error('transaction.please_choose_account')
    }

    // 這是一個已存在的週期性交易，詢問是否要更新後續的週期性任務
    currentPeriodicId.value = editingTransaction.value.periodicId
    tempRruleString.value = rruleString ?? null

    // 顯示確認彈窗
    showYesNo({
      icon: 'i-heroicons-arrow-path-solid',
      title: 'transaction.confirm_update_periodic',
      text: 'transaction.confirm_update_periodic_message',
      mainActionColor: 'blue',
      cancelAction: () => {
        handleCancelUpdatePeriodic()
      },
      confirmAction: () => {
        handleConfirmUpdatePeriodic()
      }
    })
    return
  }

  // 直接儲存非週期性交易
  await doSaveTransaction(false, rruleString)
}

/**
 * 實際執行儲存交易的邏輯
 */
const doSaveTransaction = async (shouldUpdatePeriodic: boolean, rruleString?: string | null): Promise<void> => {
  await new Promise<void>(resolve => setTimeout(async() => {
    try {
      if (!editingTransaction.value) return

      // 處理週期性交易建立 (如果是新建的交易則不會進來)
      let periodicId = editingTransaction.value.periodicId
      if (rruleString && !periodicId) {
        // 新增交易且有 rruleString，建立新的週期性交易模板
        const savedTxnHeader = createSavedTxnHeader(editingTransaction.value)
        periodicId = await addPeriodic({
          ledgerId: currentLedger.value!.id,
          rrule: rruleString,
          startDate: editingTransaction.value.datetime,
          savedTxnHeader,
          createdAt: new Date(),
          updatedAt: new Date()
        })

        // 更新交易的週期性ID
        editingTransaction.value.periodicId = periodicId
      }

      // 儲存交易
      showLoading()
      await addOrUpdateTransaction(editingTransaction.value)

      // 如果需要更新週期性模板 (如果是新建的交易則不會進來)
      if (shouldUpdatePeriodic && currentPeriodicId.value) {
        // 更新週期性交易（包含 rrule 如果有變化）
        const updateData: Partial<Periodic> = {
          savedTxnHeader: createSavedTxnHeader(editingTransaction.value),
          updatedAt: new Date()
        }
        if (rruleString !== undefined) {
          updateData.rrule = rruleString || ''
        }
        await updatePeriodic(currentPeriodicId.value, updateData)
      }

      // 儲存後：專案超支檢查（依各明細 projectId 當期餘額）
      // 不阻擋後續流程，僅提示
      const overspendNotifyMessage = getOverspendNotifyMessage(editingTransaction.value)
      if (overspendNotifyMessage) {
        showNotify({ text: overspendNotifyMessage })
      }

      // 清理狀態
      currentPeriodicId.value = null
      editingTransaction.value = null
      selectedTransactionId.value = undefined
    } catch (error) {
      const msg = String(error instanceof Error ? error.message : error)
      showNotify({ text: msg })
    } finally {
      hideYesNo()
      hideLoading()
      resolve()
    }
  }, 0))
}

/**
 * 點擊刪除交易
 */
const handleDeleteTransaction = async (): Promise<void> => {
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: 'transaction.confirm_delete_transaction',
    mainActionColor: 'red',
    confirmAction: async () => {
      if (editingTransaction.value?.id) {
        try {
          showLoading()
          await deleteTransaction(editingTransaction.value.id!)
          editingTransaction.value = null
          selectedTransactionId.value = undefined
        } catch (error) {
          const msg = String(error instanceof Error ? error.message : error)
          showNotify({ text: msg })
        } finally {
          hideYesNo()
          hideLoading()
        }
      }
    }
  })
}

// ---------- Functions - Special Operations ----------
/**
 * 複製交易
 */
const handleCopyTransaction = async (): Promise<void> => {
  // 清除自身需要被新增的ID
  const backup = JSON.parse(JSON.stringify(editingTransaction.value)) as UpsertFullTransaction
  if (editingTransaction.value?.id) {
    editingTransaction.value = {
      ...backup,
      id: undefined,
      datetime: new Date(),
      exRateMap: Object.assign(
        {},
        JSON.parse(JSON.stringify(editingTransaction.value.exRateMap ?? {}))
      ),
      details: editingTransaction.value.details?.map(detail => ({
        ...detail,
        id: undefined as string | undefined,
        txnHeaderId: undefined as string | undefined,
        createdAt: new Date(),
        updatedAt: new Date()
      } as TxnDetail)) ?? [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }
}

/**
 * 直接複製交易 (不經過編輯交易流程)
 */
const handleDirectCopyTransaction = async (transaction?: TransactionInfo): Promise<void> => {
  handleEditTransaction(transaction)
  handleCopyTransaction()
}

/**
 * 合併交易
 */
const handleMergeTransaction = async (): Promise<void> => {
  showSelectMergeTransactionModal.value = true
}

/**
 * 選擇要合併的交易
 */
const selectMergeTransaction = (transactionId: string): void => {
  pendingMergeTransactionId.value = transactionId
  showSelectMergeTransactionModal.value = false
}

/**
 * 取消合併交易
 */
const handleCancelMergeTransaction = async (): Promise<void> => {
  pendingMergeTransactionId.value = null
}

/**
 * 確認合併交易
 */
const handleConfirmMergeTransaction = async (): Promise<void> => {
  if (pendingMergeTransactionId.value) {
    try {
      showLoading()
      await mergeHeaders(selectedTransactionId.value!, pendingMergeTransactionId.value)
      selectedTransactionId.value = undefined
      pendingMergeTransactionId.value = null
    } catch (error) {
      const msg = String(error instanceof Error ? error.message : error)
      showNotify({ text: msg })
    } finally {
      hideLoading()
    }
  }
}

/**
 * 取得專案超支提醒訊息
 * - 參考舊版邏輯：整體餘額達門檻與類別達門檻
 * - 僅彙整 ID（避免此處耦合分類名稱查詢）
 * - 不阻擋後續流程，僅提示
 * @param transaction - 交易
 * @returns 專案超支提醒訊息
 */
const getOverspendNotifyMessage = (transaction: UpsertFullTransaction): string | null => {
  const dt = transaction.datetime ?? new Date()
  const alertContentTexts: string[] = [];
  for (const txnD of transaction.details) {
    if (!txnD.projectId) continue

    const project = allProjectMap.value?.[txnD.projectId]
    if (!project || project.totalBudget === 0) continue

    const projectInfo = getPeriodInfo(project, dt).value
    if (!projectInfo) continue

    // ---------- overspends ----------
    const projectContentTexts = [];

    // 處理整體超支
    if (projectInfo.balance <= projectInfo.lowerBoundBalance) {
      projectContentTexts.push($t('project.budget_overspend_whole_budget') as string);
    }

    // 處理類別超支
    for (const key in projectInfo.typeSpent) {
      if (!project.typeBudgets?.[key] || project.typeBudgets[key] === 0) continue;
  
      const category = allCategoryMap.value?.[key]
      if (!category) continue;

      if (projectInfo.typeSpent[key]! >= project.typeBudgets[key]! * (1 - project.threshold!)) {
        projectContentTexts.push(category.name);
      }
    }
    if (projectContentTexts.length !== 0) {
      alertContentTexts.push($t('project.budget_overspend_project_content_text', {
        project_name: project?.name,
        overspends: projectContentTexts.join(', ')
      }) as string)
    }
  }

  // 處理超支提醒
  if (alertContentTexts.length !== 0) {
    return $t('project.budget_overspend_alert_content_text', {
      project_concat_str: alertContentTexts.join(', ')
    }) as string
  }
  return null
}

/**
 * 確認更新週期性交易 - 儲存交易並更新週期性模板
 */
const handleConfirmUpdatePeriodic = async (): Promise<void> => {
  await doSaveTransaction(true, tempRruleString.value)
}

/**
 * 取消更新週期性交易 - 僅儲存目前交易
 */
const handleCancelUpdatePeriodic = async (): Promise<void> => {
  await doSaveTransaction(false, tempRruleString.value)
}

/**
 * 重新載入應用程式
 */
const reloadApp = (): void => {
  window.location.reload()
}

/**
 * 重置應用程式本機資料並重新載入
 */
const resetAppDataAndReload = async (): Promise<void> => {
  showYesNo({
    text: 'common.reset_app_confirm',
    mainActionColor: 'red',
    confirmAction: async () => {
      try {
        showLoading()

        // 關閉資料庫連線
        await closeDatabase()

        // 清除快取 (CacheStorage)
        if ('caches' in window) {
          try {
            const keys = await caches.keys()
            await Promise.all(keys.map(key => caches.delete(key)))
          } catch (e) {
            console.warn('Clear caches failed:', e)
          }
        }

        // 註銷 Service Worker（避免舊版腳本）
        if (navigator.serviceWorker?.getRegistrations) {
          try {
            const regs = await navigator.serviceWorker.getRegistrations()
            await Promise.all(regs.map(r => r.unregister()))
          } catch (e) {
            console.warn('Unregister service workers failed:', e)
          }
        }

        // 刪除 IndexedDB 資料庫（盡力而為）
        await deleteDatabase();

        // 清空儲存
        try { localStorage.clear() } catch (e) { console.warn('localStorage.clear failed:', e) }
        try { sessionStorage.clear() } catch (e) { console.warn('sessionStorage.clear failed:', e) }
      } catch (error) {
        console.warn('Reset app data failed:', error)
      } finally {
        hideYesNo()
        hideLoading()
        window.location.reload()
      }
    }
  })
}




// ------------------------------------------------------------
// Back Handler Integration
// ------------------------------------------------------------
// const { register: registerBackHandler } = useBackHandler()
// let unregisterBackHandler: (() => void) | undefined

// onMounted(() => {
//   unregisterBackHandler = registerBackHandler(() => {
//     // 1) 若正在顯示合併確認視窗，優先取消
//     if (pendingMergeTransactionId.value) {
//       handleCancelMergeTransaction()
//       return true
//     }

//     // 2) 若正在顯示「選擇合併交易」視窗，優先關閉
//     if (showSelectMergeTransactionModal.value) {
//       showSelectMergeTransactionModal.value = false
//       return true
//     }

//     // 3) 若正在顯示交易編輯視窗，優先關閉
//     if (editingTransaction.value) {
//       editingTransaction.value = null
//       return true
//     }

//     // 4) 若正在顯示交易資訊視窗，優先關閉
//     if (selectedTransactionInfo.value) {
//       selectedTransactionId.value = undefined
//       return true
//     }

//     return false
//   })
// })

// onBeforeUnmount(() => {
//   unregisterBackHandler?.()
// })
</script>