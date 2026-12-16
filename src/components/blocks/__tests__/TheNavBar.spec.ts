/** TheNavBar.vue 的測試：手機上是前幾頁與更多、更多開著時多一張選單，平板與桌機上每一頁一顆只有圖示的按鈕、記一筆寫名稱；按了一項送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { navOf } from '@/utils/blocks/shell'

import TheNavBar from '../TheNavBar.vue'

describe('TheNavBar.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('手機 → 前幾頁與更多，記一筆只有圖示；按了一頁送出換頁的事件', async () => {
    const nav = navOf(widgetEnv(), { current: 'island' })
    const wrapper = mount(TheNavBar, { props: { nav } })
    const items = wrapper.findAll('[data-ui="nav"] > *')
    expect(items).toHaveLength(nav.main.length + 1)
    expect(wrapper.get('[data-row] > [data-ui="button"]').attributes('data-icon-only')).toBe('')
    await items[1]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[nav.main[1]?.on.press]])
  })

  it('更多開著 → 上面一張選單，選了一項送出那一頁的事件', async () => {
    const nav = navOf(widgetEnv(), { current: 'rules', open: true })
    const wrapper = mount(TheNavBar, { props: { nav } })
    const menu = wrapper.get('[data-ui="menu"]')
    await menu.findAll('[role="menuitem"]')[0]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[nav.rest[0]?.on.press]])
  })

  it('平板與桌機 → 每一頁一顆，記一筆寫名稱、按了送出記一筆的事件', async () => {
    const nav = navOf(widgetEnv(), { current: 'lenses' })
    const wrapper = mount(TheNavBar, { props: { desk: true, nav } })
    expect(wrapper.attributes('data-desk')).toBe('')
    expect(wrapper.findAll('[data-ui="nav"] > *')).toHaveLength(nav.items.length)
    expect(wrapper.find('[data-ui="menu"]').exists()).toBe(false)
    const add = wrapper.get('[data-row] > [data-ui="button"]')
    expect(add.attributes('data-icon-only')).toBeUndefined()
    await add.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[nav.add.on.press]])
  })
})
