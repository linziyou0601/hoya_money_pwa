/** SectionCalendar.vue 的測試：一個月的每一天，按了一天送出那一天，按了上個月、下個月、上一年與下一年送出翻到哪一個月 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { CalendarSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionCalendar from '../SectionCalendar.vue'

/** 一段：2026 年 12 月 */
const SECTION: CalendarSection = {
  calendar: {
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
  },
  key: 'calendar',
  ui: 'calendar',
}

describe('SectionCalendar.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('十二月 → 每一天一格，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCalendar, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('calendar')
    expect(wrapper.attributes('data-key')).toBe('calendar')
    expect(wrapper.find('[data-day="2026-12-31"]').exists()).toBe(true)
  })

  it('按一天、上一年、上個月、下個月與下一年 → 送出那一天與翻到哪一個月', async () => {
    const wrapper = mount(SectionCalendar, { props: { section: SECTION } })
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
