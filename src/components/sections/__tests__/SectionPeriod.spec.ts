/** SectionPeriod.vue 的測試：上一段、名稱與下一段排成一列，沒有上一段或下一段時那一顆不畫，按了各送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { PeriodSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionPeriod from '../SectionPeriod.vue'

/** 按了上一段送出的事件 */
const PREV: AppEvent = { type: 'span', value: { since: '2026-11-01', until: '2026-11-30' } }

/** 按了下一段送出的事件 */
const NEXT: AppEvent = { type: 'span', value: { since: '2027-01-01', until: '2027-01-31' } }

/** 按了名稱送出的事件 */
const OPEN: AppEvent = { type: 'open', what: 'span' }

/** 一段：十二月，前後都有 */
const SECTION: PeriodSection = {
  key: 'period',
  name: '2026/12',
  on: { next: NEXT, open: { type: 'open', what: 'span' }, prev: PREV },
  ui: 'period',
}

describe('SectionPeriod.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('前後都有 → 上一段、名稱、下一段，按了各送出自己的事件', async () => {
    const wrapper = mount(SectionPeriod, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('period')
    expect(wrapper.attributes('data-key')).toBe('period')
    const buttons = wrapper.findAll('[data-ui="button"]')
    expect(buttons[1]?.text()).toBe('2026/12')
    for (const button of buttons) await button.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[PREV], [OPEN], [NEXT]])
  })

  it('沒有上一段與下一段 → 只有名稱', () => {
    const section: PeriodSection = { ...SECTION, on: { open: OPEN } }
    const wrapper = mount(SectionPeriod, { props: { section } })
    expect(wrapper.findAll('[data-ui="button"]')).toHaveLength(1)
  })
})
