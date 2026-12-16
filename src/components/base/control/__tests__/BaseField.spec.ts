/** BaseField.vue 的測試：名稱、內容、說明或問題由上到下，問題取代說明，沒有名稱的只有內容 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseField from '../BaseField.vue'

describe('BaseField.vue', () => {
  it('名稱、內容與說明 → 由上到下，說明是最小的弱化的字', () => {
    const wrapper = mount(BaseField, {
      props: { name: '提醒', note: '到期前幾天提醒' },
      slots: { default: '<b>內容</b>' },
    })
    expect(wrapper.element.children[0]?.textContent).toBe('提醒')
    expect(wrapper.element.children[1]?.tagName).toBe('B')
    const note = wrapper.findComponent({ name: 'BaseText' })
    expect([note.props('size'), note.props('tone'), note.text()]).toEqual([
      'micro',
      'dim',
      '到期前幾天提醒',
    ])
  })

  it('有問題 → 危急的顏色，取代說明，寫上 data-problem', () => {
    const wrapper = mount(BaseField, { props: { name: '種類', note: '說明', problem: '要選一種' } })
    const texts = wrapper.findAllComponents({ name: 'BaseText' })
    expect(texts.map((t) => [t.props('tone'), t.text()])).toEqual([['critical', '要選一種']])
    expect(wrapper.attributes('data-problem')).toBe('')
  })

  it('沒有名稱 → 只有內容', () => {
    const wrapper = mount(BaseField, { slots: { default: '<b>內容</b>' } })
    expect(wrapper.find('[data-label]').exists()).toBe(false)
    expect(wrapper.text()).toBe('內容')
  })
})
