/** SectionSlip.vue 的測試：上聯的徽章、名稱、時間、照打的換行的備註與規則的戳記，分錄的借方與貸方，總計、標籤與規則；沒有備註與規則的戳記時不畫；按了分錄的一列與規則送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { SlipSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import BaseBadge from '@/components/base/badge/BaseBadge.vue'
import { loadIcons } from '@/composables/useIcons'

import SectionSlip from '../SectionSlip.vue'

/** 按了活存送出的事件 */
const BANK: AppEvent = { id: 'bankA', type: 'node' }

/** 按了規則送出的事件 */
const RULE: AppEvent = { id: 'pay', type: 'rule' }

/** 一段：由規則入帳的薪資 */
const SECTION: SlipSection = {
  badge: { name: '薪' },
  count: '共 1 項',
  hue: 'green',
  key: 'slip',
  name: '薪資',
  note: '十二月薪資\n含加班費',
  rows: [
    { key: 'tags', name: '標籤', value: '#公司' },
    { key: 'rule', name: '入帳的規則', on: { press: RULE }, value: '每月薪資' },
  ],
  stamp: '規則入帳',
  table: {
    blank: true,
    fixed: true,
    head: ['科目', '借方', '貸方'],
    rows: [
      {
        cells: [{ decimals: 0, value: 60000 }, null],
        depth: 0,
        key: 'debit',
        name: '活存',
        on: { press: BANK },
      },
      {
        cells: [null, { decimals: 0, value: 60000 }],
        depth: 1,
        key: 'credit',
        name: '薪資',
        on: { press: { id: 'salary', type: 'node' } },
      },
    ],
  },
  total: { amount: { decimals: 0, kind: 'inflow', signed: true, value: 60000 }, name: '總計' },
  ui: 'slip',
  when: '2026/12/04 週五 09:00',
}

describe('SectionSlip.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('由規則入帳的薪資 → 徽章、名稱、時間、照打的換行的備註與規則的戳記，鍵寫在 data-key', () => {
    const wrapper = mount(SectionSlip, { props: { section: SECTION } })
    expect([wrapper.attributes('data-ui'), wrapper.attributes('data-key')]).toEqual([
      'ticket',
      'slip',
    ])
    expect(wrapper.getComponent(BaseBadge).props()).toMatchObject({
      hue: 'green',
      name: '薪',
      size: 'large',
    })
    expect(wrapper.text()).toContain('薪資2026/12/04 週五 09:00')
    expect(wrapper.get('[data-hue="red"]').text()).toBe('規則入帳')
    expect(wrapper.get('.whitespace-pre-line').element.textContent).toBe('十二月薪資\n含加班費')
  })

  it('分錄 → 借方在前、貸方往右縮一層，沒有數字的格子空著', () => {
    const wrapper = mount(SectionSlip, { props: { section: SECTION } })
    const cells = wrapper.findAll('tbody td')
    expect(wrapper.findAll('tbody th').map((x) => [x.text(), x.attributes('style')])).toEqual([
      ['活存', undefined],
      ['薪資', '--depth: 1;'],
    ])
    expect(cells.map((x) => x.find('[data-ui="amount"]').exists())).toEqual([
      true,
      false,
      false,
      true,
    ])
    expect([cells[1]?.text(), cells[2]?.text()]).toEqual(['', ''])
  })

  it('總計、標籤與規則 → 總計寫幾項，標籤與規則的值放不下時換行，只有規則有往右的箭頭', () => {
    const wrapper = mount(SectionSlip, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="total"]').text()).toContain('共 1 項')
    expect(
      ['tags', 'rule'].map((key) => {
        const row = wrapper.get(`[data-key="${key}"]`)
        return [row.get('.wrap-anywhere').text(), row.find('[data-go]').exists()]
      }),
    ).toEqual([
      ['#公司', false],
      ['每月薪資', true],
    ])
  })

  it('沒有備註、戳記、標籤與規則 → 那幾樣不畫，總計留著', () => {
    const section: SlipSection = { ...SECTION, note: undefined, rows: [], stamp: undefined }
    const wrapper = mount(SectionSlip, { props: { section } })
    expect(wrapper.find('.whitespace-pre-line').exists()).toBe(false)
    expect(wrapper.find('[data-hue="red"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-ui="row"]').map((x) => x.attributes('data-key'))).toEqual([
      'total',
    ])
  })

  it('按了分錄的一列與規則 → 送出打開那個科目與那一條規則的事件；標籤不能按', async () => {
    const wrapper = mount(SectionSlip, { props: { section: SECTION } })
    await wrapper.get('tbody tr').trigger('click')
    await wrapper.get('[data-key="tags"]').trigger('click')
    await wrapper.get('[data-key="rule"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[BANK], [RULE]])
  })
})
