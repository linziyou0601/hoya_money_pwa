/** useTips.ts 的測試：滑鼠停在帶提示的元素上時寫出那幾行、打開提示框並放在游標的右下，放不下時翻到另一側；鍵盤的焦點放在元素下面；觸控點一下或長按；被省略的字與隱藏金額；按下、離開與 Esc 時收起，離開畫面之前收掉監聽 */

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, useTemplateRef, type VNode } from 'vue'

import BaseTip from '@/components/base/menu/BaseTip.vue'
import { MASK_DOTS } from '@/constants/screen'

import { useTips } from '../useTips'

/** 打開與收起提示框的次數 */
const popovers = { hide: 0, show: 0 }

/**
 * 放上畫面的根：裡面是交進來的元素與一個浮著的提示框，根交給 useTips。
 * @param kids 根裡的元素
 * @returns 根、浮著的提示框、找根裡元素的函式與放上畫面的元件
 */
function rootOf(kids: () => VNode[]) {
  const Root = defineComponent({
    setup() {
      const lines = useTips(useTemplateRef<HTMLElement>('root'))
      return () =>
        h('div', { ref: 'root' }, [...kids(), h(BaseTip, { float: true, lines: lines.value })])
    },
  })
  const wrapper = mount(Root, { attachTo: document.body })
  const root = wrapper.element
  if (!(root instanceof HTMLElement)) throw new Error('not an element')
  const get = (selector: string): HTMLElement => {
    const el = root.querySelector(selector)
    if (!(el instanceof HTMLElement)) throw new Error(`no element: ${selector}`)
    return el
  }
  return { box: get('[data-float]'), get, root, wrapper }
}

/**
 * 在一個元素上發出指標的事件。
 * @param el 元素
 * @param type 事件
 * @param init 位置、種類與按著的鍵
 */
function point(el: Element, type: string, init: PointerEventInit = {}): void {
  el.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', ...init }),
  )
}

/**
 * 寫好一個元素的位置與大小。
 * @param el 元素
 * @param rect 左上右下
 */
function placeAt(el: Element, rect: { bottom: number; left: number; right: number; top: number }) {
  el.getBoundingClientRect = () =>
    DOMRect.fromRect({
      height: rect.bottom - rect.top,
      width: rect.right - rect.left,
      x: rect.left,
      y: rect.top,
    })
}

/**
 * 提示框寫著的字與位置。
 * @param box 浮著的提示框
 * @returns 每一行的字與左上角
 */
function shownOf(box: HTMLElement) {
  return {
    lines: [...box.children].map((x) => x.textContent),
    x: box.style.getPropertyValue('--tip-x'),
    y: box.style.getPropertyValue('--tip-y'),
  }
}

