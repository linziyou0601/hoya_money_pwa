/** SectionTags.vue 的測試：有名稱時放在一欄裡，沒有時只有挑選，打字送出關鍵字，按了選了的標籤送出少了它的每一個 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { TagsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionTags from '../SectionTags.vue'

/** 一段：選了旅行，用過旅行與報帳 */
const SECTION: TagsSection = {
  key: 'tags',
  tags: {
    hint: '搜尋或新增標籤',
    on: { change: { type: 'tags' }, query: { type: 'query' } },
    query: '',
    suggestions: [
      {
        count: 3,
        key: '旅行',
        name: '#旅行',
        on: { press: { type: 'tags', value: [] } },
        selected: true,
      },
      {
        count: 1,
        key: '報帳',
        name: '#報帳',
        on: { press: { type: 'tags', value: ['旅行', '報帳'] } },
      },
    ],
    tags: ['旅行'],
  },
  ui: 'tags',
}

describe('SectionTags.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('沒有名稱 → 只有挑選，鍵寫在 data-key', () => {
    const wrapper = mount(SectionTags, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="tags"]').attributes('data-ui')).toBe('tag-picker')
    expect(wrapper.find('[data-ui="field"]').exists()).toBe(false)
  })

  it('有名稱 → 放在一欄裡，名稱寫在欄上', () => {
    const wrapper = mount(SectionTags, { props: { section: { ...SECTION, name: '標籤' } } })
    expect(wrapper.get('[data-key="tags"]').attributes('data-ui')).toBe('field')
    expect(wrapper.get('[data-label]').text()).toBe('標籤')
    expect(wrapper.find('[data-ui="tag-picker"]').exists()).toBe(true)
  })

  it('打字與按了選了的標籤 → 送出關鍵字與少了它的每一個', async () => {
    const wrapper = mount(SectionTags, { props: { section: SECTION } })
    await wrapper.get('input').setValue('家')
    await wrapper.get('[data-tag]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'query', value: '家' }],
      [{ type: 'tags', value: [] }],
    ])
  })
})
