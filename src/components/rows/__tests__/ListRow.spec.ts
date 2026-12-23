/** ListRow.vue 的測試：屬性畫成零件的列，按了列、動作與收合的箭頭各送出自己的事件，數字與標籤放在靠右的位置 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ListRowProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ListRow from '../ListRow.vue'

/** 按了列送出的事件 */
const OPEN: AppEvent = { id: 'e5', type: 'entry' }

/** 一列 */
const ROW: ListRowProps = { key: 'e5', name: '餐飲', note: '咖啡 拿鐵', on: { press: OPEN } }

describe('ListRow.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('有事件的列 → 可以按，按了送出那一個事件，鍵寫在 data-key', async () => {
    const wrapper = mount(ListRow, { props: { row: ROW } })
    const row = wrapper.get('[data-ui="row"]')
    expect(row.attributes('data-key')).toBe('e5')
    await row.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })

  it('沒有事件的列 → 不能按，按了沒有事件', async () => {
    const wrapper = mount(ListRow, { props: { row: { key: 'x', name: '說明' } } })
    await wrapper.get('[data-ui="row"]').trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })

  it('數字 → 第一行靠右畫成數字；標籤 → 最後一行靠右畫成標籤', () => {
    const wrapper = mount(ListRow, {
      props: {
        row: {
          ...ROW,
          amount: { decimals: 0, kind: 'outflow', value: -150 },
          chips: [{ name: '虛構卡' }],
        },
      },
    })
    expect(wrapper.find('[data-ui="amount"]').exists()).toBe(true)
    expect(wrapper.get('[data-ui="chip"]').text()).toBe('虛構卡')
  })

  it('右邊的動作與收合的箭頭 → 各送出自己的事件', async () => {
    const remove: AppEvent = { id: 'food', type: 'node' }
    const open: AppEvent = { id: 'food', type: 'fold' }
    const wrapper = mount(ListRow, {
      props: {
        row: {
          ...ROW,
          act: { icon: 'ph:trash', iconOnly: true, name: '刪除', on: { press: remove } },
          twist: { on: { press: open }, open: false },
        },
      },
    })
    await wrapper.get('[data-twist]').trigger('click')
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[open], [remove]])
  })
})
