/** App.vue 的測試：路由沒有對到任何一頁時畫面是空的，打開時網頁的標題與 html 的 lang 照語系 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { i18n } from '@/locales'

import App from '../App.vue'

describe('App.vue', () => {
  it('路由沒有對到任何一頁 → 畫面是空的', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [] })
    const wrapper = mount(App, { global: { plugins: [router, i18n] } })
    await router.isReady()
    expect(wrapper.text()).toBe('')
  })

  it('打開 → 網頁的標題寫產品的名稱，html 的 lang 照語系', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [] })
    mount(App, { global: { plugins: [router, i18n] } })
    await router.isReady()
    expect([document.title, document.documentElement.lang]).toEqual(['Hoya 記帳', 'zh-TW'])
  })
})
