/** SectionProblems.vue 的測試：整筆的問題一句一行，只畫、沒有事件 */

import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it } from 'vitest'

import type { ProblemsSection } from '@/types/sections'

import { stubIconFetch } from '@/__fixtures__/icons'
import { loadIcons } from '@/composables/useIcons'

import SectionProblems from '../SectionProblems.vue'

/** 一段：借貸不平與缺少日期 */
const SECTION: ProblemsSection = {
  key: 'problems',
  lines: ['借貸不平', '缺少日期'],
  ui: 'problems',
}

describe('SectionProblems.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('每一句問題 → 一行，鍵寫在 data-key', () => {
    const wrapper = mount(SectionProblems, { props: { section: SECTION } })
    expect(wrapper.get('[data-key="problems"]').attributes('data-ui')).toBe('problems')
    expect(wrapper.findAll('li').map((line) => line.text())).toEqual(['借貸不平', '缺少日期'])
    expect(wrapper.emitted('send')).toBeUndefined()
  })
})
