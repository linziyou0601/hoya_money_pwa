/** SectionStepper.vue 的測試：名稱、說明與問題寫在欄上，減、現在的值與加排成一列，按了減或加送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { StepperSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionStepper from '../SectionStepper.vue'

/** 按了多一週送出的事件 */
const MORE: AppEvent = { type: 'set', field: 'weeks', value: 3 }

/** 一段：每幾週一次，減已經到底 */
const SECTION: StepperSection = {
  key: 'every',
  less: { disabled: true, name: '少一週' },
  more: { name: '多一週', on: { press: MORE } },
  name: '間隔',
  note: '每隔幾週一次',
  ui: 'stepper',
  value: '2 週',
}

describe('SectionStepper.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('加減 → 名稱與說明寫在欄上，現在的值在中間，鍵寫在 data-key', () => {
    const wrapper = mount(SectionStepper, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('field')
    expect(wrapper.attributes('data-key')).toBe('every')
    expect(wrapper.get('[data-label]').text()).toBe('間隔')
    expect(wrapper.get('[data-ui="stepper"]').text()).toBe('2 週')
  })

  it('按了減與加 → 只有加有事件，送出它的事件', async () => {
    const wrapper = mount(SectionStepper, { props: { section: SECTION } })
    const [less, more] = wrapper.findAll('[data-ui="stepper"] > [data-ui="button"]')
    await less?.trigger('click')
    await more?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[MORE]])
  })
})
