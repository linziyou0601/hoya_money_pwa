<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showAccountDetail"
    :detail-layout-class="showAccountDetail ? 'md:glass md:rounded-lg' : ''"
  >
    <template #header-left>
      <UButton v-if="showAccountDetail" variant="ghost" size="sm" class="p-2" @click="handleBackClick">
        <UIcon name="i-heroicons-chevron-left-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #header-right>
      <UButton v-if="!showAccountEdit" variant="ghost" size="sm" class="p-2" @click="toggleBalanceVisibility">
          <UIcon :name="showBalance ? 'i-heroicons-eye-solid' : 'i-heroicons-eye-slash-solid'" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showDeleteButton" variant="ghost" color="error" size="sm" class="p-2" @click="handleDeleteAccount">
          <UIcon name="i-heroicons-trash-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showSaveButton" variant="ghost" size="sm" class="p-2" @click="handleSaveAccount">
          <UIcon name="i-heroicons-check-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showEditButton" variant="ghost" size="sm" class="p-2" @click="handleEditAccount">
          <UIcon name="i-heroicons-pencil-solid" class="w-5 h-5" />
        </UButton>
        <UButton v-if="showAddButton" variant="ghost" size="sm" class="p-2" :class="showAccountDetail ? 'hidden md:block' : ''" @click="handleAddAccount">
          <UIcon name="i-heroicons-plus-solid" class="w-5 h-5" />
        </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-4 top-nav-spacing">
        <!-- Balance Overview -->
        <div class="flex-[0_0_auto] flex flex-col gap-2 pt-4 overflow-x-auto">
          <!-- Total Balance -->
          <div class="flex justify-center items-center gap-2">
            <div class="flex flex-col">
              <div class="text-2xs text-muted">{{ $t('account.balance') }}</div>
              <UButton
                variant="ghost"
                :block="true"
                :label="currency"
                class="p-0 m-0 text-default cursor-pointer hover:bg-transparent justify-start"
                @click="showCurrencySelector = true"
              />
            </div>
            <div class="flex flex-col">
              <p
                class="text-3xl font-bold text-amount-primary"
                :class="totalBalance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
              >{{ showBalance ? formatAmount({
                amount: totalBalance,
                currency: currency,
                withSymbol: false,
                compactDigits: 6
              }) : '••••••' }}</p>
            </div>
          </div>

          <!-- Difference -->
          <div class="flex justify-center items-center gap-2">
            <p class="text-sm text-muted">{{ withPreviousName }}</p>
            <UIcon
              :name="withLastDifference >= 0 ? 'i-heroicons-arrow-trending-up-solid' : 'i-heroicons-arrow-trending-down-solid'"
              class="w-4 h-4"
              :class="withLastDifference >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
            />
            <p
              class="text-sm font-bold"
              :class="withLastDifference >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
            >
              {{ showBalance ? formatAmount({
                amount: withLastDifference,
                currency: currency,
                withSymbol: false,
              }) : '••••••' }}
            </p>
          </div>
        </div>

        <!-- Chart -->
        <div class="flex flex-col gap-2">
          <UTabs
            :ui="{ list: 'py-0.5' }"
            :content="false"
            :items="chartScaleGroupList"
            :model-value="chartScaleGroup"
            @update:model-value="(chartScaleGroup = $event as string)"
          >
            <template #content="{ item }">
              <div class="hidden"> {{ item.label }} </div>
            </template>
          </UTabs>
          
          <SwipeCarousel
              :items="[0, 1]"
            >
            <template #default="{ index }">
              <ChartComponent
                v-if="index === 0"
                type="bar"
                :labels="allAccountBarChartData.labels"
                :data-groups="allAccountBarChartData.dataGroups"
                :each-width="0"
              />
              <ChartComponent
                v-if="index === 1"
                type="line"
                :labels="allAccountLineChartData.labels"
                :data-groups="allAccountLineChartData.dataGroups"
                :each-width="0"
              />
            </template>
          </SwipeCarousel>
        </div>

        <!-- All Accounts -->
        <template v-if="groupedAccounts.length > 0">
          <div class="flex-1 flex flex-col gap-2 bottom-nav-spacing">
            <div v-for="groupedAccount in groupedAccounts" :key="groupedAccount.group" class="flex flex-col gap-2">
              <!-- Group Header -->
              <div class="flex items-center justify-between px-2">
                <h2 class="text-sm font-semibold">{{ groupedAccount.group }} ({{ groupedAccount.accounts.length }})</h2>
                <h2
                  class="text-sm font-semibold"
                  :class="groupedAccount.balance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
                >{{ showBalance ? formatAmount({
                  amount: groupedAccount.balance,
                  currency: currency,
                  withSymbol: true,
                }) : '••••••' }}</h2>
              </div>

              <!-- Group Accounts -->
              <draggable
                v-model="groupedAccount.accounts"
                item-key="id"
                class="flex flex-col gap-2"
                :delay="300"
                @change="handleMoveAccountOrder"
              >
                <template #item="{ element }">
                  <div class="div-prevent-not-move">
                    <CardAccount
                      :account="element"
                      :date="atMoment"
                      :selected="selectedAccount?.id === element.id"
                      @click="handleAccountClick(element)"
                    />
                  </div>
                </template>
              </draggable>
            </div>
          </div>
        </template>
        <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-wallet-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('account.no_accounts') }}</p>
          </div>
        </template>
      </div>
    </template>

    <template #detail>
      <PanelAccountEdit
        v-if="showAccountEdit" 
        :date="atMoment"
        :model-value="selectedAccount ?? {}"
        @update:model-value="selectedAccount = $event"
      />
      <PanelAccountInfo
        v-else-if="showAccountDetail"
        :account="(selectedAccount as Account)"
        :date="atMoment"
        @select-transaction="selectedTransactionId = $event"
      />
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-wallet-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('account.no_selected_account') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>

  <!-- Currency Selector -->
  <ChoiceCurrencyModal
    v-if="showCurrencySelector"
    v-model="currency"
    @close="showCurrencySelector = false"
  />

