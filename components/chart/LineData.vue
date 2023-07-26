<template>
    <div ref="chartContainerEl" class="chart-container">
        <LineChart
          class="chart-container-body"
          :style="`width: ${chartWidth}px; height : ${height ?? 140}px;`"
          :chart-data="blanceLineChartData"
          :options="chartOptions"
        />
    </div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { LineChart } from "vue-chart-3";
import { Chart, registerables } from "chart.js";
import ChartDataLabels from 'chartjs-plugin-datalabels';
Chart.register(...registerables);
Chart.register(ChartDataLabels);

const props = withDefaults(
  defineProps<{
    data: {
      labels: string[];
      values: number[];
      color: string;
    };
    height?: number;
    eachWidth?: number;
  }>(),
  {}
);

// -------------------- 圖表資料 --------------------
const blanceLineChartData = computed(() => {
  return {
    labels: props.data.labels,
    datasets: [
      {
        data: props.data.values,
        fill: false,
        borderColor: cssvar(props.data.color),
        backgroundColor: cssvar(props.data.color),
        borderWidth: 3,
        pointRadius: 3,
      },
    ],
  };
});

// -------------------- 圖表設定 --------------------
const chartOptions = computed(() => {
  const max: number = Math.max.apply(null, props.data.values);
  const min: number = Math.min.apply(null, props.data.values);
  const maxBase: number = Utils.getChartNumBase(max);
  const minBase: number = Utils.getChartNumBase(min);
  const maxY: number = Math.ceil(max / maxBase) * maxBase;
  const minY: number = Math.floor(min / minBase) * minBase;

  return {
    maintainAspectRatio: false,
    scales: {
      x: {
        grid: {
          color: cssvar('--transp-gray'),
        },
      },
      y: {
        beginAtZero: true,
        max: (maxY === minY) ? undefined : maxY,
        min: (maxY === minY) ? undefined : minY,
        grid: {
          color: cssvar('--transp-gray'),
        },
      }
    },
    plugins: {
      legend: {
        display: false,
      },
      datalabels: {
        display: false,
      },
    },
  };
});

// -------------------- 圖表寬度 --------------------
const chartContainerEl = ref();
const fullWidth: Ref<number> = ref(window.innerWidth);
const chartWidth = computed(() => {
  const width = fullWidth.value >= 768 ? fullWidth.value - 240 : fullWidth.value;
  return Math.min(Math.max(props.data.labels.length * (props.eachWidth ?? 50), width), 10000);
});

onMounted(() => {
  fullWidth.value = chartContainerEl.value.clientWidth - 10;
});

const cssvar: (name: string) => string = (name) => {
  return getComputedStyle(document.body).getPropertyValue(name);
};
</script>
    
<style lang="scss" scoped>
.chart-container {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;

  .chart-container-body {
    max-width: unset !important;
  }
}
</style>
  