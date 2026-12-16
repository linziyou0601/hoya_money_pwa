/** SectionEntryHead.vue 的測試：記帳單的表頭畫總金額、日期與時間的小籤與備註，按了小籤與打了備註各送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { EntryHeadSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionEntryHead from '../SectionEntryHead.vue'

/** 一段：台幣活存換美元的表頭 */
const SECTION: EntryHeadSection = {
  head: {
    name: '總金額',
    note: {
      hint: '寫下這一筆是什麼',
      name: '備註',
      on: { change: { type: 'note' } },
      value: '',
    },
    sub: '換成 1,000.00 USD',
    total: { decimals: 0, unit: 'TWD', value: 32000 },
    when: [
      {
        icon: 'ph:calendar-blank',
        key: 'day',
        name: '2026/12/07',
        on: { press: { type: 'open', what: 'day' } },
      },
      {
        icon: 'ph:clock',
        key: 'time',
        name: '12:00',
        on: { press: { type: 'open', what: 'time' } },
      },
    ],
  },
  key: 'head',
  ui: 'entry-head',
}

describe('SectionEntryHead.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('表頭 → 總金額、兩顆小籤與備註，鍵寫在 data-key', () => {
    const wrapper = mount(SectionEntryHead, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('entry-head')
    expect(wrapper.attributes('data-key')).toBe('head')
    expect(wrapper.get('[data-ui="total"] [data-ui="amount"]').text()).toContain('32,000')
    expect(wrapper.findAll('[data-when] [data-ui="button"]')).toHaveLength(2)
  })

  it('按了時間的小籤、打了備註 → 送出彈出挑選與修改備註的事件', async () => {
    const wrapper = mount(SectionEntryHead, { props: { section: SECTION } })
    await wrapper.get('[data-key="time"]').trigger('click')
    await wrapper.get('textarea').setValue('換美元')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'open', what: 'time' }],
      [{ type: 'note', value: '換美元' }],
    ])
  })
})
