/** BaseRanking.vue 的測試：每一項一列，名稱與值，長條和最大的那一項比 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseRanking from '../BaseRanking.vue'

describe('BaseRanking.vue', () => {
  it('每一項 → 照給的順序一列，最大的那一項的長條畫滿', () => {
    const wrapper = mount(BaseRanking, {
      props: {
        items: [
          { hue: 'sky', name: '居家', value: 500 },
          { hue: 'orange', name: '餐飲', value: 2000 },
        ],
        title: '支出',
      },
    })
    const rows = wrapper.findAll('[data-ui="row"]')
    expect(rows.map((r) => r.get('[data-name]').text())).toEqual(['居家', '餐飲'])
    expect(rows.map((r) => r.get('[data-ui="meter"]').attributes('aria-valuenow'))).toEqual([
      '0.25',
      '1',
    ])
    expect(rows[1]?.get('[data-ui="amount"]').text()).toContain('2,000')
  })
})
