/** PrizeCard.vue 的測試：一般的成就卡是一張可以按的卡，底窗裡是 3D 的徽章，分級的貼一塊 Lv 的牌，按了送出卡的事件；放大的一張沒有卡、名稱是標題字 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { PrizeCardProps } from '@/types/widgets'

import PrizeCard from '../PrizeCard.vue'

/** 3D 的徽章在測試裡不拍 */
const STUBS = { SceneThumb: true }

/** 按了送出的事件 */
const OPEN: AppEvent = { id: '@h_days', type: 'prize' }

/** 分級的一張，第 3 級 */
const CARD: PrizeCardProps = {
  badge: { main: 'ph:calendar-check' },
  count: 3,
  done: true,
  hue: 'green',
  key: '@h_days',
  meter: { value: 0.5 },
  name: '記帳的天數',
  note: '45 / 60',
  on: { press: OPEN },
}

describe('PrizeCard.vue', () => {
  it('分級的一張 → 底窗是達成的樣子，右下角一塊 Lv 的牌，按了送出卡的事件', async () => {
    const wrapper = mount(PrizeCard, { global: { stubs: STUBS }, props: { card: CARD } })
    expect(wrapper.get('[data-frame] > [data-well]').attributes('data-done')).toBe('')
    expect(wrapper.get('[data-level]').text()).toBe('Lv.3')
    await wrapper.get('[data-ui="card"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })

  it('沒有級 → 沒有牌；還沒開啟 → 卡淡掉', () => {
    const wrapper = mount(PrizeCard, {
      global: { stubs: STUBS },
      props: { card: { ...CARD, away: true, count: undefined } },
    })
    expect(wrapper.find('[data-level]').exists()).toBe(false)
    expect(wrapper.get('[data-ui="card"]').attributes('data-away')).toBe('')
  })

  it('放大的一張 → 沒有卡與底窗，名稱是標題字，還沒開啟的標 data-away', () => {
    const wrapper = mount(PrizeCard, {
      global: { stubs: STUBS },
      props: { card: { ...CARD, away: true, large: true } },
    })
    expect(wrapper.find('[data-ui="card"]').exists()).toBe(false)
    expect(wrapper.attributes('data-large')).toBe('')
    expect(wrapper.attributes('data-away')).toBe('')
    expect(wrapper.get('[data-size="title"]').text()).toBe('記帳的天數')
  })
})