describe('useTips.ts', () => {
  // 每一個測試之後收掉放上畫面的根
  enableAutoUnmount(afterEach)

  // 每一個測試之前：次數歸零，換掉打開與收起提示框，寫好畫面的大小
  beforeEach(() => {
    popovers.hide = 0
    popovers.show = 0
    HTMLElement.prototype.showPopover = () => {
      popovers.show++
    }
    HTMLElement.prototype.hidePopover = () => {
      popovers.hide++
    }
    Object.defineProperty(document.documentElement, 'clientWidth', {
      configurable: true,
      value: 1440,
    })
    Object.defineProperty(document.documentElement, 'clientHeight', {
      configurable: true,
      value: 900,
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  describe('useTips', () => {
    it('滑鼠停在帶提示的元素上 → 寫出那幾行，打開提示框，放在游標的右下隔一個上內距', async () => {
      const { box, get, root } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆",["新增一筆交易","N"]]', id: 'add' }),
      ])
      placeAt(root, { bottom: 300, left: 0, right: 400, top: 0 })
      Object.defineProperty(box, 'offsetWidth', { value: 100 })
      Object.defineProperty(box, 'offsetHeight', { value: 40 })
      box.style.paddingTop = '8px'
      point(get('#add'), 'pointermove', { clientX: 30, clientY: 40 })
      await flushPromises()
      expect(shownOf(box)).toEqual({ lines: ['記一筆', '新增一筆交易N'], x: '38', y: '48' })
      expect(popovers.show).toBe(1)
    })

    it('右邊與下面放不下 → 翻到游標的左上', async () => {
      const { box, get, root } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆"]', id: 'add' }),
      ])
      placeAt(root, { bottom: 300, left: 0, right: 400, top: 0 })
      Object.defineProperty(box, 'offsetWidth', { value: 100 })
      Object.defineProperty(box, 'offsetHeight', { value: 40 })
      box.style.paddingTop = '8px'
      point(get('#add'), 'pointermove', { clientX: 350, clientY: 280 })
      await flushPromises()
      expect([shownOf(box).x, shownOf(box).y]).toEqual(['242', '232'])
    })

    it('換到沒有提示的元素 → 收起；再回到帶提示的 → 再打開', async () => {
      const { get } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆"]', id: 'add' }),
        h('span', { id: 'plain' }, '餐飲'),
      ])
      point(get('#add'), 'pointermove')
      await flushPromises()
      point(get('#plain'), 'pointermove')
      point(get('#add'), 'pointermove')
      await flushPromises()
      expect(popovers).toEqual({ hide: 1, show: 2 })
    })

    it('滑鼠按下 → 收起，同一個元素移開之前不再出現', async () => {
      const { get } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆"]', id: 'add' }),
        h('button', { 'data-tip': '["更多"]', id: 'more' }),
      ])
      point(get('#add'), 'pointermove')
      await flushPromises()
      point(get('#add'), 'pointerdown')
      point(get('#add'), 'pointermove')
      await flushPromises()
      expect(popovers).toEqual({ hide: 1, show: 1 })
      point(get('#more'), 'pointermove')
      await flushPromises()
      expect(popovers.show).toBe(2)
    })

    it('隱藏金額的地方 → 字裡的數字換成點', async () => {
      const { box, get } = rootOf(() => [
        h('div', { 'data-masked': '' }, [
          h('span', { 'data-tip': '["2026 年 11 月","支出　5,480"]', id: 'month' }),
        ]),
      ])
      point(get('#month'), 'pointermove')
      await flushPromises()
      expect(shownOf(box).lines).toEqual([`${MASK_DOTS} 年 ${MASK_DOTS} 月`, `支出　${MASK_DOTS}`])
    })

    it('按鈕裡被省略的字 → 提示寫出完整的字', async () => {
      const { box, get } = rootOf(() => [
        h('button', { id: 'long' }, [
          h('span', { id: 'cut', style: 'text-overflow: ellipsis' }, '一個名稱很長很長的帳戶'),
        ]),
      ])
      Object.defineProperty(get('#cut'), 'scrollWidth', { value: 200 })
      Object.defineProperty(get('#cut'), 'clientWidth', { value: 80 })
      point(get('#long'), 'pointermove')
      await flushPromises()
      expect(shownOf(box).lines).toEqual(['一個名稱很長很長的帳戶'])
    })

    it('鍵盤的焦點 → 放在元素的左下；離開焦點與按 Esc → 收起', async () => {
      const { box, get, root } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆"]', id: 'add' }),
      ])
      placeAt(root, { bottom: 300, left: 0, right: 400, top: 0 })
      placeAt(get('#add'), { bottom: 60, left: 20, right: 56, top: 24 })
      box.style.paddingTop = '8px'
      get('#add').focus()
      await flushPromises()
      expect([shownOf(box).x, shownOf(box).y]).toEqual(['20', '68'])
      get('#add').blur()
      expect(popovers.hide).toBe(1)
      get('#add').focus()
      await flushPromises()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      expect(popovers).toEqual({ hide: 2, show: 2 })
    })

    it('觸控點一下沒有動作的元素 → 出現；再點一下 → 收起', async () => {
      const { get } = rootOf(() => [h('span', { 'data-tip': '["淨值"]', id: 'net' })])
      point(get('#net'), 'pointerdown', { pointerType: 'touch' })
      await flushPromises()
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
      point(get('#net'), 'pointerdown', { pointerType: 'touch' })
      expect(popovers).toEqual({ hide: 1, show: 1 })
    })

    it('觸控按住按鈕半秒 → 出現，放開的那一次點選不算；移動超過一點 → 不出現', async () => {
      vi.useFakeTimers()
      const pressed = vi.fn<() => void>()
      const { get } = rootOf(() => [
        h('button', { 'data-tip': '["記一筆"]', id: 'add', onClick: pressed }),
      ])
      point(get('#add'), 'pointerdown', { clientX: 10, clientY: 10, pointerType: 'touch' })
      vi.advanceTimersByTime(500)
      await nextTick()
      expect(popovers.show).toBe(1)
      get('#add').click()
      expect(pressed).not.toHaveBeenCalled()
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
      point(get('#add'), 'pointerdown', { clientX: 10, clientY: 10, pointerType: 'touch' })
      point(get('#add'), 'pointermove', { clientX: 30, clientY: 10, pointerType: 'touch' })
      vi.advanceTimersByTime(500)
      await nextTick()
      expect(popovers.show).toBe(1)
    })

    it('離開畫面 → 根與視窗上接過的監聽都收掉', () => {
      const { root, wrapper } = rootOf(() => [h('button', { 'data-tip': '["記一筆"]' })])
      const fromRoot = vi.spyOn(root, 'removeEventListener')
      const fromWindow = vi.spyOn(window, 'removeEventListener')
      wrapper.unmount()
      expect(fromRoot.mock.calls.map(([type]) => type)).toEqual(
        expect.arrayContaining([
          'click',
          'focusin',
          'focusout',
          'pointerdown',
          'pointerleave',
          'pointermove',
        ]),
      )
      expect(fromWindow.mock.calls.map(([type]) => type).sort()).toEqual([
        'keydown',
        'pointercancel',
        'pointerup',
        'scroll',
      ])
    })
  })
})
