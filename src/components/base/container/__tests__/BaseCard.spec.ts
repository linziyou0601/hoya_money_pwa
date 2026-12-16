/** BaseCard.vue 的測試：可以按的是按鈕，底照選取、底窗與色系，每一個標記各是一個 class */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseCard from '../BaseCard.vue'

describe('BaseCard.vue', () => {
  it('只顯示 → div、按鈕的底與圓角，沒有滑過的底', () => {
    const wrapper = mount(BaseCard, { slots: { default: () => 'x' } })
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['bg-fill', 'rounded-control']))
    expect(wrapper.classes()).not.toContain('hover:bg-fill-hover')
  })

  it('可以按 → 按鈕，滑過與按下換底；選取 → 選取的列的底，aria-pressed', () => {
    const press = mount(BaseCard, { props: { press: true } })
    const picked = mount(BaseCard, { props: { press: true, selected: true } })
    expect(press.element.tagName).toBe('BUTTON')
    expect(press.classes()).toEqual(
      expect.arrayContaining(['hover:bg-fill-hover', 'active:bg-fill-press']),
    )
    expect(picked.classes()).toContain('bg-picked')
    expect(picked.attributes('aria-pressed')).toBe('true')
  })

  it('底窗、色系 → 各自的底；面板的圓角 → 面板的圓角', () => {
    expect(mount(BaseCard, { props: { well: true } }).classes()).toContain('bg-surface-solid')
    expect(mount(BaseCard, { props: { hue: 'red' } }).classes()).toContain(
      'bg-(--color-hue-picked)',
    )
    expect(mount(BaseCard, { props: { round: 'panel' } }).classes()).toContain('rounded-panel')
  })

  it('達成與淡掉 → data 屬性與各自的 class', () => {
    const wrapper = mount(BaseCard, { props: { away: true, done: true } })
    expect([wrapper.attributes('data-done'), wrapper.attributes('data-away')]).toEqual(['', ''])
    expect(wrapper.classes()).toContain('not-has-[>[data-well]]:glow-frame')
    expect(wrapper.classes()).toContain('[&>*]:grayscale')
  })

  it('可以按的按了 → 發出 press；只顯示的按了 → 沒有', async () => {
    const press = mount(BaseCard, { props: { press: true } })
    const still = mount(BaseCard)
    await press.trigger('click')
    await still.trigger('click')
    expect([press.emitted('press')?.length, still.emitted('press')]).toEqual([1, undefined])
  })
})
