/** BaseFold.vue 的測試：展開時合計下面一行寫合計，收合時箭頭轉向右邊，按了發出 update:open */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseFold from '../BaseFold.vue'

describe('BaseFold.vue', () => {
  it('展開 → aria-expanded，合計下面一行寫合計，上下一個項目的內距', () => {
    const wrapper = mount(BaseFold, {
      props: { count: 2, name: '銀行' },
      slots: { total: () => '980,000' },
    })
    expect(wrapper.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('[data-total]').text()).toBe('980,000合計')
    expect(wrapper.get('[data-ui="chip"]').text()).toBe('2')
    expect(wrapper.classes()).toContain('py-item')
  })

  it('收起 → 箭頭轉向右邊，沒有合計那一行，按了發出展開', async () => {
    const wrapper = mount(BaseFold, {
      props: { name: '信用卡', open: false },
      slots: { total: () => '-4,662' },
    })
    expect(wrapper.get('[data-ui="icon"]').classes()).toContain('-rotate-90')
    expect(wrapper.find('[data-sum]').exists()).toBe(false)
    expect(wrapper.classes()).toContain('py-0')
    await wrapper.trigger('click')
    expect(wrapper.emitted('update:open')).toEqual([[true]])
  })

  it('只有名稱 → 沒有筆數與合計', () => {
    const wrapper = mount(BaseFold, { props: { name: '封存的科目' } })
    expect(wrapper.text()).toBe('封存的科目')
    expect(wrapper.find('[data-total]').exists()).toBe(false)
  })
})