</template>

<script lang="ts" setup>
import type { TabsItem } from '@nuxt/ui';
import { useI18n } from 'vue-i18n';
import draggable from "vuedraggable";
import type { Account, NewAccount } from '~/database/schemas';
import type { ChartData, ChartDateset } from '~/types/chart';

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify, showYesNo, hideYesNo } = useDialog()

const { getCurrency, updateCurrency, getShowBalance, updateShowBalance } = useProfile()
const { currentLedger } = useLedgers()
const { allAccountMap, add, update, remove, updateOrders, getAtMomentBalance, getGroup } = useAccounts()
const { getAccountTransactionStatisticInfo } = useTransactionStatistics()
const { useRateMapState } = useStates()
const rateMap = useRateMapState()

// 頁面元資料
definePageMeta({
  layout: false
})

interface GroupedAccount {
  group: string;
  balance: number;
  includedBalance: number;
  accounts: Account[];
}

// ---------- App Data ----------
// 選中的交易資訊ID
const selectedTransactionId = ref<string | undefined>(undefined)

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  if (showAccountEdit.value) {
    return selectedAccount.value?.id ? $t('account.account_edit') : $t('account.account_add')
  }
  return selectedAccount.value?.name ?? $t('pages.account')
})
// 目前日期
const atMoment = new Date()
// 目前貨幣
const currency = computed({
  get: () => getCurrency.value,
  set: (value: string) => {
    updateCurrency(value)
  }
})
// 餘額顯示狀態
const showBalance = computed({
  get: () => getShowBalance.value,
  set: (value: boolean) => {
    updateShowBalance(value)
  }
})
// 是否顯示貨幣選擇器
const showCurrencySelector = ref(false)
// 分組排序
const groupOrderList = Object.keys(ACCOUNT_GROUP_MAP)
// 分組後的帳戶列表
const groupedAccounts: ComputedRef<GroupedAccount[]> = computed(() => {
  const grouped = Object.values(allAccountMap.value).reduce((acc, account) => {
    const group = getGroup(account)
    if (!acc[group]) {
      acc[group] = []
    }
    acc[group].push(account)
    return acc
  }, {} as Record<string, Account[]>)

  return Object.entries(grouped).map(([group, accounts]) => {
    let groupBalance = 0; // 分組的餘額(用來顯示在分組標題)
    let groupIncludedBalance = 0; // 分組的餘額(用來計算總餘額)
    for (const account of accounts) {
      const balance = getAtMomentBalance(account, atMoment).value * rateFunc(account.currency!, currency.value);
      groupBalance += balance;
      if (account.toBeCounted) {
        groupIncludedBalance += balance;
      }
    }

    return {
      group,
      balance: groupBalance,
      includedBalance: groupIncludedBalance,
      accounts: accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }
  }).sort((a, b) => groupOrderList.indexOf(a.group) - groupOrderList.indexOf(b.group)) ?? []
})
// 總餘額
const totalBalance = computed(() => {
  return groupedAccounts.value.reduce((acc, groupedAccount) => acc + groupedAccount.includedBalance, 0)
})

