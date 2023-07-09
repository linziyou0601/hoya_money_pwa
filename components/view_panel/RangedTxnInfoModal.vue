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
          <div ref="carouselChartEl" class="row p-0 m-0 mb-3 chart-view">
            <!-- ---------- Chart ---------- -->
            <div class="col-12 p-0 m-0">
              <Swiper
                :slides-per-view="1"
                :space-between="20"
                :allow-touch-move="false"
                :modules="[Controller]"
                @swiper="(swiper) => (carouselChartController = swiper)"
                @slideChange="
                  (swiper) => (carouselChartIndex = swiper.realIndex)
                "
              >
                <SwiperSlide
                  v-for="(type, index) in ['balance', 'flow']"
                  :key="index"
                >
                  <ChartLineData
                    v-if="type === 'balance'"
                    :data="getChartDataByType(type)"
                    @touchend.stop="() => {}"
                  />
                  <ChartBarData
                    v-else-if="type === 'flow'"
                    :data="getChartDataByType(type)"
                    @touchend.stop="() => {}"
                  />
                </SwiperSlide>
              </Swiper>
            </div>

            <!-- ---------- Text ---------- -->
            <div class="row p-0 mx-0 mt-1 justify-content-center">
              <IndicatorText
                v-if="carouselChartIndex === 0"
                :text="`${t('title.chart.balance')} ${totalBalance}`"
                :text-style="`text-content fs-h7`"
                :indicator-style="`bg-amount-blue`"
              />
              <IndicatorText
                v-if="carouselChartIndex === 1"
                :text="`${t('title.chart.revenue')} ${totalRevenue}`"
                :text-style="`text-content fs-h7`"
                :indicator-style="`bg-amount-green`"
              />
              <IndicatorText
                v-if="carouselChartIndex === 1"
                :text="`${t('title.chart.expense')} ${totalExpense}`"
                :text-style="`text-content fs-h7`"
                :indicator-style="`bg-amount-red`"
              />
            </div>

            <!-- ---------- Indicator ---------- -->
            <div class="row flex-nowrap p-0 mx-0 my-1 justify-content-center">
              <div
                v-for="(_, index) in ['balance', 'flow']"
                :key="index"
                class="col-auto text-center p-0 my-0"
              >
                <div
                  class="carousel-project-indicator"
                  :class="{ active: index === carouselChartIndex }"
                />
              </div>
            </div>
          </div>

          <!-- Modal body -->
          <div class="row p-0 m-0 list-view">
            <!-- TxnDetails -->
            <div v-if="txnDetailBalanceList.length > 0" class="col-12 p-0 m-0">
              <div
                v-for="(element, index) in txnDetailBalanceList"
                :key="index"
                class="col-12 p-0 m-0"
              >
                <!-- 日期與金額 -->
                <div class="row mx-3 mb-1">
                  <div class="col-8 p-0">
                    <SlidableFontRow
                      :text-style="`text-content fs-h6 fw-500`"
                      :content="element.dateText"
                    />
                  </div>
                  <div class="col-4 p-0">
                    <SlidableFontRow
                      :text-style="`text-end text-content fs-h6 fw-500`"
                      :content="`${
                        element.currencySymbol
                      } ${Utils.thousandTextFilter(element.balance)}`"
                    />
                  </div>
                </div>
                <!-- 記帳紀錄 -->
                <div class="row mx-0">
                  <div class="col-12 p-0 m-0">
                    <CardTxn
                      :txn-info-interface="element.txnDetail"
                      class="mb-2 cursor-pointer frosted-glass alpha-50"
                      @click="
                        () =>
                          openViewPanelTxnEditableModal(
                            element.txnDetail.txnHeader
                          )
                      "
                    />
                  </div>
                </div>
              </div>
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
import { Controller } from "swiper";
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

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
const datePickerData: DatePickerData = reactive(new DatePickerData(1970, 0, 1));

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

// -------------------- Carousel Chart --------------------
const carouselChartIndex = ref(0);
const carouselChartEl = ref();
const carouselChartController = ref();

// -------------------- Swipe Carousel Project --------------------
const swipeEventStart = ref(false);
const onSwipeProject = (e: any, direction: UseSwipeDirection) => {
  if (swipeEventStart.value) return;
  swipeEventStart.value = true;
  if (direction === "left") {
    carouselChartController.value.slideNext();
  } else if (direction === "right") {
    carouselChartController.value.slidePrev();
  }
  setTimeout(() => {
    swipeEventStart.value = false;
  }, 200);
};
usePointerSwipe(carouselChartEl, {
  onSwipeEnd: onSwipeProject,
});
useSwipe(carouselChartEl, {
  onSwipeEnd: onSwipeProject,
});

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
const txnDetailBalanceLineChartData: ComputedRef<ChartDataInterface> = computed(
  () => {
    return props.rangedTxnInfoInterface.getTxnDetailBalanceChartData(
      locale.value,
      startDate.value,
      endDate.value
    );
  }
);

// 收支總計
const totalBalance: ComputedRef<string> = computed(() => {
  return Utils.thousandTextFilter(txnDetailBalanceList.value[0]?.balance ?? 0)
});
const totalExpense: ComputedRef<string> = computed(() => {
  return Utils.thousandTextFilter(txnDetailBalanceList.value.reduce((acc, cur) => {
    return acc + cur.expense;
  }, 0));
});
const totalRevenue: ComputedRef<string> = computed(() => {
  return Utils.thousandTextFilter(txnDetailBalanceList.value.reduce((acc, cur) => {
    return acc + cur.revenue;
  }, 0));
});

// 取得圖表資料
const getChartDataByType: (type: string) => any = (type: string) => {
  if (type === "balance") {
    return {
      labels: txnDetailBalanceLineChartData.value.labels,
      values: txnDetailBalanceLineChartData.value.datas.balance,
      color: "--amount-blue",
    };
  } else if (type === "flow") {
    return {
      labels: txnDetailBalanceLineChartData.value.labels,
      bars: [
        {
          values: txnDetailBalanceLineChartData.value.datas.expense,
          color: "--amount-red",
        },
        {
          values: txnDetailBalanceLineChartData.value.datas.revenue,
          color: "--amount-green",
        },
      ],
    };
  }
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
  max-height: calc(100dvh - 330px);
  overflow-y: auto;
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .chart-view {
      padding: 0.5rem 1rem 0.5rem 1rem !important;
      border-radius: 1rem;
      background-color: map-get($colors, bg-tertiary) !important;

      .circle {
        width: 10px;
        height: 10px;
        margin: 0 5px;
        border-radius: 50%;
        background-color: map-get($colors, fg-primary) !important;
      }

      .carousel-project-indicator {
        width: 5px;
        height: 5px;
        margin: 0 2px;
        border-radius: 0.25rem;
        background-color: rgba(map-get($colors, fg-gray), 40%) !important;

        &.active {
          background-color: map-get($colors, fg-gray) !important;
        }
      }
    }
  }
}
</style>
  