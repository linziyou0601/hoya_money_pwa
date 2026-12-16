/** SectionChips.vue 的測試：一排可以按的籤，選取的按下，按了有事件的送出它的事件，沒有事件的不送 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ChipsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionChips from '../SectionChips.vue'

/** 按了家庭送出的事件 */
const FAMILY: AppEvent = { id: '家庭', type: 'fold' }

/** 一段：家庭有事件並選了，旅行沒有事件 */
const SECTION: ChipsSection = {
  items: [{ name: '家庭', on: { press: FAMILY }, selected: true }, { name: '旅行' }],
  key: 'chips',
  ui: 'chips',
}

describe('SectionChips.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一顆 → 一顆籤，選取的按下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionChips, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('strip')
    expect(wrapper.attributes('data-key')).toBe('chips')
    expect(
      wrapper.findAll('[data-ui="chip"]').map((chip) => chip.attributes('aria-pressed')),
    ).toEqual(['true', 'false'])
  })

  it('按了有事件的與沒有事件的 → 只送出有事件的', async () => {
    const wrapper = mount(SectionChips, { props: { section: SECTION } })
    for (const chip of wrapper.findAll('[data-ui="chip"]')) await chip.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[FAMILY]])
  })
})
