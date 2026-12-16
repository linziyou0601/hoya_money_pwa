/** BaseText.vue 的測試：字級、加粗、語氣、色系與開關各是一個 class，元素照屬性 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseText from '../BaseText.vue'

describe('BaseText.vue', () => {
  it('沒有屬性 → span、本文的字級', () => {
    const wrapper = mount(BaseText, { slots: { default: () => '科目的名稱' } })
    expect(wrapper.element.tagName).toBe('SPAN')
    expect(wrapper.attributes('data-size')).toBe('body')
    expect(wrapper.classes()).toContain('text-body')
  })

  it('加粗 → 那一個字級加粗的那一種；標題 → 只有一種', () => {
    const note = mount(BaseText, { props: { size: 'note', strong: true } })
    const title = mount(BaseText, { props: { size: 'title', strong: true } })
    expect(note.classes()).toContain('text-note-strong')
    expect(title.classes()).toContain('text-title')
  })

  it('語氣與開關 → 各自的 class', () => {
    const wrapper = mount(BaseText, {
      props: { caption: true, clip: true, numeric: true, tone: 'dim' },
    })
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['text-dim', 'tabular-nums', 'block', 'truncate', 'tracking-caption']),
    )
  })

  it('字級照所在的地方 → 沒有字級的 class 與 data-size', () => {
    const wrapper = mount(BaseText, { props: { size: 'inherit' } })
    expect(wrapper.attributes('data-size')).toBeUndefined()
    expect(wrapper.classes().some((c) => c.startsWith('text-body'))).toBe(false)
  })

  it('元素 → 照屬性', () => {
    expect(mount(BaseText, { props: { as: 'h4' } }).element.tagName).toBe('H4')
  })

  it('網站的大標題 → h1、只有加粗的一種', () => {
    const wrapper = mount(BaseText, { props: { as: 'h1', size: 'display', strong: true } })
    expect([wrapper.element.tagName, wrapper.classes()]).toEqual([
      'H1',
      expect.arrayContaining(['text-display']),
    ])
  })

  it('色系 → 那個色系的顏色與 data-hue；有語氣時照語氣', () => {
    const hue = mount(BaseText, { props: { hue: 'teal' } })
    const both = mount(BaseText, { props: { hue: 'teal', tone: 'dim' } })
    expect([hue.attributes('data-hue'), hue.classes().includes('text-(--color-hue)')]).toEqual([
      'teal',
      true,
    ])
    expect([
      both.classes().includes('text-dim'),
      both.classes().includes('text-(--color-hue)'),
    ]).toEqual([true, false])
  })
})
