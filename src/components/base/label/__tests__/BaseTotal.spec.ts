/** BaseTotal.vue 的測試：名稱、大的數字與說明，置中與靠左，可以按的按鈕，沒有數字時的字與 slot */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/locales'

import BaseTotal from '../BaseTotal.vue'

/** 測試時用的語系 */
const GLOBAL = { plugins: [i18n] }

describe('BaseTotal.vue', () => {
  it('名稱與數字 → 弱化的註記字的名稱、大的數字，整塊置中', () => {
    const wrapper = mount(BaseTotal, {
      global: GLOBAL,
      props: { amount: { balance: true, value: 203933 }, name: '淨值' },
    })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.attributes('data-ui')).toBe('total')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['grid', 'justify-items-center', 'gap-line', 'text-center']),
    )
    const name = wrapper.get('[data-ui="text"]')
    expect([name.text(), name.attributes('data-size'), name.classes()]).toEqual([
      '淨值',
      'note',
      expect.arrayContaining(['text-dim']),
    ])
    const amount = wrapper.get('[data-ui="amount"]')
    expect([amount.attributes('data-size'), amount.attributes('data-balance')]).toEqual([
      'large',
      'positive',
    ])
  })

  it('靠左 → data-start、貼齊左邊、名稱與數字之間是細縫', () => {
    const wrapper = mount(BaseTotal, {
      global: GLOBAL,
      props: { amount: { value: 410 }, name: '總金額', start: true },
    })
    expect(wrapper.attributes('data-start')).toBe('')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['justify-items-start', 'gap-hair', 'text-start']),
    )
  })

  it('說明幾行 → 一行一段弱化的註記字', () => {
    const wrapper = mount(BaseTotal, {
      global: GLOBAL,
      props: { amount: { value: 1 }, name: '結餘', note: ['收入 37', '支出 3,300'] },
    })
    const texts = wrapper.findAll('[data-ui="text"]').map((x) => x.text())
    expect(texts).toEqual(['結餘', '收入 37', '支出 3,300'])
  })

  it('可以按 → 一顆透明的按鈕，按了發出 press', async () => {
    const wrapper = mount(BaseTotal, {
      global: GLOBAL,
      props: { amount: { value: 0 }, name: '總金額', press: true },
    })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.attributes('type')).toBe('button')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['appearance-none', 'bg-transparent', 'pressable']),
    )
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('沒有數字 → 寫成字的值是大的字；也沒有值 → 沒有值的字', () => {
    const words = mount(BaseTotal, { global: GLOBAL, props: { name: '時代', value: '大航海' } })
    const empty = mount(BaseTotal, { global: GLOBAL, props: { name: '時代' } })
    const figure = words.findAll('[data-ui="text"]')[1]
    expect([figure?.text(), figure?.attributes('data-size')]).toEqual(['大航海', 'figure'])
    expect(empty.findAll('[data-ui="text"]')[1]?.text()).toBe('-')
  })

  it('body 的 slot → 放在數字的位置', () => {
    const wrapper = mount(BaseTotal, {
      global: GLOBAL,
      props: { name: '算式' },
      slots: { body: '<b>pmt</b>' },
    })
    expect(wrapper.get('b').text()).toBe('pmt')
    expect(wrapper.findAll('[data-ui="text"]')).toHaveLength(1)
  })
})
