<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3 list-view">
      <div class="col-12 p-0 m-0">
        <!-- Balance -->
        <div
          class="row flex-nowrap mx-0 mb-3 align-items-center justify-content-center"
        >
          <div class="col-auto px-1">
            <div class="text-content fs-h7 lh-5 fw-500">
              {{ t("title.account.balance") }}
            </div>
            <div
              class="text-content fs-h5 lh-5 fw-700 cursor-pointer"
              @click="openChooseCurrencyModal"
            >
              {{ userCurrency }}
            </div>
          </div>
          <div class="col-auto px-1">
            <DynamicFontDiv class="df-h2 lh-2 fw-900" :class="Utils.getAmountBiColorByAmount(totalNetAmount)">
              {{ Utils.metricPrefixFilter(totalNetAmount) }}
            </DynamicFontDiv>
          </div>
        </div>

        <!-- 較上一日/月/年的差異 -->
        <div class="row flex-nowrap mx-0 mb-3 align-items-center justify-content-center">
          <div class="col-auto px-1">
            <div class="text-gray fs-h6 lh-6 fw-500">
              {{ t("title.statistic.with_last_delta", { delta: chartScaleGroupTextFilter(chartScaleGroup) }) }}
            </div>
          </div>
          <div class="col-auto px-1">
            <div class="fs-h5 lh-6 fw-900" :class="Utils.getAmountBiColorByAmount(withLastDelta)">
              {{ Utils.metricPrefixFilter(withLastDelta) }}
            </div>
          </div>
        </div>

        <!-- 圖表區 -->
        <div class="row p-0 mx-0 mb-3 chart-view-area">
          <SlidingSegmentedRow
            class="bg-tertiary"
            :current-value="chartScaleGroup"
            :children="chartScaleGroupItems"
            :on-value-changed="
              (val) => (chartScaleGroup = val ?? chartScaleGroup)
            "
          />
          <ChartBalanceFlowCarousel
            class="chart-view mb-0"
            :balance-flow-chart-data="allAccountBalanceFlowChartData"
            :each-width="0"
          />
        </div>

        <!-- 帳戶區 -->
        <div
          v-for="[accountGroup, accountValue] in Object.entries(
            db.accountDao.getGrouped()
          )"
          :key="accountGroup"
        >
          <div class="row mx-3 mb-1">
            <div class="col fs-h6 fw-500 text-secondary p-0">
              {{ accountGroupTextFilter(accountGroup) }}
            </div>
            <div class="col text-end fs-h6 fw-500 p-0" :class="Utils.getAmountBiColorByAmount(accountValue.amount)">
              {{
                Utils.currencyWithAmountTextFilter(
                  userCurrency,
                  accountValue.amount
                )
              }}
            </div>
          </div>
          <draggable
            class="row mx-0 mb-1 g-1 g-md-2"
            v-model="accountValue.data"
            delay="200"
            @change="doMoveAccountOrder"
            item-key="id"
          >
            <template #item="{ element }">
              <div class="col-12 col-md-6">
                <CardAccount
                  class="mb-1 cursor-pointer"
                  :account="element"
                  @click="() => openViewPanelAccountModal(element)"
                />
              </div>
            </template>
          </draggable>
        </div>
      </div>
      <CardBottomPlaceholder />
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- EditiableAccountModal -->
    <EditableModal
      v-if="showEditiableAccountModal"
      :title="
        t(!!currentAccount.id ? 'title.account.edit' : 'title.account.create')
      "
      :on-submit="doSubmitAccount"
      :on-delete="!!currentAccount.id ? () => onConfirmDeleteAccount() : undefined"
      :on-close="closeEditAccountModal"
    >
      <EditableAccountSlot :account="currentAccount" />
    </EditableModal>

    <!-- ViewPanelRangedTxnInfoModal -->
    <ViewPanelRangedTxnInfoModal
      v-if="showViewPanelAccountModal"
      :ranged-txn-info-interface="currentAccount"
      :on-edit="!!currentAccount.id ? openEditAccountModal : undefined"
      :on-txn-change="onTxnChange"
      :on-close="() => (showViewPanelAccountModal = false)"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to", "auth"],
});

import Utils from "~/models/utils";
import JsonDataBundle from "~/models/json_data_bundle";
import draggable from "vuedraggable";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import ChartDataInterface from "~/models/chart_data_interface";
import HeaderIcon from "~/models/header_icon";
import Account from "~/models/db/eo/account";
import AccountGroupItem from "~/models/account_group_item";
import CurrencyItem from "~/models/currency_item";
import ModalData from "~/models/modal_data";
import ChoiceItem from "~/models/choice_item";
import AccountDao from "~/models/db/dao/account_dao";

