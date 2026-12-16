/** BaseMonths.vue 的測試：播放或暫停與現在看的月份，每一個月一格，正在看的是選取的底、這個月是強調色、年份寫在一年的第一格前面，按了發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import BaseButton from '../BaseButton.vue'
import BaseMonths from '../BaseMonths.vue'

/** 月份的回放的屬性：跨年的幾個月，看一月，這個月是二月 */
const PROPS = {
  label: '2027 年 1 月',
  months: [
    { full: '2026 年 12 月', key: '2026-12', name: '12', year: '2026' },
    { full: '2027 年 1 月', key: '2027-1', name: '1', selected: true, year: '2027' },
    { current: true, full: '2027 年 2 月', key: '2027-2', name: '2' },
  ],
  name: '月份的回放',
}

describe('BaseMonths.vue', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  it('每一個月 → 一格按鈕，正在看的按下、選取的底，這個月是強調色，提示是完整的月份', () => {
    const cells = mount(BaseMonths, { props: PROPS }).findAll('[data-key]')
    expect(cells.map((c) => c.attributes('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(cells[1]?.classes()).toContain('bg-picked')
    expect(cells[2]?.attributes('aria-current')).toBe('date')
    expect(cells[2]?.classes()).toContain('text-accent')
    expect(cells[0]?.attributes('data-tip')).toBe('["2026 年 12 月"]')
  })

  it('一年的第一格 → 前面寫年份', () => {
    const strip = mount(BaseMonths, { props: PROPS }).get('[data-strip]')
    expect([...strip.element.children].map((c) => c.textContent)).toEqual([
      '2026',
      '12',
      '2027',
      '1',
      '2',
    ])
  })

  it('播放中 → 暫停的按鈕；其餘 → 播放的按鈕', () => {
    const iconOf = (playing: boolean) =>
      mount(BaseMonths, { props: { ...PROPS, playing } })
        .findComponent(BaseButton)
        .props('icon')
    expect([iconOf(true), iconOf(false)]).toEqual(['ph:pause', 'ph:play'])
  })

  it('按了一格 → 發出 pick 與那一個月的鍵；按了播放 → 發出 play', async () => {
    const wrapper = mount(BaseMonths, { props: PROPS })
    await wrapper.findAll('[data-key]')[2]?.trigger('click')
    await wrapper.get('[data-head] button').trigger('click')
    expect(wrapper.emitted('pick')).toEqual([['2027-2']])
    expect(wrapper.emitted('play')).toHaveLength(1)
  })
})
