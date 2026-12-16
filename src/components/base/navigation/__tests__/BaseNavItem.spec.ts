/** BaseNavItem.vue 的測試：目前的那一顆、筆數、只有圖示時的提示，按了發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseNavItem from '../BaseNavItem.vue'

describe('BaseNavItem.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('一般的 → 圖示在上、名稱在下，沒有底，滑過換底', () => {
    const wrapper = mount(BaseNavItem, { props: { icon: 'ph:receipt', name: '交易' } })
    expect(wrapper.get('span:last-child').text()).toBe('交易')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['bg-transparent', 'hover:bg-fill-hover']),
    )
  })

  it('目前 → 強調色的膠囊、aria-current、圖示實心', () => {
    const wrapper = mount(BaseNavItem, {
      props: { current: true, icon: 'ph:receipt', name: '交易' },
    })
    expect(wrapper.attributes('aria-current')).toBe('page')
    expect(wrapper.classes()).toContain('bg-accent')
    expect(wrapper.findComponent({ name: 'BaseIcon' }).props('variant')).toBe('fill')
  })

  it('有筆數 → 圖示旁邊紅色的筆數', () => {
    const wrapper = mount(BaseNavItem, { props: { count: 3, icon: 'ph:receipt', name: '交易' } })
    expect(wrapper.get('[data-icon] [data-ui="chip"]').text()).toBe('3')
  })

  it('只有圖示 → 沒有名稱的字，aria-label 與提示是名稱與快捷鍵', () => {
    const wrapper = mount(BaseNavItem, {
      props: { bare: true, icon: 'ph:receipt', name: '紀錄', shortcut: '2' },
    })
    expect(wrapper.findAll('span').length).toBe(1)
    expect(wrapper.attributes('aria-label')).toBe('紀錄')
    expect(wrapper.attributes('data-tip')).toBe('[["紀錄","2"]]')
  })

  it('按了 → 發出 press', async () => {
    const wrapper = mount(BaseNavItem, { props: { icon: 'ph:receipt', name: '交易' } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })
})
