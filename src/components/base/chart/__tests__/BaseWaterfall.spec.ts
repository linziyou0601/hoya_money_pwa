/** BaseWaterfall.vue 的測試：合計與變動的顏色、每一根上面的值與提示 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseWaterfall from '../BaseWaterfall.vue'

describe('BaseWaterfall.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('合計 → 強調色、沒有方向；增加與減少 → 各自的方向，值帶正負號', () => {
    const wrapper = mount(BaseWaterfall, {
      props: {
        steps: [
          { name: '期初', total: true, value: 1000 },
          { name: '薪水', value: 500 },
          { name: '房租', value: -300 },
        ],
        title: '現金流',
      },
    })
    const bars = wrapper.findAll('[data-col] > i')
    expect(bars.map((b) => b.attributes('data-dir'))).toEqual([undefined, 'up', 'down'])
    expect(bars[0]?.classes()).toContain('bg-accent')
    expect(wrapper.findAll('[data-value] [data-shown]').map((v) => v.text())).toEqual([
      '1,000',
      '+500',
      '-300',
    ])
    expect(JSON.parse(wrapper.findAll('[data-col]')[2]?.attributes('data-tip') ?? '')).toEqual([
      '房租',
      '-300',
      '走到　1,200',
    ])
  })
})
