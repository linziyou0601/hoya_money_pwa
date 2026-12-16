/** BaseShade.vue 的測試：一層由下往上漸淡的底，手勢穿過它，位置由放它的地方給；上緣的由上往下撐滿、最後一段淡出 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseShade from '../BaseShade.vue'

describe('BaseShade.vue', () => {
  it('畫出來 → 看不見的一層漸淡的底，手勢穿過，放它的地方給的 class 接在後面', () => {
    const wrapper = mount(BaseShade, { attrs: { class: 'absolute inset-x-0 bottom-0' } })
    expect(wrapper.attributes('data-ui')).toBe('shade')
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'pointer-events-none',
        'bg-[linear-gradient(to_top,var(--color-surface),transparent)]',
        'absolute',
        'bottom-0',
      ]),
    )
  })

  it('上緣的 → 由上往下撐滿，到最後一個面板的內距才淡出，模糊與手勢穿過和下緣的相同', () => {
    const wrapper = mount(BaseShade, { props: { edge: 'top' } })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'pointer-events-none',
        '[backdrop-filter:var(--blur-panel)]',
        'bg-[linear-gradient(to_bottom,var(--color-surface)_calc(100%-var(--spacing-panel)),transparent)]',
        '[mask-image:linear-gradient(to_bottom,black_calc(100%-var(--spacing-panel)),transparent)]',
      ]),
    )
  })
})
