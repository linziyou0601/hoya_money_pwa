/** BaseGrab.vue 的測試：橫的把手帶名稱與提示，有 open 時帶 aria-expanded；side 是 end 的是右緣調寬度的，游標是左右的箭頭；按下的事件由放它的地方接 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseGrab from '../BaseGrab.vue'

describe('BaseGrab.vue', () => {
  it('沒有 side → 橫的把手，帶名稱、提示與把手的標記，沒有 aria-expanded', () => {
    const wrapper = mount(BaseGrab, { props: { name: '換高度' } })
    expect([
      wrapper.attributes('aria-label'),
      wrapper.attributes('data-grab'),
      wrapper.attributes('data-side'),
      wrapper.attributes('data-tip'),
      wrapper.attributes('aria-expanded'),
      wrapper.classes('cursor-grab'),
    ]).toEqual(['換高度', '', undefined, '["換高度"]', undefined, true])
  })

  it('有 open → aria-expanded 照 open', () => {
    const shut = mount(BaseGrab, { props: { name: '更多', open: false } })
    const open = mount(BaseGrab, { props: { name: '更多', open: true } })
    expect([shut.attributes('aria-expanded'), open.attributes('aria-expanded')]).toEqual([
      'false',
      'true',
    ])
  })

  it('side 是 end → 右緣調寬度的把手，游標是左右的箭頭；放它的地方接的按下與 class 留在上面', async () => {
    const seen: string[] = []
    const wrapper = mount(BaseGrab, {
      attrs: { class: 'absolute', onPointerdown: () => seen.push('down') },
      props: { name: '調寬度', side: 'end' },
    })
    await wrapper.trigger('pointerdown')
    expect([
      wrapper.attributes('data-side'),
      wrapper.classes('cursor-ew-resize'),
      wrapper.classes('absolute'),
      seen,
    ]).toEqual(['end', true, true, ['down']])
  })
})
