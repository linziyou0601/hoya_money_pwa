/** BaseChartColumn.vue 的測試：每一個字的位置、撐寬的那一個、金額、線的末端的值與標籤，捲動框右邊的靠左 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseChartColumn from '../BaseChartColumn.vue'

describe('BaseChartColumn.vue', () => {
  it('每一個字 → 中線在它的位置上；字最長的第一個 → 撐出這一欄的寬', () => {
    const wrapper = mount(BaseChartColumn, {
      props: {
        marks: [
          { at: 0, text: '0' },
          { at: 50, text: '4,000' },
          { at: 100, text: '8,000' },
        ],
      },
    })
    const spans = wrapper.findAll('[data-y] > span:not([data-size])')
    expect(spans.map((s) => s.attributes('style'))).toEqual([
      'bottom: 0%;',
      'bottom: 50%;',
      'bottom: 100%;',
    ])
    expect(wrapper.get('[data-size]').text()).toBe('4,000')
    expect(spans[0]?.classes()).toContain('right-0')
  })

  it('是金額 → 包成金額，隱藏金額時換成點', () => {
    const wrapper = mount(BaseChartColumn, {
      props: { marks: [{ at: 0, money: true, text: '0' }] },
    })
    expect(wrapper.find('[style] [data-money] [data-shown]').text()).toBe('0')
  })

  it('線的末端的值與標籤 → 末端的值帶色系，標籤是籤；在捲動框右邊 → 靠左', () => {
    const wrapper = mount(BaseChartColumn, {
      props: {
        after: true,
        marks: [
          { at: 20, hue: 'sky', kind: 'end', text: '183萬' },
          { at: 60, kind: 'tag', text: '現價 673.00' },
        ],
      },
    })
    const [end, tag] = wrapper.findAll('[data-y] > span:not([data-size])')
    expect([end?.attributes('data-end'), end?.attributes('data-hue')]).toEqual(['', 'sky'])
    expect(tag?.find('[data-ui="chip"]').exists()).toBe(true)
    expect(wrapper.get('[data-size]').attributes('data-tag')).toBe('')
    expect(end?.classes()).toContain('left-0')
  })
})
