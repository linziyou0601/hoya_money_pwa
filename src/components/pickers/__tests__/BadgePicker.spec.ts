/** BadgePicker.vue 的測試：上面是現在的樣子與只有圖示的按鈕，下面每一組一片格子；沒有事件的格不能按；按了送出那一顆或那一格的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { BadgePickerProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BadgePicker from '../BadgePicker.vue'

/** 紅色的晚餐：色系一組，輔色一組淡掉 */
const PICKER: BadgePickerProps = {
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
    {
      away: true,
      key: 'secondary',
      name: '輔色，選了裝飾才用得到',
      tiles: [
        { away: true, badge: { main: 'ph:bowl-food' }, hue: 'red', key: 'none', name: '同主色' },
      ],
    },
  ],
  inherit: {
    icon: 'ph:arrow-elbow-left-up',
    name: '沿用上層的徽章',
    on: { press: { field: 'badge', type: 'inherit' } },
  },
  main: { icon: 'ph:image', name: '換圖示', on: { press: { type: 'open', what: 'icon' } } },
}

describe('BadgePicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('上面 → 大的徽章與換圖示、不用圖示、沿用上層三顆按鈕', () => {
    const wrapper = mount(BadgePicker, { props: { picker: PICKER } })
    expect(wrapper.get('[data-head] [data-ui="badge"]').attributes('data-size')).toBe('large')
    expect(
      wrapper.findAll('[data-head] [data-ui="button"]').map((b) => b.attributes('aria-label')),
    ).toEqual(['換圖示', '不用圖示', '沿用上層的徽章'])
  })

  it('每一組 → 小標與一片格子；沒有事件的格 → 不能按', () => {
    const wrapper = mount(BadgePicker, { props: { picker: PICKER } })
    expect(wrapper.findAll('section > [data-ui="text"]').map((x) => x.text())).toEqual([
      '色系',
      '輔色，選了裝飾才用得到',
    ])
    const tiles = wrapper.findAll('[data-ui="tile"]')
    expect(tiles.map((t) => t.attributes('disabled'))).toEqual([undefined, ''])
    expect(tiles[0]?.attributes('aria-pressed')).toBe('true')
  })

  it('按了一顆按鈕與一格 → 送出它們的事件', async () => {
    const wrapper = mount(BadgePicker, { props: { picker: PICKER } })
    await wrapper.get('[data-head] [data-ui="button"]').trigger('click')
    await wrapper.get('[data-ui="tile"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'open', what: 'icon' }],
      [{ part: 'hue', type: 'badge', value: 'red' }],
    ])
  })
})
