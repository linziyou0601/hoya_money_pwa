/** BaseMenu.vue 的測試：每一項的圖示、名稱與鍵帽，危險的字、分隔線、停用與目前的那一項，選了一項發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { MenuEntry } from '@/types/parts'

import BaseMenu from '../BaseMenu.vue'

/** 一筆交易的選單 */
const ITEMS: MenuEntry[] = [
  { icon: 'ph:pencil-simple', name: '修改', shortcut: 'E' },
  { name: '複製' },
  '-',
  { icon: 'ph:trash', kind: 'danger', name: '刪除' },
  { current: true, disabled: true, name: '封存' },
]

describe('BaseMenu.vue', () => {
  it('畫出來 → role 是 menu，每一項是 menuitem，分隔線是 hr', () => {
    const wrapper = mount(BaseMenu, { props: { items: ITEMS, name: '這一筆' } })
    expect([wrapper.attributes('role'), wrapper.attributes('aria-label')]).toEqual([
      'menu',
      '這一筆',
    ])
    expect(wrapper.findAll('[role="menuitem"]')).toHaveLength(4)
    expect(wrapper.findAll(':scope > hr')).toHaveLength(1)
  })

  it('有圖示與快捷鍵 → 弱化的圖示、名稱、靠右的鍵帽；沒有圖示 → 留一個空的格', () => {
    const [edit, copy] = mount(BaseMenu, { props: { items: ITEMS, name: '這一筆' } }).findAll(
      '[role="menuitem"]',
    )
    expect(edit?.get('[data-ui="icon"]').classes()).toContain('text-dim')
    expect(edit?.get('[data-ui="key"]').text()).toBe('E')
    expect(copy?.element.firstElementChild?.tagName).toBe('I')
    expect(copy?.get('span').text()).toBe('複製')
  })

  it('危險的 → 字與圖示是危急的顏色', () => {
    const danger = mount(BaseMenu, { props: { items: ITEMS, name: '這一筆' } }).get(
      '[data-kind="danger"]',
    )
    expect(danger.classes()).toContain('text-critical')
    expect(danger.get('[data-ui="icon"]').classes()).toContain('text-critical')
  })

  it('目前的與停用的 → aria-current 與選取的列的底，停用時 disabled', () => {
    const last = mount(BaseMenu, { props: { items: ITEMS, name: '這一筆' } }).findAll(
      '[role="menuitem"]',
    )[3]
    expect(last?.attributes('aria-current')).toBe('page')
    expect(last?.classes()).toContain('bg-picked')
    expect(last?.attributes('disabled')).toBeDefined()
  })

  it('選了一項 → 發出 pick 與在項目裡的第幾個', async () => {
    const wrapper = mount(BaseMenu, { props: { items: ITEMS, name: '這一筆' } })
    await wrapper.findAll('[role="menuitem"]')[2]?.trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[3]])
  })
})
