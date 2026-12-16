/** BaseSelect.vue 的測試：按鈕寫現在選的與往下的箭頭，按鈕與選單以識別相連，只有圖示時名稱與現在的值寫在提示，選了一項發出事件；選單開著時按 Esc 只收起選單，焦點回到按鈕 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import type { MenuEntry } from '@/types/parts'

import BaseSelect from '../BaseSelect.vue'

/** 市場的選單 */
const ITEMS: MenuEntry[] = [
  { icon: 'ph:chart-line', name: '台灣股市' },
  { current: true, icon: 'ph:chart-line', name: '美國股市' },
  '-',
  { name: '指數' },
]

describe('BaseSelect.vue', () => {
  it('一般的 → 撐滿的按鈕寫現在選的與往下的箭頭，沒有提示', () => {
    const wrapper = mount(BaseSelect, { props: { items: ITEMS, name: '市場', value: '美國股市' } })
    const open = wrapper.get('[data-ui="select"]')
    expect(open.get('span').text()).toBe('美國股市')
    expect(open.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:caret-down')
    expect([open.attributes('aria-label'), open.attributes('data-tip')]).toEqual([
      undefined,
      undefined,
    ])
    expect(wrapper.attributes('data-compact')).toBeUndefined()
  })

  it('畫出來 → 按鈕打開同一個識別的選單，選單收在頂層、標 data-select', () => {
    const wrapper = mount(BaseSelect, { props: { items: ITEMS, name: '市場', value: '美國股市' } })
    const list = wrapper.get('[data-ui="menu"]')
    expect(wrapper.get('[data-ui="select"]').attributes('popovertarget')).toBe(
      list.attributes('id'),
    )
    expect([list.attributes('popover'), list.attributes('data-select')]).toEqual(['auto', ''])
    expect(list.findAll('[role="menuitem"]')[1]?.attributes('aria-current')).toBe('page')
  })

  it('給了圖示 → 只畫圖示與箭頭、照內容的寬，名稱與現在的值寫在 aria-label 與提示', () => {
    const wrapper = mount(BaseSelect, {
      props: { icon: 'ph:chart-line', items: ITEMS, name: '樣子', value: '數字與走勢' },
    })
    const open = wrapper.get('[data-ui="select"]')
    expect(wrapper.attributes('data-compact')).toBe('')
    expect(open.find('span').exists()).toBe(false)
    expect([open.attributes('aria-label'), open.attributes('data-tip')]).toEqual([
      '樣子：數字與走勢',
      '["樣子","數字與走勢"]',
    ])
  })

  it('選了一項 → 發出 pick 與在項目裡的第幾個', async () => {
    const wrapper = mount(BaseSelect, { props: { items: ITEMS, name: '市場', value: '美國股市' } })
    await wrapper.findAll('[role="menuitem"]')[2]?.trigger('click')
    expect(wrapper.emitted('pick')).toEqual([[3]])
  })

  it('選單開著時按 Esc → 只收起選單，焦點回到按鈕，這一次的 Esc 停在選單；選單收著時 → Esc 照常往外傳', () => {
    const wrapper = mount(BaseSelect, {
      attachTo: document.body,
      props: { items: ITEMS, name: '市場', value: '美國股市' },
    })
    const list = wrapper.get<HTMLElement>('[data-ui="menu"]').element
    let shown = true
    const hide = vi.fn<() => void>(() => {
      shown = false
    })
    list.hidePopover = hide
    vi.spyOn(list, 'matches').mockImplementation(
      (selector) => shown && selector === ':popover-open',
    )
    const outside = vi.fn<(event: KeyboardEvent) => void>()
    window.addEventListener('keydown', outside)
    const press = (): boolean =>
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }),
      )
    const first = press()
    const focused = document.activeElement === wrapper.get('[data-ui="select"]').element
    const second = press()
    window.removeEventListener('keydown', outside)
    wrapper.unmount()
    expect([first, focused, hide.mock.calls.length, second, outside.mock.calls.length]).toEqual([
      false,
      true,
      1,
      true,
      1,
    ])
  })

  it('透明的 → 沒有底，滑過與按下換底；預設 → 按鈕的底', () => {
    const ghost = mount(BaseSelect, {
      props: { icon: 'ph:translate', items: ITEMS, kind: 'ghost', name: '語言' },
    })
    const plain = mount(BaseSelect, { props: { items: ITEMS, name: '市場' } })
    expect(ghost.get('[data-ui="select"]').classes()).toEqual(
      expect.arrayContaining(['ghost-fill']),
    )
    expect(plain.get('[data-ui="select"]').classes()).toEqual(
      expect.arrayContaining(['bg-fill', 'hover:bg-fill-hover']),
    )
  })
})
