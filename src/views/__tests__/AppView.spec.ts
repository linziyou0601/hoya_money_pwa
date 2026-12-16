/** AppView.vue 的測試：圖示、場景與本裝置存的那一筆讀好之後打開應用程式，挑圖示用的資料交進設定，場景讀不出來時也打開，畫面交給撐滿螢幕的應用程式，它送出的事件交給 store；整個應用程式的語言照畫面的選擇的語系，回到這一頁時也照它；打開之後登記給 AI 代理的工具，離開時取消 */

import 'fake-indexeddb/auto'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'

import AppScreen from '@/components/pages/AppScreen.vue'
import { WEBMCP_TOOLS } from '@/constants/webmcp'
import { i18n } from '@/locales'
import { useAppStore } from '@/stores/app'

import AppView from '../AppView.vue'

/** 場景的素材讀得出來與否 */
const scene = vi.hoisted(() => ({ fails: false }))

// 圖示不讀檔、挑圖示用的資料是一個自己的圖示，場景的素材照 scene 讀得出來或拋出錯誤，記下來的市場、K 棒與候選不問資料源
vi.mock('@/composables/useIcons', () => ({
  iconIndex: () => ({ meta: [], own: [{ categories: ['payment'], name: 'alipay', tags: [] }] }),
  loadIcons: async () => undefined,
}))
vi.mock('@/composables/useScene', () => ({
  useScene: async () => {
    if (scene.fails) throw new Error('WebGL')
  },
}))
vi.mock('@/services/keptMarket', () => ({
  barsOf: async () => ({ bars: [], why: 'unanswered' }),
  candidatesOf: async () => [],
  refreshKept: async (_ledger: unknown, kept: unknown) => kept,
}))

describe('AppView.vue', () => {
  // 換回正體中文
  afterEach(() => {
    i18n.global.locale.value = 'zh-TW'
  })

  it('打開 → 新帳先打開開始使用，挑圖示用的資料交進設定；撐滿螢幕的應用程式送出事件 → 交給 store', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(AppView, { global: { plugins: [pinia], stubs: { AppScreen: true } } })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.findComponent(AppScreen).exists()).toBe(true))
    const screen = wrapper.findComponent(AppScreen)
    const store = useAppStore()
    const opened = screen.props('view').open?.key
    screen.vm.$emit('send', { to: 'nodes', type: 'go' }, 'nav')
    await vi.waitFor(() => expect(store.view?.route).toBe('nodes'))
    expect([opened, store.state?.cfg.icons?.own.map((m) => m.name)]).toEqual(['guide', ['alipay']])
    wrapper.unmount()
  })

  it('畫面的選擇選了 English → 整個應用程式換成英文，設定的資料源的實作的名稱照英文；網站換了語言之後回到這一頁 → 照畫面的選擇', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mounted = (): ReturnType<typeof mount> =>
      mount(AppView, { global: { plugins: [pinia], stubs: { AppScreen: true } } })
    const first = mounted()
    await vi.waitFor(() => expect(first.findComponent(AppScreen).exists()).toBe(true))
    const store = useAppStore()
    await store.send({ to: 'settings', type: 'go' }, 'nav')
    await store.send({ key: 'locale', type: 'screen', value: 'en' }, 'main')
    await vi.waitFor(() =>
      expect(store.state?.cfg.plugs.find((p) => p.key === 'cnyes')?.name).toBe('Anue'),
    )
    const chosen = i18n.global.locale.value
    first.unmount()
    i18n.global.locale.value = 'zh-CN'
    const again = mounted()
    await flushPromises()
    expect([chosen, i18n.global.locale.value]).toEqual(['en', 'en'])
    again.unmount()
  })

  it('場景的素材讀不出來 → 也打開應用程式', async () => {
    scene.fails = true
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(AppView, { global: { plugins: [pinia], stubs: { AppScreen: true } } })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.findComponent(AppScreen).exists()).toBe(true))
    scene.fails = false
    wrapper.unmount()
  })

  it('瀏覽器有 document.modelContext → 打開之後登記給 AI 代理的工具；離開這一頁 → 取消登記', async () => {
    const signals: AbortSignal[] = []
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: {
        registerTool: async (_tool: unknown, options: { signal: AbortSignal }) => {
          signals.push(options.signal)
        },
      },
    })
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(AppView, { global: { plugins: [pinia], stubs: { AppScreen: true } } })
    const count = Object.keys(WEBMCP_TOOLS).length
    await vi.waitFor(() => expect(signals).toHaveLength(count))
    const before = signals.map((s) => s.aborted)
    wrapper.unmount()
    Reflect.deleteProperty(document, 'modelContext')
    expect([before, signals.map((s) => s.aborted)]).toEqual([
      Array.from({ length: count }, () => false),
      Array.from({ length: count }, () => true),
    ])
  })
})
