<!-- eslint-disable vue/no-multiple-template-root -->
<template>
  <MainContentLayout
    v-model:selected-transaction-id-value="selectedTransactionId"
    :header-title="headerTitle"
    :show-detail="showCalendarTransaction || isMobile"
    :detail-layout-class="showCalendarTransaction || isMobile ? 'md:glass md:rounded-lg' : ''"
  >

    <template #header-left>
      <UButton variant="ghost" size="sm" class="p-2 md:hidden" @click="showCalendarTransaction = !showCalendarTransaction">
        <UIcon
          :name="showCalendarTransaction ? 'i-heroicons-chart-pie-solid' : 'i-heroicons-calendar-solid'"
          class="w-5 h-5"
        />
      </UButton>
    </template>

    <template #header-right>
      <UButton variant="ghost" size="sm" class="p-2" @click="handleSearchClick">
        <UIcon name="i-heroicons-magnifying-glass-solid" class="w-5 h-5" />
      </UButton>
    </template>

    <template #master>
      <!-- 外層已有處理捲動，為了滿螢幕，所以這裡直接推到最開不設定溢出 -->
      <div class="flex flex-col gap-4 h-full px-2 md:px-0 top-nav-spacing">
        <!-- Balance Overview -->
        <div class="flex-[0_0_auto] flex flex-col gap-3 overflow-x-auto bottom-nav-spacing">
          <!-- Statistics Card -->
          <CardStatistic
            :statistic-setting="{
              id: 'this_day',
              ledgerId: '',
              name: $t('statistic.period.this_day'),
              searchText: '',
              txnFilterCriterion: {
                isRange: false,
                startDate: getStartOfDate(atMoment),
                endDate: getEndOfDate(atMoment),
                accountIds: [],
                categoryIds: [],
                projectIds: []
              },
              createdAt: new Date(),
              updatedAt: new Date(),
            }"
            :date="atMoment"
          />
          <CardStatistic
            :statistic-setting="null"
            :date="atMoment"
          />
          <CardStatistic
            :statistic-setting="{
              id: 'this_year',
              ledgerId: '',
              name: $t('statistic.period.this_year'),
              searchText: '',
              txnFilterCriterion: {
                isRange: false,
                startDate: getStartDateOfMonth(new Date(atMoment.getFullYear(), 0, 1)),
                endDate: getEndDateOfYear(atMoment),
                accountIds: [],
                categoryIds: [],
                projectIds: []
              },
              createdAt: new Date(),
              updatedAt: new Date(),
            }"
            :date="atMoment"
          />
          <template v-for="statisticSetting in Object.values(allStatisticSettingMap)" :key="statisticSetting.id">
            <CardStatistic
              :statistic-setting="statisticSetting"
              :date="atMoment"
            />
          </template>
        </div>

        <!-- All Accounts -->
        <!-- <template v-if="groupedAccounts.length > 0">
          <div class="flex-1 flex flex-col gap-2 bottom-nav-spacing">
            <div v-for="groupedAccount in groupedAccounts" :key="groupedAccount.group" class="flex flex-col gap-4">
              <div class="flex flex-col gap-2"> -->
                <!-- Group Header -->
                <!-- <div class="flex items-center justify-between px-2">
                  <h2 class="text-sm font-semibold">{{ groupedAccount.group }} ({{ groupedAccount.accounts.length }})</h2>
                  <h2
                    class="text-sm font-semibold"
                    :class="groupedAccount.balance >= 0 ? 'text-amount-primary' : 'text-amount-negative'"
                  >{{ showBalance ? formatAmount({
                    amount: groupedAccount.balance,
                    currency: currency,
                    withSymbol: true,
                  }) : '••••••' }}</h2>
                </div> -->

                <!-- Group Accounts -->
                <!-- <CardAccount
                  v-for="account in groupedAccount.accounts" 
                  :key="account.id"
                  :account="account"
                  :date="atMoment"
                  :selected="selectedAccount?.id === account.id"
                  @click="handleAccountClick(account)"
                /> -->
              <!-- </div>
            </div>
          </div>
        </template> -->
        <!-- <template v-else>
          <div class="flex-1 flex flex-col gap-2 justify-center items-center bottom-nav-spacing">
            <UIcon name="i-heroicons-wallet-solid" class="w-16 h-16 text-muted" />
            <p class="text-muted">{{ $t('account.no_accounts') }}</p>
          </div>
        </template> -->
      </div>
    </template>

    <template #detail>
      <template v-if="true">
        <PanelCalendarTransactionInfo
          v-model:date-value="atMoment"
          @select-transaction="selectedTransactionId = $event"
          @realize-periodic="handleRealizePeriodic"
        />
      </template>
      <template v-else>
        <div class="flex flex-col gap-2 justify-center items-center h-full">
          <UIcon name="i-heroicons-wallet-solid" class="w-16 h-16 text-muted" />
          <p class="text-muted">{{ $t('account.no_selected_account') }}</p>
        </div>
      </template>
    </template>
  </MainContentLayout>

  <!-- Transaction Modal -->
  <ChoiceTransactionModal
    v-if="showSearchTransaction"
    @select="selectedTransactionId = $event"
    @close="showSearchTransaction = false"
  />
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import type { Periodic } from '~/database/schemas'

