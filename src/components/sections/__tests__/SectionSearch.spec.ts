/** SectionSearch.vue 的測試：每一個項目畫成清單的列，打了關鍵字只留符合的，按了一列送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { SearchSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionSearch from '../SectionSearch.vue'

/** 一段：銀行底下一個活存 */
const SECTION: SearchSection = {
  key: 'accounts',
  list: {
    hint: '搜尋帳戶',
    items: [
      { key: 'bank', name: '銀行', on: { press: { id: 'bank', type: 'pick', what: 'from' } } },
      {
        depth: 1,
        key: 'bankA',
        name: '活存',
        on: { press: { id: 'bankA', type: 'pick', what: 'from' } },
      },
    ],
    query: '',
  },
  ui: 'search',
}

describe('SectionSearch.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個項目 → 一列，鍵寫在 data-key', () => {
    const wrapper = mount(SectionSearch, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('picker')
    expect(wrapper.attributes('data-key')).toBe('accounts')
    expect(wrapper.findAll('[data-ui="row"]').map((row) => row.attributes('data-key'))).toEqual([
      'bank',
      'bankA',
    ])
  })

  it('打了關鍵字 → 只留符合的列', () => {
    const section: SearchSection = { ...SECTION, list: { ...SECTION.list, query: '活存' } }
    const wrapper = mount(SectionSearch, { props: { section } })
    expect(wrapper.findAll('[data-ui="row"]').map((row) => row.attributes('data-key'))).toEqual([
      'bankA',
    ])
  })

  it('按了一列 → 送出它的事件', async () => {
    const wrapper = mount(SectionSearch, { props: { section: SECTION } })
    const row = wrapper.get('[data-key="bankA"]')
    await (row.find('[data-hit]').exists() ? row.get('[data-hit]') : row).trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ id: 'bankA', type: 'pick', what: 'from' }]])
  })
})
