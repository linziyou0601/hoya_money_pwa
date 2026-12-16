/** BaseFractions.vue 的測試：slot 裡的字的小數與個人的金額，字以外的節點照原樣 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'

import BaseFractions from '../BaseFractions.vue'

describe('BaseFractions.vue', () => {
  it('帶小數的數字 → 小數包成一段，其餘的字照原樣', () => {
    const wrapper = mount({
      components: { BaseFractions },
      template: '<p><BaseFractions>12.70 USD</BaseFractions></p>',
    })
    expect(wrapper.get('[data-fraction]').text()).toBe('.70')
    expect(wrapper.element.textContent).toBe('12.70 USD')
  })

  it('個人的金額 → 數字與代替它的點，隱藏金額時換成點', () => {
    const wrapper = mount(BaseFractions, { slots: { default: () => '餘額 ⁨1,234⁩' } })
    const money = wrapper.get('[data-money]')
    expect(money.get('[data-shown]').classes()).toContain('in-data-masked:hidden')
    expect(money.get('[data-dots]').classes()).toContain('in-data-masked:inline')
  })

  it('字以外的節點 → 照原樣畫出來', () => {
    const wrapper = mount(BaseFractions, { slots: { default: () => [h('b', 'x'), '1.5'] } })
    expect(wrapper.find('b').text()).toBe('x')
    expect(wrapper.get('[data-fraction]').text()).toBe('.5')
  })
})