// ---------- Data for Detail ----------
// 選中的帳戶
const selectedAccount = ref<Partial<Account> | null>(null)
// 編輯狀態切換
const isEditing = ref(false)
// 是否顯示帳戶詳細資訊
const showAccountDetail = computed(() => {
  return selectedAccount.value !== null
})
// 是否顯示帳戶編輯區域
const showAccountEdit = computed(() => {
  return showAccountDetail.value && isEditing.value
})
// 是否顯示新增按鈕
const showAddButton = computed(() => {
  return !showAccountEdit.value
})
// 是否顯示編輯按鈕
const showEditButton = computed(() => {
  return showAccountDetail.value && !!selectedAccount.value?.id && !isEditing.value
})
// 是否顯示儲存按鈕
const showSaveButton = computed(() => {
  return showAccountEdit.value
})
// 是否顯示刪除按鈕
const showDeleteButton = computed(() => {
  return showAccountEdit.value && !!selectedAccount.value?.id
})

// ---------- Functions ----------
/**
 * 取得匯率用的函數 (先從 txExRateMap 取得，如果沒有，則從 rateMap 取得)
 * 
 * @param from - 來源貨幣
 * @param to - 目標貨幣
 * @param txExRateMap - 交易匯率資料
 * @returns 匯率
 */
const rateFunc = (from: string, to: string, txExRateMap?: Record<string, number> | null) => {
  return txExRateMap?.[`${from}${to}`] ?? getRate(rateMap.value, from, to);
};

/**
 * 點擊返回按鈕
 */
const handleBackClick = (): void => {
  selectedAccount.value = null
  isEditing.value = false
}

/**
 * 切換餘額顯示狀態
 * 
 * @description 切換總餘額的顯示/隱藏狀態
 * @returns {void}
 * 
 * @example
 * ```typescript
 * toggleBalanceVisibility() // 切換餘額顯示
 * ```
 */
const toggleBalanceVisibility = (): void => {
  showBalance.value = !showBalance.value
}

/**
 * 點擊帳戶
 * @param account 點擊的帳戶
 */
const handleAccountClick = (account: Partial<Account>): void => {
  if (isEditing.value) {
    showNotify({ text: 'common.please_finish_editing' })
    return
  }
  selectedAccount.value = {
    id: account.id,
    ledgerId: account.ledgerId ?? currentLedger.value?.id,
    name: account.name ?? '',
    currency: account.currency ?? getCurrency.value,
    group: account.group ?? '現金',
    comment: account.comment ?? '',
    initialBalance: account.initialBalance ?? 0,
    billClosingDay: account.billClosingDay ?? 31,
    paymentDueDay: account.paymentDueDay ?? null,
    iconPath: account.iconPath ?? 'assets/accounts/coins.png',
    iconColor: account.iconColor ?? '#00aec4',
    order: account.order ?? -1,
    toBeCounted: account.toBeCounted ?? true,
    toBeShown: account.toBeShown ?? true,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  }
}

/**
 * 點擊新增帳戶
 */
const handleAddAccount = (): void => {
  handleAccountClick({})
  isEditing.value = true
}

/**
 * 點擊編輯帳戶
 */
