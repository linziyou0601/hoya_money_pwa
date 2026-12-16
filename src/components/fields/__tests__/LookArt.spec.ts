/** LookArt.vue 的測試：照種類畫，島主照物種與穿戴、換穿戴的拍全身，色與表面的樣子標著那一種選擇 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import LookArt from '../LookArt.vue'

describe('LookArt.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('島主 → 照物種與穿戴畫，名稱是選項的名稱，換穿戴的拍全身', () => {
    const look = { headwear: 'crown', keeper: 'fox', outfit: 'space', prop: 'scales' } as const
    const wrapper = mount(LookArt, {
      global: { stubs: { SceneKeeper: true } },
      props: { art: { kind: 'keeper', name: '皇冠', value: look, whole: true } },
    })
    const keeper = wrapper.getComponent({ name: 'SceneKeeper' })
    expect([keeper.props('look'), keeper.props('name'), keeper.props('whole')]).toEqual([
      look,
      '皇冠',
      true,
    ])
  })

  it('漲跌的顏色 → 標著那一種，每一個數字一個', () => {
    const wrapper = mount(LookArt, {
      props: {
        art: {
          amounts: [
            { dir: 'up', value: 1280 },
            { dir: 'down', value: -350 },
          ],
          kind: 'rise',
          value: 'red',
        },
      },
    })
    expect(wrapper.get('[data-art]').attributes('data-rise')).toBe('red')
    expect(wrapper.findAll('[data-ui="amount"]')).toHaveLength(2)
  })

  it('買賣的顏色 → 買進與賣出的標籤', () => {
    const wrapper = mount(LookArt, { props: { art: { kind: 'trade', value: 'green' } } })
    expect(wrapper.get('[data-art]').attributes('data-trade')).toBe('green')
    expect(wrapper.findAll('[data-ui="chip"]').map((chip) => chip.text())).toEqual(['買進', '賣出'])
  })

  it('一排標籤，第一個以外中性 → 後面的標籤是墨色，說明是弱化的字', () => {
    const wrapper = mount(LookArt, {
      props: { art: { first: true, kind: 'chips', names: ['帳戶', '分類'], note: '兩層' } },
    })
    expect(wrapper.findAll('[data-ui="chip"]').map((chip) => chip.attributes('data-hue'))).toEqual([
      undefined,
      'ink',
    ])
    expect(wrapper.get('[data-ui="text"]').text()).toBe('兩層')
  })

  it('一個數字 → 大的數字', () => {
    const wrapper = mount(LookArt, {
      props: { art: { amount: { decimals: 2, value: 1234.5 }, kind: 'amount' } },
    })
    expect(wrapper.get('[data-art]').attributes('data-art')).toBe('amount')
    expect(wrapper.get('[data-ui="amount"]').attributes('data-size')).toBe('large')
  })

  it('長條 → 一欄，長條與說明', () => {
    const wrapper = mount(LookArt, { props: { art: { kind: 'meter', note: '六成', value: 0.6 } } })
    expect(wrapper.get('[data-art]').attributes('data-art')).toBe('meter')
    expect(wrapper.get('[data-ui="meter"]').attributes('aria-label')).toBe('六成')
  })
})
