/** FormulaView.vue 的測試：每一段照種類畫，名稱照鍵選圖示，只有游標時寫提示，可以點的算式按了一格送出游標移到那一格的結尾 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { FormulaPart } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import FormulaView from '../FormulaView.vue'

/** 每一期的金額乘上這一期的天數，再取最大值 */
const PARTS: FormulaPart[] = [
  {
    args: [
      {
        at: 4,
        end: 12,
        hint: '數字',
        parts: [
          { k: 'var', name: 'rate' },
          { k: 'op', text: '×' },
          { id: 'days', k: 'ref', name: '這一期的天數' },
        ],
      },
      { active: true, at: 13, end: 13, hint: '數字', parts: [{ k: 'caret' }] },
    ],
    at: 0,
    fn: 'max',
    k: 'call',
    name: '最大值',
  },
]

describe('FormulaView.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('參數、名稱與運算子 → 標籤與加粗的字；空的格 → 寫要填什麼', () => {
    const wrapper = mount(FormulaView, { props: { parts: PARTS } })
    expect(wrapper.findAll('[data-ui="chip"]').map((chip) => chip.text())).toEqual([
      'rate',
      '這一期的天數',
    ])
    expect(wrapper.text()).toContain('×')
    expect(wrapper.findAll('[data-ui="slot"]').at(1)?.text()).toBe('數字')
  })

  it('只有游標 → 後面寫提示；有段 → 不寫', () => {
    expect(
      mount(FormulaView, { props: { hint: '打數字或算式', parts: [{ k: 'caret' }] } }).text(),
    ).toBe('打數字或算式')
    expect(
      mount(FormulaView, { props: { hint: '打數字或算式', parts: PARTS } }).text(),
    ).not.toContain('打數字或算式')
  })

  it('可以點 → 按了一格送出游標移到那一格的結尾', async () => {
    const wrapper = mount(FormulaView, { props: { parts: PARTS, pick: { type: 'cursor' } } })
    await wrapper.findAll('[data-ui="slot"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ at: 13, type: 'cursor' }]])
  })

  it('函式的格裡還有函式 → 按了裡面的格只送出裡面那一格，外面的格不再送出', async () => {
    const inner: FormulaPart = {
      args: [{ at: 8, end: 8, hint: '數字', parts: [{ k: 'caret' }] }],
      at: 4,
      fn: 'abs',
      k: 'call',
      name: '絕對值',
    }
    const nested: FormulaPart[] = [
      {
        args: [{ at: 4, end: 9, hint: '數字', parts: [inner] }],
        at: 0,
        fn: 'max',
        k: 'call',
        name: '最大值',
      },
    ]
    const wrapper = mount(FormulaView, { props: { parts: nested, pick: { type: 'cursor' } } })
    await wrapper.findAll('[data-ui="slot"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ at: 8, type: 'cursor' }]])
  })
})
