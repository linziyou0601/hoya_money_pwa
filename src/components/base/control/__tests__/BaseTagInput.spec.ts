/** BaseTagInput.vue 的測試：每一個標籤是一顆按了移除的小按鈕，打字之後按 Enter 新增，# 與前後的空白不算 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseTagInput from '../BaseTagInput.vue'

/** 標籤的輸入的屬性 */
const PROPS = { hint: '#標籤', name: '標籤', tags: ['家庭版', '跨行'] }

describe('BaseTagInput.vue', () => {
  it('每一個標籤 → 一顆框裡的小按鈕，名稱前面加 #，aria-label 寫移除', () => {
    const tags = mount(BaseTagInput, { props: PROPS }).findAll('[data-tag]')
    expect(tags.map((t) => [t.text(), t.attributes('aria-label')])).toEqual([
      ['#家庭版', '移除 家庭版'],
      ['#跨行', '移除 跨行'],
    ])
    expect(tags[0]?.attributes('data-inner')).toBe('')
  })

  it('按了一個標籤 → 發出 remove 與第幾個', async () => {
    const wrapper = mount(BaseTagInput, { props: PROPS })
    await wrapper.findAll('[data-tag]')[1]?.trigger('click')
    expect(wrapper.emitted('remove')).toEqual([[1]])
  })

  it('打字之後按 Enter → 發出 add，前面的 # 與前後的空白不算', async () => {
    const wrapper = mount(BaseTagInput, { props: PROPS })
    const input = wrapper.get('input')
    await input.setValue(' #旅遊 ')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:query')).toEqual([[' #旅遊 ']])
    expect(wrapper.emitted('add')).toEqual([['旅遊']])
  })

  it('只打了 # 或還在組字 → 不發出 add', async () => {
    const wrapper = mount(BaseTagInput, { props: PROPS })
    const input = wrapper.get('input')
    await input.setValue('#')
    await input.trigger('keydown', { key: 'Enter' })
    await input.setValue('日本')
    await input.trigger('keydown', { isComposing: true, key: 'Enter' })
    expect(wrapper.emitted('add')).toBeUndefined()
  })
})
