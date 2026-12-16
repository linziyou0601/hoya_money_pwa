/** BaseScroller.vue 的測試：最高是幾行按鈕的高，放不下時直向捲動、還有東西的那一頭淡出，鍵盤的焦點可以停在上面 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import BaseScroller from '../BaseScroller.vue'

describe('BaseScroller.vue', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  it('沒有行數 → 最高六行，直向捲動，焦點停得到、有名稱的一塊', () => {
    const wrapper = mount(BaseScroller, {
      props: { name: '帳戶' },
      slots: { default: '<p>內容</p>' },
    })
    expect(wrapper.attributes('style')).toContain('--rows: 6')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'max-h-[calc(var(--rows)*var(--spacing-control))]',
        'overflow-y-auto',
      ]),
    )
    expect([
      wrapper.attributes('role'),
      wrapper.attributes('tabindex'),
      wrapper.attributes('aria-label'),
    ]).toEqual(['region', '0', '帳戶'])
    expect(wrapper.text()).toBe('內容')
  })

  it('行數 → 最高是那幾行', () => {
    expect(mount(BaseScroller, { props: { rows: 4 } }).attributes('style')).toContain('--rows: 4')
  })

  it('還有東西的那一頭 → 照 data-more 由上下淡出', () => {
    expect(mount(BaseScroller).classes()).toContain('fade-y')
  })

  it('捲到中間 → data-more 寫兩頭都還有東西', async () => {
    const wrapper = mount(BaseScroller, { attachTo: document.body })
    const el = wrapper.element
    Object.defineProperties(el, {
      clientHeight: { value: 100 },
      scrollHeight: { value: 300 },
      scrollTop: { value: 50, writable: true },
    })
    el.dispatchEvent(new Event('scroll'))
    expect(el.getAttribute('data-more')).toBe('start end')
    wrapper.unmount()
  })
})
