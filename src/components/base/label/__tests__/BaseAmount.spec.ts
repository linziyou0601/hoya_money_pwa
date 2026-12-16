/** BaseAmount.vue 的測試：數字的字、小數與單位，方向、種類、餘額與錯誤的顏色，大小與隱藏金額的點 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { i18n } from '@/locales'

import BaseAmount from '../BaseAmount.vue'

/** 測試時用的語系 */
const GLOBAL = { plugins: [i18n] }

describe('BaseAmount.vue', () => {
  it('一個整數 → 千分位的字、數字等寬、不換行，後面是隱藏金額時的點', () => {
    const wrapper = mount(BaseAmount, { global: GLOBAL, props: { value: 1234 } })
    expect(wrapper.attributes('data-ui')).toBe('amount')
    expect(wrapper.get('[data-shown]').text()).toBe('1,234')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['tabular-nums', 'whitespace-nowrap']))
    expect(wrapper.get('[data-shown]').classes()).toContain('in-data-masked:hidden')
    expect(wrapper.get('[data-dots]').classes()).toContain('in-data-masked:inline')
  })

  it('小數位數與帶正號 → 固定的小數位數，小數包成一段，正數帶正號', () => {
    const wrapper = mount(BaseAmount, {
      global: GLOBAL,
      props: { decimals: 2, signed: true, value: 1234.5 },
    })
    expect(wrapper.get('[data-shown]').text()).toBe('+1,234.50')
    expect(wrapper.get('[data-fraction]').text()).toBe('.50')
  })

  it('單位 → 數字後面小一級、弱化的字', () => {
    const plain = mount(BaseAmount, { global: GLOBAL, props: { unit: 'USD', value: 12 } })
    const large = mount(BaseAmount, {
      global: GLOBAL,
      props: { size: 'large', unit: 'TWD', value: 12 },
    })
    expect(plain.get('small').text()).toBe('USD')
    expect(plain.get('small').classes()).toEqual(
      expect.arrayContaining(['ms-line', 'text-dim', 'text-micro']),
    )
    expect(large.get('small').classes()).toContain('text-note-strong')
  })

  it('方向、交易的種類與餘額 → 各自的顏色，負的餘額優先於種類', () => {
    const colorOf = (props: Record<string, unknown>): string[] =>
      mount(BaseAmount, { global: GLOBAL, props: { value: -1, ...props } }).classes()
    expect(colorOf({ dir: 'up' })).toContain('text-up')
    expect(colorOf({ kind: 'transfer' })).toContain('text-transfer')
    expect(colorOf({ balance: true, kind: 'inflow' })).toContain('text-negative')
    expect(colorOf({ balance: true, kind: 'inflow' })).not.toContain('text-inflow')
  })

  it('正的餘額 → data-balance 是 positive，字的顏色照所在的地方', () => {
    const wrapper = mount(BaseAmount, { global: GLOBAL, props: { balance: true, value: 5 } })
    expect(wrapper.attributes('data-balance')).toBe('positive')
    expect(wrapper.classes().some((c) => c.startsWith('text-negative'))).toBe(false)
  })

  it('算不出來 → 錯誤的名稱、危急的顏色、提示寫原因，沒有點與單位', () => {
    const wrapper = mount(BaseAmount, {
      global: GLOBAL,
      props: { error: { name: '無法換算', tip: ['換不到 TWD'] }, unit: 'TWD', value: NaN },
    })
    expect(wrapper.attributes('data-error')).toBe('')
    expect(wrapper.attributes('data-tip')).toBe('["換不到 TWD"]')
    expect(wrapper.get('[data-shown]').text()).toBe('無法換算')
    expect(wrapper.classes()).toContain('text-critical')
    expect(wrapper.find('[data-dots]').exists()).toBe(false)
    expect(wrapper.find('small').exists()).toBe(false)
  })

  it('沒有錯誤的 NaN → 沒有值的字', () => {
    const wrapper = mount(BaseAmount, { global: GLOBAL, props: { value: NaN } })
    expect(wrapper.get('[data-shown]').text()).toBe('-')
  })

  it('大小 → data-size 與那一種大小的字', () => {
    const large = mount(BaseAmount, { global: GLOBAL, props: { size: 'large', value: 1 } })
    const title = mount(BaseAmount, { global: GLOBAL, props: { size: 'title', value: 1 } })
    expect(large.attributes('data-size')).toBe('large')
    expect(large.classes()).toContain('text-figure')
    expect(title.classes()).toContain('text-title')
  })
})
