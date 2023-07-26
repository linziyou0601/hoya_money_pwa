<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader
        :header-title="
          currentStatisticSetting.id ? currentStatisticSetting.name : undefined
        "
        :header-icons="headerButtonList"
        :on-header-click="openChooseStatisticSettingModal"
      />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 pt-3">
      <div class="col-12 p-0 m-0">
        <!-- -------------------- 日期時間選擇 -------------------- -->
        <div class="row justify-content-center align-items-center mx-0 mb-3">
          <div
            class="col-auto text-start cursor-pointer"
            @click="previousPeriod"
          >
            <client-only>
              <font-awesome-icon :icon="['fas', 'chevron-left']" />
            </client-only>
          </div>
          <div class="col fs-h5 fw-700 text-content text-center cursor-pointer">
            <div @click="openStartDatePickerModal">
              {{ yyyyMMddTextFilter(startDate) }}
            </div>
          </div>
          <div class="col-auto p-0 m-0 cursor-pointer">
            <client-only>
              <font-awesome-icon :icon="['fas', 'minus']" />
            </client-only>
          </div>
          <div class="col fs-h5 fw-700 text-content text-center cursor-pointer">
            <div @click="openEndDatePickerModal">
              {{ yyyyMMddTextFilter(endDate) }}
            </div>
          </div>
          <div class="col-auto cursor-pointer" @click="nextPeriod">
            <client-only>
              <font-awesome-icon :icon="['fas', 'chevron-right']" />
            </client-only>
          </div>
        </div>

        <!-- -------------------- 子頁面切換 -------------------- -->
        <SlidingSegmentedRow
          class="mb-2"
          :current-value="subPage"
          :children="subPageSegmentedItems"
          :on-value-changed="(value) => (subPage = value)"
        />

        <!-- -------------------- 子頁面 - 總覽 -------------------- -->
        <!-- Overview Barchart -->
        <div v-if="subPage === 0" class="row p-0 m-0 list-view">
          <!-- Barchart -->
          <ChartOverviewBarData
            :txn-statistic-list="txnStatisticList"
          />
          <!-- TxnDetails -->
          <div class="col-12 p-0 m-0">
            <TxnStatisticList
              :txn-statistic-list="txnStatisticList"
              :on-txn-info-click="(txnInfo) => openViewPanelTxnEditableModal(txnInfo.getTxnHeader())"
            />
          </div>
        </div>

        <!-- -------------------- 子頁面 - 支出/收入 -------------------- -->
        <!-- Overview Piechart -->
        <div v-if="subPage !== 0" class="row p-0 m-0 list-view">  
          <!-- Piechart -->
          <ChartOverviewPieData
            :category-group="categoryGroup"
            :category-amount-map="categoryAmountMap"
          />
          <!-- Categories -->
          <div class="col-12 p-0 m-0">
            <div
              v-for="(category, index) in groupedCategoryList"
              :key="index"
            >
              <CardCategory
                class="mb-2 cursor-pointer"
                :category="category"
                :amount="categoryAmountMap[category.id ?? ''] ?? 0"
                :hide-reorder="true"
                @click="() => openViewCategoryTxnModal(category)"
              />
            </div>
            <CardBottomPlaceholder />
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer d-block d-md-none">
      <AppFooter />
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ChooseModal -->
    <ChoiceModal v-if="showChooseModal" :modal-data="choiceModalData" />

    <!-- PickerModal - DatePicker-->
    <PickerDateModal
      v-if="showDatePickerModal"
      :data="datePickerData"
      :cancel="() => (showDatePickerModal = false)"
    />

    <!-- EditiableStatisticSettingModal -->
    <EditableModal
      v-if="showEditiableStatisticSettingModal"
      :title="
        t(
          !!currentStatisticSetting.id
            ? 'title.statistic.edit'
            : 'title.statistic.create'
        )
      "
      :on-submit="doSubmitStatisticSetting"
      :on-delete="
        !!currentStatisticSetting.id
          ? () => onConfirmDeleteStatisticSetting()
          : undefined
      "
      :on-close="() => (showEditiableStatisticSettingModal = false)"
    >
      <EditableStatisticSettingSlot
        :statistic-setting="currentStatisticSetting"
      />
    </EditableModal>

    <!-- ViewPanelTxnEditableModal -->
    <ViewPanelTxnEditableModal
      v-if="showViewPanelTxnEditableModal"
      :txn-header="currentTxn"
      :on-close="() => (showViewPanelTxnEditableModal = false)"
      :on-txn-change="!!currentTxn.id ? onTxnChange : undefined"
    />

    <!-- ViewPanelCategoryModal -->
    <ViewPanelCategoryTxnModal
      v-if="showViewPanelCategoryTxnModal"
      :category="currentCategory"
      :filtered-txn-header-list="filteredTxnHeaderList"
      :on-close="() => (showViewPanelCategoryTxnModal = false)"
      :on-txn-header-click="openViewPanelTxnEditableModal"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["direct-path-to", "auth"],
});

