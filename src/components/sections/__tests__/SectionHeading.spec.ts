/** SectionHeading.vue 的測試：名稱寫在小標上，有動作時靠右一顆按鈕，按了送出動作的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { HeadingSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionHeading from '../SectionHeading.vue'

/** 按了動作送出的事件 */
const ADD: AppEvent = { type: 'new' }

/** 一段：有動作的小標 */
const SECTION: HeadingSection = {
  action: { icon: 'ph:plus', iconOnly: true, key: 'add', name: '新增', on: { press: ADD } },
  key: 'units',
  name: '單位',
  ui: 'heading',
}

describe('SectionHeading.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('有動作 → 名稱寫在小標上，鍵寫在 data-key，按了動作送出它的事件', async () => {
    const wrapper = mount(SectionHeading, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('heading')
    expect(wrapper.attributes('data-key')).toBe('units')
    expect(wrapper.text()).toContain('單位')
    await wrapper.get('[data-ui="button"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[ADD]])
  })

  it('沒有動作 → 只有名稱', () => {
    const wrapper = mount(SectionHeading, { props: { section: { ...SECTION, action: undefined } } })
    expect(wrapper.find('[data-ui="button"]').exists()).toBe(false)
  })
})
