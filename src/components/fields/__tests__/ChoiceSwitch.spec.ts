/** ChoiceSwitch.vue 的測試：照個數、名稱的長短與種類畫成勾選框、切換鈕或下拉的選單，按了一個選項送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ChoiceOption } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ChoiceSwitch from '../ChoiceSwitch.vue'

/** 按了第二個送出的事件 */
const WEEK: AppEvent = { id: 'week', type: 'fold' }

/** 名稱短的選項 */
const SHORT: ChoiceOption[] = [
  { name: '月', on: { press: { id: 'month', type: 'fold' } }, selected: true },
  { name: '週', on: { press: WEEK } },
]

/** 名稱長的選項 */
const LONG: ChoiceOption[] = [
  { name: '這個月的每一天' },
  { name: '每一週的星期幾', on: { press: WEEK }, selected: true },
]

describe('ChoiceSwitch.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('個數少、名稱短 → 連著的切換鈕，按了送出那一個的事件', async () => {
    const wrapper = mount(ChoiceSwitch, { props: { options: SHORT } })
    expect(wrapper.find('[data-ui="switches"]').exists()).toBe(true)
    await wrapper.findAll('[data-ui="button"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[WEEK]])
  })

  it('名稱合起來太長 → 下拉的選單，寫著選取的那一個；一律下拉 → 下拉的選單', () => {
    const wrapper = mount(ChoiceSwitch, { props: { name: '週期', options: LONG } })
    expect(wrapper.find('[data-ui="select"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('每一週的星期幾')
    expect(
      mount(ChoiceSwitch, { props: { drop: true, options: SHORT } })
        .find('[data-ui="select"]')
        .exists(),
    ).toBe(true)
  })

  it('排成格子 → 分開的切換鈕；可以選幾個 → 勾選框，按了送出那一個的事件', async () => {
    expect(
      mount(ChoiceSwitch, { props: { columns: 2, options: LONG } })
        .find('[data-ui="switches"]')
        .exists(),
    ).toBe(true)
    const wrapper = mount(ChoiceSwitch, { props: { multi: true, options: SHORT } })
    const boxes = wrapper.findAll('[data-ui="checkbox"]')
    expect(boxes.map((box) => box.attributes('aria-checked'))).toEqual(['true', 'false'])
    await boxes.at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[WEEK]])
  })
})
