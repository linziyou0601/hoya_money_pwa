/** SectionEmpty.vue 的測試：空的狀態寫名稱與說明，唯一能做的那一顆一律寫名稱，按了送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { EmptySection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionEmpty from '../SectionEmpty.vue'

/** 按了那一顆送出的事件 */
const ADD: AppEvent = { type: 'new' }

/** 一段：沒有交易，可以記一筆 */
const SECTION: EmptySection = {
  action: { icon: 'ph:plus', iconOnly: true, key: 'new', name: '記一筆', on: { press: ADD } },
  icon: 'ph:receipt',
  key: 'empty',
  name: '還沒有交易',
  note: '記下第一筆',
  ui: 'empty',
}

describe('SectionEmpty.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('有那一顆 → 名稱與說明寫出來，按鈕寫名稱，按了送出它的事件', async () => {
    const wrapper = mount(SectionEmpty, { props: { section: SECTION } })
    expect(wrapper.attributes('data-key')).toBe('empty')
    expect(wrapper.text()).toContain('還沒有交易')
    expect(wrapper.text()).toContain('記下第一筆')
    const button = wrapper.get('[data-ui="button"]')
    expect(button.attributes('data-icon-only')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[ADD]])
  })

  it('沒有那一顆 → 沒有按鈕', () => {
    const wrapper = mount(SectionEmpty, { props: { section: { ...SECTION, action: undefined } } })
    expect(wrapper.find('[data-ui="button"]').exists()).toBe(false)
  })
})
