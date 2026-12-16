/** index.ts 的測試：網站的每一條路徑載入它的頁面與帶入的值，其餘的路徑導回主頁，換頁時回到最上面 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import AppView from '@/views/AppView.vue'
import HomeView from '@/views/HomeView.vue'
import LegalView from '@/views/LegalView.vue'

import router from '../index'

/** 每一條路徑、它的頁面與帶入的值 */
const PAGES = [
  ['/', HomeView, undefined],
  ['/privacy', LegalView, { doc: 'privacy' }],
  ['/terms', LegalView, { doc: 'terms' }],
  ['/app', AppView, undefined],
] as const

describe('index.ts', () => {
  beforeAll(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  })

  // 換回捲動的函式
  afterAll(() => {
    vi.restoreAllMocks()
  })

  it('每一條路徑 → 載入它的頁面，隱私權政策與服務條款帶入是哪一份', async () => {
    for (const [path, view, props] of PAGES) {
      await router.push(path)
      const [matched] = router.currentRoute.value.matched
      expect([path, matched?.components?.default, matched?.props.default]).toEqual([
        path,
        view,
        props ?? false,
      ])
    }
  })

  it('其餘的路徑 → 導回主頁', async () => {
    await router.push('/privacy')
    await router.push('/nowhere/at/all')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('換到另一頁 → 回到最上面', async () => {
    await router.push('/terms')
    vi.mocked(window.scrollTo).mockClear()
    await router.push('/privacy')
    await vi.waitFor(() => expect(window.scrollTo).toHaveBeenCalled())
    expect(JSON.stringify(vi.mocked(window.scrollTo).mock.calls.at(-1))).toContain('"top":0')
  })
})
