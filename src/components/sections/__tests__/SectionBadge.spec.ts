/** SectionBadge.vue 的測試：徽章的挑選有問題時放在一欄裡，沒有問題時只有挑選，按了一顆按鈕或一格送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { BadgeSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionBadge from '../SectionBadge.vue'

/** 一段：紅色的晚餐 */
const SECTION: BadgeSection = {
  key: 'badge',
  picker: {
    clear: {
      icon: 'ph:text-aa',
      name: '不用圖示',
      on: { press: { part: 'main', type: 'badge', value: null } },
    },
    face: { badge: { main: 'ph:bowl-food' }, hue: 'red', name: '晚餐' },
    groups: [
      {
        key: 'hue',
        name: '色系',
        tiles: [
          {
            badge: { main: 'ph:bowl-food' },
            hue: 'red',
            key: 'red',
            name: '紅',
            on: { press: { part: 'hue', type: 'badge', value: 'red' } },
            selected: true,
          },
        ],
      },
    ],
    main: { icon: 'ph:image', name: '換圖示', on: { press: { type: 'open', what: 'icon' } } },
  },
  ui: 'badge',
}

describe('SectionBadge.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有問題 → 只有挑選，鍵寫在 data-key', () => {
    const wrapper = mount(SectionBadge, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="badge"]').attributes('data-ui')).toBe('badge-picker')
    expect(wrapper.find('[data-ui="field"]').exists()).toBe(false)
  })

  it('有問題 → 放在一欄裡，問題寫在欄下', () => {
    const wrapper = mount(SectionBadge, { props: { section: { ...SECTION, problem: '要選徽章' } } })
    expect(wrapper.get('[data-key="badge"]').attributes('data-ui')).toBe('field')
    expect(wrapper.get('p').text()).toBe('要選徽章')
    expect(wrapper.find('[data-ui="badge-picker"]').exists()).toBe(true)
  })

  it('按了換圖示與一格 → 送出它們的事件', async () => {
    const wrapper = mount(SectionBadge, { props: { section: SECTION } })
    await wrapper.get('[data-head] [data-ui="button"]').trigger('click')
    await wrapper.get('[data-ui="tile"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'open', what: 'icon' }],
      [{ part: 'hue', type: 'badge', value: 'red' }],
    ])
  })
})
