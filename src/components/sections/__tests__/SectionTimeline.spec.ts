/** SectionTimeline.vue 的測試：一條刻度線，每一件事是一艘船與名稱，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { TimelineSection } from '@/types/sections'

import SectionTimeline from '../SectionTimeline.vue'

/** 一段：十二月的薪水與房租 */
const SECTION: TimelineSection = {
  key: 'timeline',
  timeline: {
    events: [
      { day: '2026-12-05', name: '薪水', value: 52000 },
      { day: '2026-12-10', name: '房租', value: -18000 },
    ],
    from: '2026-12-01',
    title: '入帳',
    to: '2026-12-31',
    today: '2026-12-10',
  },
  ui: 'timeline',
}

describe('SectionTimeline.vue', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', function () {
      return { disconnect: () => {}, observe: () => {} }
    })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('每一件事 → 一艘船與名稱，流出在上方、流入在下方，鍵寫在 data-key', () => {
    const wrapper = mount(SectionTimeline, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('chart')
    expect(wrapper.attributes('data-key')).toBe('timeline')
    expect(
      wrapper.findAll('[data-event]').map((ship) => [ship.text(), ship.attributes('data-side')]),
    ).toEqual([
      ['房租', 'above'],
      ['薪水', 'below'],
    ])
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
