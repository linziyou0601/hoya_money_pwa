/** BasePeriodSwitch.vue 的測試：上一段、名稱、下一段三顆透明的按鈕，沒有上一段或下一段時那一顆不畫，按了發出事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseButton from '../BaseButton.vue'
import BasePeriodSwitch from '../BasePeriodSwitch.vue'

describe('BasePeriodSwitch.vue', () => {
  it('預設 → 上一段、名稱、下一段，都是透明的按鈕，前後兩顆只有圖示', () => {
    const buttons = mount(BasePeriodSwitch, {
      props: { name: '2026 年 12 月' },
    }).findAllComponents(BaseButton)
    expect(buttons.map((b) => [b.props('name'), b.props('kind'), b.props('iconOnly')])).toEqual([
      ['上一段', 'ghost', true],
      ['2026 年 12 月', 'ghost', false],
      ['下一段', 'ghost', true],
    ])
  })

  it('沒有上一段與下一段 → 只有名稱那一顆', () => {
    const wrapper = mount(BasePeriodSwitch, { props: { name: '全部', next: false, prev: false } })
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['全部'])
  })

  it('按了上一段、名稱、下一段 → 發出 prev、open、next', async () => {
    const wrapper = mount(BasePeriodSwitch, { props: { name: '2026 年' } })
    for (const button of wrapper.findAll('button')) await button.trigger('click')
    expect(['prev', 'open', 'next'].map((name) => wrapper.emitted(name))).toEqual([
      [[]],
      [[]],
      [[]],
    ])
  })
})
