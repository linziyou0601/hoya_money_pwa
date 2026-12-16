/** BaseChip.vue 的測試：名稱與圖示，色系、筆數、大的、牌、建議與買賣的樣子，可以按的按鈕與所在的地方給的排法 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseIcon from '@/components/base/icon/BaseIcon.vue'

import BaseChip from '../BaseChip.vue'

describe('BaseChip.vue', () => {
  it('名稱 → 一個 span，名稱太長時省略，底是標籤的底', () => {
    const wrapper = mount(BaseChip, { props: { name: '#家庭版' } })
    expect(wrapper.element.tagName).toBe('SPAN')
    expect(wrapper.attributes('data-ui')).toBe('chip')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'bg-[var(--color-hue-chip,var(--color-chip))]',
        'text-on-chip',
        'text-micro-strong',
        'rounded-key',
        'min-h-key',
      ]),
    )
    expect(wrapper.get('span > span').classes()).toEqual(
      expect.arrayContaining(['min-w-0', 'overflow-hidden', 'text-ellipsis']),
    )
    expect(wrapper.text()).toBe('#家庭版')
  })

  it('色系與圖示 → data-hue，前面是小的實心圖示', () => {
    const wrapper = mount(BaseChip, { props: { hue: 'teal', icon: 'ph:bank', name: '玉山' } })
    expect(wrapper.attributes('data-hue')).toBe('teal')
    expect(wrapper.getComponent(BaseIcon).props()).toEqual(
      expect.objectContaining({ name: 'ph:bank', size: 'small', variant: 'fill' }),
    )
  })

  it('筆數 → 兩端全圓、實心；沒有色系時字是強調色上的字，有色系時是表面的底色', () => {
    const plain = mount(BaseChip, { props: { count: true, name: '25' } })
    const red = mount(BaseChip, { props: { count: true, hue: 'red', name: '3' } })
    expect(plain.attributes('data-count')).toBe('')
    expect(plain.classes()).toEqual(
      expect.arrayContaining([
        'rounded-pill',
        'bg-[var(--color-hue,var(--color-accent))]',
        'text-accent-ink',
        'tabular-nums',
        '[[data-ui=button]>&]:absolute',
      ]),
    )
    expect(red.classes()).toContain('text-surface-solid')
  })

  it('大的 → 框裡的小按鈕的高、按鈕的圓角、加粗的本文字', () => {
    const wrapper = mount(BaseChip, { props: { large: true, name: '單價' } })
    expect(wrapper.attributes('data-large')).toBe('')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['min-h-inner', 'rounded-control', 'text-body-strong']),
    )
  })

  it('牌 → 葉狀的圓角、亮的漸層與黃色的細框', () => {
    const wrapper = mount(BaseChip, { props: { name: '島主', plate: true } })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'rounded-[var(--radius-control)_0]',
        'bg-[linear-gradient(to_bottom,var(--color-fill-hover),transparent)]',
        'shadow-[inset_0_0_0_var(--stroke-hair)_var(--tone-yellow)]',
      ]),
    )
  })

  it('可以按 → 一顆按鈕，選取寫在 aria-pressed，按了發出 press', async () => {
    const wrapper = mount(BaseChip, { props: { name: '單價', press: true, pressed: false } })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect([wrapper.attributes('type'), wrapper.attributes('aria-pressed')]).toEqual([
      'button',
      'false',
    ])
    expect(wrapper.attributes('data-inner')).toBe('')
    await wrapper.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)
  })

  it('建議 → 沒有底、一圈框線、註記字，後面的小字弱化，選取時和標籤的字同色', () => {
    const plain = mount(BaseChip, { props: { name: '每月', suggest: true, tail: 3 } })
    const picked = mount(BaseChip, {
      props: { name: '每月', press: true, pressed: true, suggest: true, tail: 3 },
    })
    expect(plain.classes()).toEqual(
      expect.arrayContaining([
        'bg-transparent',
        'shadow-[inset_0_0_0_1px_var(--color-line)]',
        'text-note',
      ]),
    )
    expect(plain.get('small').text()).toBe('3')
    expect(plain.get('small').classes()).toEqual(['text-micro', 'text-dim'])
    expect(picked.get('small').classes()).toContain('text-inherit')
  })

  it('買賣 → data-trade 與買賣的顏色當作色系', () => {
    const wrapper = mount(BaseChip, { props: { name: '買', trade: 'buy' } })
    expect(wrapper.attributes('data-trade')).toBe('buy')
    expect(wrapper.classes()).toContain('[--color-hue:var(--color-buy)]')
  })
})
