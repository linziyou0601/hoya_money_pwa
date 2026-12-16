/** SectionCycle.vue 的測試：週期的挑選有問題時放在一欄裡，沒有問題時只有挑選，按了頻率送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { CycleSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionCycle from '../SectionCycle.vue'

/** 按了每天送出的事件 */
const DAILY: AppEvent = { type: 'cycle', value: 'FREQ=DAILY' }

/** 一段：每月，可以改成每天 */
const SECTION: CycleSection = {
  cycle: {
    freqs: {
      options: [
        { key: 'DAILY', name: '每天', on: { press: DAILY } },
        { key: 'MONTHLY', name: '每月', on: { press: { type: 'cycle', value: 'FREQ=MONTHLY' } } },
      ],
      picked: 'MONTHLY',
    },
    text: '每個月',
  },
  key: 'cycle',
  ui: 'cycle',
}

describe('SectionCycle.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有問題 → 只有挑選，最下面寫成字，鍵寫在 data-key', () => {
    const wrapper = mount(SectionCycle, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="cycle"]').attributes('data-ui')).toBe('cycle')
    expect(wrapper.get('p').text()).toBe('每個月')
  })

  it('有問題 → 放在一欄裡，問題寫在欄下', () => {
    const wrapper = mount(SectionCycle, { props: { section: { ...SECTION, problem: '要選週期' } } })
    expect(wrapper.get('[data-key="cycle"]').attributes('data-ui')).toBe('field')
    expect(wrapper.get('[data-ui="field"] > p').text()).toBe('要選週期')
  })

  it('按了每天 → 送出它的事件', async () => {
    const wrapper = mount(SectionCycle, { props: { section: SECTION } })
    await wrapper
      .findAll('[data-ui="button"]')
      .find((button) => button.text() === '每天')
      ?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[DAILY]])
  })
})
