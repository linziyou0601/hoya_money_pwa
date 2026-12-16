/** BaseFlow.vue 的測試：欄名、節點的亮與選取、那一條路、可以按的節點與提示 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { FlowProps } from '@/types/parts'

import BaseFlow from '../BaseFlow.vue'

/** 收入、支出算出結餘 */
const FLOW: FlowProps = {
  links: [
    { from: 'in', to: 'save' },
    { from: 'out', to: 'save' },
  ],
  name: '結餘',
  nodes: [
    { column: 0, key: 'in', lit: true, name: '收入', row: 0, tip: ['收入', '亮了'] },
    { column: 0, key: 'out', name: '支出', row: 1, value: '1.5' },
    { column: 1, key: 'save', name: '結餘', note: '這個月', row: 0 },
  ],
}

describe('BaseFlow.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('每一個節點 → 名稱在點的上方，值與說明在下方；有提示 → 可以聚焦；雙數欄有底', () => {
    const wrapper = mount(BaseFlow, { props: FLOW })
    const nodes = wrapper.findAll('[data-node]')
    expect(nodes.map((n) => n.get('b').text())).toEqual(['收入', '支出', '結餘'])
    expect(
      nodes.map((n) => n.find('[data-under]').exists() && n.get('[data-under]').text()),
    ).toEqual([false, '1.5', '這個月'])
    expect(nodes.map((n) => n.attributes('tabindex'))).toEqual(['0', undefined, undefined])
    expect(nodes[0]?.attributes('data-lit')).toBe('')
    expect(wrapper.findAll('[data-plot] > i')).toHaveLength(1)
    expect(wrapper.find('[data-heads]').exists()).toBe(false)
  })

  it('選取一個節點 → 它與上游在那一條路上，兩端都在路上的連線亮起來；欄名寫在兩端', () => {
    const wrapper = mount(BaseFlow, {
      props: { ...FLOW, heads: ['來源', '結果'], picked: 'save' },
    })
    expect(wrapper.findAll('[data-path]').map((n) => n.attributes('data-key'))).toEqual([
      'in',
      'out',
      'save',
    ])
    expect(wrapper.get('[data-selected]').attributes('data-key')).toBe('save')
    expect(wrapper.findAll('path[data-lit]')).toHaveLength(2)
    expect(wrapper.get('[data-heads]').text()).toBe('來源結果')
  })

  it('可以按的節點 → 一顆按鈕，按了發出節點帶的事件', async () => {
    const wrapper = mount(BaseFlow, {
      props: {
        ...FLOW,
        nodes: FLOW.nodes.map((n) => ({
          ...n,
          on: { press: { key: n.key, type: 'node' as const } },
        })),
      },
    })
    await wrapper.findAll('[data-hit]')[2]?.trigger('click')
    expect(wrapper.emitted('press')).toEqual([[{ key: 'save', type: 'node' }]])
  })
})
