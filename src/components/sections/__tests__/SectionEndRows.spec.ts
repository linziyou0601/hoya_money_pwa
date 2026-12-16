/** SectionEndRows.vue 的測試：從與到一端一列，選了科目的那一端下面是數字與幣別，按了各送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { EndRowsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionEndRows from '../SectionEndRows.vue'

/** 按了數字送出的事件 */
const AMOUNT: AppEvent = { type: 'open', what: 'amount' }

/** 按了幣別送出的事件 */
const UNIT: AppEvent = { type: 'open', what: 'unit' }

/** 一段：從那一端選了活存，到那一端還沒選 */
const SECTION: EndRowsSection = {
  key: 'ends',
  rows: [
    {
      amount: { field: 'amount', on: { press: AMOUNT }, text: '320' },
      badge: { main: 'ph:bank' },
      hue: 'sky',
      key: 'from',
      main: '活存',
      on: { press: { type: 'open', what: 'from' } },
      side: '從',
      top: '從・銀行',
      unit: { field: 'unit', name: 'TWD', on: { press: UNIT } },
    },
    {
      empty: true,
      key: 'to',
      main: '選擇',
      on: { press: { type: 'open', what: 'to' } },
      side: '到',
      top: '到',
    },
  ],
  ui: 'end-rows',
}

describe('SectionEndRows.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('從與到 → 設定的卡，一端一列，鍵寫在 data-key', () => {
    const wrapper = mount(SectionEndRows, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('settings')
    expect(wrapper.attributes('data-key')).toBe('ends')
    expect(wrapper.find('[data-key="from"]').exists()).toBe(true)
    expect(wrapper.find('[data-key="to"]').exists()).toBe(true)
  })

  it('按了數字與幣別 → 各送出自己的事件', async () => {
    const wrapper = mount(SectionEndRows, { props: { section: SECTION } })
    await wrapper.get('[data-key="from"] [data-key="amount"]').trigger('click')
    await wrapper.get('[data-key="from"] [data-key="unit"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[AMOUNT], [UNIT]])
  })
})
