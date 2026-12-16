/** SectionIcons.vue 的測試：每一個圖示是一顆只有圖示的按鈕，選取的按下，按了一格送出換圖示的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { IconsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionIcons from '../SectionIcons.vue'

/** 一段：銀行與碗，選了碗 */
const SECTION: IconsSection = {
  grid: {
    groups: [
      {
        items: [
          {
            icon: 'ph:bank',
            key: 'ph:bank',
            name: 'bank',
            on: { press: { part: 'main', type: 'badge', value: 'ph:bank' } },
          },
          {
            icon: 'ph:bowl-food',
            key: 'ph:bowl-food',
            name: 'bowl-food',
            on: { press: { part: 'main', type: 'badge', value: 'ph:bowl-food' } },
            selected: true,
          },
        ],
        key: 'finances',
        name: '金融',
      },
    ],
    hint: '搜尋圖示',
  },
  key: 'icons',
  ui: 'icons',
}

describe('SectionIcons.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個圖示 → 一顆按鈕，選了的按下，鍵寫在 data-key', () => {
    const wrapper = mount(SectionIcons, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('picker')
    expect(wrapper.attributes('data-key')).toBe('icons')
    expect(
      wrapper.findAll('[data-grid] > button').map((button) => button.attributes('aria-pressed')),
    ).toEqual(['false', 'true'])
  })

  it('按了銀行 → 送出換圖示的事件', async () => {
    const wrapper = mount(SectionIcons, { props: { section: SECTION } })
    await wrapper.get('[data-grid] > button').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ part: 'main', type: 'badge', value: 'ph:bank' }]])
  })
})
