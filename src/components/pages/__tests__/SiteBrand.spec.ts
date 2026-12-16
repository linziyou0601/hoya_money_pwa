/** SiteBrand.vue 的測試：圖示與名稱連回主頁，按了換到主頁；只有圖示時名稱寫在提示與連結的名稱 */

import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { testRouter } from '@/__fixtures__/router'

import SiteBrand from '../SiteBrand.vue'

describe('SiteBrand.vue', () => {
  it('一般的 → 圖示與名稱連到主頁，按了換到主頁', async () => {
    const router = testRouter()
    await router.push('/privacy')
    const wrapper = mount(SiteBrand, { global: { plugins: [router] } })
    expect([wrapper.attributes('href'), wrapper.find('img').exists(), wrapper.text()]).toEqual([
      '/',
      true,
      'Hoya 記帳',
    ])
    await wrapper.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('只有圖示 → 沒有名稱的字，名稱寫在提示與連結的名稱', () => {
    const wrapper = mount(SiteBrand, {
      global: { plugins: [testRouter()] },
      props: { iconOnly: true },
    })
    expect([
      wrapper.text(),
      wrapper.attributes('aria-label'),
      wrapper.attributes('data-tip'),
    ]).toEqual(['', 'Hoya 記帳', JSON.stringify(['Hoya 記帳'])])
  })
})
