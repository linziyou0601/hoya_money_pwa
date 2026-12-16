/** HomeView.vue 的測試：主視覺有大標題與兩顆按鈕、不能操作的島嶼；展示照順序每一列有說明與不能操作的畫面；承諾照順序；看看怎麼用捲到展示 */

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { stubIconFetch } from '@/__fixtures__/icons'
import { testRouter } from '@/__fixtures__/router'
import { loadIcons } from '@/composables/useIcons'
import { LANDING_PROMISES, LANDING_SHOWCASE } from '@/constants/landing'

import HomeView from '../HomeView.vue'

/** 畫主頁時換掉的元件：場景的圖換成空的 */
const STUBS = { ScenePicture: true }

describe('HomeView.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    vi.stubGlobal('matchMedia', () => ({
      addEventListener: () => undefined,
      matches: false,
      removeEventListener: () => undefined,
    }))
    await loadIcons()
  })

  // 換回瀏覽器的函式
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('主頁 → 大標題與兩顆按鈕，島嶼不能操作；展示每一列有畫面、不能操作；承諾照順序', () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [testRouter(), createPinia()], stubs: STUBS },
    })
    const rows = wrapper.findAll('[data-showcase] article[data-key]')
    expect([
      wrapper.get('h1').text(),
      wrapper.findAll('[data-hero] [data-ui="button"]').length,
      wrapper.get('[data-island]').attributes('inert'),
      rows.map((row) => row.attributes('data-key')),
      rows.map((row) => row.get('[inert]').find('[data-page]').exists()),
      wrapper.findAll('[data-promise] li[data-key]').map((li) => li.attributes('data-key')),
    ]).toEqual([
      '記錄每一分，規劃每一步',
      2,
      '',
      LANDING_SHOWCASE.map((one) => one.key),
      LANDING_SHOWCASE.map(() => true),
      LANDING_PROMISES.map((one) => one.key),
    ])
  })

  it('按了看看怎麼用 → 路由帶著展示那一段的錨點', async () => {
    const router = testRouter()
    const push = vi.spyOn(router, 'push')
    const wrapper = mount(HomeView, {
      attachTo: document.body,
      global: { plugins: [router, createPinia()], stubs: STUBS },
    })
    await wrapper.findAll('[data-hero] [data-ui="button"]').at(-1)?.trigger('click')
    expect(push).toHaveBeenCalledWith({ hash: '#showcase' })
    wrapper.unmount()
  })
})
