/** SuggestChips.vue 的測試：每一顆畫成建議的籤，選取的按下，按了有事件的那一顆送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SuggestChips from '../SuggestChips.vue'

/** 按了家庭送出的事件 */
const FAMILY: AppEvent = { id: '家庭', type: 'fold' }

describe('SuggestChips.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一顆 → 建議的籤，選取的按下；按了有事件的 → 送出它的事件，沒有事件的 → 不送', async () => {
    const wrapper = mount(SuggestChips, {
      props: { items: [{ name: '家庭', on: { press: FAMILY }, selected: true }, { name: '旅行' }] },
    })
    const chips = wrapper.findAll('[data-ui="chip"]')
    expect(chips.map((chip) => chip.attributes('aria-pressed'))).toEqual(['true', 'false'])
    await chips.at(0)?.trigger('click')
    await chips.at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[FAMILY]])
  })
})
