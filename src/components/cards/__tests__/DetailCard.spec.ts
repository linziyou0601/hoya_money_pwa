/** DetailCard.vue 的測試：樣子、名稱與說明、大的數字與幾列照屬性畫，按了一列送出那一列的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { DetailCardProps } from '@/types/widgets'

import DetailCard from '../DetailCard.vue'

/** 按了第一列送出的事件 */
const OPEN: AppEvent = { id: 'bankA', type: 'node' }

/** 一片地 */
const CARD: DetailCardProps = {
  art: { island: 0, kind: 'building', tier: 2 },
  key: 'land:bankA',
  name: '活存',
  note: '現金與存款・TWD',
  rows: [{ key: 'cells', name: '格數', on: { press: OPEN }, value: '12 格' }],
  total: { amount: { decimals: 0, value: 52000 }, name: '價值' },
}

describe('DetailCard.vue', () => {
  it('一片地 → 樣子、名稱與說明、大的數字與幾列都畫出來', () => {
    const wrapper = mount(DetailCard, {
      global: { stubs: { SceneThumb: true } },
      props: { card: CARD },
    })
    expect(wrapper.get('[data-ui="art"]').text()).toBe('活存現金與存款・TWD')
    expect(wrapper.find('[data-ui="total"] [data-ui="amount"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-ui="row"]')).toHaveLength(1)
  })

  it('按了一列 → 送出那一列的事件', async () => {
    const wrapper = mount(DetailCard, {
      global: { stubs: { SceneThumb: true } },
      props: { card: CARD },
    })
    await wrapper.get('[data-ui="row"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })
})
