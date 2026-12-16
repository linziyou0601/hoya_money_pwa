/** SectionList.vue 的測試：每一列畫成清單的列，放在設定的卡裡時排成一張卡，按了一列送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ListSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionList from '../SectionList.vue'

/** 按了餐飲送出的事件 */
const FOOD: AppEvent = { id: 'food', type: 'node' }

/** 一段：餐飲與交通 */
const SECTION: ListSection = {
  key: 'nodes',
  rows: [
    { key: 'food', name: '餐飲', on: { press: FOOD } },
    { key: 'ride', name: '交通', on: { press: { id: 'ride', type: 'node' } } },
  ],
  ui: 'list',
}

describe('SectionList.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('一般的清單 → 每一列緊接著，按了一列送出它的事件', async () => {
    const wrapper = mount(SectionList, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="nodes"]').attributes('data-ui')).toBe('list')
    expect(wrapper.findAll('[data-ui="row"]').map((row) => row.attributes('data-key'))).toEqual([
      'food',
      'ride',
    ])
    await wrapper.get('[data-key="food"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[FOOD]])
  })

  it('放在設定的卡裡 → 排成設定的卡', () => {
    const wrapper = mount(SectionList, { props: { section: { ...SECTION, card: true } } })
    expect(wrapper.get('[data-key="nodes"]').attributes('data-ui')).toBe('settings')
    expect(wrapper.findAll('[data-ui="row"]')).toHaveLength(2)
  })
})
