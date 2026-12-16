/** BaseCalendar.vue 的測試：年月與一週由指定的那一天開始，今天、選取、有交易的日子與別的月份各有標記；按一天、上個月、下個月發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseCalendar from '../BaseCalendar.vue'

/** 2026 年 12 月，一週由星期一開始，今天 7 號、選了 25 號、10 號有交易 */
const PROPS = {
  marks: ['2026-12-10'],
  month: 12,
  picked: '2026-12-25',
  today: '2026-12-07',
  weekStart: 1,
  year: 2026,
}

describe('BaseCalendar.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('年月與星期幾 → 照語系寫，一週由星期一開始', () => {
    const wrapper = mount(BaseCalendar, { props: PROPS })
    expect(wrapper.get('header b').text()).toBe('2026 年 12 月')
    expect(wrapper.findAll('[data-week]').map((x) => x.text())).toEqual([
      '一',
      '二',
      '三',
      '四',
      '五',
      '六',
      '日',
    ])
  })

  it('今天、選取、有交易的日子與別的月份 → 各自的標記', () => {
    const wrapper = mount(BaseCalendar, { props: PROPS })
    const day = (d: string) => wrapper.get(`[data-day="${d}"]`)
    expect(day('2026-12-07').attributes('aria-current')).toBe('date')
    expect(day('2026-12-25').attributes('aria-pressed')).toBe('true')
    expect(day('2026-12-25').classes()).toContain('bg-accent')
    expect(day('2026-12-10').attributes('data-mark')).toBe('')
    expect(day('2026-11-30').attributes('data-out')).toBe('')
    expect(day('2026-11-30').classes()).toContain('text-faint')
  })

  it('按一天、上個月、下個月 → 發出 pick、prev、next', async () => {
    const wrapper = mount(BaseCalendar, { props: PROPS })
    await wrapper.get('[data-day="2026-12-31"]').trigger('click')
    const [prev, next] = wrapper.findAll('header [data-ui="button"]')
    await prev?.trigger('click')
    await next?.trigger('click')
    expect(wrapper.emitted('pick')).toEqual([['2026-12-31']])
    expect(wrapper.emitted('prev')).toHaveLength(1)
    expect(wrapper.emitted('next')).toHaveLength(1)
  })
})
