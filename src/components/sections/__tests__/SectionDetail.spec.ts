/** SectionDetail.vue 的測試：一樣東西的名稱、大的數字與幾列，按了一列送出它的事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { DetailSection } from '@/types/sections'

import SectionDetail from '../SectionDetail.vue'

/** 3D 的樣子在測試裡不拍 */
const STUBS = { SceneThumb: true }

/** 按了格數送出的事件 */
const OPEN: AppEvent = { id: 'bankA', type: 'node' }

/** 一段：一片地 */
const SECTION: DetailSection = {
  card: {
    art: { island: 0, kind: 'building', tier: 2 },
    key: 'land:bankA',
    name: '活存',
    note: '現金與存款・TWD',
    rows: [{ key: 'cells', name: '格數', on: { press: OPEN }, value: '12 格' }],
    total: { amount: { decimals: 0, value: 52000 }, name: '價值' },
  },
  key: 'detail',
  ui: 'detail',
}

describe('SectionDetail.vue', () => {
  it('一片地 → 名稱、大的數字與一列，鍵寫在 data-key', () => {
    const wrapper = mount(SectionDetail, { global: { stubs: STUBS }, props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('detail')
    expect(wrapper.attributes('data-key')).toBe('detail')
    expect(wrapper.get('[data-ui="art"]').text()).toContain('活存')
    expect(wrapper.find('[data-ui="total"] [data-ui="amount"]').exists()).toBe(true)
  })

  it('按了一列 → 送出它的事件', async () => {
    const wrapper = mount(SectionDetail, { global: { stubs: STUBS }, props: { section: SECTION } })
    await wrapper.get('[data-ui="row"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })
})
