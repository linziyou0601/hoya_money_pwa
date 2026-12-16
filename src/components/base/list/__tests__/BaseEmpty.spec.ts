/** BaseEmpty.vue 的測試：大圖示、名稱、說明與 action 的 slot */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseEmpty from '../BaseEmpty.vue'

describe('BaseEmpty.vue', () => {
  it('圖示、名稱、說明與動作 → 由上到下置中', () => {
    const wrapper = mount(BaseEmpty, {
      props: { icon: 'ph:receipt', name: '這一天還沒有交易', note: '按記一筆開始記帳' },
      slots: { action: () => '記一筆' },
    })
    expect(wrapper.get('[data-ui="icon"]').classes()).toEqual(
      expect.arrayContaining(['size-face', 'text-faint']),
    )
    expect(wrapper.get('p').text()).toBe('這一天還沒有交易')
    expect(wrapper.get('small').text()).toBe('按記一筆開始記帳')
    expect(wrapper.text()).toContain('記一筆')
    expect(wrapper.classes()).toContain('justify-items-center')
  })

  it('只有名稱 → 沒有圖示與說明', () => {
    const wrapper = mount(BaseEmpty, { props: { name: '沒有符合的' } })
    expect(wrapper.find('[data-ui="icon"]').exists()).toBe(false)
    expect(wrapper.find('small').exists()).toBe(false)
  })
})
