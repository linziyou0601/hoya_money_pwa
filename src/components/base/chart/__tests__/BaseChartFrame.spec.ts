/** BaseChartFrame.vue 的測試：圖例、刻度欄在左或右、繪圖區的名稱、末端的字、每一張繪圖區的 slot 與橫軸的字，第一次排好時捲到錨點 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import BaseChartFrame from '../BaseChartFrame.vue'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notices: Array<() => void> = []

/** 刻度欄、名稱、捲動框與末端的字的記號 */
const SIDES = ['axes', 'names', 'scroll', 'ends']

/** 主圖：刻度與刻度線 */
const MAIN = {
  grid: [
    { at: 0, zero: true },
    { at: 100, zero: false },
  ],
  kind: 'main' as const,
  y: [
    { at: 0, text: '0' },
    { at: 100, text: '10' },
  ],
}

describe('BaseChartFrame.vue', () => {
  beforeEach(() => {
    notices = []
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notices.push(callback)
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('刻度欄在左邊 → 捲動框前面是刻度欄，零那一條是基線，slot 畫在繪圖區裡', () => {
    const wrapper = mount(BaseChartFrame, {
      props: { kind: 'bars', labels: ['1 月', '2 月', '3 月'], plots: [MAIN], title: '支出' },
      slots: { main: () => h('div', { 'data-cols': '' }) },
    })
    const body = wrapper.get('[data-body]').element.children
    expect([...body].map((el) => SIDES.find((k) => el.hasAttribute(`data-${k}`)))).toEqual([
      'axes',
      'scroll',
    ])
    expect(wrapper.findAll('[data-grid] > i').map((i) => i.attributes('data-zero'))).toEqual([
      '',
      undefined,
    ])
    expect(wrapper.find('[data-plot="main"] [data-cols]').exists()).toBe(true)
    expect(wrapper.find('[data-ui="legend"]').exists()).toBe(false)
  })

  it('橫軸的字 → 第一個靠左、最後一個靠右，其餘中間對齊那一段的中間', () => {
    const wrapper = mount(BaseChartFrame, {
      props: { kind: 'line', labels: ['1 月', '2 月', '3 月'], plots: [MAIN], title: '淨值' },
    })
    const spans = wrapper.findAll('[data-x] > span')
    expect(
      spans.map((s) => s.classes().find((c) => c.startsWith('left-') || c === 'right-0')),
    ).toEqual(['left-0', 'left-(--at)', 'right-0'])
  })

  it('刻度欄在右邊、副圖有名稱、帶圖例與末端的字 → 名稱、捲動框、刻度欄、末端的字依序排', () => {
    const wrapper = mount(BaseChartFrame, {
      props: {
        kind: 'kline',
        labels: ['01', '02'],
        legend: [{ mark: 'line', name: '均線' }],
        plots: [
          { ...MAIN, end: [{ at: 50, kind: 'end', text: '5' }] },
          { kind: 'panel', name: 'RSI', y: [{ at: 30, text: '30' }] },
        ],
        right: true,
        title: 'K 線',
      },
    })
    const body = wrapper.get('[data-body]').element.children
    expect([...body].map((el) => SIDES.find((k) => el.hasAttribute(`data-${k}`)))).toEqual([
      'names',
      'scroll',
      'axes',
      'ends',
    ])
    expect(wrapper.get('[data-names] b').text()).toBe('RSI')
    expect(wrapper.find('[data-ui="legend"]').exists()).toBe(true)
  })

  it('有錨點 → 量得到寬時那一段捲到中間', () => {
    const wrapper = mount(BaseChartFrame, {
      attachTo: document.body,
      props: {
        anchor: 3,
        kind: 'bars',
        labels: ['1', '2', '3', '4'],
        plots: [MAIN],
        title: '支出',
      },
    })
    const scroll = wrapper.get('[data-scroll]').element
    Object.defineProperty(scroll, 'clientWidth', { value: 100 })
    Object.defineProperty(scroll, 'scrollWidth', { value: 400 })
    notices.forEach((notify) => notify())
    expect(scroll.scrollLeft).toBe(300)
    wrapper.unmount()
  })
})
