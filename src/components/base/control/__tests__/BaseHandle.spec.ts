/** BaseHandle.vue 的測試：名稱寫在 aria-label 與提示，最弱的字、滑過與按住換成弱化的字，按住與按上下鍵發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseHandle from '../BaseHandle.vue'

describe('BaseHandle.vue', () => {
  it('名稱 → aria-label 與提示是名稱，圖示是拖曳的點', () => {
    const wrapper = mount(BaseHandle, { props: { name: '拖曳以排序：活存' } })
    expect(wrapper.attributes('aria-label')).toBe('拖曳以排序：活存')
    expect(wrapper.attributes('data-tip')).toBe('["拖曳以排序：活存"]')
    expect(wrapper.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:dots-six-vertical')
  })

  it('平常 → 透明的底、最弱的字；滑過與按住 → 換底、弱化的字，按住時是握住的游標', () => {
    const classes = mount(BaseHandle, { props: { name: '排序' } }).classes()
    expect(classes).toEqual(
      expect.arrayContaining([
        'bg-transparent',
        'text-faint',
        'hover:bg-fill-hover',
        'hover:text-dim',
        'active:bg-fill-press',
        'active:cursor-grabbing',
      ]),
    )
  })

  it('按住 → 發出 drag；按上下鍵 → 發出 move，往上是 -1、往下是 1', async () => {
    const wrapper = mount(BaseHandle, { props: { name: '排序' } })
    await wrapper.trigger('pointerdown')
    await wrapper.trigger('keydown', { key: 'ArrowUp' })
    await wrapper.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('drag')).toHaveLength(1)
    expect(wrapper.emitted('move')).toEqual([[-1], [1]])
  })
})
