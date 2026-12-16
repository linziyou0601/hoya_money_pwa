/** EndRows.vue 的測試：每一端一列，按了列送出開科目的樹，選了科目的那一端下面一行數字與幣別各送出自己的事件，有算式的數字畫成算式的一格 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { EndRowProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import EndRows from '../EndRows.vue'

/** 按了從那一端送出的事件 */
const FROM: AppEvent = { what: 'from', type: 'open' }

/** 按了數字送出的事件 */
const AMOUNT: AppEvent = { what: 'amount', type: 'open' }

/** 按了幣別送出的事件 */
const UNIT: AppEvent = { what: 'unit', type: 'open' }

/** 從那一端選了活存，到那一端還沒選 */
const ROWS: EndRowProps[] = [
  {
    amount: { field: 'amount', on: { press: AMOUNT }, text: '320' },
    badge: { main: 'ph:bank' },
    hue: 'sky',
    key: 'from',
    main: '活存',
    on: { press: FROM },
    side: '從',
    top: '從・銀行',
    unit: { field: 'unit', name: 'TWD', on: { press: UNIT } },
  },
  {
    empty: true,
    key: 'to',
    main: '選擇',
    on: { press: { what: 'to', type: 'open' } },
    side: '到',
    top: '到',
  },
]

describe('EndRows.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('選了科目的那一端 → 下面一行數字與幣別，各送出自己的事件；還沒選的 → 沒有下面一行', async () => {
    const wrapper = mount(EndRows, { props: { rows: ROWS } })
    expect(wrapper.find('[data-key="to"] [data-key="amount"]').exists()).toBe(false)
    await wrapper.get('[data-key="from"] [data-key="amount"]').trigger('click')
    await wrapper.get('[data-key="from"] [data-key="unit"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[AMOUNT], [UNIT]])
  })

  it('按了一端 → 送出開科目的樹', async () => {
    const wrapper = mount(EndRows, { props: { rows: ROWS } })
    const row = wrapper.get('[data-key="from"]')
    await (row.find('[data-hit]').exists() ? row.get('[data-hit]') : row).trigger('click')
    expect(wrapper.emitted('send')).toEqual([[FROM]])
  })

  it('數字有算式 → 畫成算式的一格，按了送出數字的事件', async () => {
    const formula: EndRowProps = {
      ...ROWS[0],
      amount: {
        field: 'amount',
        on: { press: AMOUNT },
        parts: [
          { k: 'num', text: '1200' },
          { k: 'op', text: '÷' },
          { k: 'num', text: '12' },
        ],
      },
      key: 'from',
      main: '活存',
      on: { press: FROM },
      side: '從',
      top: '從',
    }
    const wrapper = mount(EndRows, { props: { rows: [formula] } })
    const cell = wrapper.get('[data-ui="slot"][data-key="amount"]')
    expect(cell.find('[data-ui="formula"]').text()).toBe('1200÷12')
    await cell.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[AMOUNT]])
  })
})
