/** useZoom.ts 的測試：按住 Ctrl 滾動時以游標為中心縮放、最多六倍，拖曳時平移、放開後的點選不發出，離開畫面之後不再接 */

import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, useTemplateRef } from 'vue'

import { useZoom } from '../useZoom'

/** 放上畫面的每一個根，測試之後收掉 */
const mounted: VueWrapper[] = []

/**
 * 一個根裡一張有繪圖區的圖：接上縮放與平移，捲動框寫好看得到的寬與捲得到的寬，捲得到的寬照 --zoom 放大。
 * @param width 看得到的寬
 * @param full 沒有縮放時捲得到的寬
 * @returns 根、捲動框與放上畫面的元件
 */
function chartOf(
  width: number,
  full: number,
): { root: HTMLElement; view: HTMLElement; wrapper: VueWrapper } {
  const Root = defineComponent({
    setup() {
      useZoom(useTemplateRef<HTMLElement>('root'))
      return () =>
        h('div', {
          innerHTML:
            '<figure data-ui="chart"><div data-scroll><div data-plot></div></div></figure>',
          ref: 'root',
        })
    },
  })
  const wrapper = mount(Root, { attachTo: document.body })
  mounted.push(wrapper)
  const root = wrapper.element
  const view = root instanceof HTMLElement ? root.querySelector<HTMLElement>('[data-scroll]') : null
  if (!(root instanceof HTMLElement) || !view) throw new Error('no view')
  view.dataset.pinned = ''
  Object.defineProperty(view, 'clientWidth', { value: width })
  Object.defineProperty(view, 'scrollWidth', {
    get: () => full * (Number(view.style.getPropertyValue('--zoom')) || 1),
  })
  view.getBoundingClientRect = () => new DOMRect(0, 0, width, 100)
  return { root, view, wrapper }
}

/**
 * 在捲動框上滾動滾輪。
 * @param view 捲動框
 * @param deltaY 滾動的量
 * @param ctrlKey 按住 Ctrl
 * @returns 有沒有被取消
 */
function wheel(view: HTMLElement, deltaY: number, ctrlKey: boolean): boolean {
  return view.dispatchEvent(
    new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: 50, ctrlKey, deltaY }),
  )
}

/**
 * 滑鼠的指標事件。
 * @param type 事件的種類
 * @param clientX 游標的 x
 * @returns 事件
 */
function pointer(type: string, clientX: number): Event {
  const e = new MouseEvent(type, { bubbles: true, button: 0, clientX })
  Object.defineProperty(e, 'pointerType', { value: 'mouse' })
  return e
}

describe('useZoom.ts', () => {
  // 每一個測試之後清掉畫面
  afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount()
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  describe('useZoom', () => {
    it('按住 Ctrl 往上滾 → 放大、取消瀏覽器的捲動，不再對準錨點；沒有按 Ctrl → 交給瀏覽器', () => {
      const { view } = chartOf(200, 400)
      expect(wheel(view, -200, false)).toBe(true)
      expect(view.style.getPropertyValue('--zoom')).toBe('')
      expect(wheel(view, -200, true)).toBe(false)
      expect(Number(view.style.getPropertyValue('--zoom'))).toBeCloseTo(Math.exp(0.3))
      expect('pinned' in view.dataset).toBe(false)
    })

    it('一直放大 → 最多六倍；縮小 → 最少一倍', () => {
      const { view } = chartOf(200, 400)
      for (let i = 0; i < 20; i++) wheel(view, -500, true)
      expect(view.style.getPropertyValue('--zoom')).toBe('6')
      for (let i = 0; i < 20; i++) wheel(view, 500, true)
      expect(view.style.getPropertyValue('--zoom')).toBe('1')
    })

    it('按住拖曳超過一點點 → 捲動框隨著游標捲，放開後的那一次點選不發出', () => {
      const { root, view } = chartOf(200, 400)
      view.scrollLeft = 100
      const clicked = vi.fn<() => void>()
      root.addEventListener('click', clicked)
      view.dispatchEvent(pointer('pointerdown', 100))
      window.dispatchEvent(pointer('pointermove', 60))
      expect([view.scrollLeft, 'dragging' in view.dataset]).toEqual([140, true])
      window.dispatchEvent(pointer('pointerup', 60))
      view.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(['dragging' in view.dataset, clicked.mock.calls.length]).toEqual([false, 0])
    })

    it('離開畫面 → 收掉監聽，按住 Ctrl 滾動交給瀏覽器', () => {
      const { view, wrapper } = chartOf(200, 400)
      wrapper.unmount()
      expect(wheel(view, -200, true)).toBe(true)
      expect(view.style.getPropertyValue('--zoom')).toBe('')
    })
  })
})
