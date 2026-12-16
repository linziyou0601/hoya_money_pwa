/** BaseTitlebar.vue 的測試：開頭是返回或關閉，名稱在正中間，動作在右邊，按了開頭發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BaseTitlebar from '../BaseTitlebar.vue'

describe('BaseTitlebar.vue', () => {
  it('沒有開頭 → 返回的透明按鈕，名稱置中、太長時省略', () => {
    const wrapper = mount(BaseTitlebar, { props: { name: '活存' } })
    const lead = wrapper.get('[data-ui="button"]')
    expect([lead.attributes('aria-label'), lead.attributes('data-kind')]).toEqual(['返回', 'ghost'])
    expect(wrapper.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:caret-left')
    expect(wrapper.get('h2').text()).toBe('活存')
    expect(wrapper.get('h2').classes()).toEqual(expect.arrayContaining(['truncate', 'text-center']))
  })

  it('開頭是關閉 → 關閉的圖示與名稱', () => {
    const wrapper = mount(BaseTitlebar, { props: { lead: 'close', name: '新增交易' } })
    expect(wrapper.get('[data-ui="button"]').attributes('aria-label')).toBe('關閉')
    expect(wrapper.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:x')
  })

  it('動作 → 放在右邊那一欄', () => {
    const wrapper = mount(BaseTitlebar, {
      props: { name: '活存' },
      slots: { actions: () => [h('button', { id: 'edit' }), h('button', { id: 'add' })] },
    })
    expect(wrapper.findAll('[data-actions] > button').map((b) => b.attributes('id'))).toEqual([
      'edit',
      'add',
    ])
  })

  it('按了開頭 → 發出 lead', async () => {
    const wrapper = mount(BaseTitlebar, { props: { name: '活存' } })
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('lead')).toHaveLength(1)
  })
})
