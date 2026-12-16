/** ProblemBox.vue 的測試：有問題時一個危急的提醒框，一句一行；沒有問題時什麼都不畫 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import ProblemBox from '../ProblemBox.vue'

describe('ProblemBox.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('兩句問題 → 危急的提醒框，一句一行', () => {
    const wrapper = mount(ProblemBox, {
      props: { lines: ['寫入之後不合格：1 個鏡頭', '戳記指到的規則不存在：gym'] },
    })
    expect(wrapper.get('[data-ui="problems"]').attributes('role')).toBe('alert')
    expect(wrapper.get('[data-ui="callout"]').attributes('data-level')).toBe('critical')
    expect(wrapper.findAll('li').map((li) => li.text())).toEqual([
      '寫入之後不合格：1 個鏡頭',
      '戳記指到的規則不存在：gym',
    ])
  })

  it('沒有問題 → 一個藏起來的空的元素', () => {
    const wrapper = mount(ProblemBox, { props: { lines: [] } })
    expect(wrapper.find('[hidden]').exists()).toBe(true)
    expect(wrapper.text()).toBe('')
  })
})
