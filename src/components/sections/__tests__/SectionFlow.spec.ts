/** SectionFlow.vue 的測試：推導圖畫出每一個節點，按了可以按的節點送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { FlowSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionFlow from '../SectionFlow.vue'

/** 按了收入送出的事件 */
const SALARY: AppEvent = { id: 'salary', type: 'node' }

/** 一段：收入算出淨資產 */
const SECTION: FlowSection = {
  flow: {
    links: [{ from: 'salary', to: 'net' }],
    name: '淨資產怎麼算',
    nodes: [
      { column: 0, key: 'salary', lit: true, name: '收入', on: { press: SALARY }, row: 0 },
      { column: 1, key: 'net', lit: true, name: '淨資產', row: 0 },
    ],
  },
  key: 'flow',
  ui: 'flow',
}

describe('SectionFlow.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一個節點 → 畫在推導圖裡，鍵寫在 data-key', () => {
    const wrapper = mount(SectionFlow, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('flow')
    expect(wrapper.attributes('data-key')).toBe('flow')
    expect(wrapper.text()).toContain('淨資產')
  })

  it('按了收入 → 送出它的事件', async () => {
    const wrapper = mount(SectionFlow, { props: { section: SECTION } })
    await wrapper.get('[data-key="salary"] [data-hit]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[SALARY]])
  })
})
