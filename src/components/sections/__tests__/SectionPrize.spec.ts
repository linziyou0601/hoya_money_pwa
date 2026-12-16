/** SectionPrize.vue 的測試：一張成就卡寫名稱與說明，按了卡送出它的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { PrizeSection } from '@/types/sections'

import SectionPrize from '../SectionPrize.vue'

/** 3D 的徽章在測試裡不拍 */
const STUBS = { SceneThumb: true }

/** 按了卡送出的事件 */
const OPEN: AppEvent = { id: '@h_days', type: 'prize' }

/** 一段：記帳的天數，達成 */
const SECTION: PrizeSection = {
  card: {
    badge: { main: 'ph:calendar-check' },
    done: true,
    hue: 'green',
    key: '@h_days',
    name: '記帳的天數',
    note: '45 / 60',
    on: { press: OPEN },
  },
  key: 'prize',
  ui: 'prize',
}

describe('SectionPrize.vue', () => {
  it('一張成就卡 → 寫名稱與說明，鍵寫在 data-key', () => {
    const wrapper = mount(SectionPrize, { global: { stubs: STUBS }, props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('prize')
    expect(wrapper.attributes('data-key')).toBe('prize')
    expect(wrapper.text()).toContain('記帳的天數')
    expect(wrapper.text()).toContain('45 / 60')
  })

  it('按了卡 → 送出它的事件', async () => {
    const wrapper = mount(SectionPrize, { global: { stubs: STUBS }, props: { section: SECTION } })
    await wrapper.get('[data-ui="card"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })
})
