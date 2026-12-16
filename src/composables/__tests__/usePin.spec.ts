/** usePin.ts 的測試：放上畫面時標上 data-pinned，量得到寬時捲到錨點，寬改變時再對準，人捲過之後不再對準，離開畫面之前收掉監聽 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, useTemplateRef } from 'vue'

import { usePin } from '../usePin'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

/** 量大小的觀察者停止觀察過 */
let stopped = false

/**
 * 放上畫面的捲動框：寫好看得到的寬，捲得到的寬是 600。
 * @param width 看得到的寬
 * @param at 錨點，預設是捲得到的寬減看得到的寬
 * @returns 捲動框與它的包裝
 */
function scrollOf(
  width: number,
  at: (el: HTMLElement) => number | undefined = (el) => el.scrollWidth - el.clientWidth,
) {
  const Scroll = defineComponent({
    setup() {
      usePin(useTemplateRef<HTMLElement>('scroll'), at)
      return () => h('div', { ref: 'scroll' }, [h('div')])
    },
  })
  const wrapper = mount(Scroll)
  const el = wrapper.element
  if (!(el instanceof HTMLElement)) throw new Error('not an element')
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: 600 })
  return { el, wrapper }
}

describe('usePin.ts', () => {
  beforeEach(() => {
    stopped = false
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notify = callback
      return {
        disconnect: () => {
          stopped = true
          notify = undefined
        },
        observe: () => {},
      }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('usePin', () => {
    it('放上畫面 → 標上 data-pinned；量得到寬 → 捲到錨點', () => {
      const { el } = scrollOf(200)
      expect('pinned' in el.dataset).toBe(true)
      notify?.()
      expect(el.scrollLeft).toBe(400)
    })

    it('沒有錨點 → 不標上 data-pinned、不捲', () => {
      const { el } = scrollOf(200, () => undefined)
      notify?.()
      expect(['pinned' in el.dataset, el.scrollLeft]).toEqual([false, 0])
    })

    it('還量不到寬 → 不捲', () => {
      const { el } = scrollOf(0)
      notify?.()
      expect(el.scrollLeft).toBe(0)
    })

    it('人捲到別的地方 → 移除 data-pinned，寬改變時不再對準', () => {
      const { el } = scrollOf(200)
      notify?.()
      el.scrollLeft = 100
      el.dispatchEvent(new Event('scroll'))
      expect('pinned' in el.dataset).toBe(false)
      Object.defineProperty(el, 'clientWidth', { value: 300 })
      notify?.()
      expect(el.scrollLeft).toBe(100)
    })

    it('離開畫面 → 停止觀察', () => {
      const { wrapper } = scrollOf(200)
      wrapper.unmount()
      expect(stopped).toBe(true)
    })
  })
})
