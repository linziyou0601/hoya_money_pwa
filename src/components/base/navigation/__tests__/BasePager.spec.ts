/** BasePager.vue 的測試：三欄，往前與往後的透明按鈕一直都在、走到頭的那一邊停用，中間是第幾頁與步驟點，走到的那幾個標上；按了往前與往後各發出事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BasePager from '../BasePager.vue'

describe('BasePager.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('往前、往後與走到第二步 → 往前與往後的透明按鈕，中間的字與每一步的點，走到的標上', () => {
    const wrapper = mount(BasePager, {
      props: { at: '第 1 / 2 頁', next: '下一步', prev: '上一頁', step: 2, steps: 3 },
    })
    const buttons = wrapper.findAll('[data-ui="button"]')
    expect([
      wrapper.attributes('data-ui'),
      buttons.map((b) => [b.text(), b.attributes('data-kind')]),
      wrapper.get('[data-ui="text"]').text(),
      wrapper.findAll('[data-steps] i').map((x) => x.attributes('data-done')),
    ]).toEqual([
      'pager',
      [
        ['上一頁', 'ghost'],
        ['下一步', 'ghost'],
      ],
      '第 1 / 2 頁',
      ['', '', undefined],
    ])
  })

  it('往前停用、沒有步驟 → 往前的按鈕還在、停用，沒有步驟點', () => {
    const wrapper = mount(BasePager, {
      props: { at: '第 1 / 2 頁', next: '下一頁', prev: '上一頁', prevOff: true },
    })
    expect([
      wrapper.findAll('[data-ui="button"]').map((b) => [b.text(), b.attributes('disabled')]),
      wrapper.find('[data-steps]').exists(),
    ]).toEqual([
      [
        ['上一頁', ''],
        ['下一頁', undefined],
      ],
      false,
    ])
  })

  it('按了往前與往後 → 各發出 prev 與 next', async () => {
    const wrapper = mount(BasePager, { props: { at: '1', next: '下一頁', prev: '上一頁' } })
    const [prev, next] = wrapper.findAll('[data-ui="button"]')
    await prev?.trigger('click')
    await next?.trigger('click')
    expect([wrapper.emitted('prev'), wrapper.emitted('next')]).toEqual([[[]], [[]]])
  })
})
