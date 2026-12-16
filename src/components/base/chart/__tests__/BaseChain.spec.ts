/** BaseChain.vue 的測試：一站一個箭頭、第一站與終點、沒有值與提示 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseChain from '../BaseChain.vue'

describe('BaseChain.vue', () => {
  it('每一站 → 名稱、值與說明，第一站沒有凹口，終點是強調色；沒有值 → 寫 -；有提示 → 寫在那一站', () => {
    const wrapper = mount(BaseChain, {
      props: {
        name: 'ACME 怎麼換成 TWD',
        stations: [
          { name: 'ACME', note: '一股', value: '1' },
          { name: 'USD', tip: ['美股的收盤價'] },
          { name: 'TWD', value: '6,000' },
        ],
      },
    })
    const steps = wrapper.findAll('[data-step]')
    expect(steps.map((s) => [s.attributes('data-first'), s.attributes('data-end')])).toEqual([
      ['', undefined],
      [undefined, undefined],
      [undefined, ''],
    ])
    expect(steps.map((s) => s.get('span').text())).toEqual(['1', '-', '6,000'])
    expect(steps[2]?.classes()).toContain('bg-accent')
    expect(JSON.parse(steps[1]?.attributes('data-tip') ?? '')).toEqual(['美股的收盤價'])
  })
})
