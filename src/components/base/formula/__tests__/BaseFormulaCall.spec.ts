/** BaseFormulaCall.vue 的測試：色系的淡底，最前面是函式的圖示與名稱，接著每一格 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BaseFormulaCall from '../BaseFormulaCall.vue'

describe('BaseFormulaCall.vue', () => {
  it('畫出來 → 紫色的淡底，函式的實心圖示與名稱是色系的字', () => {
    const wrapper = mount(BaseFormulaCall, { props: { name: '較大的' } })
    expect(wrapper.attributes('data-hue')).toBe('violet')
    expect(wrapper.classes()).toContain('bg-(--color-hue-picked)')
    const fn = wrapper.get('[data-fn]')
    expect(fn.classes()).toContain('text-[color:var(--color-hue)]')
    expect(fn.text()).toBe('較大的')
    const icon = wrapper.findComponent({ name: 'BaseIcon' })
    expect([icon.props('name'), icon.props('variant')]).toEqual(['ph:function', 'fill'])
  })

  it('格 → 接在名稱後面，照給的順序', () => {
    const wrapper = mount(BaseFormulaCall, {
      props: { name: '分期每期' },
      slots: { default: () => [h('i', { id: 'a' }), h('i', { id: 'b' })] },
    })
    expect(wrapper.findAll(':scope > *').map((x) => x.attributes('id') ?? 'fn')).toEqual([
      'fn',
      'a',
      'b',
    ])
  })
})
