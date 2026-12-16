/** SiteFrame.vue 的測試：最上面一列有名稱、連結、語言的下拉選單與開始使用，連結是真的連結、目前的那一頁標出來，最下面每一段清單的連結與版權，按了換到那一頁；選了一種語言時整個網站換成它，應用程式的狀態讀好時送應用程式的畫面的選擇，還沒讀好時本裝置存過帳本才寫進那一筆的畫面的選擇，沒有存過時只換這一次 */

import 'fake-indexeddb/auto'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { AppConfig } from '@/types/app'

import { stubIconFetch } from '@/__fixtures__/icons'
import { testRouter } from '@/__fixtures__/router'
import { say } from '@/__fixtures__/say'
import { lensLedger, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { NOW } from '@/__fixtures__/widgetEnv'
import BaseSelect from '@/components/base/menu/BaseSelect.vue'
import { loadIcons } from '@/composables/useIcons'
import { i18n, LOCALES } from '@/locales'
import { loadDevice, saveDevice } from '@/services/deviceStore'
import { useAppStore } from '@/stores/app'
import { deviceOf, storedOf } from '@/utils/file/device'
import { fileOf } from '@/utils/file/saveFile'

import SiteFrame from '../SiteFrame.vue'

/** 應用程式的設定：台北的今天、手機、模擬的儲存空間，字照正體中文 */
const CONFIG: AppConfig = {
  locale: 'zh-TW',
  locales: [],
  now: NOW,
  plugs: [],
  say,
  size: 'phone',
  space: spaceOf({}, () => 0.5),
  today: TODAY,
  tz: TZ,
}

describe('SiteFrame.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  // 換回正體中文，本裝置那一筆寫回空的
  afterEach(async () => {
    i18n.global.locale.value = 'zh-TW'
    await saveDevice({ secrets: {} })
  })

  it('一頁 → 內容放在中間，頁首的語言寫現在的，目前的那一頁標出來；頁尾有名稱、每一段的連結與版權', async () => {
    const router = testRouter()
    await router.push('/privacy')
    const wrapper = mount(SiteFrame, {
      global: { plugins: [router, createPinia()] },
      slots: { default: '<p data-body>內容</p>' },
    })
    expect([
      wrapper.find('main [data-body]').exists(),
      wrapper.get('header [data-ui="select"]').attributes('aria-label'),
      wrapper.get('header nav a[aria-current="page"]').attributes('href'),
      wrapper.get('footer').text().includes('© 2023 Hoya 記帳'),
      wrapper.findAll('footer a[data-ui="row"]').map((a) => a.attributes('href')),
    ]).toEqual([
      true,
      '語言：正體中文',
      '/privacy',
      true,
      ['/app', '/#showcase', '/privacy', '/terms'],
    ])
  })

  it('按了開始使用 → 換到應用程式；按了最下面的服務條款 → 換到服務條款', async () => {
    const router = testRouter()
    await router.push('/')
    const wrapper = mount(SiteFrame, { global: { plugins: [router, createPinia()] } })
    await wrapper.get('header a[data-kind="primary"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/app')
    await wrapper.get('footer a[href="/terms"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/terms')
  })

  it('本裝置存過帳本時選了 English → 整個網站換成英文，寫進那一筆的畫面的選擇；沒有存過時選了简体中文 → 只換這一次', async () => {
    const pick = async (locale: (typeof LOCALES)[number]): Promise<string> => {
      const wrapper = mount(SiteFrame, { global: { plugins: [testRouter(), createPinia()] } })
      wrapper.getComponent(BaseSelect).vm.$emit('pick', LOCALES.indexOf(locale))
      await flushPromises()
      return wrapper.get('footer').text()
    }
    await saveDevice({
      copy: { file: fileOf(lensLedger(), {}, [], '手機'), synced: 'abc' },
      secrets: {},
    })
    const english = await pick('en')
    await vi.waitFor(async () =>
      expect((await loadDevice()).copy?.file.state.screen).toEqual({ locale: 'en' }),
    )
    await saveDevice({ secrets: {} })
    await pick('zh-CN')
    expect([english.includes('Hoya Money'), i18n.global.locale.value, await loadDevice()]).toEqual([
      true,
      'zh-CN',
      { secrets: {} },
    ])
  })

  it('應用程式的狀態讀好時選了 English → 應用程式的畫面的選擇換成英文，本裝置那一筆照應用程式的狀態存，網站不直接寫那一筆', async () => {
    vi.stubGlobal('fetch', async () => ({ json: async () => [], ok: false }))
    const pinia = createPinia()
    const store = useAppStore(pinia)
    const copy = storedOf(deviceOf('手機', lensLedger()))
    store.open({ copy, secrets: {} }, CONFIG)
    await saveDevice({ copy, secrets: {} })
    const wrapper = mount(SiteFrame, { global: { plugins: [testRouter(), pinia] } })
    wrapper.getComponent(BaseSelect).vm.$emit('pick', LOCALES.indexOf('en'))
    await flushPromises()
    const kept = await loadDevice()
    expect([
      store.state?.dev.file.state.screen,
      store.view?.look.locale,
      kept.copy?.file.state.screen ?? null,
    ]).toEqual([{ locale: 'en' }, 'en', null])
    await vi.waitFor(async () =>
      expect((await loadDevice()).copy?.file.state.screen).toEqual({ locale: 'en' }),
    )
    store.$dispose()
    vi.unstubAllGlobals()
  })
})
