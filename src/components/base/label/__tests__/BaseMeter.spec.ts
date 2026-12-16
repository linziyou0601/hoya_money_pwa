/** BaseMeter.vue 的測試：量與 aria 的值，超過的畫滿，等級與色系的顏色 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseMeter from '../BaseMeter.vue'

describe('BaseMeter.vue', () => {
  it('一個量 → role 是 meter，aria 寫出範圍、量與名稱，--value 是量', () => {
    const wrapper = mount(BaseMeter, { props: { title: '三成五', value: 0.35 } })
    expect(wrapper.attributes()).toEqual(
      expect.objectContaining({
        'aria-label': '三成五',
        'aria-valuemax': '1',
        'aria-valuemin': '0',
        'aria-valuenow': '0.35',
        'data-ui': 'meter',
        role: 'meter',
      }),
    )
    expect(wrapper.element.style.getPropertyValue('--value')).toBe('0.35')
    expect(wrapper.get('i').classes()).toContain('bg-[var(--color-hue,var(--color-accent))]')
  })

  it('超過 1 → 畫滿，aria 寫原本的量；小於 0 → 空的', () => {
    const over = mount(BaseMeter, { props: { title: '超過', value: 1.3 } })
    const under = mount(BaseMeter, { props: { title: '負的', value: -0.2 } })
    expect(over.element.style.getPropertyValue('--value')).toBe('1')
    expect(over.attributes('aria-valuenow')).toBe('1.3')
    expect(under.element.style.getPropertyValue('--value')).toBe('0')
  })

  it('等級 → 填滿的部分是那一個等級的顏色；色系 → data-hue', () => {
    const level = mount(BaseMeter, { props: { level: 'warning', title: '注意', value: 0.85 } })
    const hue = mount(BaseMeter, { props: { hue: 'violet', title: '色系', value: 0.6 } })
    expect(level.attributes('data-level')).toBe('warning')
    expect(level.get('i').classes()).toContain('bg-warning')
    expect(hue.attributes('data-hue')).toBe('violet')
  })
})
