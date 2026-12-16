/** SectionMenu.vue 的測試：一排動作一項一列，項目之間可以有分隔線，按了一項送出它的事件，分隔線不算事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { MenuSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionMenu from '../SectionMenu.vue'

/** 按了新增資料源送出的事件 */
const SOURCE: AppEvent = { kind: 'source', type: 'new' }

/** 一段：新增單位與新增資料源，中間一條分隔線 */
const SECTION: MenuSection = {
  items: [
    { icon: 'ph:plus', name: '新增單位', on: { press: { kind: 'unit', type: 'new' } } },
    '-',
    { icon: 'ph:plug', name: '新增資料源', on: { press: SOURCE } },
  ],
  key: 'menu',
  name: '新增',
  ui: 'menu',
}

describe('SectionMenu.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('有分隔線 → 一份選單，每一項一列，鍵寫在 data-key', () => {
    const wrapper = mount(SectionMenu, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('menu')
    expect(wrapper.attributes('data-key')).toBe('menu')
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      '新增單位',
      '新增資料源',
    ])
    expect(wrapper.find('hr').exists()).toBe(true)
  })

  it('按了分隔線後面的一項 → 送出它的事件', async () => {
    const wrapper = mount(SectionMenu, { props: { section: SECTION } })
    await wrapper.findAll('[role="menuitem"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[SOURCE]])
  })
})
