/** ResultTable.vue 的測試：有值的格子畫成數字、沒有值的是一槓或空著，換不了的格子寫錯誤；按了欄名送出補上第幾欄的排序，按了一列送出那一列的事件；欄名不能排序的表欄名是字 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ResultRowView, ResultTableProps } from '@/types/widgets'

import ResultTable from '../ResultTable.vue'

/** 按了第一列送出的事件 */
const FOOD: AppEvent = { id: 'food', type: 'node' }

/** 第一列 */
const FIRST: ResultRowView = {
  cells: [
    { decimals: 0, value: 1200 },
    { decimals: 0, value: 900 },
  ],
  key: 'food',
  name: '餐飲',
  on: { press: FOOD },
}

/** 一張表：兩列兩欄與合計，第二列的第二格沒有值 */
const TABLE: ResultTableProps = {
  head: ['分類', '十一月', '十二月'],
  on: { sort: { card: 'lens', type: 'sort' } },
  rows: [
    FIRST,
    {
      cells: [{ decimals: 0, value: 300 }, null],
      key: 'fun',
      name: '娛樂',
      on: { press: { id: 'fun', type: 'node' } },
      selected: true,
    },
  ],
  total: {
    cells: [
      { decimals: 0, value: 1500 },
      { decimals: 0, value: 900 },
    ],
    name: '合計',
  },
}

describe('ResultTable.vue', () => {
  it('有值的格子 → 數字；沒有值的 → 一槓；合計的那一列也是數字', () => {
    const wrapper = mount(ResultTable, { props: { table: TABLE } })
    expect(wrapper.findAll('tbody [data-ui="amount"]')).toHaveLength(3)
    expect(wrapper.findAll('tbody td').at(3)?.text()).toBe('-')
    expect(wrapper.findAll('tfoot [data-ui="amount"]')).toHaveLength(2)
  })

  it('沒有值的格子空著的表 → 那一格沒有字', () => {
    const wrapper = mount(ResultTable, { props: { table: { ...TABLE, blank: true } } })
    expect(wrapper.findAll('tbody td').at(3)?.text()).toBe('')
  })

  it('換不了的格子 → 數字的位置寫錯誤的名稱', () => {
    const failed: ResultTableProps = {
      ...TABLE,
      rows: [
        {
          ...FIRST,
          cells: [
            {
              error: { name: '無法換算', tip: ['1 筆 ZZZ 換不到 TWD'] },
              fail: [['ZZZ', 1]],
              value: NaN,
            },
            null,
          ],
        },
      ],
    }
    const wrapper = mount(ResultTable, { props: { table: failed } })
    expect(wrapper.get('[data-ui="amount"][data-error]').text()).toBe('無法換算')
  })

  it('按了欄名 → 排序的事件補上第幾欄；按了一列 → 那一列的事件', async () => {
    const wrapper = mount(ResultTable, { props: { table: TABLE } })
    await wrapper.findAll('thead button').at(1)?.trigger('click')
    await wrapper.findAll('tbody tr').at(0)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ card: 'lens', column: 1, type: 'sort' }],
      [FOOD],
    ])
  })

  it('欄名不能排序的表 → 欄名是字，沒有按鈕', () => {
    const wrapper = mount(ResultTable, { props: { table: { ...TABLE, fixed: true } } })
    expect([wrapper.findAll('thead button').length, wrapper.findAll('thead th').length]).toEqual([
      0, 3,
    ])
  })
})
