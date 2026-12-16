/** SectionChoice.vue 的測試：一排選項放在一欄裡，欄上寫名稱與問題，按了一個選項送出它的事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { AppEvent } from '@/types/app'
import type { ChoiceSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionChoice from '../SectionChoice.vue'

/** 選了收入送出的事件 */
const INCOME: AppEvent = { field: 'kind', type: 'set', value: 'income' }

/** 一段：支出與收入的選項，有問題 */
const SECTION: ChoiceSection = {
  key: 'kind',
  name: '種類',
  options: [
    {
      key: 'out',
      name: '支出',
      on: { press: { field: 'kind', type: 'set', value: 'out' } },
      selected: true,
    },
    { key: 'income', name: '收入', on: { press: INCOME } },
  ],
  problem: '要選一個',
  ui: 'choice',
}

describe('SectionChoice.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('畫出來 → 一欄，名稱與問題寫在欄上，鍵寫在 data-key', () => {
    const wrapper = mount(SectionChoice, { props: { section: SECTION } })
    expect(wrapper.attributes('data-ui')).toBe('field')
    expect(wrapper.attributes('data-key')).toBe('kind')
    expect(wrapper.text()).toContain('種類')
    expect(wrapper.text()).toContain('要選一個')
  })

  it('寫在欄上的名稱 → 取代名稱', () => {
    const wrapper = mount(SectionChoice, { props: { section: { ...SECTION, label: '收支' } } })
    expect(wrapper.get('[data-label]').text()).toBe('收支')
  })

  it('按了一個選項 → 送出它的事件', async () => {
    const wrapper = mount(SectionChoice, { props: { section: SECTION } })
    const income = wrapper.findAll('button').find((b) => b.text().includes('收入'))
    await income?.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[INCOME]])
  })
})
