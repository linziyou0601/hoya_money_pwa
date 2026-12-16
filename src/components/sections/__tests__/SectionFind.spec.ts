/** SectionFind.vue 的測試：搜尋那一頁最上面的一格，打字送出打的字，按了清除送出空的字 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { FindSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionFind from '../SectionFind.vue'

/** 一段：搜尋帳戶，已經打了活 */
const SECTION: FindSection = {
  hint: '搜尋帳戶',
  key: 'find',
  on: { change: { type: 'query' } },
  ui: 'find',
  value: '活',
}

describe('SectionFind.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('搜尋的一格 → 提示寫在框裡，打的字放進框，鍵寫在 data-key', () => {
    const wrapper = mount(SectionFind, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('search')
    expect(wrapper.attributes('data-key')).toBe('find')
    expect(wrapper.get('input').attributes('placeholder')).toBe('搜尋帳戶')
    expect(wrapper.get('input').element.value).toBe('活')
  })

  it('打字 → 送出打的字', async () => {
    const wrapper = mount(SectionFind, { props: { section: SECTION } })
    await wrapper.get('input').setValue('活存')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'query', value: '活存' }]])
  })

  it('按了清除 → 送出空的字', async () => {
    const wrapper = mount(SectionFind, { props: { section: SECTION } })
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ type: 'query', value: '' }]])
  })
})