const handleEditAccount = (): void => {
  isEditing.value = true
}

/**
 * 點擊儲存帳戶
 * @param account 儲存的帳戶
 */
const handleSaveAccount = async (): Promise<void> => {
  try {
    // 檢查並拋出錯誤
    if (!selectedAccount.value?.name) {
      throw new Error('account.please_set_name')
    }

    // 儲存帳戶
    showLoading()
    if (selectedAccount.value?.id) {
      await update(selectedAccount.value.id!, selectedAccount.value)
    } else {
      await add(selectedAccount.value as NewAccount)
    }
    selectedAccount.value = null
    isEditing.value = false
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

/**
 * 點擊刪除帳戶
 * @param accountId 刪除的帳戶 ID
 */
const handleDeleteAccount = async (): Promise<void> => {
  showYesNo({
    icon: 'i-heroicons-trash-solid',
    text: $t('account.confirm_delete_account', { name: selectedAccount.value?.name }),
    mainActionColor: 'red',
    confirmAction: async () => {
      if (selectedAccount.value?.id) {
        try {
          await remove(selectedAccount.value.id)
          selectedAccount.value = null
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

/**
 * 移動帳戶順序
 */
const handleMoveAccountOrder = async (event: { moved: { element: Account, oldIndex: number, newIndex: number } }): Promise<void> => {
  if (!event.moved) return;
  // 取得oldIndex和newIndex
  const oldIndex = event.moved.oldIndex
  const newIndex = event.moved.newIndex
  // 原始順序
  const accounts = groupedAccounts.value.find(groupedAccount => groupedAccount.group === event.moved.element.group)?.accounts ?? []
  const orders = accounts.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((account, index) => ({
    id: account.id,
    order: index
  }))
  // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
  orders.splice(newIndex, 0, orders.splice(oldIndex, 1)[0]!);
  // 重新排序
  let orderIndex = 1;
  const newOrders = orders.map((order) => {
    order.order = orderIndex++;
    return order
  })
  // 更新順序
  try {
    showLoading()
    await updateOrders(newOrders)
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  }
}

// ---------- Charts ----------
// 圖表時間單位
const chartScaleGroup: Ref<string> = ref("月");
// 圖表時間單位列表
const chartScaleGroupList: ComputedRef<TabsItem[]> = computed(() =>
  [{ label: '日', i18n: 'chart.day' },
   { label: '月', i18n: 'chart.month' },
   { label: '年', i18n: 'chart.year' }].map((item) => {
    return {
      value: item.label,
      label: $t(item.i18n),
    }
  })
)
// 圖表結束日期
const chartEndDate = computed<Date>(() => {
  return chartScaleGroup.value === '日'
    ? getEndOfDate()
    : chartScaleGroup.value === '月'
      ? getEndDateOfMonth()
      : getEndDateOfYear();
});
// 圖表開始日期
const chartStartDate = computed<Date>(() => {
  const endDate = chartEndDate.value;
  return chartScaleGroup.value === '日'
    ? getStartOfDate(getDateAddDays(endDate, -6))
    : chartScaleGroup.value === '月'
      ? getStartOfDate(new Date(endDate.getFullYear(), endDate.getMonth() - 6, 1))
      : getStartOfDate(new Date(endDate.getFullYear() - 6, 0, 1));
});
// 圖表資料
const allAccountChartData = computed<{
  labels: string[],
  data: {
    balance: number[],
    expense: number[],
    income: number[],
  }
}>(() => {
  // 圖表X軸鍵格式
  const chartKeyFunc = (date: Date): string => {
    return chartScaleGroup.value === "日"
        ? formatMMDDText(date)
        : chartScaleGroup.value === "月"
            ? formatMMText(date) : formatYYYYText(date);
  };
  // 初始化資料 (使用 Map 避免整數鍵排在非整數鍵前面的問題)
  const datas = new Map<string, ChartDateset>();
  for (let iDate = new Date(chartStartDate.value); iDate <= chartEndDate.value; iDate.setDate(iDate.getDate() + 1)) {
    const key = chartKeyFunc(iDate);
    datas.set(key, {
      balance: 0,
      expense: 0,
      income: 0,
      endDate: new Date(iDate),
    });
  }
  console.log(datas);

  // 計算資料
  for (const account of Object.values(allAccountMap.value)) {
    if (!account.toBeCounted) continue;
    // 計算支出和收入
    const txnStatisticList = getAccountTransactionStatisticInfo(account, chartStartDate.value, chartEndDate.value).value;
    for (const txnStatistic of txnStatisticList) {
      const key = chartKeyFunc(txnStatistic.txnHeader.datetime!);
      datas.get(key)!.expense = (datas.get(key)!.expense ?? 0) + txnStatistic.expense * rateFunc(account.currency!, currency.value, txnStatistic.txnHeader.exRateMap);
      datas.get(key)!.income = (datas.get(key)!.income ?? 0) + txnStatistic.income * rateFunc(account.currency!, currency.value, txnStatistic.txnHeader.exRateMap);
    }
    // 計算餘額
    for (const key of datas.keys()) {
      const atMomentBalance = getAtMomentBalance(account, datas.get(key)!.endDate).value;
      datas.get(key)!.balance = (datas.get(key)!.balance ?? 0) + atMomentBalance * rateFunc(account.currency!, currency.value);
    }
  }

  // 回傳資料
  const keys = Array.from(datas.keys());
  return {
    labels: keys.map((key) => chartKeyFunc(datas.get(key)!.endDate)),
    data: {
      balance: keys.map((key) => datas.get(key)!.balance as number),
      expense: keys.map((key) => datas.get(key)!.expense as number),
      income: keys.map((key) => datas.get(key)!.income as number),
    }
  };
});
// 圖表資料 (長條圖)
const allAccountBarChartData = computed<ChartData>(() => {
  const expense = allAccountChartData.value.data.expense.reduce((acc, value) => acc + value, 0);
  const income = allAccountChartData.value.data.income.reduce((acc, value) => acc + value, 0);
  const expenseString = showBalance.value ? formatAmount({
    amount: expense,
    currency: currency.value,
    withSymbol: false,
  }) : '••••••'
  const incomeString = showBalance.value ? formatAmount({
    amount: income,
    currency: currency.value,
    withSymbol: false,
  }) : '••••••'
  return {
    labels: allAccountChartData.value.labels,
    dataGroups: [
      {
        label: $t('chart.expense'),
        data: Object.values(allAccountChartData.value.data.expense).map((value: number) => value),
        color: '--color-amount-warning',
        legend: `${$t('chart.expense')} ${expenseString}`,
      },
      {
        label: $t('chart.income'),
        data: Object.values(allAccountChartData.value.data.income).map((value: number) => value),
        color: '--color-amount-primary',
        legend: `${$t('chart.income')} ${incomeString}`,
      },
    ],
  };
});
// 圖表資料 (折線圖)
const allAccountLineChartData = computed<ChartData>(() => {
  const balance = allAccountChartData.value.data.balance[allAccountChartData.value.data.balance.length - 1] ?? 0;
  const balanceString = showBalance.value ? formatAmount({
    amount: balance,
    currency: currency.value,
    withSymbol: false,
  }) : '••••••'
  return {
    labels: allAccountChartData.value.labels,
    dataGroups: [
      {
        label: $t('chart.balance'),
        data: Object.values(allAccountChartData.value.data.balance).map((value: number) => value),
        color: '--color-amount-primary',
        legend: `${$t('chart.balance')} ${balanceString}`,
      },
    ]
  };
});
// 較前一個時間單位名稱
const withPreviousName = computed(() => {
  const i18n = chartScaleGroupList.value.find(item => item.value === chartScaleGroup.value)?.label;
  return $t('chart.with_previous', { scale: i18n });
});
// 較前一個時間單位差額
const withLastDifference = computed(() => {
  const balance = allAccountChartData.value.data.balance[allAccountChartData.value.data.balance.length - 1] ?? 0;
  const lastBalance = allAccountChartData.value.data.balance[allAccountChartData.value.data.balance.length - 2] ?? 0;
  return balance - lastBalance;
});
</script>