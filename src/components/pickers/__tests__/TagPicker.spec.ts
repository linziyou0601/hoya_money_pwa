/** TagPicker.vue 的測試：上面是選了的標籤與輸入，下面是用過的標籤；打字送出關鍵字，Enter 送出加上打的那一個，按了選了的標籤送出少了它的；沒有用過的寫一句話 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { TagPickerProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import TagPicker from '../TagPicker.vue'

/** 選了旅行，用過旅行與報帳 */
const PICKER: TagPickerProps = {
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
}

describe('TagPicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('用過的標籤 → 一顆一個，後面是用過幾次，最高四行', () => {
    const wrapper = mount(TagPicker, { props: { picker: PICKER } })
    expect(wrapper.get('[data-ui="scroller"]').attributes('style')).toContain('--rows: 4')
    expect(wrapper.findAll('[data-ui="chip"] small').map((x) => x.text())).toEqual(['3', '1'])
  })

  it('打字 → 送出關鍵字；換成打的字之後按 Enter → 送出加上打的那一個；按了選了的 → 送出少了它的', async () => {
    const wrapper = mount(TagPicker, { props: { picker: PICKER } })
    const input = wrapper.get('input')
    await input.setValue('家庭')
    await wrapper.setProps({ picker: { ...PICKER, query: '家庭' } })
    await input.trigger('keydown', { key: 'Enter' })
    await wrapper.get('[data-tag]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'query', value: '家庭' }],
      [{ type: 'tags', value: ['旅行', '家庭'] }],
      [{ type: 'tags', value: [] }],
    ])
  })

  it('沒有用過的標籤 → 寫還沒有用過；打了字而沒有符合的 → 寫沒有符合的', () => {
    const none = { ...PICKER, suggestions: [] }
    expect(
      mount(TagPicker, { props: { picker: none } })
        .get('p')
        .text(),
    ).toBe('還沒有用過的標籤')
    expect(
      mount(TagPicker, { props: { picker: { ...none, query: '火星' } } })
        .get('p')
        .text(),
    ).toBe('沒有符合的標籤')
  })
})
