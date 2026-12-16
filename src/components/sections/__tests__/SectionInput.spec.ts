/** SectionInput.vue 的測試：名稱、框與說明或問題照屬性畫，打字時送出修改的事件，打的字由這裡補上；打完才送的一格按 Esc 收回打的字 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { InputSection } from '@/types/sections'

import SectionInput from '../SectionInput.vue'

/** 一段：名稱，有提示 */
const SECTION: InputSection = {
  hint: '帳戶的名字',
  key: 'name',
  name: '名稱',
  on: { change: { field: 'name', type: 'set' } },
  ui: 'input',
  value: '',
}

describe('SectionInput.vue', () => {
  it('有問題 → 名稱、框與問題都畫出來，鍵寫在 data-key', () => {
    const wrapper = mount(SectionInput, { props: { section: { ...SECTION, problem: '要填名稱' } } })
    expect(wrapper.attributes('data-ui')).toBe('input')
    expect(wrapper.attributes('data-key')).toBe('name')
    expect(wrapper.text()).toContain('名稱')
    expect(wrapper.text()).toContain('要填名稱')
    expect(wrapper.get('input').attributes('placeholder')).toBe('帳戶的名字')
  })

  it('多行、不寫名稱 → 一個多行的框，沒有名稱', () => {
    const wrapper = mount(SectionInput, {
      props: { section: { ...SECTION, hideName: true, lines: 3 } },
    })
    expect(wrapper.find('textarea').exists()).toBe(true)
    expect(wrapper.find('span').exists()).toBe(false)
  })

  it('打字 → 送出修改的事件，值是打的字', async () => {
    const wrapper = mount(SectionInput, { props: { section: SECTION } })
    await wrapper.get('input').setValue('活存')
    expect(wrapper.emitted('send')).toEqual([[{ field: 'name', type: 'set', value: '活存' }]])
  })

  it('事件帶字的值 → 打字送出補上值的那一個事件', async () => {
    const section: InputSection = { ...SECTION, on: { change: { type: 'lineName' } } }
    const wrapper = mount(SectionInput, { props: { section } })
    await wrapper.get('input').setValue('餐費')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'lineName', value: '餐費' }]])
  })

  it('打完才送 → 打字當中不送，按 Enter 或離開時送一次，值是打完的字', async () => {
    const section: InputSection = {
      commit: true,
      key: 'newVar',
      name: '參數的名稱',
      on: { change: { type: 'addVar' } },
      ui: 'input',
      value: '',
    }
    const wrapper = mount(SectionInput, { props: { section } })
    const box = wrapper.get('input')
    box.element.value = '單'
    await box.trigger('input')
    box.element.value = '單價'
    await box.trigger('input')
    const before = wrapper.emitted('send') ?? []
    await box.trigger('change')
    expect([before.length, wrapper.emitted('send')]).toEqual([
      0,
      [[{ type: 'addVar', value: '單價' }]],
    ])
  })

  it('打完才送的一格打了字按 Esc → 收回打的字，框裡回到原本的值，沒有送出；組字當中的 Esc → 打的字留著', async () => {
    const section: InputSection = {
      commit: true,
      key: 'renameTo',
      name: '新的名稱',
      on: { change: { from: '出差', type: 'renameTag' } },
      ui: 'input',
      value: '出差',
    }
    const wrapper = mount(SectionInput, { props: { section } })
    const box = wrapper.get('input')
    box.element.value = '改名甲'
    await box.trigger('input')
    await box.trigger('keydown', { isComposing: true, key: 'Escape' })
    const composing = box.element.value
    await box.trigger('keydown', { key: 'Escape' })
    expect([composing, box.element.value, wrapper.emitted('send')]).toEqual([
      '改名甲',
      '出差',
      undefined,
    ])
  })
})
