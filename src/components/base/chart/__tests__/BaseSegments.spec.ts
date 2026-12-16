/** BaseSegments.vue 的測試：照比例佔寬、不畫零與負的、寫不下的段列在圖例 */

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import BaseSegments from '../BaseSegments.vue'

/** 量大小的觀察者收到的通知，測試裡手動呼叫 */
let notify: (() => void) | undefined

describe('BaseSegments.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function (callback: () => void) {
      notify = callback
      return { disconnect: () => {}, observe: () => {} }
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

  it('零 → 不畫；其餘照比例佔寬；還沒量 → 每一段列在圖例', () => {
    const wrapper = mount(BaseSegments, {
      props: {
        parts: [
          { hue: 'sky', name: '股票', value: 3 },
          { name: '現金', value: 0 },
          { hue: 'teal', name: '債券', value: 1 },
        ],
        title: '配置',
      },
    })
    expect(wrapper.findAll('[data-seg]').map((s) => s.attributes('style'))).toEqual([
      'flex-grow: 0.75;',
      'flex-grow: 0.25;',
    ])
    expect(wrapper.findAll('[data-ui="legend"] li').map((li) => li.text())).toEqual([
      '股票3',
      '債券1',
    ])
  })

  it('量到寫得下 → 那一段標上 data-fits、不列在圖例；全部寫得下 → 沒有圖例', async () => {
    const wrapper = mount(BaseSegments, {
      props: { parts: [{ name: '股票', value: 3 }], title: '配置' },
    })
    const seg = wrapper.get('[data-seg]').element
    Object.defineProperty(seg, 'clientWidth', { value: 100 })
    notify?.()
    await flushPromises()
    expect(wrapper.get('[data-seg]').attributes('data-fits')).toBe('')
    expect(wrapper.find('[data-ui="legend"]').exists()).toBe(false)
  })
})
