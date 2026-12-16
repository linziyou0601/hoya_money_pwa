/** TheScreen.vue 的測試：由下往上是島、HUD 與打開的一頁；打開整頁時 HUD 藏起來，打開視窗時後面一層暗幕；打開的一層在的時候後面的島與 HUD inert，焦點移進打開的那一層，關掉時回到打開它的那一顆；手機上目前的頁面量得到之後停到那一段，按把手換下一段；平板與桌機上視窗的右緣多一個調寬度的把手 */

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'

import type { Detent, ScreenLayers } from '@/types/page'

import BaseDialog from '@/components/base/container/BaseDialog.vue'
import BasePanel from '@/components/base/container/BasePanel.vue'

import TheScreen from '../TheScreen.vue'

/** 每一層：島、頂列、導覽與目前的頁面，手機上貼底 */
const SLOTS = {
  island: () => h('div', { 'data-backdrop': '' }),
  main: () =>
    h(BasePanel, { 'data-page': 'demo', edge: 'bottom', name: '單位', scroll: true }, () => '內容'),
  nav: () => h('div', { 'data-ui': 'navbar' }),
  top: () => h('header', { 'data-ui': 'topbar' }),
}

/**
 * 放上畫面的一頁。
 * @param screen 這一頁的幾層
 * @param slots 每一層
 * @returns 包裝
 */
function screenOf(screen: ScreenLayers, slots: Record<string, () => unknown> = SLOTS) {
  return mount(TheScreen, { attachTo: document.body, props: { screen }, slots })
}

describe('TheScreen.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', (call: () => void) => {
      call()
      return 0
    })
  })

  // 每一個測試之後：收回換掉的排程，清掉放上畫面的元素
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.replaceChildren()
  })

  it('手機 → 島在最下面，HUD 裡是頂列、目前的頁面、導覽後面的底與導覽；量得到之後停到那一段', async () => {
    const wrapper = screenOf({})
    await nextTick()
    expect(wrapper.attributes('data-size')).toBe('phone')
    expect(wrapper.find('[data-island] [data-backdrop]').exists()).toBe(true)
    const hud = wrapper.get('[data-hud]')
    expect([...hud.element.children].map((x) => x.getAttribute('data-ui') ?? x.tagName)).toEqual([
      'topbar',
      'MAIN',
      'shade',
      'navbar',
    ])
    expect(wrapper.get('main').attributes('data-placed')).toBe('')
  })

  it('按一下底部面板的把手 → 換下一段，記下那一段', async () => {
    const seen: Detent[] = []
    const wrapper = screenOf({ sheet: { at: () => 'normal', set: (k) => seen.push(k) } })
    await nextTick()
    const grab = wrapper.get('main [data-grab]').element
    grab.setPointerCapture = () => {}
    grab.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientY: 100 }))
    grab.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientY: 100 }))
    expect(seen.at(-1)).toBe('summary')
  })

  it('打開整頁 → HUD 藏起來；打開視窗 → 後面一層暗幕', () => {
    const open = (): unknown => h(BaseDialog, { name: '視窗' }, () => '內容')
    expect(
      screenOf({ open: 'page' }, { ...SLOTS, open })
        .get('[data-hud]')
        .isVisible(),
    ).toBe(false)
    const dialog = screenOf({ open: 'dialog' }, { ...SLOTS, open })
    expect(dialog.find('[data-hud]').exists()).toBe(true)
    expect(dialog.find('[data-open] > [data-ui="scrim"]').exists()).toBe(true)
  })

  it('打開書 → HUD 留著，後面一層暗幕，書撐滿外圈留一個面板的間距、不置中', () => {
    const open = (): unknown => h('section', { 'data-ui': 'book' }, '內容')
    const book = screenOf({ open: 'book', size: 'desk' }, { ...SLOTS, open })
    const box = book.get('[data-open]')
    expect([
      book.find('[data-hud]').exists(),
      box.find(':scope > [data-ui="scrim"]').exists(),
      box.classes().includes('p-panel'),
      box.classes().includes('place-items-center'),
    ]).toEqual([true, true, true, false])
  })

  it('打開一層 → 後面的島與 HUD inert，焦點移進那一層；關掉 → 焦點回到打開它的那一顆，手機上打開整頁也一樣', async () => {
    const seen: unknown[] = []
    for (const [size, kind] of [
      ['desk', 'dialog'],
      ['phone', 'page'],
    ] as const) {
      const open = ref<'dialog' | 'page'>()
      const wrapper = mount(
        defineComponent({
          setup: () => () =>
            h(
              TheScreen,
              { screen: { open: open.value, size } },
              {
                ...SLOTS,
                top: () => h('button', { 'data-opener': '' }),
                ...(open.value
                  ? { open: () => h(BaseDialog, { name: '視窗' }, () => '內容') }
                  : {}),
              },
            ),
        }),
        { attachTo: document.body },
      )
      const opener = wrapper.get<HTMLElement>('[data-opener]').element
      const inert = (): boolean[] =>
        ['[data-island]', '[data-hud]'].map((x) => wrapper.get(x).element.hasAttribute('inert'))
      opener.focus()
      open.value = kind
      await flushPromises()
      seen.push([inert(), wrapper.get('[data-open]').element.contains(document.activeElement)])
      open.value = undefined
      await flushPromises()
      seen.push([inert(), document.activeElement === opener])
      wrapper.unmount()
    }
    expect(seen).toEqual([
      [[true, true], true],
      [[false, false], true],
      [[true, true], true],
      [[false, false], true],
    ])
  })

  it('打開的一層有游標先放進去的地方 → 焦點在它裡面的輸入，前面的按鈕不搶', async () => {
    const open = ref(false)
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(
            TheScreen,
            { screen: { open: open.value ? 'dialog' : undefined, size: 'desk' } },
            {
              ...SLOTS,
              ...(open.value
                ? {
                    open: () =>
                      h(BaseDialog, { name: '搜尋' }, () =>
                        h('div', { 'data-first': '' }, h('input', { 'data-typed': '' })),
                      ),
                  }
                : {}),
            },
          ),
      }),
      { attachTo: document.body },
    )
    open.value = true
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-typed]').element)
    wrapper.unmount()
  })

  it('平板與桌機 → 任務追蹤在右邊，目前的頁面的右緣一個調寬度的把手，標題列可以拖', async () => {
    const tracker = (): unknown => h('section', { 'data-ui': 'panel' })
    const wrapper = screenOf({ size: 'desk' }, { ...SLOTS, tracker })
    await nextTick()
    expect(wrapper.find('[data-hud] > aside > [data-ui="panel"]').exists()).toBe(true)
    expect(wrapper.find('[data-page="demo"] > [data-grab][data-side="end"]').exists()).toBe(true)
    expect(wrapper.get('[data-page="demo"] > header').attributes('data-drag-by')).toBe('')
  })
})
