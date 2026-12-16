/** BaseTimeline.vue 的測試：上下兩側、靠太近的往外排、寫日子的那幾天、今天與引線 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TimelineEvent } from '@/types/parts'

import BaseTimeline from '../BaseTimeline.vue'

/** 每一件事 */
const EVENTS: TimelineEvent[] = [
  { day: '2026-12-05', name: '薪水', value: 52000 },
  { day: '2026-12-10', hue: 'yellow', name: '房租', value: -18000 },
  { day: '2026-12-11', name: '電費', value: -1200 },
  { day: '2026-12-29', kind: 'outflow', name: '保費', note: '入帳時填' },
]

describe('BaseTimeline.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('流出在上方、流入在下方 → 靠太近的往外排一列，太靠右緣的寫在左邊，沒有數字的提示寫說明', () => {
    const wrapper = mount(BaseTimeline, {
      props: {
        events: EVENTS,
        from: '2026-12-01',
        title: '入帳',
        to: '2026-12-31',
        today: '2026-12-10',
      },
    })
    const ships = wrapper.findAll('[data-event]')
    expect(ships.map((s) => [s.text(), s.attributes('data-side'), s.attributes('style')])).toEqual([
      ['房租', 'above', '--lane: 0; left: 30.6452%;'],
      ['電費', 'above', '--lane: 1; left: 33.871%;'],
      ['保費', 'above', '--lane: 0; left: 91.9355%;'],
      ['薪水', 'below', '--lane: 0; left: 14.5161%;'],
    ])
    expect(ships[2]?.attributes('data-flip')).toBe('')
    expect(JSON.parse(ships[2]?.attributes('data-tip') ?? '')).toEqual([
      '保費',
      '2026-12-29',
      '入帳時填',
    ])
    expect(wrapper.findAll('[data-tick]')).toHaveLength(31)
    expect(wrapper.findAll('[data-date]').map((d) => d.text())).toEqual([
      '12/1',
      '5',
      '10',
      '15',
      '20',
      '25',
      '30',
    ])
    expect(wrapper.find('[data-today]').exists()).toBe(true)
  })

  it('引線是色系 → 引線的顏色照色系；不畫引線 → 沒有引線', () => {
    const hue = mount(BaseTimeline, {
      props: { events: EVENTS, from: '2026-12-01', lines: 'hue', title: '入帳', to: '2026-12-31' },
    })
    expect(hue.get('[data-event]').classes()).toContain(
      'before:border-l-[color:var(--color-hue,var(--color-accent))]',
    )
    const none = mount(BaseTimeline, {
      props: { events: EVENTS, from: '2026-12-01', lines: 'none', title: '入帳', to: '2026-12-31' },
    })
    expect(
      none
        .get('[data-event]')
        .classes()
        .some((c) => c.startsWith('before:')),
    ).toBe(false)
    expect(none.find('[data-today]').exists()).toBe(false)
  })
})
