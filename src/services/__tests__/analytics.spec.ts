/** analytics.ts 的測試：載入帶評估 ID 的 gtag，設定不自動送頁面瀏覽，每換一頁只送一次 page_view，換頁失敗時不送，沒有評估 ID 時不載入、不送 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

import { startAnalytics } from '../analytics'

/** 測試用的評估 ID */
const ID = 'G-TEST000000'

/** 放進 head 的 script */
const scripts: Array<{ async?: boolean; src?: string }> = []

/** 假的頁面的網頁標題 */
const page = { title: '標題' }

/** 假的 window：放 dataLayer */
const win: Record<string, unknown> = {}

/**
 * 兩頁的路由。
 * @returns 路由
 */
function routerOf(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { component: { render: () => null }, path: '/' },
      { component: { render: () => null }, path: '/privacy' },
    ],
  })
}

/**
 * dataLayer 裡每一筆指令的引數。
 * @returns 每一筆指令的引數
 */
function commands(): unknown[][] {
  const layer = win.dataLayer
  return Array.isArray(layer) ? layer.map((x) => Array.from(x)) : []
}

/**
 * 每一筆 page_view 的路徑與標題。
 * @returns 每一筆 page_view 的路徑與標題
 */
function views(): unknown[][] {
  return commands()
    .filter((c) => c[0] === 'event' && c[1] === 'page_view')
    .map((c) => {
      const detail = c[2]
      return detail instanceof Object
        ? [Reflect.get(detail, 'page_path'), Reflect.get(detail, 'page_title')]
        : []
    })
}

describe('analytics.ts', () => {
  beforeEach(() => {
    scripts.length = 0
    delete win.dataLayer
    vi.stubGlobal('window', win)
    vi.stubGlobal('location', { href: 'https://example.test/' })
    vi.stubGlobal('document', {
      createElement: () => ({}),
      head: { append: (script: { async?: boolean; src?: string }) => scripts.push(script) },
      get title() {
        return page.title
      },
    })
  })

  // 每一個測試之後：收回換掉的全域
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('startAnalytics', () => {
    it('開始 → 載入帶評估 ID 的 gtag，設定不自動送頁面瀏覽', () => {
      startAnalytics(routerOf(), ID)
      expect([scripts[0]?.src, scripts[0]?.async, commands()[0]?.[0], commands()[1]]).toEqual([
        `https://www.googletagmanager.com/gtag/js?id=${ID}`,
        true,
        'js',
        ['config', ID, { send_page_view: false }],
      ])
    })

    it('沒有評估 ID → 不載入 gtag，換頁也不送', async () => {
      const router = routerOf()
      startAnalytics(router, '')
      await router.push('/')
      await new Promise((resolve) => setTimeout(resolve))
      expect([scripts.length, win.dataLayer]).toEqual([0, undefined])
    })

    it('第一頁與之後每換一頁 → 各送一次 page_view，路徑與標題照那一頁，不送其他事件', async () => {
      const router = routerOf()
      startAnalytics(router, ID)
      await router.push('/')
      await router.push('/privacy')
      await new Promise((resolve) => setTimeout(resolve))
      const events = commands().filter((c) => c[0] === 'event')
      expect([views(), events.length]).toEqual([
        [
          ['/', '標題'],
          ['/privacy', '標題'],
        ],
        2,
      ])
    })

    it('換到同一頁而失敗 → 不送', async () => {
      const router = routerOf()
      startAnalytics(router, ID)
      await router.push('/')
      await router.push('/')
      await new Promise((resolve) => setTimeout(resolve))
      expect(views()).toHaveLength(1)
    })
  })
})
