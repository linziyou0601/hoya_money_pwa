/** BaseGroup.vue 的測試：收合列或小標加下面的清單放在預設的 slot，之間一行的間距 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseGroup from '../BaseGroup.vue'

describe('BaseGroup.vue', () => {
  it('一段 → 放在預設的 slot，直排、之間一行的間距', () => {
    const wrapper = mount(BaseGroup, { slots: { default: () => 'x' } })
    expect(wrapper.attributes('data-ui')).toBe('group')
    expect(wrapper.text()).toBe('x')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['grid', 'gap-line']))
  })
})
