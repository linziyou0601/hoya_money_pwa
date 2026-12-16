/** SectionPlot.vue 的測試：視角的一張圖照種類畫成零件的圖，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { PlotSection } from '@/types/sections'

import SectionPlot from '../SectionPlot.vue'

/** 一段：美元換成台幣的一串箭頭 */
const SECTION: PlotSection = {
  key: 'plot',
  plot: {
    kind: 'chain',
    name: 'USD 怎麼換成 TWD',
    stations: [
      { name: 'USD', value: '1' },
      { name: 'TWD', value: '31' },
    ],
  },
  ui: 'plot',
}

describe('SectionPlot.vue', () => {
  it('一串箭頭 → 畫成零件的一串箭頭，鍵寫在 data-key', () => {
    const wrapper = mount(SectionPlot, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="plot"]').attributes('data-ui')).toBe('chain')
    expect(wrapper.text()).toBe('USD1TWD31')
  })

  it('長條圖 → 畫成零件的長條圖，沒有事件', () => {
    const wrapper = mount(SectionPlot, {
      props: {
        section: {
          ...SECTION,
          plot: {
            kind: 'bars',
            labels: ['11 月', '12 月'],
            series: [{ name: '支出', values: [1200, 900] }],
            title: '每個月的支出',
          },
        },
      },
    })
    expect(wrapper.find('[data-kind="bars"]').exists()).toBe(true)
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