// -------------------- 頁面全域 --------------------
const doGetAllData = inject<(callback?: () => void) => void>("doGetAllData");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const upsertUserData = inject<() => void>("upsertUserData");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

// -------------------- 帳戶總覽資料 --------------------
const userCurrency: Ref<string> = ref(db.value.userDao.userData.currency ?? "TWD");
watch(db.value, (newValue, oldValue) => {
  if (newValue.userDao.userData.currency === oldValue.userDao.userData.currency) return;
  userCurrency.value = db.value.userDao.userData.currency ?? "TWD";
});
const totalNetAmount: ComputedRef<number> = computed(() =>{
  const _ = userCurrency.value;
  return db.value.accountDao.getTotalNetAmount();
});

// -------------------- 拖動排序 --------------------
const doMoveAccountOrder = async (event: any) => {
  if (!event.moved) return;
  db.value.accountDao.updateGroupedOrder(
    event.moved.element.id,
    event.moved.oldIndex,
    event.moved.newIndex
  );
  // 更新排序
  showLoadingModal!.value = true;
  await useApiPost(AccountDao.API_UPDATE_ORDER, {
    accounts: db.value.accountDao.getAll().map((account) =>
      account.putUid(firebaseUser.value?.uid).toJson()
    ),
  });
  showLoadingModal!.value = false;
};

