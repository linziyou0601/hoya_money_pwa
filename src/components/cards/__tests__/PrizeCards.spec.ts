/** PrizeCards.vue 的測試：每一張成就卡排成一片，按了一張送出那一張的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { PrizeCardProps } from '@/types/widgets'

import PrizeCards from '../PrizeCards.vue'

/** 按了第二張送出的事件 */
const WEEK: AppEvent = { id: '@h_s7', type: 'prize' }

/** 記帳的天數與一週的成就卡 */
const CARDS: PrizeCardProps[] = [
  {
    badge: {},
    hue: 'green',
    key: '@h_days',
    name: '記帳的天數',
    note: '45 / 60',
    on: { press: { id: '@h_days', type: 'prize' } },
  },
  { badge: {}, hue: 'sky', key: '@h_s7', name: '一週', note: '還差 2', on: { press: WEEK } },
]

describe('PrizeCards.vue', () => {
  it('記帳的天數與一週 → 排成一片，按了一週送出那一張的事件', async () => {
    const wrapper = mount(PrizeCards, {
      global: { stubs: { SceneThumb: true } },
      props: { cards: CARDS },
    })
    expect(wrapper.attributes('data-ui')).toBe('prizes')
    expect(wrapper.findAll('[data-ui="prize"]')).toHaveLength(2)
    await wrapper.findAll('[data-ui="prize"] > [data-ui="card"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[WEEK]])
  })
})
