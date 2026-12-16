/** BaseSetting.vue 的測試：沒有值時左邊名稱與說明、右邊是 slot 的控制；有值時整列是一顆按鈕，右邊是樣子、值與箭頭，按了發出 press */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseSetting from '../BaseSetting.vue'

describe('BaseSetting.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有值 → 一列，左邊名稱與說明，右邊是 slot 的控制，和前一列之間一條框線', () => {
    const wrapper = mount(BaseSetting, {
      props: { name: '週的第一天', note: '月曆從這一天開始' },
      slots: { default: () => h('select', { 'data-control': '' }) },
    })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.get('[data-label]').text()).toBe('週的第一天月曆從這一天開始')
    expect(wrapper.find('[data-control]').exists()).toBe(true)
    expect(wrapper.classes()).toContain('[[data-ui=settings]>*+&]:border-t')
  })

  it('有值 → 整列是一顆按鈕，右邊是樣子、值與箭頭，淡的值是淡色；按了發出 press', async () => {
    const wrapper = mount(BaseSetting, {
      props: { faint: true, name: '徽章', value: '還沒選' },
      slots: { face: () => h('i', { 'data-face': '' }) },
    })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.find('[data-value] [data-face]').exists()).toBe(true)
    expect(wrapper.get('[data-value] .truncate').classes()).toContain('text-faint')
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })
})
