/** BaseLegend.vue 的測試：每一項的記號、色系與名稱，名稱後面的數字或值 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseLegend from '../BaseLegend.vue'

describe('BaseLegend.vue', () => {
  it('每一項 → 一個 li，記號照寫的，沒有寫時是方塊；色系寫在 li 上', () => {
    const wrapper = mount(BaseLegend, {
      props: { items: [{ hue: 'sky', mark: 'line', name: '淨值' }, { name: '支出' }] },
    })
    const items = wrapper.findAll('li')
    expect(items.map((li) => li.get('[data-mark]').attributes('data-mark'))).toEqual([
      'line',
      'bar',
    ])
    expect(items.map((li) => li.attributes('data-hue'))).toEqual(['sky', undefined])
    expect(items.map((li) => li.get('span').text())).toEqual(['淨值', '支出'])
  })

  it('帶數字 → 名稱後面是數字；帶值 → 名稱後面是寫成字的值', () => {
    const wrapper = mount(BaseLegend, {
      props: {
        items: [
          { amount: { kind: 'inflow', value: 52000 }, name: '收入' },
          { name: '房租', value: '1.2萬' },
        ],
      },
    })
    const [income, rent] = wrapper.findAll('li')
    expect(income?.find('[data-ui="amount"]').exists()).toBe(true)
    expect(rent?.get('small').text()).toBe('1.2萬')
  })
})
