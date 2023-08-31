<template>
  <div
    class="modal fade show"
    style="display: block"
    tabindex="-1"
    role="dialog"
  >
    <div class="modal-dialog modal-dialog-centered modal-fullscreen-sm-down">
      <div class="modal-content bg-primary frosted-glass alpha-75">
        <div class="modal-body">
          <!-- Modal Header -->
          <div class="row justify-content-center align-items-center mb-3">
            <!-- left toolbar -->
            <div class="col-auto p-0 m-0 text-start">
              <div class="d-inline fs-h4 ms-3 me-2 cursor-pointer" @click="onClose">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'arrow-left']" />
                </client-only>
              </div>
            </div>

            <!-- center title -->
            <div class="col p-0 mx-3 my-0">
              <!--search input-->
              <input
                type="text"
                class="search-input"
                :placeholder="t('title.search')"
                v-model="searchText"
              />
            </div>

            <!-- right toolbar -->
            <div class="col-auto p-0 m-0 text-end">
              <div class="d-inline fs-h4 ms-2 me-3 cursor-pointer" @click="openTxnFilterCriterionModal">
                <client-only>
                  <font-awesome-icon :icon="['fas', 'sliders']" />
                </client-only>
              </div>
            </div>
          </div>

          <!-- Modal body -->
          <div class="row p-0 m-0 list-view">
            <!-- TxnDetails -->
            <div class="col-12 p-0 m-0">
              <TxnStatisticList
                :txn-statistic-list="txnStatisticList"
                :on-txn-info-click="(txnInfo) => openViewPanelTxnEditableModal(txnInfo.getTxnHeader())"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ------------------------------ Modal Area ------------------------------ -->
    <!-- ModelModal - TxnFilterCriterion -->
    <ChoiceTxnFilterCriterionModal
      v-if="showTxnFilterCriterionModal"
      :txn-filter-criterion="currentTxnFilterCriterion"
      :on-submit="onSubmitTxnFilterCriterion"
      :on-close="() => (showTxnFilterCriterionModal = false)"
    />
    
    <!-- ViewPanelTxnEditableModal -->
    <ViewPanelTxnEditableModal
      v-if="showViewPanelTxnEditableModal"
      :txn-header="currentTxn"
      :on-close="() => (showViewPanelTxnEditableModal = false)"
      :on-txn-change="!!currentTxn.id ? onTxnChange : undefined"
    />
  </div>
  <div class="modal-backdrop fade show"></div>
</template>
    
<script lang="ts" setup>
import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import TxnFilterCriterion from "~/models/db/txn_filter_criterion";
import TxnStatistic from "~/models/db/txn_statistic";
import TxnHeader from "~/models/db/eo/txn_header";

const props = withDefaults(
  defineProps<{
    txnFilterCriterion?: TxnFilterCriterion;
    onTxnChange?: (txnHeader?: TxnHeader) => void;
    onClose: () => void;
  }>(),
  {}
);

// -------------------- 頁面資料 --------------------
const searchText = ref("");
const currentTxnFilterCriterion = reactive<TxnFilterCriterion>(
  props.txnFilterCriterion ?? new TxnFilterCriterion()
);
// 篩選記帳紀錄
const filteredTxnHeaderList: ComputedRef<TxnHeader[]> = computed(() => {
  const txnHeaders = [...db.value.txnDao.getAll()];
  return currentTxnFilterCriterion.getFilteredTxnHeaders(
    txnHeaders,
    searchText.value,
  );
});
// 顯示記帳紀錄
const txnStatisticList: ComputedRef<TxnStatistic[]> = computed(() => {
  return currentTxnFilterCriterion.getTxnStatisticList(
    locale.value,
    db.value.userDao.userData.currency,
    db.value.cachedDao.cacheRateMap,
    filteredTxnHeaderList.value
  )
});

// -------------------- 顯示條件編輯視窗 --------------------
const showTxnFilterCriterionModal = ref(false);
const openTxnFilterCriterionModal = () => {
  showTxnFilterCriterionModal.value = true;
};
const onSubmitTxnFilterCriterion = (target: TxnFilterCriterion) => {
  Object.assign(currentTxnFilterCriterion, target);
  showTxnFilterCriterionModal.value = false;
};

// -------------------- 顯示記帳紀錄資訊視窗 --------------------
const currentTxn = reactive<TxnHeader>(new TxnHeader());
const showViewPanelTxnEditableModal = ref(false);
const openViewPanelTxnEditableModal = (txn?: TxnHeader | null) => {
  if (!txn) return;
  currentTxn.cloneFrom(txn);
  showViewPanelTxnEditableModal.value = true;
};
</script>
    
<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 150px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 100px);
  }
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .chart-view {
      padding: 0.5rem 1rem 0.5rem 1rem !important;
      border-radius: 1rem;
      background-color: map-get($colors, bg-tertiary) !important;
    }
  }
}
</style>
