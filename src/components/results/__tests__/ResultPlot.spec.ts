/** ResultPlot.vue 的測試：照種類畫零件的那一種圖，種類不交給零件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ResultPlot from '../ResultPlot.vue'

describe('ResultPlot.vue', () => {
  it('一串箭頭 → 畫成零件的一串箭頭，根元素上沒有種類', () => {
    const wrapper = mount(ResultPlot, {
      props: {
        plot: {
          kind: 'chain',
          name: 'USD 怎麼換成 TWD',
          stations: [
            { name: 'USD', value: '1' },
            { name: 'TWD', value: '31' },
          ],
        },
      },
    })
    expect(wrapper.get('[data-ui="chain"]').attributes('kind')).toBeUndefined()
  })

  it('長條圖 → 畫成零件的長條圖', () => {
    const wrapper = mount(ResultPlot, {
      props: {
        plot: {
          kind: 'bars',
          labels: ['11 月', '12 月'],
          series: [{ name: '支出', values: [1200, 900] }],
          title: '每個月的支出',
        },
      },
    })
    expect(wrapper.find('[data-kind="bars"]').exists()).toBe(true)
  })
})
