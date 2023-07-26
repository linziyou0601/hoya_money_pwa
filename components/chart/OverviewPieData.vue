<template>
  <div class="col-12 m-0 p-0">
    <div ref="chartContainerEl" class="chart-container">
        <PieChart
          class="chart-container-body"
          :style="`height : ${chartHeight}px;`"
          :chart-data="pieLineChartData"
          :options="chartOptions"
        />
    </div>

    <div class="net-amount-container">
      <div class="sep"><hr /></div>
      <div
        class="net-amount text-content text-center"
      >
        {{ totalNetAmountText }}
      </div>
      <div class="sep"><hr /></div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import Utils from "~/models/utils";

import { PieChart } from "vue-chart-3";
import { Chart, registerables } from "chart.js";
import ChartDataLabels from 'chartjs-plugin-datalabels';
Chart.register(...registerables);
Chart.register(ChartDataLabels);

import { useI18n } from "vue-i18n";
const { t } = useI18n();
const { useDb } = useStates();
const db = useDb();

import Category from "~/models/db/eo/category";

const props = withDefaults(
  defineProps<{
    categoryGroup: string;
    categoryAmountMap: { [id: string]: number };
    height?: number;
  }>(),
  {}
);

const groupedCategoryList: ComputedRef<Category[]> = computed(() => {
  return db.value.categoryDao.getGrouped()[props.categoryGroup];
});

// -------------------- 圖表資料 --------------------
const dataLabelList = computed(() => {
  return groupedCategoryList.value.map(category => {
    return category.name;
  });
});
const dataValueList = computed(() => {
  return groupedCategoryList.value.map(category => {
    return props.categoryAmountMap[category.id ?? ''] ?? 0;
  });
});
const dataBorderColorList = computed(() => {
  return groupedCategoryList.value.map(category => {
    return Utils.darkenColor(category.iconColor, 50);
  });
});
const dataFillColorList = computed(() => {
  return groupedCategoryList.value.map(category => {
    return category.iconColor;
  });
});
const totalAmount = computed(() => {
  return dataValueList.value.reduce((prev, curr) => prev + curr, 0);
});
const totalNetAmountText: ComputedRef<string> = computed(() => {
  return `${t("title.statistic.total")} ${Utils.thousandTextFilter(totalAmount.value)}`;
});
const pieLineChartData = computed(() => {
  return {
    labels: dataLabelList.value,
    datasets: [
      {
        data: dataValueList.value,
        fill: false,
        borderColor: dataBorderColorList.value,
        backgroundColor: dataFillColorList.value,
        borderWidth: 2,
        hoverOffset: 4,
      },
    ],
    plugins: [ChartDataLabels],
  };
});

// -------------------- 圖表設定 --------------------
const chartOptions = computed(() => {
  return {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: cssvar('--fg-content'),
          font: {
            family: `SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont,
                    "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans",
                    "Helvetica Neue", sans-serif`,
          },
          generateLabels: (chart: any) => {
            return dataLabelList.value.map((data, i) => {
              const text = chart.data.datasets[0].data[i];
              const percentage = totalAmount.value ? (text / totalAmount.value) : 0;
              const percentageText = Utils.percentageTextFilter(percentage);
              return {
                text: `${data} ${percentageText}%`,
                fillStyle: dataFillColorList.value[i],
                index: i,
                hidden: !chart.getDataVisibility(i),
              }
            })
          }
        },
      },
      datalabels: {
        display: false,
        // color: cssvar('--fg-content'),
        // formatter: (value: number, ctx: any) => {
        //   const label = ctx.chart.data.labels[ctx.dataIndex];
        //   return `${label}`;
        // },
      },
    },
  };
});

// -------------------- 圖表高度 --------------------
const chartHeight = computed(() => {
  if (props.height) {
    return props.height;
  } else {
    return 200 + 20 * Math.ceil(groupedCategoryList.value.length / 2);
  }
});

const cssvar: (name: string) => string = (name) => {
  return getComputedStyle(document.body).getPropertyValue(name);
};
</script>

<style lang="scss" scoped>
@each $mode, $colors in $color-theme {
  .#{$mode}-mode {
    .chart-container {
      width: 100%;
      max-width: 100%;
      overflow: auto;

      .chart-container-body {
        max-width: unset !important;
      }
    }

    .net-amount-container {
      display: flex;
      align-items: center;

      .sep {
        flex: auto;
        margin: 0 0.5rem;
        color: rgba(map-get($colors, fg-secondary), 50%) !important;
      }

      .net-amount {
        padding: 0 1rem;
        font-size: 0.85rem;
        font-weight: 500;
      }
    }
  }
}
</style>
