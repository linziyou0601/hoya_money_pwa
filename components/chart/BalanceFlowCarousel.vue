<template>
    <div ref="carouselChartEl" class="row p-0 m-0">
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
                  :each-width="eachWidth"
                  @touchend.stop="() => {}"
                />
                <ChartBarData
                  v-else-if="type === 'flow'"
                  :data="getChartDataByType(type)"
                  :each-width="eachWidth"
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
                class="carousel-indicator"
                :class="{ active: index === carouselChartIndex }"
            />
            </div>
        </div>
    </div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";
import { Controller } from "swiper";
import { usePointerSwipe, useSwipe } from "@vueuse/core";
import type { UseSwipeDirection } from "@vueuse/core";

import { useI18n } from "vue-i18n";
const { t } = useI18n();

import ChartDataInterface from "~/models/chart_data_interface";

const props = withDefaults(
  defineProps<{
    balanceFlowChartData: ChartDataInterface;
    eachWidth?: number;
  }>(),
  {}
);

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
// 收支總計
const totalBalance: ComputedRef<string> = computed(() => {
  const length = props.balanceFlowChartData.datas.balance.length;
  if (length === 0) return Utils.metricPrefixFilter(0);
  return Utils.thousandTextFilter(props.balanceFlowChartData.datas.balance[length - 1] ?? 0);
});
const totalExpense: ComputedRef<string> = computed(() => {
  return Utils.thousandTextFilter(props.balanceFlowChartData.datas.expense.reduce((acc, cur) => {
    return acc + cur;
  }, 0));
});
const totalRevenue: ComputedRef<string> = computed(() => {
  return Utils.thousandTextFilter(props.balanceFlowChartData.datas.revenue.reduce((acc, cur) => {
    return acc + cur;
  }, 0));
});

// 取得圖表資料
const getChartDataByType: (type: string) => any = (type: string) => {
  if (type === "balance") {
    return {
      labels: props.balanceFlowChartData.labels,
      values: props.balanceFlowChartData.datas.balance,
      color: "--amount-blue",
    };
  } else if (type === "flow") {
    return {
      labels: props.balanceFlowChartData.labels,
      bars: [
        {
          values: props.balanceFlowChartData.datas.expense,
          color: "--amount-red",
        },
        {
          values: props.balanceFlowChartData.datas.revenue,
          color: "--amount-green",
        },
      ],
    };
  }
};
</script>
    
<style lang="scss" scoped>
.list-view {
  max-height: calc(100dvh - 330px);
  overflow-y: auto;
}

@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .carousel-indicator {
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
</style>
