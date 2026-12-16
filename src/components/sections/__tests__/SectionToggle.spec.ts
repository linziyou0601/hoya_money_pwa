/** SectionToggle.vue 的測試：名稱、說明與問題寫在欄上，開關在下，按了送出換開關的事件，開或關由這裡補上 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ToggleSection } from '@/types/sections'

import SectionToggle from '../SectionToggle.vue'

/** 一段：隱藏金額，現在是關的 */
const SECTION: ToggleSection = {
  key: 'mask',
  name: '隱藏金額',
  note: '畫面上的數字改寫成星號',
  on: { change: { type: 'mask', value: false } },
  ui: 'toggle',
  value: false,
}

describe('SectionToggle.vue', () => {
  it('開關 → 名稱與說明寫在欄上，開關在下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionToggle, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('field')
    expect(wrapper.attributes('data-key')).toBe('mask')
    expect(wrapper.get('[data-label]').text()).toBe('隱藏金額')
    expect(wrapper.get('p').text()).toBe('畫面上的數字改寫成星號')
    expect(wrapper.get('[data-ui="toggle"]').attributes('aria-checked')).toBe('false')
  })

  it('寫在欄上的名稱 → 取代名稱', () => {
    const wrapper = mount(SectionToggle, { props: { section: { ...SECTION, label: '金額' } } })
    expect(wrapper.get('[data-label]').text()).toBe('金額')
  })

  it('現在是關的、按了 → 送出換成開的事件；現在是開的、按了 → 換成關的', async () => {
    const closed = mount(SectionToggle, { props: { section: SECTION } })
    await closed.get('[data-ui="toggle"]').trigger('click')
    expect(closed.emitted('send')).toEqual([[{ type: 'mask', value: true }]])
    const opened = mount(SectionToggle, { props: { section: { ...SECTION, value: true } } })
    await opened.get('[data-ui="toggle"]').trigger('click')
    expect(opened.emitted('send')).toEqual([[{ type: 'mask', value: false }]])
  })
})
