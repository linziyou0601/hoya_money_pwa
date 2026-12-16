/** BaseToggle.vue 的測試：名稱寫在 aria-label，開的時候軌道是強調色、圓鈕在另一頭，按了發出相反的值，停用時不能按 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseToggle from '../BaseToggle.vue'

describe('BaseToggle.vue', () => {
  it('關 → aria-checked 是 false，軌道是按下的底、滑過換底，名稱寫在 aria-label', () => {
    const wrapper = mount(BaseToggle, { props: { name: '計入預算' } })
    expect(wrapper.attributes('aria-checked')).toBe('false')
    expect(wrapper.attributes('aria-label')).toBe('計入預算')
    expect(wrapper.get('i').classes()).toEqual(
      expect.arrayContaining(['bg-fill-press', 'group-hover:bg-line', 'before:bg-text']),
    )
  })

  it('開 → 軌道是強調色，圓鈕在另一頭、強調色上的字的顏色，滑過不換底', () => {
    const wrapper = mount(BaseToggle, { props: { name: '計入預算', on: true } })
    expect(wrapper.attributes('aria-checked')).toBe('true')
    const track = wrapper.get('i').classes()
    expect(track).toEqual(expect.arrayContaining(['bg-accent', 'before:ms-auto']))
    expect(track).not.toContain('group-hover:bg-line')
  })

  it('按了 → 發出 update:on 與相反的值', async () => {
    const wrapper = mount(BaseToggle, { props: { name: '計入預算', on: true } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('update:on')).toEqual([[false]])
  })

  it('停用 → 按鈕停用', () => {
    const wrapper = mount(BaseToggle, { props: { disabled: true, name: '計入預算' } })
    expect(wrapper.attributes('disabled')).toBeDefined()
  })
})
