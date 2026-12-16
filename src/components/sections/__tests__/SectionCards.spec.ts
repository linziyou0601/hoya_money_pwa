/** SectionCards.vue 的測試：每一列是一張卡，卡和卡分開，按了一列送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { CardsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionCards from '../SectionCards.vue'

/** 按了第二列送出的事件 */
const RIDE: AppEvent = { id: 'ride', type: 'node' }

/** 一段：餐飲與交通 */
const SECTION: CardsSection = {
  key: 'cards',
  rows: [
    { key: 'food', name: '餐飲', on: { press: { id: 'food', type: 'node' } } },
    { key: 'ride', name: '交通', on: { press: RIDE } },
  ],
  ui: 'cards',
}

describe('SectionCards.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一列 → 分開的清單裡的一張卡，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCards, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('list')
    expect(wrapper.attributes('data-cards')).toBeDefined()
    expect(wrapper.attributes('data-key')).toBe('cards')
    expect(wrapper.findAll('[data-ui="row"]')).toHaveLength(2)
  })

  it('按了第二列 → 送出它的事件', async () => {
    const wrapper = mount(SectionCards, { props: { section: SECTION } })
    await wrapper.get('[data-key="ride"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[RIDE]])
  })
})
