/** useFade.ts 的測試：放上畫面時接上監聽，哪一頭還有東西寫在 data-more，第一次量得到大小時選取的那一顆捲進看得到的範圍，離開畫面之前收掉監聽 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, useTemplateRef } from 'vue'

import { useFade } from '../useFade'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

/** 量大小的觀察者停止觀察過 */
let stopped = false

/**
 * 放上畫面的一排：捲動的那一層交給 useFade，寫好看得到的寬、捲得到的寬，與每一顆的位置與寬。
 * @param width 看得到的寬
 * @param full 捲得到的寬
 * @param cells 每一顆的 [位置, 寬, 選取]
 * @returns 那一排與捲動的那一層
 */
function rowOf(width: number, full: number, cells: Array<[number, number, boolean]>) {
  const Row = defineComponent({
    setup() {
      useFade(useTemplateRef<HTMLElement>('row'))
      return () =>
        h(
          'div',
          { ref: 'row' },
          cells.map(([, , pressed]) => h('button', { 'aria-pressed': String(pressed) })),
        )
    },
  })
  const wrapper = mount(Row)
  const el = wrapper.element
  if (!(el instanceof HTMLElement)) throw new Error('not an element')
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: width })
  Object.defineProperty(el, 'scrollWidth', { value: full })
  ;[...el.children].forEach((cell, i) => {
    const [left = 0, size = 0] = cells[i] ?? []
    Object.defineProperty(cell, 'offsetLeft', { value: left })
    Object.defineProperty(cell, 'offsetWidth', { value: size })
  })
  return { el, wrapper }
}

describe('useFade.ts', () => {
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

  describe('useFade', () => {
    it('放得下 → 沒有 data-more', () => {
      const { el } = rowOf(300, 300, [[0, 100, true]])
      notify?.()
      expect(el.dataset.more).toBeUndefined()
    })

    it('右邊放不下 → 結尾；捲到中間 → 兩頭都有；捲到底 → 開頭', () => {
      const { el } = rowOf(300, 500, [[0, 100, false]])
      notify?.()
      expect(el.dataset.more).toBe('end')
      el.scrollLeft = 100
      el.dispatchEvent(new Event('scroll'))
      expect(el.dataset.more).toBe('start end')
      el.scrollLeft = 200
      el.dispatchEvent(new Event('scroll'))
      expect(el.dataset.more).toBe('start')
    })

    it('選取的那一顆在看得到的範圍右邊 → 捲到它的右緣在看得到的範圍裡', () => {
      const { el } = rowOf(300, 600, [
        [0, 100, false],
        [400, 100, true],
      ])
      notify?.()
      expect(el.scrollLeft).toBe(200)
    })

    it('還量不到寬 → 不捲，量到寬之後才捲', () => {
      const { el } = rowOf(0, 600, [[400, 100, true]])
      notify?.()
      expect(el.scrollLeft).toBe(0)
      Object.defineProperty(el, 'clientWidth', { value: 300 })
      notify?.()
      expect(el.scrollLeft).toBe(200)
    })

    it('離開畫面 → 停止量大小，捲動時不再重寫', () => {
      const { el, wrapper } = rowOf(300, 500, [[0, 100, false]])
      wrapper.unmount()
      el.scrollLeft = 100
      el.dispatchEvent(new Event('scroll'))
      expect(stopped).toBe(true)
      expect(el.dataset.more).toBeUndefined()
    })
  })
})
