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
              <div
                class="d-inline fs-h4 ms-3 me-2 cursor-pointer"
                @click="onClose"
              >
                <client-only>
                  <font-awesome-icon :icon="['fas', 'arrow-left']" />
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
              <div
                v-if="onEdit"
                class="d-inline fs-h4 ms-2 me-3 cursor-pointer"
                @click="onEdit"
              >
                <client-only>
                  <font-awesome-icon :icon="['fas', 'pen-to-square']" />
                </client-only>
              </div>
            </div>
          </div>

          <!-- 日期時間選擇 -->
          <div class="row justify-content-center align-items-center mx-0 mb-1">
            <div
              class="col-auto text-start cursor-pointer"
              @click="previousPeriod"
            >
              <client-only>
                <font-awesome-icon :icon="['fas', 'chevron-left']" />
              </client-only>
            </div>
            <div
              class="col fs-h5 fw-700 text-content text-center cursor-pointer"
            >
              <div @click="openStartDatePickerModal">
                {{ Utils.yyyyMMddTextFilter(startDate) }}
              </div>
            </div>
            <div class="col-auto p-0 m-0 cursor-pointer">
              <client-only>
                <font-awesome-icon :icon="['fas', 'minus']" />
              </client-only>
            </div>
            <div
              class="col fs-h5 fw-700 text-content text-center cursor-pointer"
            >
              <div @click="openEndDatePickerModal">
                {{ Utils.yyyyMMddTextFilter(endDate) }}
              </div>
            </div>
            <div class="col-auto cursor-pointer" @click="nextPeriod">
              <client-only>
                <font-awesome-icon :icon="['fas', 'chevron-right']" />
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
            <div v-if="txnStatisticList.length > 0" class="col-12 p-0 m-0">
              <TxnStatisticList
                :txn-statistic-list="txnStatisticList"
                :show-balance="true"
                :on-txn-info-click="(txnInfo) => openViewPanelTxnEditableModal(txnInfo.getTxnHeader())"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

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

import ChartDataInterface from "~/models/chart_data_interface";
import RangedTxnInfoInterface from "~/models/db/ranged_txn_info_interface";
import TxnStatistic from "~/models/db/txn_statistic";
import TxnHeader from "~/models/db/eo/txn_header";
import DatePickerData from "~/models/date_picker_data";

const props = withDefaults(
  defineProps<{
    rangedTxnInfoInterface: RangedTxnInfoInterface;
    onEdit?: () => void;
    onTxnChange?: (txnHeader?: TxnHeader) => void;
    onClose: () => void;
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
const txnStatisticList: ComputedRef<TxnStatistic[]> = computed(() => {
  return props.rangedTxnInfoInterface.getTxnStatisticList(
    locale.value,
    startDate.value,
    endDate.value
  );
});

// 顯示記帳紀錄餘額圖表
const balanceFlowChartData: ComputedRef<ChartDataInterface> = computed(() => {
  return props.rangedTxnInfoInterface.getTxnStatisticChartData(
    locale.value,
    startDate.value,
    endDate.value
  );
});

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
  max-height: calc(100dvh - 380px);
  overflow-y: auto;

  @media screen and (max-width: 768px) {
    max-height: calc(100dvh - 330px);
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
