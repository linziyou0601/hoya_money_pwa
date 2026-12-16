/** SectionFigures.vue 的測試：幾張數字卡並排，按了有事件的一張送出它的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { FiguresSection } from '@/types/sections'

import SectionFigures from '../SectionFigures.vue'

/** 按了本月支出送出的事件 */
const SPEND: AppEvent = { id: 'spend', type: 'lens' }

/** 一段：淨資產與本月支出 */
const SECTION: FiguresSection = {
  cards: [
    { amount: { decimals: 0, value: 120000 }, key: 'net', name: '淨資產' },
    { amount: { decimals: 0, value: 3200 }, key: 'spend', name: '本月支出', on: { press: SPEND } },
  ],
  key: 'figures',
  ui: 'figures',
}

describe('SectionFigures.vue', () => {
  it('每一張 → 並排的數字卡，鍵寫在 data-key', () => {
    const wrapper = mount(SectionFigures, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('figures')
    expect(wrapper.attributes('data-key')).toBe('figures')
    expect(wrapper.findAll('[data-ui="figure"]').map((one) => one.attributes('data-key'))).toEqual([
      'net',
      'spend',
    ])
  })

  it('按了本月支出 → 送出它的事件', async () => {
    const wrapper = mount(SectionFigures, { props: { section: SECTION } })
    await wrapper.findAll('[data-ui="card"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[SPEND]])
  })
})
