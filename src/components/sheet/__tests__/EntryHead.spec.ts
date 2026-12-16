/** EntryHead.vue 的測試：靠左的總金額與下面一句，日期與時間兩顆外框的小籤，沒有框的備註；按了小籤送出彈出挑選，打字送出修改備註 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { EntryHeadProps } from '@/types/widgets'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import EntryHead from '../EntryHead.vue'

/** 台幣活存換美元的表頭 */
const HEAD: EntryHeadProps = {
  name: '總金額',
  note: {
    hint: '寫下這一筆是什麼',
    name: '備註',
    on: { change: { type: 'note' } },
    value: '',
  },
  sub: '換成 1,000.00 USD',
  total: { decimals: 0, unit: 'TWD', value: 32000 },
  when: [
    {
      icon: 'ph:calendar-blank',
      key: 'day',
      name: '2026/12/07',
      on: { press: { type: 'open', what: 'day' } },
    },
    { icon: 'ph:clock', key: 'time', name: '12:00', on: { press: { type: 'open', what: 'time' } } },
  ],
}

describe('EntryHead.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('表頭 → 靠左的總金額與下面一句、兩顆外框的小籤、沒有框的備註', () => {
    const wrapper = mount(EntryHead, { props: { head: HEAD } })
    const total = wrapper.get('[data-ui="total"]')
    expect(total.attributes('data-start')).toBe('')
    expect(total.get('[data-ui="amount"]').text()).toContain('32,000')
    expect(total.text()).toContain('換成 1,000.00 USD')
    expect(
      wrapper.findAll('[data-when] [data-ui="button"]').map((b) => b.attributes('data-kind')),
    ).toEqual(['outline', 'outline'])
    expect(wrapper.get('[data-ui="input"]').attributes('data-bare')).toBe('')
  })

  it('按了小籤 → 送出彈出挑選；打字 → 送出修改備註', async () => {
    const wrapper = mount(EntryHead, { props: { head: HEAD } })
    await wrapper.get('[data-key="time"]').trigger('click')
    await wrapper.get('textarea').setValue('換美元')
    expect(wrapper.emitted('send')).toEqual([
      [{ type: 'open', what: 'time' }],
      [{ type: 'note', value: '換美元' }],
    ])
  })

  it('寫成算式的總金額 → 畫成算式；有事件時 → 可以按，按了送出它', async () => {
    const wrapper = mount(EntryHead, {
      props: {
        head: {
          ...HEAD,
          on: { press: { field: 'amount', type: 'edit' } },
          total: {
            parts: [
              { k: 'num', text: '1200' },
              { k: 'op', text: '÷' },
              { k: 'num', text: '12' },
            ],
          },
        },
      },
    })
    const total = wrapper.get('[data-ui="total"]')
    expect(total.get('[data-ui="formula"]').text()).toBe('1200÷12')
    await total.trigger('click')
    expect(wrapper.emitted('send')).toEqual([[{ field: 'amount', type: 'edit' }]])
  })
})
