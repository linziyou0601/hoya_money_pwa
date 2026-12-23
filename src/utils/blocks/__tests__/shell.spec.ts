/** shell.ts 的測試：每一頁的名稱與圖示、頂列、導覽與任務追蹤、島的晝夜、一頁放進哪一種框與哪一層、島主的樣子、島現在畫什麼 */

import { describe, expect, it } from 'vitest'

import type { PageView } from '@/types/page'

import { BOOK } from '@/__fixtures__/bookView'
import { lensLedger } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'
import { SCREEN } from '@/constants/screen'

import {
  frameOf,
  islandOf,
  keeperLook,
  layerOf,
  navOf,
  placeOf,
  placesOf,
  skyOf,
  topBar,
  trackerOf,
} from '../shell'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/**
 * 一頁：沒有開頭、沒有書。
 * @param more 其餘的屬性
 * @returns 一頁的屬性
 */
function page(more: Partial<PageView>): PageView {
  return { actions: [], body: [], key: 'p', name: 'p', ...more }
}

describe('shell.ts', () => {
  describe('placesOf', () => {
    it('每一頁的鍵與名稱 → 只有一份，導覽的每一項照它', () => {
      expect(placesOf(ENV).map((p) => [p.key, p.name])).toEqual([
        ['island', '島嶼'],
        ['entries', '紀錄'],
        ['boards', '面板'],
        ['nodes', '科目'],
        ['lenses', '鏡頭'],
        ['progress', '進展'],
        ['rules', '規則'],
        ['units', '單位與資料源'],
        ['market', '市場'],
        ['sync', '同步與備份'],
        ['handbook', '百科'],
        ['settings', '設定'],
      ])
    })
  })

  describe('placeOf', () => {
    it('一頁 → 名稱、圖示與快捷鍵', () => {
      expect(placeOf(ENV, 'sync')).toEqual({
        icon: 'ph:cloud-arrow-up',
        key: 'sync',
        name: '同步與備份',
        shortcut: 'S',
      })
    })
  })

  describe('topBar', () => {
    it('島主的樣子 → 頭像照畫面的選擇裡島主的物種與穿戴，沒有給時照預設', () => {
      const look = { ...SCREEN, headwear: 'beret' as const, keeper: 'fox' as const }
      expect([topBar(ENV, { keeper: look }).keeper.look, topBar(ENV).keeper.look]).toEqual([
        { headwear: 'beret', keeper: 'fox', outfit: SCREEN.outfit, prop: SCREEN.prop },
        undefined,
      ])
    })

    it('頂列 → 時代、四格資源與右上角固定的那幾格；任務追蹤展開時選取、按了收起，收起時寫到期的期數', () => {
      const top = topBar(ENV, { dirty: true, route: 'same' })
      const shut = topBar(ENV, { route: 'same', shut: true }).tracker
      expect([
        top.gauge.name,
        top.resources.map((r) => r.name),
        [top.sync.level, top.sync.name, top.sync.icon, top.sync.iconOnly],
        top.sync.on.press,
        'settings' in top,
        top.on.fold,
        top.mask.on.press,
        [top.search.iconOnly, top.mask.iconOnly, top.tracker.iconOnly],
        [top.tracker.pressed, top.tracker.count ?? null, top.tracker.on.press],
        [shut.pressed, shut.count, shut.on.press],
      ]).toEqual([
        '時代',
        ['淨值', '資產', '負債', '這個月的結餘'],
        ['warning', '有尚未同步的修改', 'ph:cloud-warning', true],
        { to: 'sync', type: 'go' },
        false,
        { open: true, type: 'top' },
        { type: 'mask', value: true },
        [true, true, true],
        [true, null, { open: false, type: 'tracker' }],
        [false, 1, { open: true, type: 'tracker' }],
      ])
    })
  })

  describe('navOf', () => {
    it('手機 → 前幾頁與更多，其餘在更多裡；平板與桌機 → 不放同步與備份；紀錄的數字是到期的期數', () => {
      const nav = navOf(ENV, { current: 'rules' })
      const nodes = nav.items.find((x) => x.key === 'nodes')
      expect([
        nav.main.map((x) => x.key),
        nav.rest.map((x) => x.name),
        nav.more.current,
        nav.items.map((x) => x.key),
        nav.items.find((x) => x.key === 'entries')?.count,
        nodes?.on.press,
        nodes?.icon,
      ]).toEqual([
        ['island', 'entries', 'boards', 'nodes'],
        ['鏡頭', '進展', '規則', '單位與資料源', '市場', '同步與備份', '百科', '設定'],
        true,
        [
          'island',
          'entries',
          'boards',
          'nodes',
          'lenses',
          'progress',
          'rules',
          'units',
          'market',
          'handbook',
          'settings',
        ],
        1,
        { to: 'nodes', type: 'go' },
        placeOf(ENV, 'nodes').icon,
      ])
    })
  })

  describe('trackerOf', () => {
    it('到期的、任務、燈號 → 各一段；到期的按了入帳；任務只列前幾個，數量寫全部的個數', () => {
      const t = trackerOf(ENV)
      const due = t.body.find((x) => x.key === 'due')
      const tasks = t.body.find((x) => x.key === 'tasks')
      const first = due?.ui === 'group' ? due.rows?.[0]?.on?.press.type : undefined
      expect([
        t.name,
        t.body.map((x) => x.key),
        first,
        tasks?.ui === 'group' && (tasks.rows?.length ?? 0) <= 3,
        tasks?.ui === 'group' && tasks.count === ENV.world.tasks.length,
      ]).toEqual(['任務追蹤', ['due', 'tasks', 'signals'], 'realize', true, true])
    })

    it('沒有規則與鏡頭的帳 → 還沒開啟的入帳、對帳、預算與回顧排到後面，開啟了、這一期還沒成立的在前', () => {
      const env = widgetEnv({ ...LEDGER, lenses: [], rules: [] })
      const tasks = trackerOf(env).body.find((x) => x.key === 'tasks')
      const ahead = env.world.tasks.filter((t) => t.open && !t.done).map((t) => t.id)
      expect([
        tasks?.ui === 'group' ? tasks.rows?.map((r) => r.key) : [],
        env.world.tasks.slice(1, 5).map((t) => t.open),
      ]).toEqual([ahead.slice(0, 3), [false, false, false, false]])
    })

    it('沒有到期的 → 沒有那一段，內建的任務與燈號照列', () => {
      const none = trackerOf(widgetEnv({ ...LEDGER, lenses: [], rules: [] }))
      expect(none.body.map((x) => x.key)).toEqual(['tasks', 'signals'])
    })

    it('釘選的卡 → 最後一段排成資訊卡的格子，只用四欄寬的大小', () => {
      const t = trackerOf(ENV, {
        pinned: [{ id: 'p', lens: '@flowMonthly', size: 's', view: 'bars' }],
      })
      const pinned = t.body.at(-1)
      expect([pinned?.key, pinned?.ui === 'group' && pinned.board?.map((c) => c.size)]).toEqual([
        'pinned',
        ['m'],
      ])
    })
  })

  describe('skyOf', () => {
    it('固定的 → 選的；照時刻的 → 照時區的鐘點，五點是晨、八點是午、十七點是昏、十九點是夜', () => {
      const at = (hour: string): string => `2026-12-14T${hour}:00:00.000Z`
      expect([
        skyOf('dusk', at('03'), 'UTC'),
        skyOf('auto', at('05'), 'UTC'),
        skyOf('auto', at('08'), 'UTC'),
        skyOf('auto', at('17'), 'UTC'),
        skyOf('auto', at('19'), 'UTC'),
        skyOf('auto', at('00'), 'Asia/Taipei'),
      ]).toEqual(['dusk', 'dawn', 'noon', 'dusk', 'night', 'noon'])
    })
  })
  describe('frameOf', () => {
    it('帶著書、沒有開頭、平板與桌機、一律是視窗、手機上往下一層 → 書、面板、視窗、視窗、整頁', () => {
      expect([
        frameOf(page({ book: BOOK }), false),
        frameOf(page({}), true),
        frameOf(page({ lead: 'back' }), true),
        frameOf(page({ dialog: true, lead: 'close' }), false),
        frameOf(page({ lead: 'back' }), false),
      ]).toEqual(['book', 'panel', 'dialog', 'dialog', 'page'])
    })
  })

  describe('layerOf', () => {
    it('書 → 平板與桌機撐滿畫面、手機是整頁；沒有開頭的 → 視窗；往下一層 → 手機整頁、平板與桌機視窗', () => {
      expect([
        layerOf(page({ book: BOOK }), true),
        layerOf(page({ book: BOOK }), false),
        layerOf(page({}), false),
        layerOf(page({ lead: 'back' }), false),
        layerOf(page({ lead: 'back' }), true),
        layerOf(page({ dialog: true, lead: 'close' }), false),
      ]).toEqual(['book', 'page', 'dialog', 'page', 'dialog', 'dialog'])
    })
  })

  describe('keeperLook', () => {
    it('畫面的選擇 → 只留島主的物種、衣服、頭飾與道具', () => {
      expect(keeperLook({ ...SCREEN, keeper: 'cat', outfit: 'winter', prop: 'can' })).toEqual({
        headwear: SCREEN.headwear,
        keeper: 'cat',
        outfit: 'winter',
        prop: 'can',
      })
    })
  })

  describe('islandOf', () => {
    it('畫面 → 可以操作、晝夜照畫面的選擇，島現在畫的世界、風格與島主照畫面，科目的名稱照帳本', () => {
      const look = { ...SCREEN, locale: 'zh-TW' as const, sky: 'dusk' as const }
      const island = islandOf({ env: ENV, island: ENV, look }, true)
      const source = island.source()
      expect([
        island.live,
        island.sky,
        source.world === ENV.world,
        [source.style, source.keeper],
        [source.nameOf('food'), source.nameOf('不存在'), source.nameOf('food', 'USD')],
      ]).toEqual([
        true,
        'dusk',
        true,
        [look.style, keeperLook(look)],
        ['餐飲', '不存在', '餐飲・USD'],
      ])
    })

    it('畫面選取了一片地 → 島選取它；沒有選取時沒有', () => {
      const view = { env: ENV, island: ENV, look: { ...SCREEN, locale: 'zh-TW' as const } }
      expect([
        islandOf({ ...view, picked: 'bankA|TWD' }, true).source().picked,
        'picked' in islandOf(view, true).source(),
      ]).toEqual(['bankA|TWD', false])
    })
  })
})
