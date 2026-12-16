/** SectionProgressHead.vue 的測試：左邊是時代的字與長條，右邊是財務自由的進度環，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ProgressHeadSection } from '@/types/sections'

import SectionProgressHead from '../SectionProgressHead.vue'

/** 一段：時代與財務自由 */
const SECTION: ProgressHeadSection = {
  head: {
    era: { meter: 0.4, name: '時代', note: '淨值 10 萬 到 30 萬', value: '第 3 級' },
    freedom: { level: 'warning', name: '財務自由', note: '6 / 300 個月', value: 0.02 },
  },
  key: 'head',
  ui: 'progress-head',
}

describe('SectionProgressHead.vue', () => {
  it('時代與財務自由 → 一張卡，兩邊的字都畫出來，鍵寫在 data-key', () => {
    const wrapper = mount(SectionProgressHead, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('progress-head')
    expect(wrapper.attributes('data-key')).toBe('head')
    expect(wrapper.text()).toContain('第 3 級')
    expect(wrapper.text()).toContain('財務自由')
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
