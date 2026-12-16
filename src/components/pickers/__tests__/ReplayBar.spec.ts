/** ReplayBar.vue 的測試：按了播放送出播放的事件，按了一格送出看那一個月的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { ReplayProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ReplayBar from '../ReplayBar.vue'

/** 月份的回放，正在看十二月 */
const REPLAY: ReplayProps = {
  label: '2026 年 12 月',
  months: [
    { key: '2026-11', name: '11', on: { press: { month: '2026-11', type: 'month' } } },
    {
      current: true,
      key: '2026-12',
      name: '12',
      on: { press: { month: '2026-12', type: 'month' } },
      selected: true,
    },
  ],
  name: '月份的回放',
  on: { play: { type: 'play' } },
  playing: false,
}

describe('ReplayBar.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('按了播放 → 播放的事件；按了一格 → 看那一個月的事件', async () => {
    const wrapper = mount(ReplayBar, { props: { replay: REPLAY } })
    await wrapper.get('[data-head] [data-ui="button"]').trigger('click')
    await wrapper.get('[data-key="2026-11"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'play' }],
      [{ month: '2026-11', type: 'month' }],
    ])
  })

  it('正在看的那一格 → 選取', () => {
    const wrapper = mount(ReplayBar, { props: { replay: REPLAY } })
    expect(wrapper.get('[aria-pressed="true"]').attributes('data-key')).toBe('2026-12')
  })
})
