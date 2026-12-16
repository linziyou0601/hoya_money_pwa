/** SectionButtons.vue 的測試：一排按鈕一律寫名稱，只有圖示的動作也寫，按了一顆送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ButtonsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionButtons from '../SectionButtons.vue'

/** 按了匯出送出的事件 */
const EXPORT: AppEvent = { type: 'export' }

/** 一段：匯出是只有圖示的動作，清空是一般的動作 */
const SECTION: ButtonsSection = {
  actions: [
    { icon: 'ph:export', iconOnly: true, key: 'export', name: '匯出', on: { press: EXPORT } },
    { key: 'clear', name: '清空', on: { press: { type: 'wipe' } } },
  ],
  key: 'buttons',
  ui: 'buttons',
}

describe('SectionButtons.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個動作 → 一顆按鈕，只有圖示的也寫名稱，鍵寫在 data-key', () => {
    const wrapper = mount(SectionButtons, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('actions')
    expect(wrapper.attributes('data-key')).toBe('buttons')
    const buttons = wrapper.findAll('[data-ui="button"]')
    expect(buttons.map((button) => button.attributes('data-key'))).toEqual(['export', 'clear'])
    expect(buttons.map((button) => button.attributes('data-icon-only'))).toEqual([
      undefined,
      undefined,
    ])
    expect(buttons.map((button) => button.text())).toEqual(['匯出', '清空'])
  })

  it('按了匯出 → 送出它的事件', async () => {
    const wrapper = mount(SectionButtons, { props: { section: SECTION } })
    await wrapper.get('[data-key="export"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[EXPORT]])
  })
})
