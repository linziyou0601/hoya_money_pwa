/** BaseLineChart.vue 的測試：缺值斷開、最後一點、右邊寫最後一點的值與圖例 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseLineChart from '../BaseLineChart.vue'

/** 段的名稱 */
const LABELS = ['1 月', '2 月', '3 月', '4 月']

describe('BaseLineChart.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('缺值 → 線在那裡斷開，缺值的那一段沒有點，最後一點是空心的現在', () => {
    const wrapper = mount(BaseLineChart, {
      props: {
        labels: LABELS,
        series: [{ hue: 'sky', name: '餘額', values: [1, NaN, 3, 4] }],
        title: '餘額',
      },
    })
    expect(wrapper.findAll('polyline')).toHaveLength(2)
    expect(wrapper.findAll('[data-col]').map((c) => c.findAll('b').length)).toEqual([1, 0, 1, 1])
    expect(wrapper.findAll('[data-now]')).toHaveLength(1)
  })

  it('最後一點 → 右邊寫它的值，是那一條線的顏色；線多於一條 → 上面有圖例', () => {
    const wrapper = mount(BaseLineChart, {
      props: {
        labels: LABELS,
        series: [
          { hue: 'sky', name: '資產', values: [1, 2, 3, 4] },
          { hue: 'orange', name: '負債', values: [4, 3, 2, 1] },
        ],
        title: '資產與負債',
      },
    })
    const ends = wrapper.findAll('[data-ends] [data-end]:not([data-size])')
    expect(ends.map((e) => [e.text(), e.attributes('data-hue')])).toEqual([
      ['1', 'orange'],
      ['4', 'sky'],
    ])
    expect(
      wrapper.findAll('[data-ui="legend"] [data-mark]').map((m) => m.attributes('data-mark')),
    ).toEqual(['line', 'line'])
  })
})
