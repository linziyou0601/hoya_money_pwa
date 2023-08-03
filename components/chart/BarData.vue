<template>
    <div ref="chartContainerEl" class="chart-container">
        <BarChart
          class="chart-container-body"
          :style="`width: ${chartWidth}px; height : ${height ?? 140}px;`"
          :chart-data="blanceLineChartData"
          :options="chartOptions"
        />
    </div>
</template>
    
<script lang="ts" setup>
import Utils from "~/models/utils";

import { useWindowSize } from '@vueuse/core'
const { width } = useWindowSize()

import { BarChart } from "vue-chart-3";
import { Chart, registerables } from "chart.js";
import ChartDataLabels from 'chartjs-plugin-datalabels';
Chart.register(...registerables);
Chart.register(ChartDataLabels);

const props = withDefaults(
  defineProps<{
    data: {
      labels: string[];
      bars: {
        values: number[];
        color: string;
      }[];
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
    datasets: props.data.bars.map(bar => {
      return {
        data: bar.values,
        fill: false,
        borderColor: '#FFFFFF00',
        backgroundColor: cssvar(bar.color),
        barThickness: 12,
        borderRadius: 10,
        borderWidth: 2,
      }
    })
  };
});

// -------------------- 圖表設定 --------------------
const chartOptions = computed(() => {
  const max: number = Math.max.apply(null, props.data.bars.map(bar => bar.values).flat());
  const min: number = Math.min.apply(null, props.data.bars.map(bar => bar.values).flat());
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
  const width = fullWidth.value >= 768 ? fullWidth.value - 300 : fullWidth.value - 60;
  return Math.min(Math.max(props.data.labels.length * (props.eachWidth ?? 50), width), 10000);
});

watch(width, (newWidth, oldWidth) => {
  fullWidth.value = newWidth;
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
  