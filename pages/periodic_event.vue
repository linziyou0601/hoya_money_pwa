<template>
  <div class="container-fluid d-flex flex-column p-0 h-100">
    <!-- Header -->
    <div class="row m-0">
      <AppHeader
        class="d-block d-md-none"
        :on-back-click="() => navigateTo('/setting')"
        :header-icons="headerButtonList"
      />
      <AppHeader class="d-none d-md-block" :header-icons="headerButtonList" />
    </div>

    <!-- Content -->
    <div class="row flex-grow-1 m-0 px-2 py-3">
      <div class="col-12 p-0 m-0">
        <!-- Segemented - CategoryGroup -->
        <SlidingSegmentedRow
          class="mb-3 mx-1"
          :current-value="periodicGroup"
          :children="periodicGroupItems"
          :on-value-changed="(val) => (periodicGroup = val ?? periodicGroup)"
        />

        <!-- View - CategoryGroupList -->
        <div class="row mx-0 px-1 list-view">
          <div class="col-12 p-0 m-0">
            <div class="row mx-0 g-1 g-md-2">
              <div
                v-for="(periodic, index) in appDataBundle.getGroupedPeriodics()[
                  periodicGroup
                ]"
                :key="index"
                class="col-12 col-md-6"
              >
                <CardPeriodic
                  class="mb-2 cursor-pointer"
                  :periodic="periodic"
                  @click="() => openViewPeriodicHisModal(periodic)"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ViewPanelPeriodicHisModal -->
    <ViewPanelPeriodicHisModal
      v-if="showViewPanelPeriodicHisModal"
      :periodic="currentPeriodic"
      :on-close="() => (showViewPanelPeriodicHisModal = false)"
      :on-txn-header-click="openViewPanelTxnEditableModal"
      :on-periodic-click="openViewPeriodicModal"
    />

    <!-- ViewPanelPeriodicModal -->
    <ViewPanelPeriodicModal
      v-if="showViewPanelPeriodicModal"
      :periodic="currentPeriodic"
      :on-close="() => (showViewPanelPeriodicModal = false)"
    />

    <!-- ViewPanelTxnEditableModal -->
    <ViewPanelTxnEditableModal
      v-if="showViewPanelTxnEditableModal"
      :txn-header="currentTxn"
      :on-close="() => (showViewPanelTxnEditableModal = false)"
    />
  </div>
</template>

<script lang="ts" setup>
definePageMeta({
  middleware: ["auth"],
});

import JsonDataBundle from "~/models/json_data_bundle";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useApiPost, useExRate } = useApi();
const { useAppDataBundle } = useStates();
const appDataBundle = useAppDataBundle();

import AppDataBundle from "~/models/db/app_data_bundle";
import HeaderIcon from "~/models/header_icon";
import TxnHeader from "~/models/db/txn_header";
import Periodic from "~/models/db/periodic";
import GroupItem from "~/models/group_item";

// -------------------- 頁面全域 --------------------
const showLoadingModal = inject<Ref<boolean>>("showLoadingModal");

const doGetAllData = async () => {
  showLoadingModal!.value = true;
  await appDataBundle.value.getAllDataFromDb(
    useApiPost(AppDataBundle.API_GET_ALL_DATA, {}),
    useExRate(),
    t
  );
  showLoadingModal!.value = false;
};

// -------------------- Segmented Data List --------------------
const periodicGroup: Ref<string> = ref("進行中");
const periodicGroupItems: ComputedRef<GroupItem[]> = computed(() =>
  Object.values(JsonDataBundle.periodicGroupItemMap).map((item) =>
    item.withLocale(locale.value)
  )
);

// -------------------- 顯示週期事件歷史紀錄視窗 --------------------
const currentPeriodic = reactive<Periodic>(new Periodic());
const showViewPanelPeriodicHisModal = ref(false);
const openViewPeriodicHisModal = (periodic: Periodic) => {
  currentPeriodic.cloneFrom(periodic);
  showViewPanelPeriodicHisModal.value = true;
};

// -------------------- 顯示週期事件明細資訊視窗 --------------------
const showViewPanelPeriodicModal = ref(false);
const openViewPeriodicModal = () => {
  showViewPanelPeriodicModal.value = true;
};

// -------------------- 顯示記帳紀錄資訊視窗 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showViewPanelTxnEditableModal = ref(false);
const openViewPanelTxnEditableModal = (txn: TxnHeader) => {
  currentTxn.cloneFrom(txn);
  showViewPanelTxnEditableModal.value = true;
};

// -------------------- Header List --------------------
const headerButtonList: HeaderIcon[] = [
  {
    icon: ["fas", "arrows-rotate"],
    onClick: doGetAllData,
  },
];
</script>

<style lang="scss" scoped>
.list-view {
  height: calc(100dvh - 150px);
  overflow-y: auto;
}
</style>
