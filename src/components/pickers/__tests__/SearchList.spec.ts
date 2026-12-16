/** SearchList.vue 的測試：每一個項目畫成清單的列，選取的那一列標選取；打字時不畫樹的層；按了一列送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { SearchListProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SearchList from '../SearchList.vue'

/** 銀行底下一個活存，選了活存 */
const LIST: SearchListProps = {
  hint: '搜尋帳戶',
  items: [
    { key: 'bank', name: '銀行', on: { press: { id: 'bank', type: 'pick', what: 'from' } } },
    {
      depth: 1,
      key: 'bankA',
      name: '活存',
      note: '資產 / 銀行',
      on: { press: { id: 'bankA', type: 'pick', what: 'from' } },
      selected: true,
    },
  ],
  query: '',
}

describe('SearchList.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個項目 → 一列，有層的往右縮，選了的標選取', () => {
    const rows = mount(SearchList, { props: { list: LIST } }).findAll('[data-ui="row"]')
    expect(rows.map((row) => row.attributes('data-key'))).toEqual(['bank', 'bankA'])
    expect(rows[1]?.attributes('style')).toContain('--depth: 1')
    expect(rows[1]?.attributes('aria-current')).toBe('true')
  })

  it('打了關鍵字 → 只留符合的，不畫樹的層', () => {
    const rows = mount(SearchList, { props: { list: { ...LIST, query: '活存' } } }).findAll(
      '[data-ui="row"]',
    )
    expect(rows.map((row) => row.attributes('data-key'))).toEqual(['bankA'])
    expect(rows[0]?.attributes('style') ?? '').not.toContain('--depth')
  })

  it('按了一列 → 送出它的事件', async () => {
    const wrapper = mount(SearchList, { props: { list: LIST } })
    const row = wrapper.get('[data-key="bankA"]')
    await (row.find('[data-hit]').exists() ? row.get('[data-hit]') : row).trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ id: 'bankA', type: 'pick', what: 'from' }]])
  })
})
