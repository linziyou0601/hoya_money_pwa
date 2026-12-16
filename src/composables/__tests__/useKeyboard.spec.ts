/** useKeyboard.ts 的測試：鍵盤遮住的高寫在根的 --keyboard 且沒有單位，看得到的範圍縮小或捲動時重算，沒有看得到的範圍的環境不寫，卸下時收掉 */

import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'

import { useKeyboard } from '../useKeyboard'

/** 用它的元件 */
const Probe = defineComponent({
  setup() {
    useKeyboard()
    return () => h('p')
  },
})

/** 模擬看得到的範圍：能收事件，高與上緣的位移可以改 */
class FakeViewport extends EventTarget {
  /** 看得到的高 */
  height = 800

  /** 上緣離版面的上緣多遠 */
  offsetTop = 0
}

/**
 * 根上的 --keyboard。
 * @returns 寫的值，沒有寫時是空字串
 */
function keyboard(): string {
  return document.documentElement.style.getPropertyValue('--keyboard')
}

describe('useKeyboard.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.documentElement.style.removeProperty('--keyboard')
  })

  describe('useKeyboard', () => {
    it('鍵盤沒有出現 → 寫 0；鍵盤出現或看得到的範圍捲動 → 寫被遮住的高，沒有單位；卸下 → 清掉並不再接', () => {
      const view = new FakeViewport()
      vi.stubGlobal('visualViewport', view)
      vi.stubGlobal('innerHeight', 800)
      const wrapper = mount(Probe)
      const seen = [keyboard()]
      view.height = 500
      view.dispatchEvent(new Event('resize'))
      seen.push(keyboard())
      view.offsetTop = 40
      view.dispatchEvent(new Event('scroll'))
      seen.push(keyboard())
      wrapper.unmount()
      view.height = 300
      view.dispatchEvent(new Event('resize'))
      seen.push(keyboard())
      expect(seen).toEqual(['0', '300', '260', ''])
    })

    it('環境沒有看得到的範圍 → 不寫', () => {
      vi.stubGlobal('visualViewport', null)
      const wrapper = mount(Probe)
      const seen = keyboard()
      wrapper.unmount()
      expect(seen).toBe('')
    })
  })
})
