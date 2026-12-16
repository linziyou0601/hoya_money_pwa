/** BaseStrip.vue 的測試：不換行的橫向捲動、還有東西的那一頭淡出，換行的排成幾行 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import BaseStrip from '../BaseStrip.vue'

describe('BaseStrip.vue', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  it('預設 → 靠左一列，每一樣照自己的寬，放不下時橫向捲動、捲軸不畫', () => {
    const wrapper = mount(BaseStrip, { slots: { default: '<span>單價</span>' } })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['flex', '*:flex-none', 'overflow-x-auto', '[scrollbar-width:none]']),
    )
    expect(wrapper.text()).toBe('單價')
  })

  it('還有東西的那一頭 → 照 data-more 淡出', () => {
    expect(mount(BaseStrip).classes()).toContain('fade-x')
  })

  it('換行 → 排成幾行，不捲動', () => {
    const wrapper = mount(BaseStrip, { props: { wrap: true } })
    expect(wrapper.attributes('data-wrap')).toBe('')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex-wrap', 'overflow-visible']))
    expect(wrapper.classes()).not.toContain('overflow-x-auto')
  })
})
