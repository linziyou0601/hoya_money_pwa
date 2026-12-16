/** BaseRuler.vue 的測試：每一項一列、區間與現在的位置、在區間外的那一列 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseRuler from '../BaseRuler.vue'

describe('BaseRuler.vue', () => {
  it('每一項 → 一列，列尾寫現在 / 目標；現在在區間外 → 標上 data-outside、列尾是注意的顏色', () => {
    const wrapper = mount(BaseRuler, {
      props: {
        items: [
          { high: 0.65, hue: 'sky', low: 0.55, name: '股票', now: 0.62, target: 0.6 },
          { high: 0.35, hue: 'violet', low: 0.25, name: '債券', now: 0.22, target: 0.3 },
        ],
        title: '配置',
      },
    })
    const rows = wrapper.findAll('li')
    expect(rows.map((li) => li.attributes('data-outside'))).toEqual([undefined, ''])
    expect(rows.map((li) => li.get('small').text())).toEqual(['62.0% / 60.0%', '22.0% / 30.0%'])
    expect(rows[1]?.get('small').classes()).toContain('text-warning')
    expect(rows[1]?.get('[data-now]').attributes('style')).toBe('left: 2.83%;')
  })
})
