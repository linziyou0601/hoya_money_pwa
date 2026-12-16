/** TheTopBar.vue 的測試：手機上四格資源按把手才出現，平板與桌機上一直在；同步的狀態照等級換圖示；按了把手、眼睛與任務追蹤的開關各送出自己的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { TopBarProps } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { topBar } from '@/utils/blocks/shell'

import TheTopBar from '../TheTopBar.vue'

/**
 * 放上畫面的頂列：島主的頭像不畫場景。
 * @param top 頂列的屬性
 * @param desk 平板與桌機
 * @returns 包裝
 */
function topOf(top: TopBarProps, desk = false) {
  return mount(TheTopBar, { global: { stubs: { SceneThumb: true } }, props: { desk, top } })
}

describe('TheTopBar.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('手機、收起 → 下緣一個把手，沒有四格資源；按了把手送出展開的事件', async () => {
    const top = topBar(widgetEnv(), { route: 'same' })
    const wrapper = topOf(top)
    expect(wrapper.find('[data-ui="resources"]').exists()).toBe(false)
    await wrapper.get('[data-grab]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[top.on.fold]])
  })

  it('手機、展開 → 四格資源排在頭像與時代下面', () => {
    const wrapper = topOf(topBar(widgetEnv(), { open: true, route: 'same' }))
    expect(wrapper.find('[data-ui="resources"]').exists()).toBe(true)
  })

  it('平板與桌機 → 沒有把手，四格資源一直在，標上 data-desk', () => {
    const wrapper = topOf(topBar(widgetEnv(), { route: 'same' }), true)
    expect(wrapper.attributes('data-desk')).toBe('')
    expect(wrapper.find('[data-grab]').exists()).toBe(false)
    expect(wrapper.find('[data-ui="resources"]').exists()).toBe(true)
  })

  it('右上角 → 只有圖示的透明按鈕，同步的狀態照等級上色；按了眼睛送出隱藏金額的事件', async () => {
    const top = topBar(widgetEnv(), { route: 'interrupted' })
    const wrapper = topOf(top)
    const buttons = wrapper.findAll('header > [data-ui="panel"]:last-child [data-ui="button"]')
    expect(buttons.map((b) => b.attributes('data-kind'))).toEqual([
      'ghost',
      'ghost',
      'ghost',
      'ghost',
    ])
    expect(buttons[1]?.attributes('data-level')).toBe(top.sync.level)
    await buttons[2]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[top.mask.on.press]])
  })
})
