/** BaseSearch.vue 的測試：打字送出打的字，組字的時候不送、組完送一次；有字時才有清除，按了清掉 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import BaseSearch from '../BaseSearch.vue'

describe('BaseSearch.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('打字 → 送出打的字；組字的時候 → 不送，組完 → 送一次', async () => {
    const wrapper = mount(BaseSearch, { props: { hint: '搜尋帳戶' } })
    const input = wrapper.get('input')
    await input.setValue('餐')
    await input.trigger('compositionstart')
    await input.setValue('餐ㄧ')
    await input.trigger('compositionend')
    expect(wrapper.emitted('update:query')).toEqual([['餐'], ['餐ㄧ']])
    expect(input.attributes('placeholder')).toBe('搜尋帳戶')
  })

  it('沒有字 → 清除藏起來；有字 → 看得到，按了送出空的字', async () => {
    const empty = mount(BaseSearch, { props: { hint: '搜尋' } })
    expect(empty.get('[data-ui="button"]').attributes('style')).toContain('display: none')
    const typed = mount(BaseSearch, { props: { hint: '搜尋', query: '餐' } })
    const clear = typed.get('[data-ui="button"]')
    expect(clear.attributes('style') ?? '').not.toContain('display: none')
    await clear.trigger('click')
    expect(typed.emitted('update:query')).toEqual([['']])
  })
})
