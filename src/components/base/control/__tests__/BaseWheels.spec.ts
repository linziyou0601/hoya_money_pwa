/** BaseWheels.vue 的測試：slot 裡的每一個滾輪排成一列，滾輪之間是分隔的字 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BaseWheels from '../BaseWheels.vue'

describe('BaseWheels.vue', () => {
  it('幾個滾輪與分隔的字 → 滾輪之間各一個，第一個前面沒有', () => {
    const wrapper = mount(BaseWheels, {
      props: { joint: ':' },
      slots: { default: () => ['點', '分', '秒'].map((name) => h('i', { 'data-wheel': name })) },
    })
    expect(
      [...wrapper.element.children].map((el) => el.getAttribute('data-wheel') ?? el.textContent),
    ).toEqual(['點', ':', '分', ':', '秒'])
  })

  it('沒有分隔的字 → 只有滾輪', () => {
    const wrapper = mount(BaseWheels, {
      slots: { default: () => [h('i'), h('i')] },
    })
    expect(wrapper.findAll('[data-joint]')).toHaveLength(0)
  })
})
