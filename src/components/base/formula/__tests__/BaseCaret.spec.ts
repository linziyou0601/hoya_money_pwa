/** BaseCaret.vue 的測試：一條強調色的細線，一閃一閃，減少動態時不閃 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseCaret from '../BaseCaret.vue'

describe('BaseCaret.vue', () => {
  it('畫出來 → 讀螢幕的軟體看不到，強調色、一閃一閃，減少動態時不閃', () => {
    const wrapper = mount(BaseCaret)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['bg-accent', 'animate-caret', 'motion-reduce:animate-none']),
    )
  })
})
