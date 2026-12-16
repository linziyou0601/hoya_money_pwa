/** SectionChart.vue 的測試：每一段的圖交給零件的圖，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ChartSection } from '@/types/sections'

import SectionChart from '../SectionChart.vue'

/** 一段：十一月與十二月的支出長條圖 */
const SECTION: ChartSection = {
  chart: {
    key: 'monthly',
    kind: 'bars',
    labels: ['11 月', '12 月'],
    series: [{ name: '支出', values: [1200, 900] }],
    stacked: false,
    title: '每個月的支出',
  },
  key: 'chart',
  ui: 'chart',
}

describe('SectionChart.vue', () => {
  it('長條圖 → 畫成零件的長條圖，鍵寫在 data-key', () => {
    const wrapper = mount(SectionChart, { props: { section: SECTION } })
    const chart = wrapper.get('[data-key="chart"]')
    expect(chart.attributes('data-ui')).toBe('chart')
    expect(chart.attributes('data-kind')).toBe('bars')
  })

  it('折線圖 → 畫成零件的折線圖，沒有事件', () => {
    const wrapper = mount(SectionChart, {
      props: { section: { ...SECTION, chart: { ...SECTION.chart, kind: 'line' } } },
    })
    expect(wrapper.get('[data-key="chart"]').attributes('data-kind')).toBe('line')
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
