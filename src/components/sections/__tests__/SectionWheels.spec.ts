/** SectionWheels.vue 的測試：有名稱時放在一欄裡，沒有時只有滾輪，捲動停下時送出停在的那一格的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { WheelsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionWheels from '../SectionWheels.vue'

/** 一段：點與分各三格，選了 01:00 */
const SECTION: WheelsSection = {
  columns: ['點', '分'].map((name, k) => ({
    name,
    options: ['00', '01', '02'].map((key) => ({
      key,
      name: key,
      on: { press: { type: 'time', value: k ? `01:${key}` : `${key}:00` } },
      ...(key === (k ? '00' : '01') ? { selected: true } : {}),
    })),
  })),
  joint: ':',
  key: 'time',
  ui: 'wheels',
}

describe('SectionWheels.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: vi.fn<(options?: ScrollToOptions) => void>(),
    })
  })

  it('沒有名稱 → 只有滾輪，鍵寫在 data-key', () => {
    const wrapper = mount(SectionWheels, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="time"]').attributes('data-ui')).toBe('wheels')
    expect(wrapper.find('[data-ui="field"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-ui="wheel"]')).toHaveLength(2)
  })

  it('有名稱、說明與問題 → 放在一欄裡，寫在欄上', () => {
    const section: WheelsSection = {
      ...SECTION,
      name: '時間',
      note: '幾點幾分',
      problem: '要選時間',
    }
    const wrapper = mount(SectionWheels, { props: { section } })
    expect(wrapper.get('[data-key="time"]').attributes('data-ui')).toBe('field')
    expect(wrapper.get('[data-label]').text()).toBe('時間')
    expect(wrapper.get('p').text()).toBe('要選時間')
    expect(wrapper.find('[data-ui="wheels"]').exists()).toBe(true)
  })

  it('分停在 02 → 送出 01:02', async () => {
    const wrapper = mount(SectionWheels, { props: { section: SECTION } })
    const track = wrapper.findAll('[data-track]')[1]
    if (!track) throw new Error('沒有分的滾輪')
    track.element.scrollTop = 2
    await track.trigger('scrollend')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'time', value: '01:02' }]])
  })
})
