/** BaseCards.vue 的測試：每一列是一張卡，卡和卡之間有間距 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseCards from '../BaseCards.vue'

describe('BaseCards.vue', () => {
  it('列 → 放在預設的 slot，標 data-cards，卡和卡之間一個項目的間距', () => {
    const wrapper = mount(BaseCards, { slots: { default: () => 'x' } })
    expect([wrapper.attributes('data-ui'), wrapper.attributes('data-cards')]).toEqual(['list', ''])
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['gap-item', 'empty:hidden']))
  })
})