// -------------------- Choose Data List --------------------
const currencyItems: ComputedRef<CurrencyItem[]> = computed(() =>
  Object.values(JsonDataBundle.currencyItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);
const accountGroupItems: ComputedRef<AccountGroupItem[]> = computed(() =>
  Object.values(JsonDataBundle.accountGroupItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const openChooseCurrencyModal = () => {
  choiceModalData
    .withIcon(["fas", "dollar-sign"])
    .withTitle(t("dialog_title.choose_currency"))
    .withItems(currencyItems.value)
    .withOnItemSelected((item) => {
      db.value.userDao.userData.currency = item.value ?? "TWD";
      showChooseModal.value = false;
      upsertUserData?.();
    })
    .withOnModalClose(closeChooseModal)
    .withSearches("")
    .withShowSearch(true);
  showChooseModal.value = true;
};

// -------------------- 顯示帳戶資訊視窗 --------------------
const currentAccount = reactive<Account>(new Account());
const showViewPanelAccountModal = ref(false);
const openViewPanelAccountModal = (account: Account) => {
  currentAccount.cloneFrom(account);
  showViewPanelAccountModal.value = true;
};
const onTxnChange = async () => {
  doGetAllData!(() => {
    const account: Account | undefined = db.value.accountDao.get(currentAccount.id ?? '');
    if (account) {
      currentAccount.cloneFrom(account);
    }
  });
};

// -------------------- 建立/編輯帳戶 --------------------
const showEditiableAccountModal = ref(false);
const openCreateAccountModal = () => {
  currentAccount.cloneFrom(new Account());
  showEditiableAccountModal.value = true;
};
const openEditAccountModal = () => {
  showEditiableAccountModal.value = true;
};
const closeEditAccountModal = () => {
  showViewPanelAccountModal.value = false;
  showEditiableAccountModal.value = false;
};
const doSubmitAccount = async () => {
  // 檢查資料
  const message = currentAccount.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 建立/編輯帳戶
  showLoadingModal!.value = true;
  await useApiPost(AccountDao.API_UPSERT, {
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showViewPanelAccountModal.value = false;
  showEditiableAccountModal.value = false;
  doGetAllData!();
};

// -------------------- 確認刪除帳戶視窗 --------------------
const doDeleteAccount = async () => {
  // 刪除帳戶
  showLoadingModal!.value = true;
  await useApiPost(AccountDao.API_DELETE, {
    account: currentAccount.putUid(firebaseUser.value?.uid).toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showViewPanelAccountModal.value = false;
  showEditiableAccountModal.value = false;
  doGetAllData!();
};
const onConfirmDeleteAccount: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_account"),
    doDeleteAccount
  );
};

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "plus"],
    onClick: openCreateAccountModal,
  },
  {
    icon: ["fas", "arrows-rotate"],
    onClick: () => doGetAllData!(),
  },
];

// -------------------- Segmented Data List --------------------
const chartScaleGroupItems: ComputedRef<ChoiceItem[]> = computed(() => [
  {
    text: t('title.statistic.day'),
    value: '日',
  },
  {
    text: t('title.statistic.month'),
    value: '月'
  },
  {
    text: t('title.statistic.year'),
    value: '年'
  },
]);

// -------------------- 帳戶圖表資料 --------------------
// 圖表時間跨度
const chartScaleGroup: Ref<string> = ref("月");
const chartEndDate = computed<Date>(() => {
  return Utils.getEndOfDate(new Date());
});
const chartStartDate = computed<Date>(() => {
  const endDate = Utils.getEndOfDate(new Date());
  return chartScaleGroup.value === '日'
    ? Utils.getDateAddDays(endDate, -6)
    : chartScaleGroup.value === '月'
      ? Utils.getStartOfDate(new Date(endDate.getFullYear(), endDate.getMonth() - 6, 1))
      : Utils.getStartOfDate(new Date(endDate.getFullYear() - 6, 0, 1));
});

// 圖表工具方法
const chartKeyFunc = computed<(date: Date) => string>(() => {
  return chartScaleGroup.value === "日"
      ? Utils.yyyyMMddTextFilter
      : chartScaleGroup.value === "月"
          ? Utils.yyyyMMTextFilter
          : Utils.yyyyTextFilter;
});
const chartAtMomentBalanceDateFunc = computed<(date: Date) => Date>(() => {
  return chartScaleGroup.value === "日"
      ? Utils.getEndOfDate
      : chartScaleGroup.value === "月"
          ? Utils.getEndDateOfMonth
          : Utils.getEndDateOfYear;
});
const chartRateFunc = (accountCurrency: string) => {
  return Utils.getRate(db.value.cachedDao.cacheRateMap, accountCurrency, userCurrency.value)
}

// 圖表資料
const allAccountBalanceFlowChartData = computed<ChartDataInterface>(() => {
  // 初始化資料
  const keys: string[] = [];
  const keyDateMap: { [key: string]: Date } = {};
  const datas: { [key: string]: { [key: string]: number | null } } = {};
  for (let iDate = new Date(chartStartDate.value); iDate <= chartEndDate.value; iDate.setDate(iDate.getDate() + 1)) {
    const key = chartKeyFunc.value(iDate);
    if (keys.includes(key)) continue;
    keys.push(key)
    keyDateMap[key] = chartAtMomentBalanceDateFunc.value(iDate); // 後續計算AtMomentBalance用
    datas[key] = {
      balance: 0,
      expense: 0,
      revenue: 0
    };
  }

  // 計算資料
  for (const account of db.value.accountDao.getAll()) {
    if (!account.toBeCounted) continue;
    const txnStatisticList = account.getTxnStatisticList(locale.value, chartStartDate.value, chartEndDate.value);
    for (const txnStatistic of txnStatisticList) {
      const key = chartKeyFunc.value(txnStatistic.datetime);
      datas[key].expense = (datas[key].expense ?? 0) + txnStatistic.expense * chartRateFunc(account.currency);
      datas[key].revenue = (datas[key].revenue ?? 0) + txnStatistic.revenue * chartRateFunc(account.currency);
    }
  }

  // 填充資料
  for (const key of keys) {
    for (const account of db.value.accountDao.getAll()) {
      if (!account.toBeCounted) continue;
      datas[key].balance = (datas[key].balance ?? 0) + account.getAtMomentBalance(keyDateMap[key]) * chartRateFunc(account.currency);
    }
  }

  // 回傳資料
  const labelFilterFunc = chartScaleGroup.value === '日'
    ? Utils.MMddTextFilter
    : chartScaleGroup.value === '月'
      ? Utils.MMTextFilter : Utils.yyyyTextFilter;
  return {
    labels: keys.map((key) => labelFilterFunc(keyDateMap[key])),
    datas: {
      balance: keys.map((key) => datas[key].balance as number),
      expense: keys.map((key) => datas[key].expense as number),
      revenue: keys.map((key) => datas[key].revenue as number),
    }
  };
});

// 較上一日/月/年的差異
const withLastDelta = computed<number>(() => {
  const length = allAccountBalanceFlowChartData.value.datas.balance.length;
  const lastBalance = allAccountBalanceFlowChartData.value.datas.balance[length - 1];
  const lastSecondBalance = allAccountBalanceFlowChartData.value.datas.balance[length - 2];
  return lastBalance - lastSecondBalance;
});

// -------------------- Text Formatter --------------------
const accountGroupTextFilter: (value: string) => string = (value: string) => {
  return Utils.accountGroupTextFilter(accountGroupItems.value, value);
};
const chartScaleGroupTextFilter: (value: string) => string = (value: string) => {
  return chartScaleGroupItems.value.find((item) => item.value === value)?.text ?? "";
};
</script>

<style lang="scss" scoped>
.list-view {
  max-height: 100dvh;
  overflow-y: auto;
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .chart-view-area {
        padding: 0.5rem !important;
        border-radius: 1rem;
        background-color: map-get($colors, bg-tertiary) !important;

      .chart-view {
        padding: 0 0.5rem 0 0.5rem !important;
      }
    }
  }
}
</style>
