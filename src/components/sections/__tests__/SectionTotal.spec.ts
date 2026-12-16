/** SectionTotal.vue 的測試：名稱、大的數字或一句字與下面的說明，說明寫成算式時畫成算式 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { TotalSection } from '@/types/sections'

import SectionTotal from '../SectionTotal.vue'

/** 一段：本月支出，一個數字與兩行說明 */
const SECTION: TotalSection = {
  amount: { decimals: 0, value: 32000 },
  key: 'spend',
  name: '本月支出',
  note: ['比上個月多', '預算還剩 8,000'],
  ui: 'total',
}

describe('SectionTotal.vue', () => {
  it('有數字 → 名稱、大的數字與每一行說明，鍵寫在 data-key', () => {
    const wrapper = mount(SectionTotal, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('total')
    expect(wrapper.attributes('data-key')).toBe('spend')
    expect(wrapper.get('[data-ui="amount"]').text()).toContain('32,000')
    expect(wrapper.findAll('[data-ui="text"]').map((line) => line.text())).toEqual([
      '本月支出',
      '比上個月多',
      '預算還剩 8,000',
    ])
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('沒有數字 → 寫成字的值', () => {
    const wrapper = mount(SectionTotal, {
      props: { section: { ...SECTION, amount: undefined, value: '尚未設定' } },
    })
    expect(wrapper.find('[data-ui="amount"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('尚未設定')
  })

  it('說明寫成算式 → 畫成算式的籤', () => {
    const wrapper = mount(SectionTotal, {
      props: {
        section: {
          ...SECTION,
          amount: undefined,
          parts: [
            { k: 'num', text: '1200' },
            { k: 'op', text: '÷' },
            { k: 'num', text: '12' },
          ],
        },
      },
    })
    expect(wrapper.get('[data-ui="formula"]').text()).toBe('1200÷12')
  })
})
