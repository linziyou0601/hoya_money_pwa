/** SectionKeypad.vue 的測試：算式與數字鍵盤，按一個鍵送出那一個鍵的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { KeypadSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionKeypad from '../SectionKeypad.vue'

/** 一段：打了 12+3 的鍵盤 */
const SECTION: KeypadSection = {
  key: 'pad',
  pad: {
    extra: [],
    on: { cursor: { type: 'cursor' }, key: { type: 'key' } },
    unit: 'TWD',
    value: '15',
    view: [
      { k: 'num', text: '12' },
      { k: 'op', text: '+' },
      { k: 'num', text: '3' },
      { k: 'caret' },
    ],
  },
  ui: 'keypad',
}

describe('SectionKeypad.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('算式 → 上面是打了什麼與算出來的數字，鍵寫在 data-key', () => {
    const wrapper = mount(SectionKeypad, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('typing-pad')
    expect(wrapper.attributes('data-key')).toBe('pad')
    expect(wrapper.get('[data-ui="formula"]').text()).toBe('12+3')
    expect(wrapper.get('[data-typing]').text()).toContain('15TWD')
    wrapper.unmount()
  })

  it('按數字鍵盤的 7 → 送出那一個鍵', async () => {
    const wrapper = mount(SectionKeypad, { props: { section: SECTION } })
    await wrapper.get('[data-ui="keypad"] [data-key="7"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ key: '7', type: 'key' }]])
    wrapper.unmount()
  })
})
