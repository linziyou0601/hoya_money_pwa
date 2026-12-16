/** NumberCards.vue 的測試：每一張數字卡並排畫出來，按了一張送出那一張的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { NumberCardProps } from '@/types/widgets'

import NumberCards from '../NumberCards.vue'

/** 按了第二張送出的事件 */
const SPEND: AppEvent = { id: 'spend', type: 'lens' }

/** 淨資產與本月支出的數字卡 */
const CARDS: NumberCardProps[] = [
  { amount: { decimals: 0, value: 120000 }, key: 'net', name: '淨資產' },
  { amount: { decimals: 0, value: 3200 }, key: 'spend', name: '本月支出', on: { press: SPEND } },
]

describe('NumberCards.vue', () => {
  it('淨資產與本月支出 → 並排畫出每一張，鍵各自寫著', () => {
    const wrapper = mount(NumberCards, { props: { cards: CARDS } })
    expect(wrapper.attributes('data-ui')).toBe('figures')
    expect(wrapper.findAll('[data-ui="figure"]').map((one) => one.attributes('data-key'))).toEqual([
      'net',
      'spend',
    ])
  })

  it('按了第二張 → 送出那一張的事件', async () => {
    const wrapper = mount(NumberCards, { props: { cards: CARDS } })
    await wrapper.findAll('[data-ui="card"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[SPEND]])
  })
})
