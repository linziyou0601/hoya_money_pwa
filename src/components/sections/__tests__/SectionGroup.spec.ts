/** SectionGroup.vue 的測試：收合列按了送出收合的事件，展開時底下是清單、資訊卡的格子或表單的幾欄，收合時沒有；淡的小標的那一段不能收合，底下一直在 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { GroupSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionGroup from '../SectionGroup.vue'

/** 一段：到期的，兩列 */
const SECTION: GroupSection = {
  count: 2,
  key: 'due',
  name: '到期的',
  on: { press: { id: 'due', type: 'fold' } },
  open: true,
  rows: [
    { key: 'rent', name: '房租' },
    { key: 'gym', name: '健身房' },
  ],
  ui: 'group',
}

describe('SectionGroup.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('展開 → 收合列與底下的清單，按了收合列送出收合的事件', async () => {
    const wrapper = mount(SectionGroup, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('group')
    expect(wrapper.attributes('data-key')).toBe('due')
    expect(wrapper.findAll('[data-ui="list"] [data-ui="row"]')).toHaveLength(2)
    await wrapper.get('[data-ui="fold"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ id: 'due', type: 'fold' }]])
  })

  it('收合 → 只有收合列', () => {
    const wrapper = mount(SectionGroup, {
      props: { section: { ...SECTION, open: false, rows: undefined } },
    })
    expect(wrapper.find('[data-ui="list"]').exists()).toBe(false)
  })

  it('淡的小標 → 不能收合，底下的清單一直在', () => {
    const wrapper = mount(SectionGroup, {
      props: { section: { ...SECTION, heading: true, open: false } },
    })
    expect(wrapper.find('[data-ui="fold"]').exists()).toBe(false)
    expect(wrapper.get('[data-ui="heading"]').attributes('data-quiet')).toBe('')
    expect(wrapper.find('[data-ui="list"]').exists()).toBe(true)
  })

  it('底下是資訊卡 → 資訊卡的格子；底下是表單的欄 → 幾欄排在一起', () => {
    const board = mount(SectionGroup, {
      props: {
        section: {
          ...SECTION,
          board: [{ body: [], key: 'c1', name: '淨值', size: 'w' }],
          rows: undefined,
        },
      },
    })
    expect(board.find('[data-board] [data-key="c1"]').exists()).toBe(true)
    const fields = mount(SectionGroup, {
      props: {
        section: {
          ...SECTION,
          fields: [
            {
              key: 'note',
              name: '備註',
              on: { change: { field: 'note', type: 'set' } },
              ui: 'input',
              value: '',
            },
          ],
          rows: undefined,
        },
      },
    })
    expect(fields.find('[data-fields] [data-ui="settings"]').exists()).toBe(true)
  })
})
