/** BasePeriods.vue 的測試：每一個期間一欄、值與直條照正負、選取的那一欄 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BasePeriods from '../BasePeriods.vue'

describe('BasePeriods.vue', () => {
  it('每一個期間 → 一欄；正的帶正號往上長，負的往下長；選取的標上 data-picked', () => {
    const wrapper = mount(BasePeriods, {
      props: {
        items: [
          { name: '今日', note: '-0.6%', value: -19000 },
          { name: '今年', note: '+6.5%', selected: true, value: 188000 },
        ],
        title: '損益',
      },
    })
    const cols = wrapper.findAll('[data-col]')
    expect(cols.map((c) => [c.attributes('data-dir'), c.attributes('data-picked')])).toEqual([
      ['down', undefined],
      ['up', ''],
    ])
    expect(cols.map((c) => c.get('[data-value]').text())).toEqual(['-1.9萬', '+18.8萬'])
    expect(cols[0]?.get('[data-track] > i').attributes('data-below')).toBe('')
    expect(cols[1]?.get('[data-track] > i').attributes('style')).toBe('--size: 1;')
  })
})
