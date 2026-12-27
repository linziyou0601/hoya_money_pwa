/** FormulaBits.vue 的測試：每一種段畫成自己的零件，科目與參數的標籤帶圖示，不能點的算式的格按了不送出 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import FormulaBits from '../FormulaBits.vue'

describe('FormulaBits.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('游標、科目、鏡頭、數字與函式 → 游標、標籤、加粗的字與函式的格', () => {
    const wrapper = mount(FormulaBits, {
      props: {
        parts: [
          { k: 'caret' },
          { id: 'food', k: 'node', name: '餐飲' },
          { id: 'budget', k: 'lens', name: '生活的預算' },
          { k: 'num', text: '2' },
          {
            args: [{ at: 4, end: 4, hint: '數字', parts: [] }],
            at: 0,
            fn: 'abs',
            k: 'call',
            name: '絕對值',
          },
        ],
      },
    })
    expect(wrapper.find('[data-ui="caret"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-ui="chip"]').map((x) => x.text())).toEqual([
      '餐飲',
      '生活的預算',
    ])
    expect(wrapper.find('[data-ui="call"] [data-ui="slot"]').text()).toBe('數字')
  })

  it('不能點的算式 → 格是一般的一段字，按了不送出', async () => {
    const wrapper = mount(FormulaBits, {
      props: {
        parts: [
          {
            args: [{ at: 4, end: 4, hint: '數字', parts: [] }],
            at: 0,
            fn: 'abs',
            k: 'call',
            name: '絕對值',
          },
        ],
      },
    })
    const cell = wrapper.get('[data-ui="slot"]')
    expect(cell.element.tagName).toBe('SPAN')
    await cell.trigger('click')
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
