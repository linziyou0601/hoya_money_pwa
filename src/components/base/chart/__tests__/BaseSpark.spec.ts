/** BaseSpark.vue 的測試：有值時一條線與最後一點，沒有值時是空的 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseSpark from '../BaseSpark.vue'

describe('BaseSpark.vue', () => {
  it('有值 → 一條線與最後一點，色系寫在圖上', () => {
    const wrapper = mount(BaseSpark, { props: { hue: 'red', title: '淨值', values: [1, 3] } })
    expect(wrapper.get('polyline').attributes('points')).toBe('3,21 77,3')
    expect([
      wrapper.get('circle').attributes('cx'),
      wrapper.get('circle').attributes('cy'),
    ]).toEqual(['77', '3'])
    expect(wrapper.get('svg').attributes('data-hue')).toBe('red')
  })

  it('沒有值 → 空的圖', () => {
    const wrapper = mount(BaseSpark, { props: { title: '還沒有', values: [] } })
    expect(wrapper.get('svg').element.children).toHaveLength(0)
  })
})
