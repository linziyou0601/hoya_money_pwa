/** BaseTable.vue 的測試：名稱、欄名、列與合計，排序依據的那一欄與方向，選取與滑過的底，樹的縮排，捲動過時的第一欄，每一格的 slot */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import type { TableProps } from '@/types/parts'

import BaseTable from '../BaseTable.vue'

/** 每一個分類每一個月的支出與合計 */
const SPEND: TableProps = {
  head: ['分類', '11 月', '12 月'],
  name: '支出・依分類',
  rows: [
    { cells: ['5,480', '7,015'], hue: 'orange', name: '餐飲' },
    { cells: ['1,310', '990'], hue: 'blue', name: '交通' },
  ],
  total: { cells: ['6,790', '8,005'], name: '合計' },
}

describe('BaseTable.vue', () => {
  it('畫出來 → 名稱是小標，欄名、每一列與合計，有色系的列名前面一個色點', () => {
    const wrapper = mount(BaseTable, { props: SPEND })
    expect(wrapper.attributes('aria-label')).toBe('支出・依分類')
    expect(wrapper.get(':scope > small').text()).toBe('支出・依分類')
    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual(['分類', '11 月', '12 月'])
    const first = wrapper.get('tbody tr')
    expect(first.findAll('th, td').map((x) => x.text())).toEqual(['餐飲', '5,480', '7,015'])
    expect(first.get('th [data-ui="dot"]').attributes('data-hue')).toBe('orange')
    expect(wrapper.get('tfoot').text()).toBe('合計6,7908,005')
  })

  it('每一格 → 字的高是按鈕的高、框線在外面，數字靠右，第一欄停在左邊、字靠左', () => {
    const cells = mount(BaseTable, { props: SPEND }).findAll('tbody tr:first-child > *')
    expect(cells[0]?.classes()).toEqual(
      expect.arrayContaining(['box-content', 'h-control', 'sticky', 'left-0', 'text-start']),
    )
    expect(cells[1]?.classes()).toEqual(expect.arrayContaining(['text-end', 'px-item']))
  })

  it('排序依據的那一欄 → aria-sort、強調色，名稱後面一個箭頭指出方向', () => {
    const down = mount(BaseTable, { props: { ...SPEND, sort: 2 } }).findAll('thead th')[2]
    expect(down?.attributes('aria-sort')).toBe('descending')
    expect(down?.classes()).toContain('text-(color:--tone-sky)')
    expect(down?.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:caret-down')
    const up = mount(BaseTable, { props: { ...SPEND, dir: 'ascending', sort: 1 } }).findAll(
      'thead th',
    )[1]
    expect(up?.findComponent({ name: 'BaseIcon' }).props('name')).toBe('ph:caret-up')
  })

  it('按了欄名與一列 → 發出 sort 與第幾欄、pick 與第幾列', async () => {
    const wrapper = mount(BaseTable, { props: SPEND })
    await wrapper.findAll('thead button')[1]?.trigger('click')
    await wrapper.findAll('tbody tr')[1]?.trigger('click')
    expect(wrapper.emitted('sort')).toEqual([[1]])
    expect(wrapper.emitted('pick')).toEqual([[1]])
  })

  it('選取的列 → aria-current、每一格疊上選取的底；其餘的列滑過時疊上滑過的底', () => {
    const rows = mount(BaseTable, { props: { ...SPEND, picked: 1 } }).findAll('tbody tr')
    expect(rows[1]?.attributes('aria-current')).toBe('true')
    expect(rows[1]?.get('td').classes()).toContain(
      'bg-[linear-gradient(var(--color-picked),var(--color-picked))]',
    )
    expect(rows[0]?.get('td').classes()).toContain(
      '[tr:hover>&]:bg-[linear-gradient(var(--color-fill-hover),var(--color-fill-hover))]',
    )
  })

  it('不能排序 → 欄名是字，沒有按鈕，左右的內距和下面的格子相同', () => {
    const wrapper = mount(BaseTable, { props: { ...SPEND, fixed: true } })
    expect(wrapper.find('thead button').exists()).toBe(false)
    expect(wrapper.get('thead th').text()).toBe('分類')
    expect(wrapper.findAll('thead th > span').every((x) => x.classes('px-item'))).toBe(true)
  })

  it('樹裡的列 → 列名帶 --depth，每多一層往右縮一個圖示的寬', () => {
    const wrapper = mount(BaseTable, {
      props: { head: ['科目', '12 月'], rows: [{ cells: ['980,000'], depth: 2, name: '活存' }] },
    })
    const th = wrapper.get('tbody th')
    expect(th.attributes('style')).toContain('--depth: 2')
    expect(th.classes()).toEqual(
      expect.arrayContaining([
        '[--indent:var(--spacing-icon)]',
        'ps-[calc(var(--spacing-item)+var(--depth,0)*var(--indent))]',
      ]),
    )
  })

  it('捲動過 → data-scrolled，第一欄有表面的底與右邊一條框線；捲回開頭 → 沒有', async () => {
    const wrapper = mount(BaseTable, { props: SPEND })
    const box = wrapper.get('[data-scroll]')
    box.element.scrollLeft = 40
    await box.trigger('scroll')
    expect(box.attributes('data-scrolled')).toBe('')
    expect(wrapper.get('tbody th').classes()).toContain('bg-surface')
    box.element.scrollLeft = 0
    await box.trigger('scroll')
    expect(box.attributes('data-scrolled')).toBeUndefined()
  })

  it('每一格的 slot → 收到字、第幾列與第幾欄，合計那一列沒有第幾列', () => {
    const wrapper = mount(BaseTable, {
      props: SPEND,
      slots: {
        cells: ({ column, row, text }: { column: number; row?: number; text: string }) =>
          h('b', `${row ?? '-'}:${column}:${text}`),
      },
    })
    expect(wrapper.findAll('td b').map((b) => b.text())).toEqual([
      '0:0:5,480',
      '0:1:7,015',
      '1:0:1,310',
      '1:1:990',
      '-:0:6,790',
      '-:1:8,005',
    ])
  })
})
