/** AppScreen.vue 的測試：每一塊的事件連同它從哪一塊來送出去；快捷鍵照導覽與頁首的動作，Esc 關掉最上面的一層，焦點在輸入框裡也一樣，組字當中留給輸入法；提示訊息過一段時間自己收起 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { AppConfig, AppState, ScreenView } from '@/types/app'
import type { PagePop } from '@/types/page'

import { stubIconFetch } from '@/__fixtures__/icons'
import { say } from '@/__fixtures__/say'
import { lensLedger, lensMarket, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { NOW } from '@/__fixtures__/widgetEnv'
import { loadIcons } from '@/composables/useIcons'
import { event, screenOf, start } from '@/utils/pages/app'

import AppScreen from '../AppScreen.vue'

/** 設定：台北的今天、虛構的市場、模擬的儲存空間，字照正體中文 */
const CONFIG: AppConfig = {
  locale: 'zh-TW',
  locales: [],
  market: lensMarket(),
  now: NOW,
  plugs: [],
  say,
  size: 'phone',
  space: spaceOf({}, () => 0.5),
  today: TODAY,
  tz: TZ,
}

/** 在島嶼那一頁、什麼都沒有打開 */
const S0: AppState = start(lensLedger(), CONFIG)

/** 打開了開始使用 */
const GUIDE: AppState = event(S0, { type: 'guide', step: 0 })

/** 彈出的一層：點幕或按完成送出 renaming */
const POP: PagePop = { body: [], dismiss: { type: 'renaming' }, key: 'rename', name: '改名' }

/**
 * 畫出一個畫面：島不畫。
 * @param view 畫面
 * @returns 畫出來的元件
 */
function shown(view: ScreenView): ReturnType<typeof mount<typeof AppScreen>> {
  return mount(AppScreen, {
    attachTo: document.body,
    global: { stubs: { TheIsland: true } },
    props: { view },
  })
}

describe('AppScreen.vue', () => {
  beforeAll(async () => {
    stubIconFetch()
    await loadIcons()
  })

  // 每一個測試之後換回真的計時
  afterEach(() => {
    vi.useRealTimers()
  })

  it('按了導覽的科目 → 送出換頁與它從導覽來；導覽的快捷鍵 → 送出同一個換頁', async () => {
    const wrapper = shown(screenOf(S0))
    await wrapper.get('[data-ui="navbar"] [data-ui="nav-item"]:nth-child(4)').trigger('click')
    wrapper.element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
    document.body.focus()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '4' }))
    expect(wrapper.emitted('send')?.at(0)).toEqual([{ to: 'nodes', type: 'go' }, 'nav'])
    wrapper.unmount()
  })

  it('打開一頁時按 Esc → 送出它的開頭的事件，從打開的那一頁來', () => {
    const wrapper = shown(screenOf(GUIDE))
    const lead = screenOf(GUIDE).open?.lead ?? 'close'
    vi.spyOn(Element.prototype, 'matches').mockReturnValue(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    vi.restoreAllMocks()
    expect(wrapper.emitted('send')).toEqual([[{ type: lead }, 'open']])
    wrapper.unmount()
  })

  it('打開的一頁或目前的頁面有彈出的一層時按 Esc → 只送出彈出的一層的事件，從那一頁來', () => {
    const view = screenOf(GUIDE)
    const page = { actions: [], body: [], key: 'tags', name: '標籤', pop: POP }
    const sent = [
      { ...view, open: view.open && { ...view.open, pop: POP } },
      { ...view, main: page, open: null },
    ].map((one) => {
      const wrapper = shown(one)
      vi.spyOn(Element.prototype, 'matches').mockReturnValue(true)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      vi.restoreAllMocks()
      const emitted = wrapper.emitted('send')
      wrapper.unmount()
      return emitted
    })
    expect(sent).toEqual([[[{ type: 'renaming' }, 'open']], [[{ type: 'renaming' }, 'main']]])
  })

  it('焦點在輸入框裡按 Esc → 關掉打開的一頁；按導覽的快捷鍵 → 照打字，沒有送出；組字當中按 Esc → 留給輸入法', () => {
    const cases: Array<[ScreenView, KeyboardEventInit]> = [
      [screenOf(GUIDE), { key: 'Escape' }],
      [screenOf(S0), { key: '4' }],
      [screenOf(GUIDE), { isComposing: true, key: 'Escape' }],
    ]
    const sent = cases.map(([view, init]) => {
      const wrapper = shown(view)
      const field = document.createElement('input')
      wrapper.element.append(field)
      field.focus()
      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
      const emitted = wrapper.emitted('send')
      wrapper.unmount()
      return emitted
    })
    expect(sent).toEqual([
      [[{ type: screenOf(GUIDE).open?.lead ?? 'close' }, 'open']],
      undefined,
      undefined,
    ])
  })

  it('有提示訊息 → 過一段時間送出收起提示訊息，從頂列來', () => {
    vi.useFakeTimers()
    const toasted: AppState = { ...S0, toast: { level: 'good', n: 1, name: '存好了' } }
    const wrapper = shown(screenOf(toasted))
    vi.runOnlyPendingTimers()
    expect(wrapper.emitted('send')).toEqual([[{ type: 'toast' }, 'hud']])
    wrapper.unmount()
  })
})
