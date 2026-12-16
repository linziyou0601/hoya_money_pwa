/** BaseList.vue 的測試：列放在預設的 slot，列和列之間沒有間距，沒有列時不顯示 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseList from '../BaseList.vue'

describe('BaseList.vue', () => {
  it('列 → 放在預設的 slot，沒有間距', () => {
    const wrapper = mount(BaseList, { slots: { default: () => 'x' } })
    expect(wrapper.attributes('data-ui')).toBe('list')
    expect(wrapper.text()).toBe('x')
    expect(wrapper.classes().some((c) => c.startsWith('gap-'))).toBe(false)
  })

  it('沒有列 → 不顯示', () => {
    expect(mount(BaseList).classes()).toContain('empty:hidden')
  })
})
