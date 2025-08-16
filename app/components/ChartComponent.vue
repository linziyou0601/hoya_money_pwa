<!-- ChartComponent.vue -->
<template>
  <div ref="chartWrapperRef" class="w-full max-w-full overflow-x-auto">
    <div :style="chartWrapperStyle">
      <!-- 垂直長條圖 -->
      <Bar 
        v-if="type === 'bar'" 
        :data="(chartData as any)" 
        :options="(chartOptions as any)" 
      />
      <!-- 折線圖 -->
      <Line 
        v-if="type === 'line'" 
        :data="(chartData as any)" 
        :options="(chartOptions as any)" 
      />
      <!-- 圓餅圖 -->
      <Pie 
        v-if="type === 'pie'" 
        :data="(chartData as any)" 
        :options="(chartOptions as any)" 
      />
      <!-- 水平長條圖 -->
      <Bar 
        v-if="type === 'horizontal-bar'" 
        :data="(chartData as any)" 
        :options="(chartOptions as any)" 
      />
    </div>
  </div>
  <div class="flex justify-center items-center gap-2">
    <div
      v-for="(group, index) in dataGroups.filter(group => group.legend)"
      :key="index"
      class="flex items-center gap-2 text-sm text-muted"
    >
      <div :style="{ backgroundColor: cssvar(group.color) as string }" class="w-2 h-2 rounded-full" />
      {{ group.legend }}
    </div>
  </div>
</template>

<script lang="ts" setup>
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import type { Chart } from 'chart.js'
import { Bar, Line, Pie } from 'vue-chartjs'
import ChartDataLabels from 'chartjs-plugin-datalabels'
import type { ChartDataGroup } from '~/types/chart'

const chartWrapperRef = ref<HTMLDivElement>()

ChartJS.register(
  CategoryScale, 
  LinearScale, 
  BarElement, 
  LineElement,
  PointElement,
  ArcElement,
  Title, 
  Tooltip, 
  Legend,
  ChartDataLabels
)

// ---------- Properties ----------
interface Props {
  type: 'bar' | 'line' | 'pie' | 'horizontal-bar'  // 圖表類型
  labels: string[]                                 // X軸標籤或類別標籤
  dataGroups: ChartDataGroup[]                     // 資料組陣列
  eachWidth?: number                               // 每個資料點寬度（用於控制間距）
}

const props = withDefaults(defineProps<Props>(), {
  eachWidth: 60
})

// ---------- Computed ----------
// 計算圖表容器樣式
const chartWrapperStyle = computed(() => {
  // Bar 和 Line 圖表計算動態寬度
  if (props.type === 'bar' || props.type === 'line') {
    const containerWidth = chartWrapperRef.value?.clientWidth ?? 0
    const finalWidth = containerWidth - 10;
    // 如果要讓圖表寬度不超過螢幕寬度，則將項目間距設為 0，即會依containerWidth計算
    const chartWidth = Math.min(Math.max(props.labels.length * (props.eachWidth ?? 50), finalWidth), 10000);
    return `width: ${chartWidth}px;`
  }

  return ''
})

// 圖表資料
const chartData = computed(() => {
  // 水平長條圖的特殊處理
  if (props.type === 'horizontal-bar') {
    return {
      labels: props.dataGroups.map(group => group.label),
      datasets: [{
        data: props.dataGroups.map(group => group.data.reduce((sum, val) => sum + val, 0)),
        backgroundColor: props.dataGroups.map(group => props.type === 'line' ? cssvar(group.color) : cssvar(group.color)),
        borderRadius: 4,
        barThickness: 10
      }]
    }
  }

  // 圓餅圖的特殊處理
  if (props.type === 'pie') {
    const defaultColor = '--color-amount-primary'
    const colors = Array.isArray(props.dataGroups[0]?.color) 
      ? props.dataGroups[0]?.color ?? [defaultColor]
      : [props.dataGroups[0]?.color ?? defaultColor]
    return {
      labels: props.labels,
      datasets: [{
        data: props.dataGroups[0]?.data,
        backgroundColor: cssvar(colors),
        borderWidth: 2,
        hoverOffset: 4
      }],
      plugins: [ChartDataLabels]
    }
  }

  // Bar 和 Line 圖表
  return {
    labels: props.labels,
    datasets: props.dataGroups.map(group => ({
      data: group.data,
      fill: props.type === 'line',
      tension: props.type === 'line' ? 0.4 : undefined,
      borderColor: props.type === 'line' ? cssvar(group.color) : '#FFFFFF00',
      backgroundColor: cssvar(group.color),
      borderWidth: props.type === 'line' ? 3 : 2,
      pointRadius: props.type === 'line' ? 3 : undefined,
      barThickness: props.type === 'bar' ? 12 : undefined,
      borderRadius: props.type === 'bar' ? 10 : undefined
    }))
  }
})

