/** BaseFormulaCell.vue 的測試：凹下去的一格，空的時候寫要填什麼，游標所在的一圈強調色，可以按的是框裡的小按鈕 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BaseFormulaCell from '../BaseFormulaCell.vue'

describe('BaseFormulaCell.vue', () => {
  it('一般的 → span，表面實心的底，沒有強調色的框', () => {
    const wrapper = mount(BaseFormulaCell, { slots: { default: () => h('b', '100') } })
    expect(wrapper.element.tagName).toBe('SPAN')
    expect(wrapper.classes()).toContain('bg-surface-solid')
    expect(wrapper.classes().some((c) => c.startsWith('shadow-'))).toBe(false)
    expect(wrapper.text()).toBe('100')
  })

  it('游標在這一格 → data-active，一圈強調色', () => {
    const wrapper = mount(BaseFormulaCell, { props: { active: true } })
    expect(wrapper.attributes('data-active')).toBe('')
    expect(wrapper.classes()).toContain('shadow-[inset_0_0_0_var(--ring)_var(--color-accent)]')
  })

  it('空的時候的提示 → 內容後面一段最淡的註記字', () => {
    const wrapper = mount(BaseFormulaCell, {
      props: { hint: '本金' },
      slots: { default: () => h('i', { id: 'caret' }) },
    })
    const hint = wrapper.get('[data-ui="text"]')
    expect([hint.text(), hint.attributes('data-size')]).toEqual(['本金', 'note'])
    expect(hint.classes()).toContain('text-faint')
    expect(wrapper.element.lastElementChild).toBe(hint.element)
  })

  it('可以按 → 框裡的小按鈕，按了發出 press', async () => {
    const wrapper = mount(BaseFormulaCell, { props: { press: true } })
    expect([wrapper.element.tagName, wrapper.attributes('type')]).toEqual(['BUTTON', 'button'])
    expect(wrapper.attributes('data-inner')).toBe('')
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })
})
