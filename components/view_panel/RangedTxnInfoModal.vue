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
            <div class="col p-0 m-0 text-start">
              <div class="d-inline fs-h4 ms-3 me-2">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'arrow-left']"
                    @click="onCloseModal"
                  />
                </client-only>
              </div>
            </div>

            <!-- center title -->
            <div class="col-auto p-0 m-0">
              <h5 class="modal-title text-content text-center fw-700 fs-h4">
                {{ rangedTxnInfoInterface.getName() }}
              </h5>
            </div>

            <!-- right toolbar -->
            <div class="col p-0 m-0 text-end">
              <div v-if="onEdit" class="d-inline fs-h4 ms-2 me-3">
                <client-only>
                  <font-awesome-icon
                    class="mx-auto cursor-pointer"
                    :icon="['fas', 'pen-to-square']"
                    @click="onEdit"
                  />
                </client-only>
              </div>
            </div>
          </div>

          <!-- 日期時間選擇 -->
          <div class="row justify-content-center align-items-center mx-0 mb-1">
            <div class="col-auto text-start">
              <client-only>
                <font-awesome-icon
                  class="mx-auto cursor-pointer"
                  :icon="['fas', 'chevron-left']"
                  @click="previousPeriod"
                />
              </client-only>
            </div>
            <div
              class="col fs-h5 fw-700 text-content text-center cursor-pointer"
            >
              <div @click="openStartDatePickerModal">
                {{ Utils.yyyyMMddTextFilter(startDate) }}
              </div>
            </div>
            <div class="col-auto p-0 m-0">
              <client-only>
                <font-awesome-icon
                  class="p-0 m-0 cursor-pointer"
                  :icon="['fas', 'minus']"
                />
              </client-only>
            </div>
            <div
              class="col fs-h5 fw-700 text-content text-center cursor-pointer"
            >
              <div @click="openEndDatePickerModal">
                {{ Utils.yyyyMMddTextFilter(endDate) }}
              </div>
            </div>
            <div class="col-auto">
              <client-only>
                <font-awesome-icon
                  class="mx-auto cursor-pointer"
                  :icon="['fas', 'chevron-right']"
                  @click="nextPeriod"
                />
              </client-only>
            </div>
          </div>

          <!-- 圖表區 -->
          <ChartBalanceFlowCarousel
            class="chart-view mb-3"
            :balance-flow-chart-data="balanceFlowChartData"
          />

          <!-- Modal body -->
          <div class="row p-0 m-0 list-view">
            <!-- TxnDetails -->
            <div v-if="txnDetailBalanceList.length > 0" class="col-12 p-0 m-0">
              <DynamicScroller
                :items="txnDetailBalanceList"
                :min-item-size="54"
                class="scroller"
              >
                <template v-slot="{ item, index, active }">
                  <DynamicScrollerItem
                    :item="item"
                    :active="active"
                    :size-dependencies="[item.txnDetail.id]"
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
                      <div class="col-4 p-0">
                        <SlidableFontRow
                          :text-style="`text-end text-content fs-h6 fw-500`"
                          :content="`${
                            item.currencySymbol
                          } ${Utils.thousandTextFilter(item.balance)}`"
                        />
                      </div>
                    </div>
                    <!-- 記帳紀錄 -->
                    <div class="row mx-0">
                      <div class="col-12 p-0 m-0">
                        <CardTxn
                          :txn-info-interface="item.txnDetail"
                          class="mb-2 cursor-pointer frosted-glass alpha-50"
                          @click="
                            () =>
                              openViewPanelTxnEditableModal(
                                item.txnDetail.txnHeader
                              )
                          "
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
  </div>
  <div class="modal-backdrop fade show"></div>

  <!-- ------------------------------ Modal Area ------------------------------ -->
  <!-- PickerModal - DatePicker-->
  <PickerDateModal
    v-if="showDatePickerModal"
    :data="datePickerData"
    :cancel="() => (showDatePickerModal = false)"
  />

  <!-- ViewPanelTxnEditableModal -->
  <ViewPanelTxnEditableModal
    v-if="showViewPanelTxnEditableModal"
    :txn-header="currentTxn"
    :on-close="() => (showViewPanelTxnEditableModal = false)"
    :on-after-change="!!currentTxn.id ? onTxnChange : undefined"
  />
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { DynamicScroller, DynamicScrollerItem } from 'vue-virtual-scroller'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'

import { useI18n } from "vue-i18n";
const { locale, t } = useI18n();

import ChartDataInterface from "~/models/chart_data_interface";
import RangedTxnInfoInterface from "~/models/db/ranged_txn_info_interface";
import TxnDetailBalance from "~/models/db/txn_detail_balance";
import TxnHeader from "~/models/db/txn_header";
import DatePickerData from "~/models/date_picker_data";

const props = withDefaults(
  defineProps<{
    rangedTxnInfoInterface: RangedTxnInfoInterface;
    onEdit?: () => void;
    onTxnChange?: () => void;
    onCloseModal: () => void;
  }>(),
  {}
);

// -------------------- Function --------------------
const initPeriod = props.rangedTxnInfoInterface.getPeriod();
const startDate = ref(initPeriod.start);
const endDate = ref(initPeriod.end);
const previousPeriod: () => void = () => {
  const period = props.rangedTxnInfoInterface.getPrevPeriod(startDate.value);
  startDate.value = period.start;
  endDate.value = period.end;
};
const nextPeriod: () => void = () => {
  const period = props.rangedTxnInfoInterface.getNextPeriod(endDate.value);
  startDate.value = period.start;
  endDate.value = period.end;
};

// -------------------- Picker Modal --------------------
const showDatePickerModal = ref(false);
const datePickerData = reactive<DatePickerData>(new DatePickerData(1970, 0, 1));

// -------------------- Open Picker Modal --------------------
const openStartDatePickerModal = () => {
  datePickerData
    .withYear(startDate.value.getFullYear())
    .withMonth(startDate.value.getMonth())
    .withDay(startDate.value.getDate())
    .withSubmit((value: DatePickerData) => {
      const date = new Date(startDate.value);
      date.setFullYear(value.year, value.month, value.day);
      startDate.value = date;
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};
const openEndDatePickerModal = () => {
  datePickerData
    .withYear(endDate.value.getFullYear())
    .withMonth(endDate.value.getMonth())
    .withDay(endDate.value.getDate())
    .withSubmit((value: DatePickerData) => {
      const date = new Date(endDate.value);
      date.setFullYear(value.year, value.month, value.day);
      endDate.value = date;
      showDatePickerModal.value = false;
    });
  showDatePickerModal.value = true;
};

// -------------------- 餘額圖表 --------------------
// 顯示記帳紀錄
const txnDetailBalanceList: ComputedRef<TxnDetailBalance[]> = computed(() => {
  return props.rangedTxnInfoInterface.getTxnDetailBalanceList(
    locale.value,
    startDate.value,
    endDate.value
  );
});

// 顯示記帳紀錄餘額圖表
const balanceFlowChartData: ComputedRef<ChartDataInterface> = computed(
  () => {
    return props.rangedTxnInfoInterface.getTxnDetailBalanceChartData(
      locale.value,
      startDate.value,
      endDate.value
    );
  }
);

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
  max-height: calc(100dvh - 330px);
  overflow-y: auto;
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
