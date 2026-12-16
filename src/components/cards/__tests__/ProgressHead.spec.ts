/** ProgressHead.vue 的測試：一張卡裡左邊是時代的字與長條，右邊是財務自由的進度環 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ProgressHeadProps } from '@/types/widgets'

import ProgressHead from '../ProgressHead.vue'

/** 時代與財務自由 */
const HEAD: ProgressHeadProps = {
  era: { meter: 0.4, name: '時代', note: '淨值 10 萬 到 30 萬', value: '第 3 級' },
  freedom: { level: 'warning', name: '財務自由', note: '6 / 300 個月', value: 0.02 },
}

describe('ProgressHead.vue', () => {
  it('時代與財務自由 → 左邊是時代的字與長條，右邊是進度環', () => {
    const wrapper = mount(ProgressHead, { props: { head: HEAD } })
    const era = wrapper.get('[data-era]')
    expect(era.text()).toContain('第 3 級')
    expect(era.find('[data-ui="meter"]').exists()).toBe(true)
    expect(wrapper.get('[data-ui="card"] > :last-child').text()).toContain('財務自由')
  })
})
