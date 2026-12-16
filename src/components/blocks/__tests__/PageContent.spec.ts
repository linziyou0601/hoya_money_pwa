/** PageContent.vue 的測試：排在一起的欄放進設定的卡、緊接在前面的小標當標題，釘住的、彈出的一層與設定的卡裡的列各自照 part 畫，段很多時分批畫，最後一段捲進看得到的範圍時畫下一批 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import type { AppEvent } from '@/types/app'
import type { Section } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import PageContent from '../PageContent.vue'

/** 按了開挑選送出的事件 */
const OPEN: AppEvent = { type: 'open', what: 'unit' }

/** 一頁：小標、兩欄、一句說明、釘住的一段 */
const BODY: Section[] = [
  { key: 'title', name: '基本', ui: 'heading' },
  {
    key: 'name',
    name: '名稱',
    on: { change: { field: 'name', type: 'set' } },
    ui: 'input',
    value: '午餐',
  },
  { key: 'unit', name: '單位', on: { press: OPEN }, ui: 'press', value: 'TWD' },
  { key: 'tip', text: '名稱可以留空', ui: 'say' },
  { key: 'head', name: '釘住的小標', pin: true, ui: 'heading' },
]

/** 看到最後一段時呼叫的函式，測試裡手動呼叫 */
let seen: ((entries: Array<{ isIntersecting: boolean }>) => void) | undefined

/**
 * 很多段：每一段一句說明。
 * @param n 段數
 * @returns 每一段
 */
function many(n: number): Section[] {
  return Array.from({ length: n }, (_, i) => ({ key: `s${i}`, text: `第 ${i} 句`, ui: 'say' }))
}

describe('PageContent.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  // 每一個測試之後：收回換掉的觀察者
  afterEach(() => {
    vi.unstubAllGlobals()
    seen = undefined
  })

  it('沒有釘住的每一段 → 排在一起的欄放進設定的卡，小標當卡的標題，其餘照段畫，釘住的不畫', () => {
    const wrapper = mount(PageContent, { props: { content: { body: BODY } } })
    const set = wrapper.get('[data-ui="fieldset"]')
    expect(set.get('[data-ui="heading"]').text()).toContain('基本')
    expect(
      set.findAll('[data-ui="settings"] > [data-key]').map((x) => x.attributes('data-key')),
    ).toEqual(['name', 'unit'])
    expect(wrapper.find('[data-key="tip"]').exists()).toBe(true)
    expect(wrapper.find('[data-key="head"]').exists()).toBe(false)
  })

  it('釘住的 → 只畫釘住的每一段，不排成卡', () => {
    const wrapper = mount(PageContent, { props: { content: { body: BODY }, part: 'pinned' } })
    expect(wrapper.findAll('[data-key]').map((x) => x.attributes('data-key'))).toEqual(['head'])
  })

  it('彈出的一層 → 畫彈出的那一層的每一段', () => {
    const pop = { body: [{ key: 'only', text: '彈出的', ui: 'say' as const }] }
    const wrapper = mount(PageContent, { props: { content: { body: BODY, pop }, part: 'pop' } })
    expect(wrapper.text()).toBe('彈出的')
  })

  it('設定的卡裡的列 → 有預覽的選項帶著的那一列接在下一列，選項是名稱在上的一欄', () => {
    const body: Section[] = [
      {
        key: 'style',
        name: '風格',
        open: { key: 'unit', name: '歸帳的單位', on: { press: OPEN }, ui: 'press', value: 'TWD' },
        options: [],
        ui: 'looks',
      },
      {
        key: 'week',
        name: '一週由哪一天開始',
        options: [{ key: 'mon', name: '星期一', on: { press: { field: 'week', type: 'set' } } }],
        ui: 'choice',
      },
    ]
    const wrapper = mount(PageContent, { props: { content: { body }, part: 'rows' } })
    const rows = wrapper.findAll(':is([data-ui="field"], [data-ui="setting"])[data-key]')
    expect(rows.map((x) => x.attributes('data-key'))).toEqual(['style', 'unit', 'week'])
    expect(wrapper.get('[data-key="week"]').attributes('data-ui')).toBe('field')
  })

  it('按了一段 → 送出那一段的事件', async () => {
    const wrapper = mount(PageContent, { props: { content: { body: BODY } } })
    await wrapper.get('[data-key="unit"]').trigger('click')
    expect(wrapper.emitted('send')).toEqual([[OPEN]])
  })

  it('段很多 → 先畫一批，最後一段捲進看得到的範圍時畫下一批', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(call: typeof seen) {
          seen = call
        }
        observe(): void {}
        disconnect(): void {}
      },
    )
    const wrapper = mount(PageContent, { props: { content: { body: many(60) } } })
    expect(wrapper.findAll('p')).toHaveLength(24)
    seen?.([{ isIntersecting: true }])
    await nextTick()
    expect(wrapper.findAll('p')).toHaveLength(48)
  })
})
