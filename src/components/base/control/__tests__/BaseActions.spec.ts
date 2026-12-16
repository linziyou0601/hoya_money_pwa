/** BaseActions.vue 的測試：一排按鈕由左到右、放不下時換行，按鈕放在 slot */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseActions from '../BaseActions.vue'

describe('BaseActions.vue', () => {
  it('按鈕 → 放在一排裡，由左到右、放不下時換行，之間一個項目的間距', () => {
    const wrapper = mount(BaseActions, {
      slots: { default: '<button>取消</button><button>儲存</button>' },
    })
    expect(wrapper.attributes('data-ui')).toBe('actions')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'gap-item']))
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['取消', '儲存'])
  })
})
