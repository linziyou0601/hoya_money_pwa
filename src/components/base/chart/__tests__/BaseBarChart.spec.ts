/** BaseBarChart.vue 的測試：每一段一組直條、今天那一段、照正負的顏色、堆疊與圖例 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseBarChart from '../BaseBarChart.vue'

/** 段的名稱 */
const LABELS = ['1 月', '2 月', '3 月']

describe('BaseBarChart.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('一個數列 → 每一段一格、一根直條，今天那一段有底，沒有圖例，提示寫出值', () => {
    const wrapper = mount(BaseBarChart, {
      props: {
        labels: LABELS,
        series: [{ name: '支出', values: [1, 2, 3] }],
        title: '支出',
        today: 2,
      },
    })
    const cols = wrapper.findAll('[data-col]')
    expect(cols.map((c) => c.findAll('i').length)).toEqual([1, 1, 1])
    expect(cols.map((c) => c.attributes('data-today'))).toEqual([undefined, undefined, ''])
    expect(JSON.parse(cols[0]?.attributes('data-tip') ?? '')).toEqual(['1 月', '支出　1'])
    expect(wrapper.find('[data-ui="legend"]').exists()).toBe(false)
  })

  it('數列多於一個 → 上面有圖例，每一段一組直條', () => {
    const wrapper = mount(BaseBarChart, {
      props: {
        labels: LABELS,
        series: [
          { hue: 'teal', name: '收入', values: [5, 5, 5] },
          { hue: 'red', name: '支出', values: [1, 2, 3] },
        ],
        title: '收支',
      },
    })
    expect(wrapper.findAll('[data-ui="legend"] li').map((li) => li.text())).toEqual([
      '收入',
      '支出',
    ])
    expect(
      wrapper
        .findAll('[data-col]')[0]
        ?.findAll('i')
        .map((i) => i.attributes('data-hue')),
    ).toEqual(['teal', 'red'])
  })

  it('照正負 → 負的往下長、是減少的顏色；堆疊 → 圖標上 data-stacked', () => {
    const signed = mount(BaseBarChart, {
      props: {
        labels: LABELS,
        series: [{ name: '結餘', signed: true, values: [3, -1, 2] }],
        title: '結餘',
      },
    })
    const bar = signed.findAll('[data-col] > i')[1]
    expect([bar?.attributes('data-dir'), bar?.attributes('data-below')]).toEqual(['down', ''])
    const stacked = mount(BaseBarChart, {
      props: {
        labels: LABELS,
        series: [{ name: '支出', values: [1, 2, 3] }],
        stacked: true,
        title: '支出',
      },
    })
    expect(stacked.get('[data-ui="chart"]').attributes('data-stacked')).toBe('')
  })
})
