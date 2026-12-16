/** BaseHeading.vue 的測試：一般的與淡的小標的名稱與高，靠右的放在預設的 slot */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseHeading from '../BaseHeading.vue'

describe('BaseHeading.vue', () => {
  it('一般的 → 名稱是加粗的 h4、太長時省略，至少一顆按鈕高', () => {
    const wrapper = mount(BaseHeading, { props: { name: '標籤' } })
    const name = wrapper.get('[data-ui="text"]')
    expect(name.element.tagName).toBe('H4')
    expect(name.classes()).toEqual(expect.arrayContaining(['text-body-strong', 'truncate']))
    expect(wrapper.classes()).toContain('min-h-control')
  })

  it('淡的 → 註記字的名稱，弱化，高照字', () => {
    const wrapper = mount(BaseHeading, { props: { name: '12/07 週一', quiet: true } })
    expect(wrapper.attributes('data-quiet')).toBe('')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['min-h-0', 'text-dim', 'items-baseline']),
    )
    expect(wrapper.get('[data-ui="text"]').classes()).toContain('text-note')
  })

  it('靠右的 → 接在名稱後面', () => {
    const wrapper = mount(BaseHeading, { props: { name: '標籤' }, slots: { default: () => '3' } })
    expect(wrapper.text()).toBe('標籤3')
  })
})