import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost } = useApi();
const { useFirebaseUser, useDb } = useStates();
const firebaseUser = useFirebaseUser();
const db = useDb();

import StatisticSetting from "~/models/db/eo/statistic_setting";
import TxnStatistic from "~/models/db/txn_statistic";
import TxnHeader from "~/models/db/eo/txn_header";
import Category from "~/models/db/eo/category";
import HeaderIcon from "~/models/header_icon";
import ChoiceItem from "~/models/choice_item";
import ModalData from "~/models/modal_data";
import DatePickerData from "~/models/date_picker_data";
import StatisticSettingDao from "~/models/db/dao/statistic_setting_dao";

// -------------------- 頁面全域 --------------------
const doGetAllData = inject<(callback?: () => void) => void>("doGetAllData");
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");
const confirmMessageText = inject<Ref<string>>("confirmMessageText");
const onShowConfirmToDoModal = inject<
  (title: string, confirmAction: () => void) => void
>("onShowConfirmToDoModal");

const doPageGetAllData = async (callback?: () => void) => {
  doGetAllData!(() => {
    reloadPageData();
    callback?.();
  });
};

// -------------------- 頁面資料 --------------------
const today = new Date();
const startDate = ref<Date | undefined | null>(Utils.getStartDateOfMonth(today));
const endDate = ref<Date | undefined | null>(Utils.getEndDateOfMonth(today));
const currentStatisticSettingId = ref<string | null>(null);

// -------------------- 圖表切換設定 --------------------
const previousPeriod: () => void = () => {
  const period = currentStatisticSetting.getPrevPeriod(startDate.value);
  startDate.value = period.start;
  endDate.value = period.end;
};
const nextPeriod: () => void = () => {
  const period = currentStatisticSetting.getNextPeriod(endDate.value);
  startDate.value = period.start;
  endDate.value = period.end;
};

// -------------------- 總覽圖表 --------------------
// 篩選記帳紀錄
const filteredTxnHeaderList: ComputedRef<TxnHeader[]> = computed(() => {
  const txnHeaders = [...db.value.txnDao.getAll()];
  const statisticSetting: StatisticSetting =
    db.value.statisticSettingDao.getOrEmpty(currentStatisticSettingId.value);
  return statisticSetting.getFilteredTxnHeaders(
    txnHeaders,
    statisticSetting.searchText,
    startDate.value,
    endDate.value
  );
});
// 顯示記帳紀錄
const txnStatisticList: ComputedRef<TxnStatistic[]> = computed(() => {
  const statisticSetting: StatisticSetting =
    db.value.statisticSettingDao.getOrEmpty(currentStatisticSettingId.value);
  return statisticSetting.getTxnStatisticList(
    locale.value,
    db.value.userDao.userData.currency,
    db.value.cachedDao.cacheRateMap,
    filteredTxnHeaderList.value
  ); 
});
const updatePageStatisticSetting = () => {
  currentStatisticSettingId.value = currentStatisticSetting.id;
  startDate.value = currentStatisticSetting.getRealStartDate();
  endDate.value = currentStatisticSetting.getRealEndDate();
};

// -------------------- 收支圖表 --------------------
const groupedCategoryList: ComputedRef<Category[]> = computed(() => {
  return db.value.categoryDao.getGrouped()[categoryGroup.value];
});
const categoryAmountMap: ComputedRef<{ [id: string]: number }> = computed(() => {
  const map: { [id: string]: number } = {};
  db.value.categoryDao.getAll().forEach((category) => {
    const statisticList: TxnStatistic[] = category.getTxnStatisticList(
      locale.value,
      db.value.userDao.userData.currency,
      db.value.cachedDao.cacheRateMap,
      filteredTxnHeaderList.value
    );
    const amount = statisticList.reduce((sum, statistic) => {
      return sum + (category.group === "支出" 
                        ? statistic.expense 
                        : category.group === "收入" 
                            ? statistic.revenue  : 0);
    }, 0);
    map[category.id!] = amount;
  });
  return map;
});

