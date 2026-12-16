/** BaseChecks.vue 的測試：預設由左到右排、放不下時換行，直排的一個一列 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseChecks from '../BaseChecks.vue'

describe('BaseChecks.vue', () => {
  it('預設 → 一組，由左到右排、放不下時換行，slot 放在裡面', () => {
    const wrapper = mount(BaseChecks, { slots: { default: '<button>流入</button>' } })
    expect(wrapper.attributes('role')).toBe('group')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'flex-wrap']))
    expect(wrapper.text()).toBe('流入')
  })

  it('直排 → 靠左的一欄，列和列之間沒有間距', () => {
    const wrapper = mount(BaseChecks, { props: { column: true } })
    expect(wrapper.attributes('data-column')).toBe('')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['grid', 'justify-items-start']))
    expect(wrapper.classes().some((c) => c.startsWith('gap'))).toBe(false)
  })
})
