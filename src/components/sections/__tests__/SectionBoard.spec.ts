/** SectionBoard.vue 的測試：每一張資訊卡照大小佔幾欄幾列，視角的幾段畫在卡裡；有排好之後的事件時可以排，焦點在卡裡按 Alt 加方向鍵換一格、滑完送出排好的順序 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { BoardSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionBoard from '../SectionBoard.vue'

/** 一段：小卡與滿版，可以排 */
const SECTION: BoardSection = {
  cards: [
    { body: [{ key: 'v1', text: '一句', ui: 'say' }], key: 'a', name: '淨值', size: 's' },
    { body: [], key: 'b', name: '支出', size: 'full' },
  ],
  key: 'board',
  reorder: { type: 'cardOrder' },
  ui: 'board',
}

describe('SectionBoard.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  // 每一個測試之後：收回假的時鐘
  afterEach(() => {
    vi.useRealTimers()
  })

  it('畫出來 → 格子量自己的寬，每一張照大小佔幾欄，視角的幾段畫在卡裡', () => {
    const wrapper = mount(SectionBoard, { props: { section: SECTION } })
    expect(wrapper.attributes('data-board')).toBe('')
    expect(wrapper.attributes('data-key')).toBe('board')
    const cards = wrapper.findAll('[data-cells] > [data-key]')
    expect(cards.map((c) => c.attributes('data-size'))).toEqual(['s', 'full'])
    expect(cards[0]?.classes()).toContain('[--w:2]')
    expect(cards[1]?.classes()).toContain('col-[1/-1]')
    expect(cards[0]?.find('[data-view] p').text()).toBe('一句')
  })

  it('可以排 → 格子標上 data-sortable；編輯中 → 標上 data-editing', () => {
    const cells = mount(SectionBoard, { props: { section: { ...SECTION, editing: true } } }).get(
      '[data-cells]',
    )
    expect(cells.attributes('data-sortable')).toBe('')
    expect(cells.attributes('data-editing')).toBe('')
  })

  it('焦點在第一張按 Alt 加往右 → 和後一張換位置，滑完送出排好的順序', async () => {
    vi.useFakeTimers()
    const wrapper = mount(SectionBoard, { attachTo: document.body, props: { section: SECTION } })
    await wrapper.get('[data-key="a"]').trigger('keydown', { altKey: true, key: 'ArrowRight' })
    await vi.runAllTimersAsync()
    expect(wrapper.emitted('send')).toEqual([[{ order: ['b', 'a'], type: 'cardOrder' }]])
    wrapper.unmount()
  })
})
