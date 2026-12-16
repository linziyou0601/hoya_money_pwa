/** BaseHeatmap.vue 的測試：一週一欄、第一週前面空出來、月份、星期與由淺到深的圖例 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseHeatmap from '../BaseHeatmap.vue'

describe('BaseHeatmap.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('由星期三開始、一週由星期一開始 → 前面空兩格，每一天一格寫等級與提示，月份照語系', () => {
    const wrapper = mount(BaseHeatmap, {
      props: { from: '2026-07-01', hue: 'red', title: '支出', values: [0, 100, 200] },
    })
    const cells = wrapper.findAll('[data-cells] > i')
    expect(
      cells.map((c) => (c.attributes('data-out') === '' ? '-' : c.attributes('data-level'))),
    ).toEqual(['-', '-', '0', '1', '4', '-', '-'])
    expect(JSON.parse(cells[3]?.attributes('data-tip') ?? '')).toEqual(['2026-07-02', '100'])
    expect(wrapper.get('[data-months]').text()).toBe('7 月')
  })

  it('星期 → 由一週的開始排、隔一天寫一個；圖例 → 少、五級、多', () => {
    const wrapper = mount(BaseHeatmap, {
      props: { from: '2026-07-01', title: '支出', values: [1], weekStart: 0 },
    })
    const days = wrapper.findAll('[data-days] > span')
    expect(days.map((d) => d.text())).toEqual(['日', '一', '二', '三', '四', '五', '六'])
    expect(days.map((d) => d.attributes('data-skip'))).toEqual([
      undefined,
      '',
      undefined,
      '',
      undefined,
      '',
      undefined,
    ])
    expect(wrapper.findAll('figcaption > i')).toHaveLength(5)
    expect(wrapper.get('figcaption').text().split(/\s+/)).toEqual(['少', '多'])
  })
})
