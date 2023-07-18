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
                v-model="currentTxnFilterCriterion.searchKeyword"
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
              <DynamicScroller
                :items="byDateTxnHeaders"
                :min-item-size="54"
                page-mode
                class="scroller"
              >
                <template v-slot="{ item, index, active }">
                  <DynamicScrollerItem
                    :item="item"
                    :active="active"
                    :data-index="index"
                  >
                    
                    <!-- 日期與金額 -->
                    <div class="row mx-3 mb-1">
                      <div class="col-8 p-0">
                        <SlidableFontRow
                          :text-style="`text-content fs-h6 fw-500`"
                          :content="item.dateText"
                        />
                      </div>
                    </div>

                    <!-- 記帳紀錄 -->
                    <div class="row mx-0">
                      <div class="col-12 p-0 m-0">
                        <CardTxn
                          :txn-info-interface="item.txnHeader"
                          class="mb-2 cursor-pointer frosted-glass alpha-50"
                          @click="() => openViewPanelTxnEditableModal(item.txnHeader)"
                        />
                      </div>
                    </div>
                  </DynamicScrollerItem>
                </template>
              </DynamicScroller>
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
import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from "vue-virtual-scroller";
import "vue-virtual-scroller/dist/vue-virtual-scroller.css";

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import TxnFilterCriterion from "~/models/txn_filter_criterion";
import TxnHeader from "~/models/db/txn_header";

const props = withDefaults(
  defineProps<{
    txnFilterCriterion?: TxnFilterCriterion;
    onTxnChange?: () => void;
    onClose: () => void;
  }>(),
  {}
);

// -------------------- 頁面資料 --------------------
const currentTxnFilterCriterion = reactive<TxnFilterCriterion>(
  props.txnFilterCriterion ?? new TxnFilterCriterion()
);
const byDateTxnHeaders = computed<{ 
  id: string
  dateText: string | undefined; 
  txnHeader: TxnHeader 
}[]>(() => {
  // 觸發關鍵字更新
  const _ = currentTxnFilterCriterion.searchKeyword;
  
  // 排序
  const txnHeaders = [...db.value.txnDao.getAll()];
  txnHeaders.sort((b, a) => a.datetime.getTime() - b.datetime.getTime());
  // 篩選、計算回傳值
  let prevDateText = '';
  return currentTxnFilterCriterion.filterTxnHeaders(txnHeaders).map((txnHeader) => {
    const dateText = Utils.yyyyMMddEEEETextFilter(locale.value, txnHeader.datetime);
    const resultDateText = prevDateText === dateText ? undefined : dateText;
    prevDateText = dateText;
    return {
      id: txnHeader.id!,
      dateText: resultDateText,
      txnHeader,
    };
  });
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
