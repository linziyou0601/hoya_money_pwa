/** SortableList.vue 的測試：每一列照屬性畫，按了一列送出它的事件；焦點在把手上按上下鍵和前後一組換位置，滑完送出補上順序的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent, ReorderEvent } from '@/types/app'
import type { ListRowProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SortableList from '../SortableList.vue'

/** 排好之後的事件 */
const REORDER: ReorderEvent = { type: 'reorder', what: 'source' }

/** 三列，各有拖曳的把手 */
const ROWS: ListRowProps[] = ['frankfurter', 'twse', 'yahoo'].map((key) => ({
  drag: '拖曳排序',
  key,
  name: key,
  on: { press: { key, type: 'source' } },
}))

/**
 * 等一下：滑完之後才送出。
 * @returns 等完時完成
 */
function later(): Promise<void> {
  return new Promise((done) => setTimeout(done, 10))
}

describe('SortableList.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了一列 → 送出那一列的事件；清單標著可以拖放排序', async () => {
    const wrapper = mount(SortableList, { props: { reorder: REORDER, rows: ROWS } })
    expect(wrapper.get('[data-ui="list"]').attributes('data-sortable')).toBe('')
    await wrapper.get('[data-key="twse"] > [data-hit]').trigger('click')
    const twse: AppEvent = { key: 'twse', type: 'source' }
    expect(wrapper.emitted('send')).toEqual([[twse]])
  })

  it('第一列的把手按往下 → 和下一列換位置，送出補上新順序的事件', async () => {
    const wrapper = mount(SortableList, {
      attachTo: document.body,
      props: { reorder: REORDER, rows: ROWS },
    })
    await wrapper.get('[data-key="frankfurter"] > [data-ui="handle"]').trigger('keydown', {
      key: 'ArrowDown',
    })
    await later()
    expect(wrapper.emitted('send')).toEqual([
      [{ ...REORDER, order: ['twse', 'frankfurter', 'yahoo'] }],
    ])
    wrapper.unmount()
  })

  it('第一列的把手按往上 → 前面沒有別的一組，不送出', async () => {
    const wrapper = mount(SortableList, { props: { reorder: REORDER, rows: ROWS } })
    await wrapper.get('[data-key="frankfurter"] > [data-ui="handle"]').trigger('keydown', {
      key: 'ArrowUp',
    })
    await later()
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