// -------------------- 圖表設定 --------------------
const chartOptions = computed(() => {
  const baseOptions = {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: props.type === 'pie',
        position: 'bottom' as const,
        labels: props.type === 'pie' ? {
          color: cssvar('--chart-legend-color'),
          font: {
            family: `SweiGothicCJKtc, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif`
          },
          generateLabels: (chart: Chart) => {
            const totalAmount = props.dataGroups[0]?.data?.reduce((sum, val) => sum + val, 0)
            const defaultColor = '--color-amount-primary'
            const colors = Array.isArray(props.dataGroups[0]?.color) 
              ? props.dataGroups[0]?.color ?? [defaultColor]
              : [props.dataGroups[0]?.color ?? defaultColor]
            return props.labels.map((label, i) => {
              const value = chart.data.datasets[0]!.data[i] as number
              const percentage = totalAmount ? (value / totalAmount * 100) : 0
              return {
                text: `${label} ${percentage.toFixed(1)}%`,
                fillStyle: cssvar(colors[i]!),
                fontColor: cssvar('--chart-legend-color'),
                index: i,
                hidden: !chart.getDataVisibility(i)
              }
            })
          }
        } : undefined
      },
      datalabels: {
        display: false
      }
    },
  }

  // 水平長條圖特殊設定
  if (props.type === 'horizontal-bar') {
    return {
      ...baseOptions,
      indexAxis: 'y' as const,
      plugins: {
        ...baseOptions.plugins,
        legend: { display: false }
      }
    }
  }

  // 圓餅圖直接返回基礎設定
  if (props.type === 'pie') {
    return baseOptions
  }

  // Bar 和 Line 圖表設定
  if (props.type === 'bar' || props.type === 'line') {
    const allValues = props.dataGroups.flatMap(group => group.data)
    const { maxY, minY } = calculateChartRange(allValues)

    return {
      ...baseOptions,
      scales: {
        x: {
          grid: {
            color: cssvar('--chart-grid-line-color')
          }
        },
        y: {
          beginAtZero: true,
          max: (maxY === minY) ? undefined : maxY,
          min: (maxY === minY) ? undefined : minY,
          grid: {
            color: cssvar('--chart-grid-line-color')
          }
        }
      },
      plugins: {
        ...baseOptions.plugins,
        legend: { display: false }
      }
    }
  }

  return baseOptions
})

// ---------- Functions ----------
/**
 * 解析顏色的工具函數（動態獲取 CSS 變數）
 * @param color 顏色名稱或顏色值
 * @returns 顏色值
 */
const cssvar = (color: string | string[]): string | string[] => {
  if (Array.isArray(color)) {
    return color.map(cssvar) as string[]
  }
  return getComputedStyle(document.body).getPropertyValue(color) || color
}

/**
 * 計算圖表範圍
 * @param allValues 所有數值
 * @returns 圖表範圍
 */
 const calculateChartRange = (allValues: number[]): { maxY: number, minY: number } => {
  const max = Math.max(...allValues)
  const min = Math.min(...allValues)
  let range = max - min
  
  // 處理單一值：用數值的5%或最小值1
  if (range === 0) range = Math.abs(max) * 0.05 || 1
  
  const padding = range * 0.1  // 10%緩衝
  const magnitude = Math.pow(10, Math.floor(Math.log10(range))) // 計算數值的數量級是10的幾次方 (幾個0)
  const step = magnitude / 10 // 計算數值的間隔，假設數值是1000，則間隔是100
  
  return {
    maxY: Math.ceil((max + padding) / step) * step,
    minY: Math.floor((min - padding) / step) * step
  }
}
</script>

<style>
@import '../assets/css/main.css';

:root {
  --chart-grid-line-color: var(--color-gray-200);
  --chart-legend-color: var(--color-gray-800);
}
.dark {
  --chart-grid-line-color: var(--color-gray-800);
  --chart-legend-color: var(--color-gray-200);
}
</style>

<!-- 
使用範例：

1. 垂直長條圖
<ChartComponent
  type="bar"
  :labels="['01', '02', '03', '04', '05', '06', '07']"
  :data-groups="[
    {
      label: '支出',
      data: [45000, 75000, 70000, 50000, 110000, 20000, 0],
      color: '--color-amount-warning',
      legend: '支出 1000000'
    },
    {
      label: '收入',
      data: [90000, 160000, 110000, 240000, 100000, 80000, 45000],
      color: '--color-amount-primary',
      legend: '收入 1000000'
    }
  ]"
  :each-width="0"
/>

2. 折線圖
<ChartComponent
  type="line"
  :labels="['01', '02', '03', '04', '05', '06', '07']"
  :data-groups="[
    {
      label: '餘額',
      data: [800000, 850000, 900000, 950000, 980000, 1000000, 1005183],
      color: '--color-amount-primary',
      legend: '餘額 1000000'
    }
  ]"
  :each-width="50"
/>

3. 圓餅圖
<ChartComponent
  type="pie"
  :labels="['飲食', '生活', '娛樂', '健康', '科技軟體', '投資交易', '交通']"
  :data-groups="[
    {
      label: '支出分類',
      data: [13210, 430, 0, 32242, 2330, 0, 2260],
      color: ['--color-amount-warning', '--color-amount-neutral', '--color-amount-primary', '--color-amount-negative', '--color-amount-success', '#9333EA', '#EC4899']
    }
  ]"
/>

4. 水平長條圖
<ChartComponent
  type="horizontal-bar"
  :labels="[]"
  :data-groups="[
    { label: '支出', data: [40086], color: '--color-amount-negative' },
    { label: '收入', data: [60344], color: '--color-amount-success' },
    { label: '轉入', data: [2100], color: '--color-amount-primary' },
    { label: '轉出', data: [4120], color: '--color-amount-warning' }
  ]"
/>
-->