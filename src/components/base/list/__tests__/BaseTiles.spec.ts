/** BaseTiles.vue 的測試：每一列欄數格，照放得下排時標 data-fit */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseTiles from '../BaseTiles.vue'

describe('BaseTiles.vue', () => {
  it('沒有填寫欄數 → 每一列五格', () => {
    const wrapper = mount(BaseTiles, { slots: { default: () => 'x' } })
    expect(wrapper.attributes('style')).toContain('--columns: 5')
    expect(wrapper.classes()).toContain('grid-cols-[repeat(var(--columns),minmax(0,1fr))]')
  })

  it('照放得下排 → data-fit，欄數只有一個 class', () => {
    const wrapper = mount(BaseTiles, { props: { columns: 6, fit: true } })
    expect(wrapper.attributes('data-fit')).toBe('')
    expect(wrapper.attributes('style')).toContain('--columns: 6')
    expect(wrapper.classes().filter((c) => c.startsWith('grid-cols-'))).toHaveLength(1)
    expect(wrapper.classes().some((c) => c.includes('auto-fill'))).toBe(true)
  })
})
