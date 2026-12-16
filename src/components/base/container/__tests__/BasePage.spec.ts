/** BasePage.vue 的測試：由上到下是標題列、釘住的幾段、捲動的內容、最下面固定的一排與最下面一排動作 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BasePage from '../BasePage.vue'

describe('BasePage.vue', () => {
  it('只有內容 → 面板的材質，內容在 data-body 裡捲動，沒有釘住的與動作', () => {
    const wrapper = mount(BasePage, {
      props: { name: '活存' },
      slots: { default: () => h('p', '內容') },
    })
    expect([wrapper.attributes('data-ui'), wrapper.attributes('aria-label')]).toEqual([
      'page',
      '活存',
    ])
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['flex', 'flex-col', 'rounded-panel', 'panel-material', 'pt-item']),
    )
    expect(wrapper.get('[data-body]').classes()).toContain('overflow-y-auto')
    expect(wrapper.find('[data-head]').exists()).toBe(false)
    expect(wrapper.find('[data-ui="actions"]').exists()).toBe(false)
    expect(wrapper.find('[data-foot]').exists()).toBe(false)
  })

  it('標題列、釘住的、內容、最下面固定的一排與動作 → 照這個順序由上到下', () => {
    const wrapper = mount(BasePage, {
      props: { name: '修改科目' },
      slots: {
        actions: () => h('button', { id: 'delete' }),
        bar: () => h('header', { id: 'bar' }),
        default: () => h('p', '內容'),
        foot: () => h('nav', '翻頁'),
        head: () => h('p', '釘住的'),
      },
    })
    const kids = [...wrapper.element.children]
    expect(
      kids.map(
        (el) =>
          el.id ||
          el.getAttribute('data-ui') ||
          (el.hasAttribute('data-foot') ? 'foot' : el.tagName),
      ),
    ).toEqual(['bar', 'DIV', 'DIV', 'foot', 'actions'])
    expect(wrapper.get('[data-foot]').text()).toBe('翻頁')
    expect(wrapper.get('[data-head]').text()).toBe('釘住的')
    expect(wrapper.get('[data-ui="actions"] > button').attributes('id')).toBe('delete')
  })
})
