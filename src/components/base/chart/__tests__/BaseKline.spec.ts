/** BaseKline.vue 的測試：每一根的顏色、現價的標籤、成交量、記號與副圖 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { KlineBar } from '@/types/parts'

import BaseKline from '../BaseKline.vue'

/** 幾根 K 棒 */
const CANDLES: KlineBar[] = [
  { c: 105, h: 108, l: 99, label: '01', o: 100, v: 2000 },
  { c: 102, h: 106, l: 101, label: '02', o: 105, v: 1000 },
  { c: 110, h: 112, l: 101, label: '03', o: 102, v: 4000 },
]

describe('BaseKline.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('收盤不低於開盤 → 增加，其餘減少；刻度欄在右邊，最後是現價的標籤', () => {
    const wrapper = mount(BaseKline, { props: { candles: CANDLES, title: '日 K' } })
    expect(wrapper.findAll('g[data-dir]').map((g) => g.attributes('data-dir'))).toEqual([
      'up',
      'down',
      'up',
    ])
    expect(wrapper.get('[data-scroll] ~ [data-axes] [data-tag]:not([data-size])').text()).toBe(
      '現價 110.00',
    )
    expect(wrapper.find('[data-wash]').exists()).toBe(false)
  })

  it('帶成交量、記號與副圖 → 圖例寫成交量，記號是籤，副圖的名稱寫在左上角、上下界之間有底', () => {
    const wrapper = mount(BaseKline, {
      props: {
        candles: CANDLES,
        marks: [{ at: 1, name: '買', note: '買進 1 張', trade: 'buy' }],
        panel: {
          bounds: [30, 70],
          lines: [{ name: 'RSI', values: [null, 40, 60] }],
          name: 'RSI',
          range: [0, 100],
        },
        title: '日 K',
        volume: true,
      },
    })
    expect(wrapper.findAll('[data-wash]')).toHaveLength(3)
    expect(wrapper.get('[data-ui="legend"]').text()).toBe('成交量')
    expect(wrapper.get('[data-pin] [data-ui="chip"]').attributes('data-trade')).toBe('buy')
    expect(wrapper.get('[data-names] b').text()).toBe('RSI')
    expect(wrapper.find('[data-plot="panel"] [data-zone]').exists()).toBe(true)
    expect(JSON.parse(wrapper.findAll('[data-col]')[1]?.attributes('data-tip') ?? '').at(-1)).toBe(
      'RSI　40.0',
    )
  })

  it('副圖有幾條線 → 每一條線各自的色系，提示寫出每一條線的值', () => {
    const wrapper = mount(BaseKline, {
      props: {
        candles: CANDLES,
        panel: {
          lines: [
            { hue: 'yellow', name: 'K', values: [20, 40, 60] },
            { hue: 'violet', name: 'D', values: [null, 30, 50] },
          ],
          name: 'KD',
        },
        title: '日 K',
      },
    })
    expect(
      wrapper.findAll('[data-plot="panel"] g[data-hue]').map((g) => g.attributes('data-hue')),
    ).toEqual(['yellow', 'violet'])
    expect(
      JSON.parse(wrapper.findAll('[data-col]')[1]?.attributes('data-tip') ?? '').slice(-2),
    ).toEqual(['K　40.0', 'D　30.0'])
  })
})
