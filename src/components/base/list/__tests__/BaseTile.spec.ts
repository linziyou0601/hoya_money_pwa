/** BaseTile.vue 的測試：徽章在上、名稱在下，選取的底與字只有一個 class，打勾的選取時右上角一個勾，按了發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseTile from '../BaseTile.vue'

describe('BaseTile.vue', () => {
  it('一格 → 一顆按鈕，徽章在上、名稱在下，滑過與按下換底，按了發出 press', async () => {
    const wrapper = mount(BaseTile, {
      props: { badge: { main: 'ph:fork-knife' }, hue: 'orange', name: '餐飲' },
    })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.get('[data-ui="badge"]').attributes('data-hue')).toBe('orange')
    expect(wrapper.get('span').text()).toBe('餐飲')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['bg-transparent', 'text-note', 'hover:bg-fill-hover']),
    )
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('選取 → aria-pressed、選取的列的底與加粗的名稱，滑過不換底', () => {
    const wrapper = mount(BaseTile, { props: { name: '餐飲', selected: true } })
    expect(wrapper.attributes('aria-pressed')).toBe('true')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['bg-picked', 'text-note-strong']))
    expect(wrapper.classes()).not.toContain('hover:bg-fill-hover')
  })

  it('打勾 → 選取時右上角一個勾，沒有選取時沒有', () => {
    const on = mount(BaseTile, { props: { check: true, name: '長劍', selected: true } })
    const off = mount(BaseTile, { props: { check: true, name: '長劍' } })
    expect(on.findAll('[data-ui="icon"]')).toHaveLength(1)
    expect(off.findAll('[data-ui="icon"]')).toHaveLength(0)
  })

  it('淡掉 → data-away，裡面每一樣淡掉', () => {
    const wrapper = mount(BaseTile, { props: { away: true, name: '木盾' } })
    expect(wrapper.attributes('data-away')).toBe('')
    expect(wrapper.classes()).toContain('[&>*]:opacity-(--opacity-away)')
  })

  it('縮圖 → 放在 art 的 slot，取代徽章', () => {
    const wrapper = mount(BaseTile, { props: { name: '大廳' }, slots: { art: () => 'art' } })
    expect(wrapper.find('[data-ui="badge"]').exists()).toBe(false)
    expect(wrapper.text()).toBe('art大廳')
  })
})
