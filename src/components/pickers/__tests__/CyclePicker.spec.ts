/** CyclePicker.vue 的測試：頻率是下拉的選單；每月多加減與幾號的格子，每週多星期幾；最下面一句寫成字；按了送出按了之後的週期 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { cyclePicker } from '@/utils/widgets/picks'

import CyclePicker from '../CyclePicker.vue'

/** 虛構的帳本的環境 */
const ENV = widgetEnv()

describe('CyclePicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每月 20 日 → 頻率的選單寫每月，加減寫每個月，幾號的格子選了 20，最下面寫成字', () => {
    const cycle = cyclePicker(ENV, 'FREQ=MONTHLY;BYMONTHDAY=20')
    const wrapper = mount(CyclePicker, { props: { cycle } })
    expect(wrapper.get('[data-ui="select"]').text()).toContain('每月')
    expect(wrapper.get('[data-ui="stepper"]').text()).toBe('每個月')
    const days = wrapper.findAll('[data-ui="switches"][data-columns] > [data-ui="button"]')
    expect(
      days.filter((d) => d.attributes('aria-pressed') === 'true').map((d) => d.text()),
    ).toEqual(['20'])
    expect(wrapper.get('p').text()).toBe(cycle.text)
  })

  it('每週 → 多一排星期幾，可以複選', () => {
    const wrapper = mount(CyclePicker, {
      props: { cycle: cyclePicker(ENV, 'FREQ=WEEKLY;BYDAY=MO,TH') },
    })
    const days = wrapper.findAll('[data-ui="switches"][data-columns] > [data-ui="button"]')
    expect(days).toHaveLength(7)
    expect(days.filter((d) => d.attributes('aria-pressed') === 'true')).toHaveLength(2)
  })

  it('按了一號與多一個 → 送出按了之後的週期', async () => {
    const wrapper = mount(CyclePicker, {
      props: { cycle: cyclePicker(ENV, 'FREQ=MONTHLY;BYMONTHDAY=20') },
    })
    await wrapper.get('[data-ui="switches"][data-columns] > [data-ui="button"]').trigger('click')
    await wrapper.findAll('[data-ui="stepper"] > [data-ui="button"]')[1]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'cycle', value: 'FREQ=MONTHLY;BYMONTHDAY=1' }],
      [{ type: 'cycle', value: 'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=20' }],
    ])
  })
})