const { t: $t } = useI18n()
const { showLoading, hideLoading, showNotify } = useDialog()

const { getCurrency } = useProfile()
const { currentLedger } = useLedgers()
const { addOrUpdate: addOrUpdateTransaction } = useTransactions()
const { allStatisticSettingMap } = useReports()

// 頁面元資料
definePageMeta({
  layout: false
})

// ---------- App Data ----------
// 選中的交易資訊ID
const selectedTransactionId = ref<string | undefined>(undefined)

// ---------- Data ----------
// 頁面標題
const headerTitle = computed(() => {
  return $t('pages.dashboard')
})
// 是否顯示搜尋交易
const showSearchTransaction = ref(false)
// 目前日期
const atMoment = ref(new Date())
// 切換顯示統計設定或交易明細
const showCalendarTransaction = ref(true)
// 檢查是否是手機 (md 以上)
const isMobile = computed(() => {
  return useMediaQuery('(min-width: 768px)').value
})

// ---------- Functions ----------
/**
 * 實現週期性交易
 */
const handleRealizePeriodic = async (periodic: Periodic, realizationDate: Date): Promise<void> => {
  try {
    // 建立基於週期性交易的新交易
    const defaultCurrency = periodic.savedTxnHeader.settlementCurrency ?? getCurrency.value
    const newTransaction: UpsertFullTransaction = {
      id: undefined, // 新交易不需要 id
      ledgerId: currentLedger.value!.id,
      periodicId: periodic.id, // 關聯到週期性交易
      name: periodic.savedTxnHeader.name,
      iconPath: periodic.savedTxnHeader.iconPath,
      iconColor: periodic.savedTxnHeader.iconColor,
      datetime: realizationDate, // 使用實現日期
      comment: periodic.savedTxnHeader.comment ?? '',
      settlementCurrency: defaultCurrency,
      exRateMap: Object.assign({
        [`${defaultCurrency}${defaultCurrency}`]: 1,
      }, periodic.savedTxnHeader.exRateMap ?? {}),
      details: periodic.savedTxnHeader.txnDetails.map(detail => ({
        id: undefined, // 新交易不需要 id
        txnHeaderId: undefined as string | undefined, // 新交易不需要 txnHeaderId
        amount: detail.amount ?? 0,
        currency: detail.currency ?? defaultCurrency,
        toBeCounted: detail.toBeCounted ?? true,
        categoryId: detail.categoryId,
        subcategoryId: detail.subcategoryId,
        projectId: detail.projectId,
        accountInId: detail.accountInId,
        accountOutId: detail.accountOutId,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as UpsertTxnDetail)),
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    // 儲存新交易
    showLoading()
    await addOrUpdateTransaction(newTransaction)
  } catch (error) {
    const msg = String(error instanceof Error ? error.message : error)
    showNotify({ text: msg })
  } finally {
    hideLoading()
  } 
}

/**
 * 點擊搜尋按鈕
 */
const handleSearchClick = () => {
  showSearchTransaction.value = true
}
</script>