/** LegalView.vue 的測試：內文是一個面板，標題列的名稱是 h1，每一段照順序在面板裡、上面一條細分的框線、有小標，內文的每一行是一段字；目錄是另一個面板，每一段一列、連到那一段；修改的日期與聯絡的地方代進字裡 */

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { beforeAll, describe, expect, it } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { testRouter } from '@/__fixtures__/router'
import { loadIcons } from '@/composables/useIcons'
import { ISSUES_URL, LEGAL_DOCS } from '@/constants/site'

import LegalView from '../LegalView.vue'

describe('LegalView.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  it('隱私權政策 → 一個面板的標題是 h1，每一段照順序在面板裡、有細分的框線，內文的每一行是一段字；目錄每一段一列；聯絡的那一段寫回報問題的那一頁', async () => {
    const router = testRouter()
    await router.push('/privacy')
    const wrapper = mount(LegalView, {
      global: { plugins: [router, createPinia()] },
      props: { doc: 'privacy' },
    })
    const sections = wrapper.findAll('section[data-key]')
    expect(sections.map((one) => one.attributes('data-key'))).toEqual([
      ...LEGAL_DOCS.privacy.sections,
    ])
    expect([
      wrapper.get('[data-ui="panel"] header h1').text(),
      sections.every((one) => one.element.parentElement?.dataset.ui === 'panel'),
      sections.every((one) => one.classes().includes('border-line-soft')),
    ]).toEqual(['隱私權政策', true, true])
    expect([
      wrapper.get('section[data-key="categories"]').findAll('p').length,
      wrapper.get('section[data-key="scope"]').findAll('p').length,
      wrapper.findAll('main [role="navigation"] a[data-ui="row"]').map((a) => a.attributes('href')),
    ]).toEqual([3, 1, LEGAL_DOCS.privacy.sections.map((key) => `/privacy#${key}`)])
    expect(wrapper.get('section[data-key="contact"]').text()).toContain(ISSUES_URL)
  })

  it('服務條款 → 每一段照順序；修改的那一段寫年月日，聯絡的那一段寫回報問題的那一頁', () => {
    const wrapper = mount(LegalView, {
      global: { plugins: [testRouter(), createPinia()] },
      props: { doc: 'terms' },
    })
    const sections = wrapper.findAll('section[data-key]')
    expect(sections.map((one) => one.attributes('data-key'))).toEqual([
      ...LEGAL_DOCS.terms.sections,
    ])
    expect(wrapper.get('section[data-key="disclaimer"]').findAll('p').length).toBeGreaterThan(1)
    expect(wrapper.get('section[data-key="changes"]').text()).toMatch(
      /西元 \d{4} 年 \d{2} 月 \d{2} 日/,
    )
    expect(wrapper.get('section[data-key="contact"]').text()).toContain(ISSUES_URL)
  })
})
