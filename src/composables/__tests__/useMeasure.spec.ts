/** useMeasure.ts 的測試：大小改變的下一個畫面與重畫之後照給的函式重讀，讀到的不同才換，離開畫面之前不再量 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, useTemplateRef } from 'vue'

import { useMeasure } from '../useMeasure'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

/** 量大小的觀察者停止觀察過 */
let stopped = false

/** 讀過幾次 */
let reads = 0

/**
 * 放上畫面的一塊：量它的寬，畫出量到的寬。
 * @param label 畫在裡面的字
 * @returns 那一塊的包裝
 */
function boxOf(label: string) {
  const Box = defineComponent({
    props: { label: { default: '', type: String } },
    setup(props) {
      const width = useMeasure(useTemplateRef<HTMLElement>('box'), (el) => {
        reads += 1
        return el.clientWidth
      })
      return () => h('div', { ref: 'box' }, `${props.label} ${width.value ?? '-'}`)
    },
  })
  return mount(Box, { props: { label } })
}

/**
 * 寫好一個元素看得到的寬。
 * @param el 元素
 * @param width 寬
 */
function widen(el: Element, width: number): void {
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: width })
}

describe('useMeasure.ts', () => {
  beforeEach(() => {
    stopped = false
    reads = 0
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
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
      run()
      return 0
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('useMeasure', () => {
    it('大小改變 → 讀到的寬畫上去；寬沒有變 → 不換', async () => {
      const wrapper = boxOf('寬')
      expect(wrapper.text()).toBe('寬 -')
      widen(wrapper.element, 120)
      notify?.()
      await nextTick()
      expect(wrapper.text()).toBe('寬 120')
      const before = reads
      notify?.()
      await nextTick()
      expect([wrapper.text(), reads - before]).toEqual(['寬 120', 1])
    })

    it('重畫之後 → 再讀一次', async () => {
      const wrapper = boxOf('寬')
      widen(wrapper.element, 80)
      await wrapper.setProps({ label: '新' })
      await nextTick()
      expect(wrapper.text()).toBe('新 80')
    })

    it('離開畫面 → 停止觀察', () => {
      boxOf('寬').unmount()
      expect(stopped).toBe(true)
    })
  })
})
