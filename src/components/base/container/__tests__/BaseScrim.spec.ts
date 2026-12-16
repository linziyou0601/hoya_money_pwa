/** BaseScrim.vue 的測試：一層暗的底，位置與大小由放它的地方給 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseScrim from '../BaseScrim.vue'

describe('BaseScrim.vue', () => {
  it('畫出來 → 暗幕的底，放它的地方給的 class 接在後面', () => {
    const wrapper = mount(BaseScrim, { attrs: { class: 'absolute inset-0' } })
    expect(wrapper.attributes('data-ui')).toBe('scrim')
    expect(wrapper.classes()).toEqual(['bg-scrim', 'absolute', 'inset-0'])
  })
})
