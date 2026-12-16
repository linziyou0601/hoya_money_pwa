/** BaseTip.vue 的測試：第一行加粗、其餘弱化，一行可以接鍵帽，字照原樣寫出；浮著的放在頂層、平常收起 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseTip from '../BaseTip.vue'

describe('BaseTip.vue', () => {
  it('幾行字 → role 是 tooltip，第一行是加粗的字，其餘照弱化的字', () => {
    const wrapper = mount(BaseTip, { props: { lines: ['2026 年 11 月', '支出　5,480.5'] } })
    const [first, rest] = wrapper.findAll('span')
    expect(wrapper.attributes('role')).toBe('tooltip')
    expect(wrapper.classes()).toContain('text-dim')
    expect(first?.classes()).toEqual(expect.arrayContaining(['text-note-strong', 'text-text']))
    expect(rest?.classes()).not.toContain('text-text')
    expect(rest?.find('[data-fraction]').exists()).toBe(false)
    expect(rest?.text()).toBe('支出　5,480.5')
  })

  it('字與快捷鍵 → 字後面一個鍵帽', () => {
    const line = mount(BaseTip, { props: { lines: ['記一筆', ['新增一筆交易', 'N']] } }).findAll(
      ':scope > span',
    )[1]
    expect(line?.text()).toBe('新增一筆交易N')
    expect(line?.get('[data-ui="key"]').text()).toBe('N')
  })

  it('一般的 → 照所在的地方排，沒有 popover', () => {
    const wrapper = mount(BaseTip, { props: { lines: ['記一筆'] } })
    expect(wrapper.classes()).toContain('relative')
    expect(wrapper.attributes('popover')).toBeUndefined()
  })

  it('浮著的 → 手動開關的 popover，固定在 --tip-x、--tip-y，不接游標', () => {
    const wrapper = mount(BaseTip, { props: { float: true, lines: [] } })
    expect([wrapper.attributes('popover'), wrapper.attributes('data-float')]).toEqual([
      'manual',
      '',
    ])
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining([
        'fixed',
        'left-[calc(var(--tip-x)*1px)]',
        'top-[calc(var(--tip-y)*1px)]',
        'pointer-events-none',
      ]),
    )
  })
})
