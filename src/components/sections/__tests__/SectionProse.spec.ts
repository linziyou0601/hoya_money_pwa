/** SectionProse.vue 的測試：一段一般的字，鍵寫在 data-key，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ProseSection } from '@/types/sections'

import SectionProse from '../SectionProse.vue'

/** 一段：文章的一段字 */
const SECTION: ProseSection = {
  key: 'how',
  text: '借出去時記一筆從活存到阿明。',
  ui: 'prose',
}

describe('SectionProse.vue', () => {
  it('一段字 → 是一般大小的段落，鍵寫在 data-key，沒有事件', () => {
    const wrapper = mount(SectionProse, { props: { section: SECTION } })
    expect([
      wrapper.element.tagName,
      wrapper.attributes('data-key'),
      wrapper.attributes('data-size'),
      wrapper.text(),
      wrapper.emitted('send'),
    ]).toEqual(['P', 'how', 'body', '借出去時記一筆從活存到阿明。', undefined])
  })
})
