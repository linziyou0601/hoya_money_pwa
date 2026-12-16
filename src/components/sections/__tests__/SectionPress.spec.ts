/** SectionPress.vue 的測試：只有一列時整列是設定的按鈕，帶著清除、說明或問題時列與下面一行放在一起，按了列與清除各送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { PressSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionPress from '../SectionPress.vue'

/** 按了列送出的事件 */
const OPEN: AppEvent = { type: 'open', what: 'badge' }

/** 按了清除送出的事件 */
const CLEAR: AppEvent = { id: 'badge', type: 'fold' }

/** 一段：徽章，有樣子 */
const SECTION: PressSection = {
  face: { badge: { main: 'ph:bank' }, hue: 'sky', name: '活存' },
  key: 'badge',
  name: '徽章',
  on: { press: OPEN },
  ui: 'press',
  value: '銀行',
}

describe('SectionPress.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('只有一列 → 整列是設定的按鈕，值的前面畫樣子，按了送出打開挑選', async () => {
    const wrapper = mount(SectionPress, { props: { section: SECTION } })
    const row = wrapper.get('[data-ui="setting"]')
    expect([row.element.tagName, row.attributes('data-key')]).toEqual(['BUTTON', 'badge'])
    expect(wrapper.find('[data-ui="pick-row"]').exists()).toBe(false)
    expect(row.find('[data-value] [data-ui="badge"]').exists()).toBe(true)
    await row.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })

  it('可以清掉、有問題 → 列尾一顆清除，下面一行寫問題；按了清除只送出清除', async () => {
    const wrapper = mount(SectionPress, {
      props: { section: { ...SECTION, on: { clear: CLEAR, press: OPEN }, problem: '還沒選' } },
    })
    expect(wrapper.get('[data-ui="pick-row"]').attributes('data-key')).toBe('badge')
    expect(wrapper.get('p').text()).toBe('還沒選')
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[CLEAR]])
  })
})
