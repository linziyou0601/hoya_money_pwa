/** SectionCompare.vue 的測試：對照的表欄名是字、不能排序，每一格是字 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { CompareSection } from '@/types/sections'

import SectionCompare from '../SectionCompare.vue'

/** 一段：還原之前本機與備份各有多少 */
const SECTION: CompareSection = {
  head: ['項目', '本機', '備份'],
  key: 'compare',
  name: '兩份帳本',
  rows: [
    { cells: ['12', '15'], name: '交易' },
    { cells: ['4', '4'], name: '科目' },
  ],
  ui: 'compare',
}

describe('SectionCompare.vue', () => {
  it('對照 → 名稱寫成小標，每一列的名稱與格子都是字，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCompare, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('table')
    expect(wrapper.attributes('data-key')).toBe('compare')
    expect(wrapper.text()).toContain('兩份帳本')
    expect(wrapper.findAll('tbody tr').map((row) => row.text())).toEqual(['交易1215', '科目44'])
  })

  it('欄名 → 不能排序，沒有事件', () => {
    const wrapper = mount(SectionCompare, { props: { section: SECTION } })
    expect(wrapper.find('thead button').exists()).toBe(false)
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
