/** BaseKeypad.vue 的測試：數字鍵的順序與字，四則的色系、清除與等於的種類，多的一列在最上面，按一個鍵發出那一個鍵 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { SIGNS } from '@/constants/formula'

import BaseKeypad from '../BaseKeypad.vue'

describe('BaseKeypad.vue', () => {
  it('沒有多的一列 → 數字鍵照五欄的順序，名稱是數字鍵盤', () => {
    const wrapper = mount(BaseKeypad)
    expect([wrapper.attributes('role'), wrapper.attributes('aria-label')]).toEqual([
      'group',
      '數字鍵盤',
    ])
    expect(wrapper.findAll('[data-key]').map((b) => b.attributes('data-key'))).toEqual([
      '7',
      '8',
      '9',
      '*',
      'clear',
      '4',
      '5',
      '6',
      '/',
      'back',
      '1',
      '2',
      '3',
      '-',
      '=',
      '0',
      '00',
      '.',
      '+',
    ])
  })

  it('四則 → 全形的符號、天藍色；清除是危險的，等於是主要的、跨兩列', () => {
    const wrapper = mount(BaseKeypad)
    const times = wrapper.get('[data-key="*"]')
    expect([times.text(), times.attributes('data-hue')]).toEqual([SIGNS['*'], 'sky'])
    expect(wrapper.get('[data-key="clear"]').attributes('data-kind')).toBe('danger')
    const equal = wrapper.get('[data-key="="]')
    expect([equal.attributes('data-kind'), equal.attributes('data-span')]).toEqual(['primary', '2'])
    expect(equal.classes()).toContain('row-span-2')
    expect(wrapper.get('[data-key="7"]').classes()).toContain('col-start-1')
  })

  it('刪一個字 → 只有圖示，名稱寫在 aria-label 與提示', () => {
    const back = mount(BaseKeypad).get('[data-key="back"]')
    expect([back.attributes('aria-label'), back.attributes('data-tip')]).toEqual([
      '刪除前一個字',
      '["刪除前一個字"]',
    ])
  })

  it('多的一列 → 排在數字鍵前面，帶色系的寫色系', () => {
    const wrapper = mount(BaseKeypad, {
      props: {
        extra: [
          { hue: 'violet', icon: 'ph:function', iconOnly: true, key: 'fn', name: '函式' },
          { key: '(', name: '（' },
        ],
      },
    })
    const keys = wrapper.findAll('[data-key]')
    expect(keys.slice(0, 3).map((b) => b.attributes('data-key'))).toEqual(['fn', '(', '7'])
    expect(keys[0]?.attributes('data-hue')).toBe('violet')
    expect(keys[1]?.attributes('data-hue')).toBeUndefined()
  })

  it('按一個鍵 → 發出那一個鍵', async () => {
    const wrapper = mount(BaseKeypad, { props: { extra: [{ key: ')', name: '）' }] } })
    await wrapper.get('[data-key="00"]').trigger('click')
    await wrapper.get('[data-key=")"]').trigger('click')
    expect(wrapper.emitted('press')).toEqual([['00'], [')']])
  })
})
