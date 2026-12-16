/** SectionSpan.vue 的測試：一排建議的期間，自訂時多一排起與訖的按鈕，按了一顆送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { SpanSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionSpan from '../SectionSpan.vue'

/** 按了自訂送出的事件 */
const CUSTOM: AppEvent = { custom: true, type: 'span' }

/** 一段：全部與自訂，選了全部 */
const SECTION: SpanSection = {
  key: 'span',
  picker: {
    options: [
      { key: 'all', name: '全部', on: { press: { type: 'span', value: null } }, selected: true },
      { key: 'custom', name: '自訂', on: { press: CUSTOM } },
    ],
    text: '全部',
  },
  ui: 'span',
}

describe('SectionSpan.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('預設的期間 → 一排建議的籤，選了的按下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionSpan, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('span-picker')
    expect(wrapper.attributes('data-key')).toBe('span')
    expect(
      wrapper.findAll('[data-ui="chip"]').map((chip) => chip.attributes('aria-pressed')),
    ).toEqual(['true', 'false'])
  })

  it('按了自訂 → 送出它的事件', async () => {
    const wrapper = mount(SectionSpan, { props: { section: SECTION } })
    await wrapper.findAll('[data-ui="chip"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[CUSTOM]])
  })

  it('自訂 → 多一排起訖的按鈕，按了訖送出開月曆', async () => {
    const section: SpanSection = {
      ...SECTION,
      picker: {
        ...SECTION.picker,
        custom: {
          since: {
            name: '由',
            on: { press: { type: 'open', what: 'since' } },
            value: '2026/11/25',
          },
          until: {
            name: '到',
            on: { press: { type: 'open', what: 'until' } },
            value: '2027/01/24',
          },
        },
      },
    }
    const wrapper = mount(SectionSpan, { props: { section } })
    const ends = wrapper.findAll('[data-ui="switches"] > [data-ui="button"]')
    expect(ends).toHaveLength(2)
    await ends[1]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'open', what: 'until' }]])
  })
})
