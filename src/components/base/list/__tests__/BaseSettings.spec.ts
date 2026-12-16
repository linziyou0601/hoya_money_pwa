/** BaseSettings.vue 的測試：列放在一張按鈕的底、面板的圓角的卡 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseSettings from '../BaseSettings.vue'

describe('BaseSettings.vue', () => {
  it('列 → 放在預設的 slot，按鈕的底、面板的圓角', () => {
    const wrapper = mount(BaseSettings, { slots: { default: () => 'x' } })
    expect(wrapper.attributes('data-ui')).toBe('settings')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['bg-fill', 'rounded-panel']))
  })
})
