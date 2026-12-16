/** BaseSlider.vue 的測試：填到值的那一段與刻度的位置，走不到的那一頭停用，拉動、按減或加、打字時發出值與定下來的值 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseSlider from '../BaseSlider.vue'

/** 滑桿的屬性 */
const PROPS = { labels: [0, 0.5, 1], name: '計入比例', value: 0.5 }

describe('BaseSlider.vue', () => {
  it('值 → 填到值的那一段寫在 --value，一格一條刻度，刻度的字照位置', () => {
    const wrapper = mount(BaseSlider, { props: PROPS })
    expect(wrapper.get('input[type="range"]').attributes('style')).toContain('--value: 0.5')
    expect(wrapper.findAll('[data-ticks] > i')).toHaveLength(11)
    expect(wrapper.findAll('[data-ticks] > small').map((s) => s.attributes('style'))).toEqual([
      '--at: 0;',
      '--at: 0.5;',
      '--at: 1;',
    ])
  })

  it('最小 → 減停用；最大 → 加停用', () => {
    const disabledOf = (value: number) =>
      mount(BaseSlider, { props: { ...PROPS, value } })
        .findAll('button')
        .map((b) => b.attributes('disabled') !== undefined)
    expect(disabledOf(0)).toEqual([true, false])
    expect(disabledOf(1)).toEqual([false, true])
  })

  it('按加 → 多一格的值照一格對齊、收回範圍裡，發出值與 change', async () => {
    const wrapper = mount(BaseSlider, { props: { ...PROPS, value: 0.95 } })
    await wrapper.findAll('button')[1]?.trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[1]])
    expect(wrapper.emitted('change')).toEqual([[1]])
  })

  it('拉動 → 發出值；放開 → 發出 change', async () => {
    const wrapper = mount(BaseSlider, { props: PROPS })
    await wrapper.get('input[type="range"]').setValue('0.7')
    expect(wrapper.emitted('update:value')).toEqual([[0.7]])
    expect(wrapper.emitted('change')).toEqual([[0.7]])
  })

  it('打字 → 收回範圍裡定下來；打的字算不出數字 → 不發出', async () => {
    const wrapper = mount(BaseSlider, { props: PROPS })
    const box = wrapper.get('[data-ui="input"] input')
    await box.setValue('abc')
    expect(wrapper.emitted('change')).toBeUndefined()
    await box.setValue('5')
    expect(wrapper.emitted('change')).toEqual([[1]])
  })
})
