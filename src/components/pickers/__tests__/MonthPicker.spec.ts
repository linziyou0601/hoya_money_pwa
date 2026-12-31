/** MonthPicker.vue 的測試：按一天送出那一天，按上個月、下個月、上一年與下一年送出翻到哪一個月 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { CalendarPickProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import MonthPicker from '../MonthPicker.vue'

/** 2026 年 12 月 */
const CALENDAR: CalendarPickProps = {
  marks: [],
  month: 12,
  on: {
    next: { type: 'month', value: '2027-01' },
    nextYear: { type: 'month', value: '2027-12' },
    pick: { type: 'day' },
    prev: { type: 'month', value: '2026-11' },
    prevYear: { type: 'month', value: '2025-12' },
  },
  today: '2026-12-07',
  weekStart: 0,
  year: 2026,
}

describe('MonthPicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按一天 → 送出那一天；按上一年、上個月、下個月、下一年 → 送出翻到哪一個月', async () => {
    const wrapper = mount(MonthPicker, { props: { calendar: CALENDAR } })
    await wrapper.get('[data-day="2026-12-25"]').trigger('click')
    for (const button of wrapper.findAll('header [data-ui="button"]')) await button.trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'day', value: '2026-12-25' }],
      [{ type: 'month', value: '2025-12' }],
      [{ type: 'month', value: '2026-11' }],
      [{ type: 'month', value: '2027-01' }],
      [{ type: 'month', value: '2027-12' }],
    ])
  })
})
