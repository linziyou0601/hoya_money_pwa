/** ResourceTiles.vue 的測試：每一格是一張可以按的卡，畫圖示、名稱、數字與變動，變動照方向上色，提示寫在 data-tip，按了送出那一格的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ResourceTileProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ResourceTiles from '../ResourceTiles.vue'

/** 按了負債送出的事件 */
const DEBTS: AppEvent = { id: '@debts', type: 'lens' }

/** 兩格：淨值增加、負債沒有變動 */
const TILES: ResourceTileProps[] = [
  {
    amount: { decimals: 0, value: 120000 },
    delta: { dir: 'up', text: '比上個月底 +3,000' },
    icon: 'ph:coins',
    key: 'net',
    name: '淨值',
    on: { press: { id: '@netWorth', type: 'lens' } },
    tip: ['淨值', '120,000', '時代第 3 級'],
  },
  {
    amount: { decimals: 0, value: 8000 },
    icon: 'ph:hand-coins',
    key: 'debts',
    name: '負債',
    on: { press: DEBTS },
    tip: ['負債'],
  },
]

describe('ResourceTiles.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一格 → 圖示、名稱、數字與變動，變動照方向上色，提示寫在 data-tip', () => {
    const wrapper = mount(ResourceTiles, { props: { tiles: TILES } })
    const [net, debts] = wrapper.findAll('[data-ui="resource"]')
    expect(net?.find('[data-ui="amount"]').exists()).toBe(true)
    expect(net?.get('.text-up').text()).toBe('比上個月底 +3,000')
    expect(net?.attributes('data-tip')).toContain('時代第 3 級')
    expect(debts?.find('.text-up').exists()).toBe(false)
  })

  it('按了一格 → 送出那一格的事件', async () => {
    const wrapper = mount(ResourceTiles, { props: { tiles: TILES } })
    await wrapper.findAll('[data-ui="card"]').at(1)?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[DEBTS]])
  })
})
