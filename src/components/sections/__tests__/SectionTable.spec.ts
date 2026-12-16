/** SectionTable.vue 的測試：結果畫成表，按了欄名送出補上第幾欄的排序，按了一列送出那一列的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { TableSection } from '@/types/sections'

import SectionTable from '../SectionTable.vue'

/** 按了餐飲送出的事件 */
const FOOD: AppEvent = { id: 'food', type: 'node' }

/** 一段：餐飲在十一月與十二月的支出 */
const SECTION: TableSection = {
  key: 'table',
  table: {
    head: ['分類', '十一月', '十二月'],
    on: { sort: { lens: 'monthly', type: 'sort' } },
    rows: [
      {
        cells: [
          { decimals: 0, value: 1200 },
          { decimals: 0, value: 900 },
        ],
        key: 'food',
        name: '餐飲',
        on: { press: FOOD },
      },
    ],
  },
  ui: 'table',
}

describe('SectionTable.vue', () => {
  it('結果 → 一張表，欄名與每一格都畫出來，鍵寫在 data-key', () => {
    const wrapper = mount(SectionTable, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('table')
    expect(wrapper.attributes('data-key')).toBe('table')
    expect(wrapper.findAll('thead button').map((button) => button.text())).toContain('十二月')
    expect(wrapper.findAll('tbody [data-ui="amount"]')).toHaveLength(2)
  })

  it('按了欄名與一列 → 送出補上第幾欄的排序與那一列的事件', async () => {
    const wrapper = mount(SectionTable, { props: { section: SECTION } })
    await wrapper.findAll('thead button').at(1)?.trigger('click')
    await wrapper.get('tbody tr').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ column: 1, lens: 'monthly', type: 'sort' }],
      [FOOD],
    ])
  })
})
