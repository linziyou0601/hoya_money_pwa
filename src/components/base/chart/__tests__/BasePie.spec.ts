/** BasePie.vue 的測試：中間的合計、照大小排、併成「其他」與佔幾成 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BasePie from '../BasePie.vue'

describe('BasePie.vue', () => {
  it('每一片 → 照大小排，圖例寫名稱與佔幾成；中間是合計與它的名稱', () => {
    const wrapper = mount(BasePie, {
      props: {
        slices: [
          { hue: 'orange', name: '餐飲', value: 1 },
          { hue: 'yellow', name: '居家', value: 3 },
        ],
        title: '支出',
        totalName: '支出',
      },
    })
    expect(wrapper.findAll('[data-slices] li > span:not([data-ui])').map((s) => s.text())).toEqual([
      '居家',
      '餐飲',
    ])
    expect(wrapper.findAll('[data-slices] li > small').map((s) => s.text())).toEqual([
      '75.0%',
      '25.0%',
    ])
    expect(wrapper.get('[data-center] [data-shown]').text()).toBe('4')
    expect(wrapper.get('[data-center] small').text()).toBe('支出')
  })

  it('超過六片 → 前五片照畫，其餘併成一片「其他」，提示寫出併進去的每一片', () => {
    const slices = [9, 8, 7, 6, 5, 4, 3].map((value, i) => ({ name: `第 ${i + 1}`, value }))
    const wrapper = mount(BasePie, { props: { slices, title: '支出' } })
    const rows = wrapper.findAll('[data-slices] li')
    expect(rows).toHaveLength(6)
    expect(rows.at(-1)?.get('span:not([data-ui])').text()).toBe('其他')
    expect(JSON.parse(rows.at(-1)?.attributes('data-tip') ?? '')).toEqual([
      '其他',
      '第 6 4',
      '第 7 3',
    ])
    expect(wrapper.get('[data-center] small').text()).toBe('合計')
  })
})
