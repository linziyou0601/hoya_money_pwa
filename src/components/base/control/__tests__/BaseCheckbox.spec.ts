/** BaseCheckbox.vue 的測試：勾了與一半是強調色的底與打勾或一橫，寫出名稱的寫在框的右邊，按了發出勾選 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseCheckbox from '../BaseCheckbox.vue'

describe('BaseCheckbox.vue', () => {
  it('沒勾 → 框線、滑過換底，沒有圖示，名稱寫在 aria-label', () => {
    const wrapper = mount(BaseCheckbox, { props: { name: '餐飲' } })
    expect(wrapper.attributes('aria-checked')).toBe('false')
    expect(wrapper.attributes('aria-label')).toBe('餐飲')
    expect(wrapper.get('i').classes()).toEqual(
      expect.arrayContaining(['border-line', 'group-hover:bg-fill-hover']),
    )
    expect(wrapper.findComponent({ name: 'BaseIcon' }).exists()).toBe(false)
  })

  it('勾了 → 強調色的底與打勾；一半 → 一橫，aria-checked 是 mixed', () => {
    const checked = mount(BaseCheckbox, { props: { checked: true, name: '餐飲' } })
    const mixed = mount(BaseCheckbox, { props: { checked: 'mixed', name: '支出' } })
    expect(checked.get('i').classes()).toEqual(
      expect.arrayContaining(['bg-accent', 'border-accent']),
    )
    expect(checked.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:check')
    expect(mixed.attributes('aria-checked')).toBe('mixed')
    expect(mixed.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:minus')
  })

  it('寫出名稱 → 名稱在框的右邊、本文字，靠左、右邊留一個項目的內距，沒有 aria-label', () => {
    const wrapper = mount(BaseCheckbox, { props: { label: true, name: '流入' } })
    expect(wrapper.get('span').text()).toBe('流入')
    expect(wrapper.attributes('aria-label')).toBeUndefined()
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['justify-start', 'pe-item', 'text-body']),
    )
  })

  it('按了 → 沒勾變勾了、勾了變沒勾、一半變勾了', async () => {
    const results = []
    for (const checked of [false, true, 'mixed'] as const) {
      const wrapper = mount(BaseCheckbox, { props: { checked, name: '餐飲' } })
      await wrapper.trigger('click')
      results.push(wrapper.emitted('update:checked'))
    }
    expect(results).toEqual([[[true]], [[false]], [[true]]])
  })
})
