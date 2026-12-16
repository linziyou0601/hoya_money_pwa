/** IconGrid.vue 的測試：一格一個只有圖示的按鈕，選取的那一格按下；打字時連標籤一起比對；按了送出換圖示的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { IconGridProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import IconGrid from '../IconGrid.vue'

/** 一段：銀行與碗，選了碗 */
const GRID: IconGridProps = {
  groups: [
    {
      items: [
        {
          icon: 'ph:bank',
          key: 'ph:bank',
          name: 'bank',
          on: { press: { part: 'main', type: 'badge', value: 'ph:bank' } },
          tags: 'money finance',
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
}

describe('IconGrid.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個圖示 → 一顆只有圖示的按鈕，選了的按下', () => {
    const buttons = mount(IconGrid, { props: { grid: GRID } }).findAll('[data-grid] > button')
    expect(buttons.map((b) => b.attributes('aria-label'))).toEqual(['bank', 'bowl-food'])
    expect(buttons.map((b) => b.attributes('aria-pressed'))).toEqual(['false', 'true'])
  })

  it('打了標籤裡的字 → 留下那一格', () => {
    const buttons = mount(IconGrid, { props: { grid: { ...GRID, query: 'finance' } } }).findAll(
      '[data-grid] > button',
    )
    expect(buttons.map((b) => b.attributes('aria-label'))).toEqual(['bank'])
  })

  it('按了一格 → 送出換圖示的事件', async () => {
    const wrapper = mount(IconGrid, { props: { grid: GRID } })
    await wrapper.get('[data-grid] > button').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ part: 'main', type: 'badge', value: 'ph:bank' }]])
  })
})
