/** BaseNav.vue 的測試：每一顆等寬，只有圖示的一排每一顆一顆按鈕寬、名稱寫在提示，按了一顆發出第幾顆 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { NavItemProps } from '@/types/parts'

import BaseNav from '../BaseNav.vue'

/** 例子的每一頁 */
const PAGES: NavItemProps[] = [
  { icon: 'ph:island', name: '島嶼', shortcut: '1' },
  { count: 3, current: true, icon: 'ph:receipt', name: '紀錄', shortcut: '2' },
  { icon: 'ph:dots-three', name: '更多' },
]

describe('BaseNav.vue', () => {
  it('一般的 → nav 帶名稱，每一顆等寬，名稱寫在按鈕上', () => {
    const wrapper = mount(BaseNav, { props: { items: PAGES, name: '頁' } })
    expect(wrapper.element.tagName).toBe('NAV')
    expect(wrapper.attributes('aria-label')).toBe('頁')
    expect(wrapper.classes()).toContain('auto-cols-[minmax(0,1fr)]')
    const items = wrapper.findAll('[data-ui="nav-item"]')
    expect(items.map((b) => b.attributes('aria-current'))).toEqual([undefined, 'page', undefined])
    expect(items[0]?.attributes('data-tip')).toBeUndefined()
  })

  it('只有圖示 → data-bare，每一顆一顆按鈕寬、可以橫向捲動，名稱與快捷鍵寫在提示', () => {
    const wrapper = mount(BaseNav, { props: { bare: true, items: PAGES, name: '頁' } })
    expect(wrapper.attributes('data-bare')).toBe('')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['auto-cols-[var(--spacing-control)]', 'overflow-x-auto']),
    )
    const first = wrapper.get('[data-ui="nav-item"]')
    expect([first.attributes('aria-label'), first.attributes('data-tip')]).toEqual([
      '島嶼',
      '[["島嶼","1"]]',
    ])
  })

  it('按了一顆 → 發出 pick 與第幾顆', async () => {
    const wrapper = mount(BaseNav, { props: { items: PAGES, name: '頁' } })
    await wrapper.findAll('[data-ui="nav-item"]')[2]?.trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[2]])
  })
})
