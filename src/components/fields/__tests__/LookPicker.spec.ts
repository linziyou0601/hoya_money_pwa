/** LookPicker.vue 的測試：選項少而且都畫得出樣子時並排成大格子；其餘上面放大選了的那一個，下面一排選項，只有字的是建議的籤；還沒解鎖的畫成灰的、疊一個鎖；按了送出那一個的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { LookOption } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import LookPicker from '../LookPicker.vue'

/** 買賣的顏色，選了紅買綠賣 */
const TRADES: LookOption[] = (['red', 'green'] as const).map((value) => ({
  art: { kind: 'trade', value },
  key: value,
  name: value === 'red' ? '紅買綠賣' : '綠買紅賣',
  on: { press: { key: 'trade', type: 'screen', value } },
  ...(value === 'red' ? { selected: true } : {}),
}))

/** 一週的第一天：只有字 */
const WEEKS: LookOption[] = ['日', '一'].map((name, k) => ({
  art: { kind: 'chips', names: [name] },
  key: String(k),
  name,
  on: { press: { field: 'week', type: 'set', value: k } },
  ...(k === 0 ? { selected: true } : {}),
}))

describe('LookPicker.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('選項少而且都畫得出樣子 → 並排的大格子，選了的打勾；按了送出它的事件', async () => {
    const wrapper = mount(LookPicker, { props: { look: { options: TRADES } } })
    const tiles = wrapper.findAll('[data-pair] > [data-ui="tile"]')
    expect(tiles.map((t) => t.attributes('aria-pressed'))).toEqual(['true', undefined])
    expect(wrapper.find('[data-hero]').exists()).toBe(false)
    await tiles[1]?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ key: 'trade', type: 'screen', value: 'green' }]])
  })

  it('只有字的選項 → 放大選了的那一個，下面一排建議的籤', () => {
    const wrapper = mount(LookPicker, { props: { look: { options: WEEKS } } })
    expect(wrapper.get('[data-hero] [data-size="title"]').text()).toBe('日')
    expect(wrapper.findAll('[data-ui="strip"] [data-ui="chip"]').map((c) => c.text())).toEqual([
      '日',
      '一',
    ])
  })

  it('還沒解鎖的選項 → 樣子淡掉變灰、疊一個鎖，解鎖了的照原樣', () => {
    const options = TRADES.map((o) => ({ ...o, locked: o.key === 'green' }))
    const wrapper = mount(LookPicker, { props: { look: { options } } })
    const tiles = wrapper.findAll('[data-pair] > [data-ui="tile"]')
    expect(
      tiles.map((t) => [t.find('.grayscale').exists(), t.findAll('[data-ui="icon"]').length]),
    ).toEqual([
      [false, 1],
      [true, 1],
    ])
  })

  it('選了的那一個還沒解鎖 → 放大的樣子也淡掉變灰、疊一個鎖', () => {
    const options: LookOption[] = ['a', 'b', 'c', 'd'].map((key, i) => ({
      art: { kind: 'trade', value: 'red' },
      key,
      name: key,
      on: { press: { key: 'trade', type: 'screen', value: 'red' } },
      ...(i === 0 ? { locked: true, selected: true } : {}),
    }))
    const wrapper = mount(LookPicker, { props: { look: { options } } })
    expect([
      wrapper.find('[data-hero] .grayscale').exists(),
      wrapper.find('[data-hero] [data-ui="icon"]').exists(),
    ]).toEqual([true, true])
  })
})
