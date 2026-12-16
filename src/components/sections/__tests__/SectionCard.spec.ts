/** SectionCard.vue 的測試：設定的列排成一張卡，打開挑選的列與選項各是卡裡的一列，按了送出那一列的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { CardSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionCard from '../SectionCard.vue'

/** 按了打開挑選送出的事件 */
const OPEN: AppEvent = { type: 'open', what: 'day' }

/** 一段：歸帳的日期與標籤 */
const SECTION: CardSection = {
  key: 'more',
  rows: [
    { key: 'day', name: '歸帳的日期', on: { press: OPEN }, ui: 'press', value: '今天' },
    {
      key: 'kind',
      name: '分攤',
      options: [{ key: 'no', name: '不分攤', on: { press: { field: 'spread', type: 'set' } } }],
      ui: 'choice',
    },
  ],
  ui: 'card',
}

describe('SectionCard.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('畫出來 → 一張設定的卡，每一列是卡裡的一列，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCard, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('settings')
    expect(wrapper.attributes('data-key')).toBe('more')
    expect(wrapper.findAll(':scope > [data-key]').map((x) => x.attributes('data-key'))).toEqual([
      'day',
      'kind',
    ])
  })

  it('按了打開挑選的列 → 送出那一列的事件', async () => {
    const wrapper = mount(SectionCard, { props: { section: SECTION } })
    await wrapper.get('[data-key="day"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })
})
