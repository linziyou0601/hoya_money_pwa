/** BaseAreaChart.vue 的測試：每一層的淡填與上緣、淨值的線與點、圖例 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseAreaChart from '../BaseAreaChart.vue'

/** 資產與負債 */
const SERIES = [
  { hue: 'teal' as const, name: '現金', values: [3, 4] },
  { hue: 'orange' as const, name: '負債', values: [-1, -1] },
]

describe('BaseAreaChart.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('每一個數列 → 一層淡填與上緣，色系寫在那一層', () => {
    const wrapper = mount(BaseAreaChart, {
      props: { labels: ['1 月', '2 月'], series: SERIES, title: '資產' },
    })
    expect(
      wrapper
        .findAll('g[data-hue]')
        .map((g) => [g.attributes('data-hue'), g.findAll('polygon').length]),
    ).toEqual([
      ['teal', 1],
      ['orange', 1],
    ])
    expect(wrapper.find('[data-net]').exists()).toBe(false)
  })

  it('帶淨值 → 圖例多一項淨值，每一段一個淨值的點，最後一點空心，右邊寫最後一段的合計', () => {
    const wrapper = mount(BaseAreaChart, {
      props: { labels: ['1 月', '2 月'], net: true, series: SERIES, title: '淨值' },
    })
    expect(wrapper.findAll('[data-ui="legend"] li').map((li) => li.text())).toEqual([
      '現金',
      '負債',
      '淨值',
    ])
    expect(wrapper.findAll('b[data-net]').map((b) => b.attributes('data-now'))).toEqual([
      undefined,
      '',
    ])
    expect(wrapper.get('[data-ends] [data-end]:not([data-size])').text()).toBe('3')
    expect(JSON.parse(wrapper.get('[data-col]').attributes('data-tip') ?? '')).toEqual([
      '1 月',
      '現金　3',
      '負債　-1',
      '淨值　2',
    ])
  })
})
