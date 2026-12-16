/** BasePanel.vue 的測試：標題列照名稱與動作出現，捲動的面板分成釘住的與捲動的內容，貼底與往下拉出更多各有一顆把手 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BasePanel from '../BasePanel.vue'

describe('BasePanel.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('只有內容 → 沒有標題列，四邊是面板的內距，一段一段直排', () => {
    const wrapper = mount(BasePanel, { slots: { default: () => h('p', '內容') } })
    expect(wrapper.find('header').exists()).toBe(false)
    expect(wrapper.attributes('data-ui')).toBe('panel')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['grid', 'gap-section', 'px-panel', 'pt-panel', 'pb-panel']),
    )
    expect(wrapper.get('p').text()).toBe('內容')
  })

  it('名稱、圖示與動作 → 標題列：弱化的圖示、名稱、最右邊的動作，上緣是一個項目的間距', () => {
    const wrapper = mount(BasePanel, {
      props: { icon: 'ph:calendar-blank', name: '這個月' },
      slots: { actions: () => h('button', { id: 'more' }) },
    })
    expect(wrapper.attributes('aria-label')).toBe('這個月')
    expect(wrapper.classes()).toContain('pt-item')
    expect(wrapper.get('h3').text()).toBe('這個月')
    expect(wrapper.findComponent({ name: 'BaseIcon' }).classes()).toContain('text-dim')
    expect(wrapper.get('header [data-actions] > button').attributes('id')).toBe('more')
  })

  it('只有動作 → 仍然有標題列，名稱是空的', () => {
    const wrapper = mount(BasePanel, { slots: { actions: () => h('button') } })
    expect(wrapper.get('h3').text()).toBe('')
  })

  it('名稱的元素 → 照屬性，字級一樣是加粗的本文字', () => {
    const wrapper = mount(BasePanel, { props: { name: '隱私權政策', nameAs: 'h1' } })
    expect([wrapper.find('h3').exists(), wrapper.get('h1').classes()]).toEqual([
      false,
      expect.arrayContaining(['text-body-strong']),
    ])
  })

  it('捲動 → 直排，釘住的幾段在 data-head，內容在 data-body 裡捲動，下緣沒有內距', () => {
    const wrapper = mount(BasePanel, {
      props: { name: '帳戶', scroll: true },
      slots: { default: () => h('p', '內容'), head: () => h('p', '釘住的') },
    })
    expect(wrapper.attributes('data-scroll')).toBe('')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'flex-col', 'max-h-full']))
    expect(wrapper.classes()).not.toContain('pb-panel')
    expect(wrapper.get('[data-head]').text()).toBe('釘住的')
    expect(wrapper.get('[data-body]').text()).toBe('內容')
    expect(wrapper.get('[data-body]').classes()).toContain('overflow-y-auto')
  })

  it('貼底 → 下緣沒有框、下面兩角不圓，最上面是換高度的把手，按了發出 grab', async () => {
    const wrapper = mount(BasePanel, { props: { edge: 'bottom', name: '帳戶', scroll: true } })
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['border-x', 'border-t']))
    expect(wrapper.classes()).toContain('rounded-t-panel')
    const grab = wrapper.get('[data-grab]')
    expect(wrapper.element.firstElementChild).toBe(grab.element)
    expect(grab.attributes('aria-label')).toBe('換高度')
    await grab.trigger('click')
    expect(wrapper.emitted('grab')).toHaveLength(1)
  })

  it('往下拉出更多 → 最下面是置中的把手，寫著展開了沒有，按了發出 pull', async () => {
    const wrapper = mount(BasePanel, {
      props: { pull: { name: '展開資源格', open: false } },
      slots: { default: () => h('p', '內容') },
    })
    const grab = wrapper.get('[data-grab]')
    expect(wrapper.element.lastElementChild).toBe(grab.element)
    expect([grab.attributes('aria-label'), grab.attributes('aria-expanded')]).toEqual([
      '展開資源格',
      'false',
    ])
    expect(grab.classes()).toContain('justify-self-center')
    await grab.trigger('click')
    expect(wrapper.emitted('pull')).toHaveLength(1)
  })
})
