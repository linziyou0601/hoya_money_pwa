/** SectionSwitch.vue 的測試：換一種看法的切換鈕不放進欄裡，選取的選項按下，按了一個選項送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { SwitchSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionSwitch from '../SectionSwitch.vue'

/** 按了分類送出的事件 */
const BY_TAG: AppEvent = { type: 'view', value: 'calendar' }

/** 一段：帳戶與分類，選了帳戶 */
const SECTION: SwitchSection = {
  key: 'view',
  name: '看法',
  options: [
    { key: 'unit', name: '帳戶', on: { press: { type: 'view', value: 'list' } }, selected: true },
    { key: 'tag', name: '分類', on: { press: BY_TAG } },
  ],
  ui: 'switch',
}

describe('SectionSwitch.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('帳戶與分類 → 一排連著的切換鈕，沒有欄，選取的按下', () => {
    const wrapper = mount(SectionSwitch, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="view"]').attributes('data-ui')).toBe('switches')
    expect(wrapper.find('[data-ui="field"]').exists()).toBe(false)
    expect(
      wrapper.findAll('[data-ui="button"]').map((button) => button.attributes('aria-pressed')),
    ).toEqual(['true', 'false'])
  })

  it('按了分類 → 送出它的事件', async () => {
    const wrapper = mount(SectionSwitch, { props: { section: SECTION } })
    await wrapper.findAll('[data-ui="button"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[BY_TAG]])
  })
})