// -------------------- Segemented Data --------------------
const subPage = ref(0);
const subPageSegmentedItems: ChoiceItem[] = [
  { value: 0, text: t("segmented_option.overview") },
  { value: 1, text: t("segmented_option.expense") },
  { value: 2, text: t("segmented_option.revenue") },
];
const categoryGroup = computed(() => {
  return subPage.value === 1 ? "支出" : subPage.value === 2 ? "收入" : "";
});

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openStartDatePickerModal = () => {
  const date = startDate.value ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      date.setFullYear(value.year, value.month, value.day);
      startDate.value = date;
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openEndDatePickerModal = () => {
  const date = endDate.value ?? new Date();
  datePickerData
    .withYear(date.getFullYear())
    .withMonth(date.getMonth())
    .withDay(date.getDate())
    .withSubmit((value: DatePickerData) => {
      date.setFullYear(value.year, value.month, value.day);
      endDate.value = date;
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};

// -------------------- Choose Data List --------------------
const statisticItems = ref<ChoiceItem[]>([]);
const refreshtStatisticItems = () => {
  statisticItems.value = db.value.statisticSettingDao
    .getAll()
    .map((statisticSetting) => ({
      value: statisticSetting.id,
      text: statisticSetting.name,
    }));
};

// -------------------- Choose Modal --------------------
const choiceModalData = reactive(new ModalData());
const showChooseModal = ref(false);
const closeChooseModal = () => {
  showChooseModal.value = false;
};

// -------------------- Open Choose Modal --------------------
const currentStatisticSetting = reactive<StatisticSetting>(
  new StatisticSetting()
);
const onChooseStatisticSetting: (item?: ChoiceItem | null) => void = (item) => {
  showLoadingModal!.value = true;
  currentStatisticSetting.cloneFrom(
    db.value.statisticSettingDao.getOrEmpty(item?.value)
  );
  updatePageStatisticSetting();
  showLoadingModal!.value = false;
  showChooseModal.value = false;
};
const openChooseStatisticSettingModal = () => {
  choiceModalData
    .withIcon(["fas", "chart-pie"])
    .withTitle(t("dialog_title.choose_statistic_setting"))
    .withItems(statisticItems.value)
    .withOnItemSelected(onChooseStatisticSetting)
    .withSearches("")
    .withShowSearch(true)
    .withOnNullItemSelected(() => {
      onChooseStatisticSetting(null);
      closeChooseModal();
    });
  showChooseModal.value = true;
};

// -------------------- 建立/編輯統計資料 --------------------
const showEditiableStatisticSettingModal = ref(false);
const openCreateStatisticSettingModal = () => {
  currentStatisticSetting.cloneFrom(new StatisticSetting());
  showEditiableStatisticSettingModal.value = true;
};
const openEditStatisticSettingModal = () => {
  currentStatisticSetting.cloneFrom(
    db.value.statisticSettingDao.getOrEmpty(currentStatisticSettingId.value)
  );
  showEditiableStatisticSettingModal.value = true;
};
const doSubmitStatisticSetting = async () => {
  // 檢查資料
  const message = currentStatisticSetting.validate(t);
  if (message) return (confirmMessageText!.value = message);
  // 建立/編輯統計資料
  showLoadingModal!.value = true;
  await useApiPost(StatisticSettingDao.API_UPSERT, {
    statisticSetting: currentStatisticSetting
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableStatisticSettingModal.value = false;
  doPageGetAllData();
};

// -------------------- 確認刪除帳戶視窗 --------------------
const doDeleteStatisticSetting = async () => {
  // 刪除帳戶
  showLoadingModal!.value = true;
  await useApiPost(StatisticSettingDao.API_DELETE, {
    statisticSetting: currentStatisticSetting
      .putUid(firebaseUser.value?.uid)
      .toJson(),
  });
  // 重新取得所有資料
  showLoadingModal!.value = false;
  showEditiableStatisticSettingModal.value = false;
  doPageGetAllData();
};
const onConfirmDeleteStatisticSetting: () => void = () => {
  onShowConfirmToDoModal?.(
    t("message.confirm_delete_statistic_setting"),
    doDeleteStatisticSetting
  );
};

// -------------------- 顯示類別紀錄視窗 --------------------
const currentCategory = reactive<Category>(new Category());
const showViewPanelCategoryTxnModal = ref(false);
const openViewCategoryTxnModal = (category: Category) => {
  currentCategory.cloneFrom(category);
  showViewPanelCategoryTxnModal.value = true;
};

// -------------------- 顯示記帳紀錄資訊視窗 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showViewPanelTxnEditableModal = ref(false);
const openViewPanelTxnEditableModal = (txn?: TxnHeader | null) => {
  if (!txn) return;
  currentTxn.cloneFrom(txn);
  showViewPanelTxnEditableModal.value = true;
};
const onTxnChange = async () => {
  doPageGetAllData(() => {
    const category: Category | undefined = db.value.categoryDao.get(currentCategory.id ?? '');
    if (category) {
      currentCategory.cloneFrom(category);
    }
  })
};

// -------------------- 初始化頁面資料 --------------------
const reloadPageData = () => {
  refreshtStatisticItems();
  onChooseStatisticSetting({
    text: currentStatisticSetting.name,
    value: currentStatisticSetting.id,
  });
};
reloadPageData();

// -------------------- Header List --------------------
const headerButtonList: ComputedRef<HeaderIcon[]> = computed(() => {
  const editableList = [
    {
      icon: ["fas", "edit"],
      onClick: openEditStatisticSettingModal,
    },
  ];
  const normalList = [
    {
      icon: ["fas", "plus"],
      onClick: openCreateStatisticSettingModal,
    },
    {
      icon: ["fas", "arrows-rotate"],
      onClick: () => doPageGetAllData(),
    },
  ];
  return [
    ...(!!currentStatisticSettingId.value ? editableList : []),
    ...normalList,
  ];
});

// -------------------- Text Formatter --------------------
const yyyyMMddTextFilter = (date: Date | undefined | null) => {
  return date ? Utils.yyyyMMddTextFilter(date) : t('title.filter.infinity')
};
</script>

<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 150px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 150px);
  }
}
</style>
