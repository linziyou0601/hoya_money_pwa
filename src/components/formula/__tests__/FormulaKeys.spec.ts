/** FormulaKeys.vue 的測試：按鍵與電腦鍵盤送出數字鍵盤的鍵，括號照括號送，按算式的空白處游標移到最後面，下一行照有沒有問題、數字或試算畫 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { PadProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import FormulaKeys from '../FormulaKeys.vue'

/** 打了 12+3 的鍵盤 */
const PAD: PadProps = {
  extra: [],
  on: { cursor: { type: 'cursor' }, key: { type: 'key' } },
  unit: 'TWD',
  value: '15',
  view: [{ k: 'num', text: '12' }, { k: 'op', text: '+' }, { k: 'num', text: '3' }, { k: 'caret' }],
}

describe('FormulaKeys.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按數字鍵盤的鍵 → 送出那一個鍵', async () => {
    const wrapper = mount(FormulaKeys, { props: { pad: PAD } })
    await wrapper.get('[data-ui="keypad"] [data-key="7"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ key: '7', type: 'key' }]])
    wrapper.unmount()
  })

  it('電腦鍵盤 → 數字照打、Enter 是等於；有修飾鍵或數字鍵盤沒有的鍵 → 不接；離開畫面 → 不再聽', () => {
    const wrapper = mount(FormulaKeys, { props: { pad: PAD } })
    for (const init of [{ key: '5' }, { key: 'Enter' }, { key: 'k' }, { ctrlKey: true, key: '1' }])
      window.dispatchEvent(new KeyboardEvent('keydown', init))
    expect(wrapper.emitted('send')).toEqual([
      [{ key: '5', type: 'key' }],
      [{ key: '=', type: 'key' }],
    ])
    const removed = vi.spyOn(window, 'removeEventListener')
    wrapper.unmount()
    expect(removed).toHaveBeenCalledWith('keydown', expect.any(Function))
  })

  it('電腦鍵盤打左右括號 → 送出括號的鍵', () => {
    const wrapper = mount(FormulaKeys, { props: { pad: PAD } })
    for (const key of ['(', ')']) window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    expect(wrapper.emitted('send')).toEqual([
      [{ key: '(', type: 'key' }],
      [{ key: ')', type: 'key' }],
    ])
    wrapper.unmount()
  })

  it('按算式的空白處 → 游標移到最後面', async () => {
    const wrapper = mount(FormulaKeys, { props: { pad: PAD } })
    await wrapper.get('[data-ui="formula"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ at: Number.POSITIVE_INFINITY, type: 'cursor' }]])
    wrapper.unmount()
  })

  it('下一行 → 有問題寫問題；有數字寫數字與單位；其餘寫試算', () => {
    const shown = (pad: PadProps): string =>
      mount(FormulaKeys, { props: { pad } }).get('[data-typing]').text()
    expect(shown({ ...PAD, problem: '除以零' })).toContain('除以零')
    expect(shown(PAD)).toContain('15TWD')
    expect(shown({ ...PAD, trial: '試算：1 期 1,000', value: undefined })).toContain(
      '試算：1 期 1,000',
    )
  })
})
