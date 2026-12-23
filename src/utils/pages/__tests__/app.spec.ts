/** app.ts 的測試：開始、打開時問要不要備份、換上照語系寫的名稱、向資料源問 K 棒與換上問到的、畫面、事件與要碰儲存空間的事件：記一筆、同步與備份、問要不要備份、市場與單位那一頁先換頁、K 棒還在問、交易的收據、存了之後需要留意的、刪除之前的確認、面板、進展、標籤、併入、選圖示、設定、解鎖與達成的儲存、島上的東西、任務追蹤、自訂的服務與驗證、結果的表的排序與選取、報表與月份的回放、搜尋、換儲存空間、AI 代理的寫入、清空記帳資料與刪除所有資料、轉移到其他裝置與從其他裝置接收、儲存空間交回的問題 */

import { describe, expect, it } from 'vitest'

import type { AppConfig, AppEvent, AppState, From, PickedFile } from '@/types/app'
import type { DeviceRecord, SealResult, StorageTarget, UnsealResult } from '@/types/file'
import type { Ledger, Rule } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Candidate } from '@/types/market'
import type { PageView } from '@/types/page'
import type { BoardSection, Section } from '@/types/sections'

import { say } from '@/__fixtures__/say'
import { lensLedger, lensMarket, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { callsOf } from '@/__fixtures__/spec'
import { NOW, seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { BUDGET_TEST } from '@/constants/lens'
import { PINNED_BOARD, PINNED_SIZES } from '@/constants/seeds'
import { LANGUAGE_NAMES, LOCALES } from '@/locales'
import { backup, deviceOf, storedOf } from '@/utils/file/device'
import { message, MessageError } from '@/utils/ledger/message'
import { sizeOf, viewsOf } from '@/utils/widgets/views'

import {
  askBars,
  event,
  needsLogin,
  peek,
  peekable,
  remind,
  resume,
  run,
  screenOf,
  start,
  withAsking,
  withBars,
  withClock,
  withDoing,
  withLinking,
  withMarket,
  withNames,
  withoutDoing,
  withPeeked,
  withSecret,
  withSpace,
} from '../app'
import { dropTagConfirm } from '../dialogs'
import { defaultBoards } from '../seeds'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 每一種卡的大小佔幾格：十二欄的格子，滿版的另外一排不算 */
const AREA: Record<string, number> = { l: 16, m: 12, s: 4, w: 8, xl: 32 }

/** 一個鍵一個事件 */
const EQUALS: AppEvent = { key: '=', type: 'key' }

/** 手機上開始的狀態 */
const S0 = start(LEDGER, config())

/** 手機上開始的畫面 */
const V0 = screenOf(S0)

/** 設定的現在之前的一刻：到這一刻的登入過期了 */
const PAST = '2026-12-07T03:00:00.000Z'

/** 設定的現在之後的一刻：到這一刻的登入還有效 */
const LATER = '2026-12-07T05:00:00.000Z'

/**
 * 設定：台北的今天、虛構的市場、手機、支援的每一種語系、一份證交所的實作與模擬的儲存空間，字照正體中文。
 * @param more 其餘的設定
 * @returns 設定
 */
function config(more: Partial<AppConfig> = {}): AppConfig {
  return {
    device: '手機',
    locale: 'zh-TW',
    locales: LOCALES.map((key) => ({ key, name: say({ key: LANGUAGE_NAMES[key] }) })),
    market: lensMarket(),
    now: NOW,
    plugs: [{ key: 'twse', name: '證交所' }],
    say,
    size: 'phone',
    space: spaceOf({}, () => 0.5),
    today: TODAY,
    tz: TZ,
    ...more,
  }
}

/**
 * 選了雲端硬碟的狀態：登入到交進來的那一刻。
 * @param s 狀態
 * @param until 登入到什麼時候
 * @returns 選了雲端硬碟、帶著那一份憑證的狀態
 */
function driven(s: AppState, until: string): AppState {
  return {
    ...s,
    secrets: { drive: { token: 't', until, who: 'me@example.com' } },
    target: { key: 'drive' },
  }
}

/**
 * 同步與備份那一頁的狀態的名稱、同步與備份那兩顆的名稱與停用了沒有。
 * @param s 狀態，在同步與備份那一頁
 * @returns 狀態的名稱與那兩顆
 */
function syncLook(s: AppState): unknown {
  const body = screenOf(s).main?.body ?? []
  const state = body.find((b) => b.key === 'state')
  return [
    state?.ui === 'list' ? state.rows[0]?.name : null,
    body
      .flatMap((b) => (b.ui === 'buttons' ? b.actions : []))
      .filter((a) => a.key === 'sync' || a.key === 'backup')
      .map((a) => [a.name, a.disabled === true]),
  ]
}

/**
 * 向資料源問 K 棒的問法：記下每一次問的代號與期間，虛構的市場答得出的單位答它的每一天一根，其餘答不出來。
 * @param asked 記下問了什麼
 * @returns 問法
 */
function barsFrom(asked: string[]): NonNullable<AppConfig['bars']> {
  return async (_ledger, _secrets, thing, since, until) => {
    asked.push(`${thing.symbol} ${since}~${until}`)
    const bars = lensMarket().bars?.(thing.market, thing.symbol) ?? []
    return bars.length ? { bars } : { bars: [], why: 'unanswered' }
  }
}

/**
 * 一連串事件：每一個照從哪一塊來交給 run。
 * @param s 狀態
 * @param steps 事件與從哪一塊來
 * @returns 最後的狀態
 */
async function play(s: AppState, ...steps: Array<[AppEvent | undefined, From]>): Promise<AppState> {
  let x = s
  for (const [e, where] of steps) if (e) x = await run(x, e, where)
  return x
}

/**
 * 問到畫面上的 K 棒之後的狀態：還在問的照設定問，問到的換上，和應用程式的 store 接著做的相同。
 * @param s 狀態
 * @returns 換上問到的 K 棒的狀態
 */
async function answered(s: AppState): Promise<AppState> {
  const live = s.bars
  return live && !live.reply ? withBars(s, live, await askBars(s, live)) : s
}

/**
 * 打開的那一頁的一串事件。
 * @param s 狀態
 * @param events 事件
 * @returns 最後的狀態
 */
async function inOpen(s: AppState, ...events: AppEvent[]): Promise<AppState> {
  return play(s, ...events.map((e): [AppEvent, From] => [e, 'open']))
}

/**
 * 一頁裡鍵是那一個的一段。
 * @param page 一頁的屬性，沒有時是沒有
 * @param key 鍵
 * @returns 那一段，沒有時是沒有
 */
function piece(page: PageView | null | undefined, key: string): Section | undefined {
  return page?.body.find((x) => x.key === key)
}

/**
 * 一個值裡照路徑取出的那一個。
 * @param value 任何值
 * @param path 每一層的鍵或第幾個
 * @returns 取到的值，路上沒有時是沒有
 */
function at(value: unknown, ...path: Array<number | string>): unknown {
  return path.reduce<unknown>(
    (x, k) => (typeof x === 'object' && x !== null ? Reflect.get(x, k) : undefined),
    value,
  )
}

/**
 * 一個值是清單時的每一個。
 * @param value 任何值
 * @returns 每一個，其餘的值是空的
 */
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

/**
 * 一個值是事件時的那一個事件。
 * @param value 任何值
 * @returns 事件，其餘的值是沒有
 */
function eventOf(value: unknown): AppEvent | undefined {
  return typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    typeof value.type === 'string'
    ? JSON.parse(JSON.stringify(value))
    : undefined
}

/**
 * 面板那一頁的資訊卡的格子。
 * @param s 狀態
 * @returns 格子，沒有時是沒有
 */
function boardOf(s: AppState): BoardSection | undefined {
  const x = screenOf(s).main?.body.find((y) => y.ui === 'board')
  return x?.ui === 'board' ? x : undefined
}

/**
 * 一個字一個鍵，從打開的那一頁來。
 * @param text 打的字
 * @returns 每一個鍵與從哪一塊來
 */
function keys(text: string): Array<[AppEvent, From]> {
  return [...text].map((key): [AppEvent, From] => [{ key, type: 'key' }, 'open'])
}

/**
 * 記帳單選餐飲打 120 儲存之後的狀態：由紀錄那一頁的記一筆開始。
 * @param from 開始的狀態，沒有給時是手機上開始的
 * @returns 狀態
 */
async function lunch(from = S0): Promise<AppState> {
  const s1 = await play(from, [{ to: 'entries', type: 'go' }, 'nav'], [{ type: 'new' }, 'nav'])
  return play(
    s1,
    [{ node: 'food', type: 'to' }, 'open'],
    [{ field: 'amount', type: 'edit' }, 'open'],
    ...keys('120'),
    [EQUALS, 'open'],
    [{ type: 'save' }, 'open'],
  )
}

/**
 * 手機上開始的狀態，帳本的鏡頭是餐飲這個月的預算 700，存之前用了 500。
 * @param more 每一個鏡頭換掉的欄位，沒有給時只有一個、照預算
 * @returns 狀態
 */
function budgeted(...more: Array<Partial<Lens>>): AppState {
  const lens: Lens = {
    aim: 700,
    by: ['month'],
    id: 'budget',
    in: 'TWD',
    name: '餐飲的預算',
    take: 'sum(amount)',
    test: BUDGET_TEST,
    where: { under: ['food'] },
  }
  const lenses = more.length ? more.map((x) => ({ ...lens, ...x })) : [lens]
  return start({ ...LEDGER, lenses }, config())
}

/**
 * 按下確認視窗的刪除。
 * @param s 開著確認的狀態
 * @returns 新的狀態
 */
async function confirmed(s: AppState): Promise<AppState> {
  const go = screenOf(s).open?.actions.find((a) => a.key === 'drop')
  return play(s, [go?.on.press, 'open'])
}

/**
 * 記一筆之後同步、再備份一份：用自己的儲存空間。
 * @returns 同步之後、備份之後的狀態與儲存空間
 */
async function synced(): Promise<{
  s3: AppState
  s4: AppState
  space: ReturnType<typeof spaceOf>
}> {
  const space = spaceOf({}, () => 0.5)
  const s1 = await play(start(LEDGER, config({ space })), [{ type: 'new' }, 'nav'])
  const s2 = await play(
    s1,
    [{ node: 'food', type: 'to' }, 'open'],
    ...keys('120'),
    [EQUALS, 'open'],
    [{ type: 'save' }, 'open'],
  )
  const s3 = await play(s2, [{ to: 'sync', type: 'go' }, 'hud'], [{ type: 'sync' }, 'main'])
  return { s3, s4: await play(s3, [{ type: 'backup' }, 'main']), space }
}

/**
 * 科目那一頁按活存、修改、進階裡併入美元活存之後的狀態。
 * @returns 狀態
 */
async function merged(): Promise<AppState> {
  return play(
    S0,
    [{ to: 'nodes', type: 'go' }, 'nav'],
    [{ id: 'bankA', type: 'node' }, 'main'],
    [{ id: 'bankA', type: 'form' }, 'open'],
    [{ type: 'open', what: 'merge' }, 'open'],
    [{ to: 'bankUSD', type: 'merge' }, 'open'],
  )
}

/**
 * 設定換成海圖紙、打開歸帳的單位之後的狀態。
 * @returns 狀態
 */
async function paper(): Promise<AppState> {
  return play(
    S0,
    [{ to: 'settings', type: 'go' }, 'hud'],
    [{ key: 'surface', type: 'screen', value: 'paper' }, 'main'],
    [{ type: 'open', what: 'unit' }, 'main'],
  )
}

describe('app.ts', () => {
  describe('start', () => {
    it('桌機與平板 → 桌機上任務追蹤一開始展開，平板上在島嶼時展開、打開一頁時收起、關掉那一頁回到島嶼時展開', async () => {
      const desk = start(LEDGER, config({ device: '電腦', size: 'desk' }))
      const tablet = start(LEDGER, config({ device: '平板', size: 'tablet' }))
      const went = await play(tablet, [{ to: 'nodes', type: 'go' }, 'nav'])
      expect([
        Boolean(screenOf(desk).tracker),
        screenOf(desk).top.tracker.pressed,
        Boolean(screenOf(tablet).tracker),
        screenOf(went).tracker,
        Boolean(screenOf(await play(went, [{ type: 'close' }, 'main'])).tracker),
      ]).toEqual([true, true, true, null, true])
    })
  })

  describe('resume', () => {
    it('本裝置存的那一筆 → 本機的那一份與憑證照存的，不打開開始使用；存的那一份讀不出來 → 問題', () => {
      const copy = storedOf(S0.dev)
      const back = resume({ copy, secrets: { github: 'token' } }, copy, config({ firstRun: true }))
      const broken = resume(
        { secrets: {} },
        { ...copy, file: { ...copy.file, format: -1 } },
        config(),
      )
      expect([
        'problem' in back ? null : [back.dev.file.ledger, back.secrets, back.stack],
        'problem' in broken,
      ]).toEqual([[copy.file.ledger, { github: 'token' }, []], true])
    })

    it('存的那一筆有選的地方 → 接著用時帶著它', () => {
      const copy = storedOf(S0.dev)
      const target = { key: 'github', url: 'me/data' }
      const back = resume({ copy, secrets: {}, target }, copy, config())
      expect('problem' in back ? null : back.target).toEqual(target)
    })

    it('存過同步的狀態 → 照存的；沒有存過而選了地方 → 還沒同步；沒有選地方 → 和開始相同', () => {
      const copy = storedOf(S0.dev)
      const target = { key: 'github', url: 'me/data' }
      const sync = { last: '2026-12-05T00:00:00.000Z', route: 'upload' } as const
      const syncOf = (record: DeviceRecord): unknown => {
        const back = resume(record, copy, config())
        return 'problem' in back ? null : back.sync
      }
      expect([
        syncOf({ copy, secrets: {}, sync, target }),
        syncOf({ copy, secrets: {}, target }),
        syncOf({ copy, secrets: {} }),
      ]).toEqual([sync, {}, S0.sync])
    })

    it('存的那一筆有備份的提醒按否的那一刻 → 接著用時帶著它', () => {
      const copy = storedOf(S0.dev)
      const declined = '2026-12-05T00:00:00.000Z'
      const back = resume({ copy, declined, secrets: {} }, copy, config())
      expect('problem' in back ? null : back.declined).toBe(declined)
    })
  })

  describe('withMarket', () => {
    it('問之前的那一份 → 換上新的記下來的市場；問的當中被換過 → 原來的狀態', () => {
      const market = [
        { market: 'fiat', quote: { market: 'fiat', symbol: 'USD' }, symbol: 'TWD', values: [] },
      ]
      const changed = withMarket(S0, S0.dev.file.market, market)
      expect([changed.dev.file.market, withMarket(S0, [], market)]).toEqual([market, S0])
    })
  })

  describe('withAsking', () => {
    it('正在問價格 → 畫面的環境記著；和原來相同 → 原來的狀態', () => {
      const asking = withAsking(S0, true)
      expect([screenOf(asking).env.asking, screenOf(S0).env.asking, withAsking(S0, false)]).toEqual(
        [true, false, S0],
      )
    })
  })

  describe('needsLogin', () => {
    it('登入過期時按的同步與按的登入 → 要先登入；登入有效時的同步、打開的那一層送來的與還沒選地方 → 不用', () => {
      const stale = driven(S0, PAST)
      expect([
        needsLogin(stale, { type: 'sync' }, 'main'),
        needsLogin(stale, { type: 'login' }, 'main'),
        needsLogin(driven(S0, LATER), { type: 'sync' }, 'main'),
        needsLogin(stale, { type: 'login' }, 'open'),
        needsLogin(S0, { type: 'login' }, 'main'),
        needsLogin(stale, { type: 'backup' }, 'main'),
      ]).toEqual([true, true, false, false, false, false])
    })
  })

  describe('withDoing', () => {
    it('同步與備份 → 記下正在做的那一件、寫一句，同步與備份那一頁的那一顆寫正在做、同步與備份都停用；其餘的事件 → 原來的狀態', async () => {
      const page = await play(S0, [{ to: 'sync', type: 'go' }, 'nav'])
      const syncing = withDoing(page, { type: 'sync' }, 'main')
      const backing = withDoing(page, { type: 'backup' }, 'main')
      const buttons = (s: AppState): unknown =>
        screenOf(s)
          .main?.body.flatMap((b) => (b.ui === 'buttons' ? b.actions : []))
          .filter((a) => a.key === 'sync' || a.key === 'backup')
          .map((a) => [a.name, a.disabled === true])
      expect([
        [syncing.doing, syncing.toast?.name, buttons(syncing)],
        [backing.doing, backing.toast?.name, buttons(backing)],
        buttons(page),
        withDoing(page, { type: 'close' }, 'main'),
      ]).toEqual([
        [
          'sync',
          '正在同步',
          [
            ['正在同步', true],
            ['現在備份', true],
          ],
        ],
        [
          'backup',
          '正在備份',
          [
            ['現在同步', true],
            ['正在備份', true],
          ],
        ],
        [
          ['現在同步', false],
          ['現在備份', false],
        ],
        page,
      ])
    })

    it('登入 → 記下正在登入、寫一句；選的地方的登入過期時同步 → 等的是登入，那一頁寫需要重新登入、主要的那一顆是重新登入並同步，等的時候寫正在登入；登入有效時同步 → 等的是同步', async () => {
      const page = driven(await play(S0, [{ to: 'sync', type: 'go' }, 'nav']), PAST)
      const login = withDoing(page, { type: 'login' }, 'open')
      const sync = withDoing(page, { type: 'sync' }, 'main')
      expect([
        [login.doing, login.toast?.name],
        [sync.doing, withDoing(driven(page, LATER), { type: 'sync' }, 'main').doing],
        syncLook(page),
        syncLook(sync),
      ]).toEqual([
        ['login', '正在登入'],
        ['login', 'sync'],
        [
          '需要重新登入',
          [
            ['重新登入並同步', false],
            ['現在備份', true],
          ],
        ],
        [
          '需要重新登入',
          [
            ['正在登入', true],
            ['現在備份', true],
          ],
        ],
      ])
    })
  })

  describe('withLinking', () => {
    it('要接上新的儲存空間 → 記下正在讀取，那一頁的同步寫正在讀取、同步與備份都停用；換上新的儲存空間 → 不再記著，寫的那一句留著', async () => {
      const page = await play(S0, [{ to: 'sync', type: 'go' }, 'nav'], [{ type: 'backup' }, 'main'])
      const linking = withLinking(page)
      const done = withSpace(
        linking,
        spaceOf({}, () => 0.5),
        [],
      )
      expect([linking.doing, syncLook(linking), done.doing, done.toast?.name]).toEqual([
        'link',
        [
          '已經同步',
          [
            ['正在讀取儲存的地方', true],
            ['現在備份', true],
          ],
        ],
        undefined,
        '備份了一份',
      ])
    })
  })

  describe('peekable', () => {
    it('選了地方、登入有效、沒有修改、什麼都沒打開 → 可以自己看，只打開問要不要備份也可以；沒選地方、登入過期、有修改、正在等與打開了表單 → 不看', async () => {
      const ready = driven(S0, LATER)
      expect([
        peekable(ready),
        peekable({ ...ready, stack: [{ kind: 'backupAsk' }] }),
        peekable(S0),
        peekable(driven(S0, PAST)),
        peekable({ ...ready, dev: { ...ready.dev, synced: 'old' } }),
        peekable({ ...ready, doing: 'sync' }),
        peekable(await play(ready, [{ type: 'open', what: 'target' }, 'main'])),
      ]).toEqual([true, true, false, false, false, false, false])
    })
  })

  describe('peek', () => {
    it('儲存的地方最新的那一份 → 內容和上一次同步時相同是 false、不同是 true；還沒有檔案與讀不出來 → 沒有', async () => {
      const space = spaceOf({}, () => 0.5)
      const s = withSpace(S0, space, [])
      const none = await peek(s)
      await space.write(backup(s.dev), null)
      const broken = spaceOf({}, () => 0.5)
      await broken.write('not a file', null)
      expect([
        none,
        await peek(s),
        await peek({ ...s, dev: { ...s.dev, synced: 'old' } }),
        await peek(withSpace(S0, broken, [])),
      ]).toEqual([undefined, false, true, undefined])
    })
  })

  describe('withPeeked', () => {
    it('看過了而且相同 → 記下相同與看的那一刻；狀態不能自己看 → 原來的狀態', () => {
      const ready = { ...driven(S0, LATER), sync: {} }
      expect([withPeeked(ready, LATER).sync, withPeeked(S0, LATER)]).toEqual([
        { last: LATER, route: 'same' },
        S0,
      ])
    })
  })

  describe('withoutDoing', () => {
    it('做完了 → 不再記著，做完時寫的那一句留著；什麼都沒寫 → 開始時的那一句收掉；沒有做完 → 寫交進來的那一句；沒有記著 → 原來的狀態', async () => {
      const started = withDoing(S0, { type: 'backup' }, 'main')
      const done = await run(started, { type: 'backup' }, 'main')
      const ended = withoutDoing(done, started)
      const quiet = withoutDoing(started, started)
      const failed = withoutDoing(started, started, message('pages.app.undone'))
      expect([
        [ended.doing, ended.toast?.name],
        [quiet.doing, quiet.toast],
        [failed.doing, failed.toast?.name, failed.toast?.level],
        withoutDoing(S0, S0),
      ]).toEqual([
        [undefined, '備份了一份'],
        [undefined, null],
        [undefined, '沒有完成，請再試一次', 'critical'],
        S0,
      ])
    })
  })

  describe('withSecret', () => {
    it('換到的新憑證 → 本裝置有那一個鍵時換上；已經登出的鍵不換，是原來的狀態', () => {
      const expired = { token: 'stale', until: '2000-01-01T00:00:00.000Z', who: '' }
      const fresh = { refresh: 'r1', token: 'new', until: '2999-01-01T00:00:00.000Z', who: '' }
      const s = { ...S0, secrets: { 'hoya:a.example': expired } }
      expect([
        withSecret(s, 'hoya:a.example', fresh).secrets,
        withSecret(S0, 'hoya:a.example', fresh) === S0,
      ]).toEqual([{ 'hoya:a.example': fresh }, true])
    })
  })

  describe('withSpace', () => {
    it('新的儲存空間與它的備份 → 同步讀寫那一個空間，記下的備份換成交進來的，其餘不動', async () => {
      const space = spaceOf({}, () => 0.5)
      await space.write('remote', null)
      const backups = [{ at: '2026-12-01T00:00:00.000Z', body: '{}', id: 'b1' }]
      const next = withSpace(S0, space, backups)
      expect([(await next.store.read())?.body, next.store.log, next.dev, next.route]).toEqual([
        'remote',
        backups,
        S0.dev,
        S0.route,
      ])
    })
  })

  describe('withClock', () => {
    it('換上那一刻 → 現在與今天照那一刻；和現在相同 → 原來的狀態', () => {
      const later = withClock(S0, '2026-12-08T16:30:00.000Z')
      expect([later.cfg.now, later.cfg.today, withClock(S0, S0.cfg.now) === S0]).toEqual([
        '2026-12-08T16:30:00.000Z',
        '2026-12-09',
        true,
      ])
    })
  })

  describe('withNames', () => {
    it('照新的語系寫的名稱 → 資料源的實作與儲存的地方換成交進來的，其餘的設定與帳本不動', () => {
      const names = { plugs: [{ key: 'twse', name: 'TWSE' }], stores: [] }
      const next = withNames(S0, names)
      expect([next.cfg.plugs, next.cfg.stores, next.cfg.locale, next.dev]).toEqual([
        names.plugs,
        [],
        'zh-TW',
        S0.dev,
      ])
    })
  })

  describe('askBars', () => {
    it('美元的週 K 與日 K → 問最後幾天的日 K，天數照一根多長；帳本裡沒有的單位、設定沒有問法、問的當中出錯 → 資料源沒有回答', async () => {
      const asked: string[] = []
      const s = start(LEDGER, config({ bars: barsFrom(asked) }))
      const failing: AppConfig['bars'] = async () => Promise.reject(new Error('down'))
      const none = { bars: [], why: 'unanswered' }
      const week = await askBars(s, { code: 'USD', grain: 'week' })
      expect([
        week.bars.length > 1,
        await askBars(s, { code: 'USD', grain: 'day' }).then((r) => r.bars.length > 1),
        asked,
        await askBars(s, { code: 'XYZ', grain: 'week' }),
        await askBars(S0, { code: 'USD', grain: 'week' }),
        await askBars(start(LEDGER, config({ bars: failing })), { code: 'USD', grain: 'week' }),
      ]).toEqual([
        true,
        true,
        ['USD 2025-09-01~2026-12-07', 'USD 2026-07-20~2026-12-07'],
        none,
        none,
        none,
      ])
    })
  })

  describe('withBars', () => {
    it('畫面上的 K 棒是問的那一個 → 放上問到的；問的當中換了單位或收起 K 線 → 原來的狀態，晚回來的不換掉新的', async () => {
      const s1 = await play(S0, [{ to: 'market', type: 'go' }, 'nav'])
      const live = s1.bars
      const reply = { bars: [], why: 'offline' as const }
      const s2 = await play(s1, [{ code: 'ACME', type: 'unit' }, 'main'])
      const s3 = await play(s1, [{ to: 'island', type: 'go' }, 'nav'])
      expect(
        live
          ? [withBars(s1, live, reply).bars, withBars(s2, live, reply), withBars(s3, live, reply)]
          : null,
      ).toEqual([{ code: 'USD', grain: 'week', reply }, s2, s3])
    })
  })

  describe('remind', () => {
    it('還沒有備份 → 打開問要不要備份；第一次打開 → 先打開開始使用，不問', () => {
      const first = start(LEDGER, config({ firstRun: true }))
      expect([
        remind(S0).stack.map((o) => at(o, 'kind')),
        remind(first).stack.map((o) => at(o, 'kind')),
      ]).toEqual([['backupAsk'], ['guide']])
    })

    it('最新的一份備份在六天前 → 不問；八天前 → 問；按否在兩天前 → 不問，三天前 → 再問', () => {
      const space = spaceOf({}, () => 0.5)
      const backup = (at: string): AppState => withSpace(S0, space, [{ at, body: '{}', id: 'b1' }])
      const stale = backup('2026-11-29T00:00:00.000Z')
      const asked = (s: AppState): boolean => s.stack.some((o) => at(o, 'kind') === 'backupAsk')
      expect([
        asked(remind(backup('2026-12-01T00:00:00.000Z'))),
        asked(remind(stale)),
        asked(remind({ ...stale, declined: '2026-12-05T00:00:00.000Z' })),
        asked(remind({ ...stale, declined: '2026-12-04T00:00:00.000Z' })),
      ]).toEqual([false, true, false, true])
    })
  })

  describe('screenOf', () => {
    it('開始 → 在島嶼那一頁，沒有這一頁的面板與打開的一頁，本裝置和雲端相同', () => {
      expect([
        V0.route,
        V0.main,
        V0.open,
        V0.top.sync.name,
        V0.nav.items.find((x) => x.current)?.key,
      ]).toEqual(['island', null, null, '已經同步', 'island'])
    })

    it('在島上與科目那一頁 → 島上的記一筆是 N，科目那一頁的新增科目用 N 時記一筆不寫快捷鍵', async () => {
      const nodes = screenOf(await play(S0, [{ to: 'nodes', type: 'go' }, 'nav']))
      expect([
        V0.nav.add.shortcut,
        nodes.nav.add.shortcut ?? null,
        (nodes.main?.actions ?? []).filter((x) => x.shortcut === 'N').map((x) => x.name),
      ]).toEqual(['N', null, ['新增科目']])
    })

    it('導覽換到紀錄、按記一筆 → 打開記帳單，這一頁的標題與圖示照導覽的那一項', async () => {
      const v1 = screenOf(
        await play(S0, [{ to: 'entries', type: 'go' }, 'nav'], [{ type: 'new' }, 'nav']),
      )
      expect([
        v1.main?.name,
        v1.main?.icon === v1.nav.items.find((x) => x.key === 'entries')?.icon,
        v1.open?.key,
      ]).toEqual(['紀錄', true, 'sheet'])
    })

    it('手機上任務追蹤 → 一開始收起，右上角的開關寫到期的筆數，按了展開、開關選取，換頁時又收起', async () => {
      const opened = await play(S0, [eventOf(V0.top.tracker.on.press), 'hud'])
      const vo = screenOf(opened)
      const due = at(
        vo.tracker?.body.find((x) => x.key === 'due'),
        'rows',
      )
      expect([
        V0.tracker,
        V0.top.tracker.count === (Array.isArray(due) ? due.length : -1),
        V0.top.tracker.shortcut,
        Boolean(vo.tracker),
        vo.top.tracker.pressed,
        screenOf(await play(opened, [{ to: 'entries', type: 'go' }, 'nav'])).tracker,
      ]).toEqual([null, true, 'T', true, true, null])
    })

    it('預設的面板 → 每一張卡的視角是那個鏡頭可以選的、大小是那個視角能用的，照十二欄每一帶排滿，總覽的視角很多樣', () => {
      const env = screenOf(start(LEDGER, config({ firstRun: true }))).env
      const plan = defaultBoards(env)
      const units = (id: string): number =>
        (plan.find((b) => b.id === id)?.cards ?? []).reduce((n, c) => n + (AREA[c.size] ?? 0), 0)
      expect([
        plan.flatMap((b) =>
          b.cards
            .filter((c) => {
              const lens = env.all.find((l) => l.id === c.lens)
              return !lens || !viewsOf(lens).includes(c.view) || sizeOf(c.view, c.size) !== c.size
            })
            .map((c) => `${b.id}:${c.lens}:${c.view}:${c.size}`),
        ),
        units('stats'),
        units('assets'),
        new Set(plan.find((b) => b.id === 'stats')?.cards.map((c) => c.view)).size >= 7,
      ]).toEqual([[], 108, 84, true])
    })

    it('月份的回放 → 在島嶼那一頁，按最早的一個月時島與頂列換成那個月的月底，播放由最早的一個月開始每一拍往後一個月', async () => {
      const r0 = V0.replay
      const back = screenOf(await play(S0, [eventOf(at(r0, 'months', 0, 'on', 'press')), 'nav']))
      const playing = await play(S0, [eventOf(at(r0, 'on', 'play')), 'nav'])
      const ticked = await play(playing, [{ type: 'tick' }, 'nav'])
      expect([
        Boolean(r0),
        screenOf(await play(S0, [{ to: 'entries', type: 'go' }, 'nav'])).replay,
        back.island.today,
        back.env.today,
        JSON.stringify(back.top.resources) !== JSON.stringify(V0.top.resources),
        playing.replay,
        ticked.replay?.month,
      ]).toEqual([
        true,
        null,
        '2026-10-31',
        TODAY,
        true,
        { month: '2026-10', playing: true },
        '2026-11',
      ])
    })

    it('頂列的時代 → 按了打開時代怎麼算', async () => {
      const s11 = await play(S0, [eventOf(V0.top.gauge.on?.press), 'hud'])
      expect([screenOf(s11).open?.key, at(s11.stack[0], 'topic')]).toEqual(['how', 'era'])
    })
  })

  describe('event', () => {
    it('畫面的選擇 → 在市場那一頁、打開了一頁也換上，網站的語言選單照這個送', async () => {
      const there = await play(
        S0,
        [{ to: 'market', type: 'go' }, 'nav'],
        [{ what: 'search', type: 'open' }, 'hud'],
      )
      const chosen = event(there, { key: 'locale', type: 'screen', value: 'en' }, 'main')
      expect([
        chosen.dev.file.state.screen?.locale,
        chosen.route,
        chosen.stack.length,
        screenOf(chosen).look.locale,
      ]).toEqual(['en', 'market', 1, 'en'])
    })

    it('AI 代理送出的寫入 → 在市場那一頁、打開了一頁也寫上；AI 代理送出的其餘事件 → 狀態不變', async () => {
      const there = await play(
        S0,
        [{ to: 'market', type: 'go' }, 'nav'],
        [{ what: 'search', type: 'open' }, 'hud'],
      )
      const body = {
        at: '2026-12-07T01:00:00.000Z',
        id: 'agent-1',
        lines: [{ amount: 100, from: 'opening', to: 'bankA', unit: 'TWD' }],
        note: '',
      }
      const written = event(
        there,
        { action: { body, kind: 'entry', write: 'add' }, type: 'write' },
        'agent',
      )
      expect([
        written.dev.file.ledger.entries.some((e) => e.id === 'agent-1'),
        written.route,
        written.stack.length,
        event(there, { to: 'nodes', type: 'go' }, 'agent'),
      ]).toEqual([true, 'market', 1, there])
    })

    it('面板的排序 → 編輯中與平常都交出排序的事件，排好的順序寫回面板，平常多交出長按進編輯的事件', async () => {
      const b0 = await play(
        start(LEDGER, config({ firstRun: true })),
        [{ to: 'boards', type: 'go' }, 'nav'],
        [{ type: 'editBoard' }, 'main'],
      )
      const ids = (boardOf(b0)?.cards ?? []).map((c) => c.key)
      const moved = [ids[1] ?? '', ids[0] ?? '', ...ids.slice(2)]
      const b1 = await play(b0, [{ order: moved, type: 'cardOrder' }, 'main'])
      const out = boardOf(await play(b1, [{ type: 'editBoard' }, 'main']))
      expect([
        boardOf(b0)?.reorder,
        boardOf(b1)?.cards.map((c) => c.key),
        out?.reorder,
        out?.hold,
        boardOf(b0)?.editing,
        out?.editing ?? false,
      ]).toEqual([
        { type: 'cardOrder' },
        moved,
        { type: 'cardOrder' },
        { type: 'editBoard' },
        true,
        false,
      ])
    })

    it('進展與任務追蹤的任務、燈號 → 打開進展的詳細，在鏡頭裡看打開檢視器，怎麼算打開推導圖', async () => {
      const g0 = await play(S0, [{ to: 'progress', type: 'go' }, 'nav'])
      const body = screenOf(g0).main?.body ?? []
      const t = at(
        body.find((x) => x.key === 'tasks'),
        'rows',
        0,
      )
      const sg = at(
        body.find((x) => x.key === 'signals'),
        'rows',
        0,
      )
      const opened = await play(g0, [eventOf(at(t, 'on', 'press')), 'main'])
      const dlg = screenOf(opened).open
      const press = (k: string): AppEvent | undefined =>
        eventOf(dlg?.actions.find((x) => x.key === k)?.on.press)
      const tracker = screenOf(await play(S0, [{ open: true, type: 'tracker' }, 'hud'])).tracker
      const trTask = at(
        tracker?.body.find((x) => x.key === 'tasks'),
        'rows',
        0,
      )
      expect([
        at(t, 'on', 'press', 'type'),
        at(sg, 'on', 'press', 'type'),
        at(trTask, 'on', 'press', 'type'),
        dlg?.key,
        dlg?.body.map((x) => x.key).filter((k) => ['hero', 'about', 'now'].includes(k)),
        screenOf(await play(opened, [press('lens'), 'open'])).open?.key,
        screenOf(await play(opened, [press('how'), 'open'])).open?.key,
      ]).toEqual([
        'progressItem',
        'progressItem',
        'progressItem',
        'progressItem',
        ['hero', 'about', 'now'],
        `lens:${String(at(t, 'key'))}`,
        'how',
      ])
    })

    it('刪除標籤 → 鏡頭讀著的那一個不能刪，沒有鏡頭讀的確認之後明細與範本裡都沒有它，交易筆數不變，出現提示訊息', async () => {
      const t0 = await play(
        S0,
        [{ to: 'settings', type: 'go' }, 'hud'],
        [{ type: 'open', what: 'tags' }, 'main'],
      )
      const rowsOf = (s: AppState): unknown[] => {
        const r = at(piece(screenOf(s).open, 'tags'), 'rows')
        return Array.isArray(r) ? r : []
      }
      const first = rowsOf(t0)[0]
      const free = String(at(first, 'key'))
      const rw = dropTagConfirm(
        widgetEnv({
          ...LEDGER,
          lenses: [
            {
              id: 'byTag',
              in: 'TWD',
              name: '帶這個標籤的',
              take: 'sum(amount)',
              where: { tags: [free] },
            },
          ],
        }),
        free,
      )
      const fw = await play(t0, [eventOf(at(first, 'act', 1, 'on', 'press')), 'open'])
      const confirm = screenOf(fw).open
      const done = await play(fw, [eventOf(confirm?.actions[1]?.on.press), 'open'])
      const ledger = done.dev.file.ledger
      expect([
        rw.body[0]?.ui,
        String(at(rw.body[0], 'lines', 0)).startsWith('鏡頭「帶這個標籤的」'),
        rw.actions[1]?.disabled,
        confirm?.key,
        JSON.stringify([...ledger.entries, ...ledger.rules]).includes(JSON.stringify(free)),
        ledger.entries.length,
        screenOf(done).toast?.name ?? null,
        rowsOf(done).some((r) => at(r, 'key') === free),
      ]).toEqual([
        'problems',
        true,
        true,
        'dropTag',
        false,
        LEDGER.entries.length,
        `刪除了標籤 ${free}`,
        false,
      ])
    })

    it('科目那一頁按活存、修改、進階裡併入美元活存 → 打開分類帳、科目的表單與併入的確認', async () => {
      const s5 = await merged()
      expect([
        s5.stack.map((o) => ('kind' in o ? o.kind : o.form)),
        screenOf(s5).open?.key,
      ]).toEqual([['ledger', 'node', 'merge'], 'merge'])
    })

    it('併入的確認按併入 → 寫上之後確認、科目的表單與已經不在的那個科目的分類帳一起收起', async () => {
      const s5 = await merged()
      const s6 = await play(s5, [
        eventOf(screenOf(s5).open?.actions.find((a) => a.key === 'merge')?.on.press),
        'open',
      ])
      expect([s6.dev.file.ledger.nodes.some((n) => n.id === 'bankA'), s6.stack.length]).toEqual([
        false,
        0,
      ])
    })

    it('設定帶著挑圖示用的資料、科目的表單打開選圖示 → 照分類列出，自己的圖示在最前面；沒有帶時沒有分類', async () => {
      const icons = {
        meta: [{ categories: ['finances'], name: 'bank', tags: ['money'] }],
        own: [{ categories: ['payment'], name: 'alipay', tags: ['支付寶'] }],
      }
      const groupsOf = async (cfg: AppConfig): Promise<unknown[]> => {
        const form = await play(
          start(LEDGER, cfg),
          [{ to: 'nodes', type: 'go' }, 'nav'],
          [{ type: 'new' }, 'main'],
        )
        const picking = {
          ...form,
          stack: form.stack.map((o) =>
            'form' in o && o.form === 'node' ? { ...o, draft: { ...o.draft, open: 'icon' } } : o,
          ),
        }
        return list(at(piece(screenOf(picking).open, 'icons'), 'grid', 'groups')).map((g) => [
          at(g, 'key'),
          list(at(g, 'items')).map((x) => at(x, 'key')),
        ])
      }
      expect([await groupsOf(config({ icons })), await groupsOf(config())]).toEqual([
        [
          ['own', ['none', 'hoya:alipay']],
          ['finances', ['ph:bank']],
        ],
        [],
      ])
    })

    it('設定換成海圖紙、打開歸帳的單位 → 畫面照存在狀態的選擇換，挑選那一頁是打開的一頁、下面是設定', async () => {
      const v7 = screenOf(await paper())
      expect([v7.look.surface, v7.open?.lead, v7.main?.key]).toEqual(['paper', 'back', 'settings'])
    })

    it('設定選了還沒解鎖的建築風格與島主 → 存下選的，畫面照預設畫', async () => {
      const s = await play(
        S0,
        [{ key: 'style', type: 'screen', value: 'futurist' }, 'main'],
        [{ key: 'keeper', type: 'screen', value: 'turtle' }, 'main'],
      )
      const { look } = screenOf(s)
      expect([s.dev.file.state.screen, look.style, look.keeper]).toEqual([
        { keeper: 'turtle', style: 'futurist' },
        'neoclassical',
        'otter',
      ])
    })

    it('成就卡達成的夠了、檔案裡還沒有存 → 選了的島主照選的畫，還不夠的建築風格照預設', async () => {
      const s = await play(
        S0,
        [{ key: 'style', type: 'screen', value: 'futurist' }, 'main'],
        [{ key: 'keeper', type: 'screen', value: 'cat' }, 'main'],
      )
      const { look } = screenOf(s)
      expect([s.dev.file.state.cards, look.style, look.keeper]).toEqual([
        undefined,
        'neoclassical',
        'cat',
      ])
    })

    it('記一筆 → 這一次的達成存進檔案的狀態，畫面的選擇留著；帳本沒有換的事件狀態是原來那一份', async () => {
      const chosen = await play(S0, [{ key: 'keeper', type: 'screen', value: 'cat' }, 'main'])
      const body = {
        at: '2026-12-07T01:00:00.000Z',
        id: 'agent-1',
        lines: [{ amount: 100, from: 'opening', to: 'bankA', unit: 'TWD' }],
        note: '',
      }
      const written = event(
        chosen,
        { action: { body, kind: 'entry', write: 'add' }, type: 'write' },
        'agent',
      )
      const { cards = [], era = [], screen } = written.dev.file.state
      const reached = screenOf(written).env.world.cards.flatMap((c) =>
        c.reached.map((t) => `${c.id}@${t}`),
      )
      expect([
        cards.length > 0 && reached.every((key) => cards.includes(key)),
        era.length > 0,
        screen,
        event(chosen, { to: 'nodes', type: 'go' }, 'nav').dev.file.state === chosen.dev.file.state,
      ]).toEqual([true, true, { keeper: 'cat' }, true])
    })

    it('設定的語言選 English → 存在狀態的畫面的選擇，畫面與數字的語系照它；沒有選過時照設定，設定標出選的那一個', async () => {
      const s1 = await play(S0, [{ to: 'settings', type: 'go' }, 'hud'])
      const options = (s: AppState): unknown[] => {
        const settings = list(at(piece(screenOf(s).main, 'screen'), 'settings'))
        return list(
          at(
            settings.find((x) => at(x, 'key') === 'locale'),
            'options',
          ),
        )
      }
      const english = options(s1).find((o) => at(o, 'key') === 'en')
      const s2 = await play(s1, [eventOf(at(english, 'on', 'press')), 'main'])
      const picked = (s: AppState): unknown[] =>
        options(s).map((o) => [at(o, 'name'), at(o, 'selected') ?? false])
      expect([
        [screenOf(s1).look.locale, screenOf(s1).env.locale],
        picked(s1),
        s2.dev.file.state.screen,
        [screenOf(s2).look.locale, screenOf(s2).env.locale],
        picked(s2),
      ]).toEqual([
        ['zh-TW', 'zh-TW'],
        [
          ['正體中文', true],
          ['简体中文', false],
          ['English', false],
        ],
        { locale: 'en' },
        ['en', 'en'],
        [
          ['正體中文', false],
          ['简体中文', false],
          ['English', true],
        ],
      ])
    })

    it('島上點一片地 → 打開一樣東西的詳細，島上選取那一片；收起詳細 → 不選取', async () => {
      const s8 = await play(await paper(), [
        { id: 'bankUSD|USD', type: 'pick', what: 'holding' },
        'island',
      ])
      const shut = await play(s8, [{ type: 'close' }, 'open'])
      expect([screenOf(s8).open?.key, screenOf(s8).picked, screenOf(shut).picked]).toEqual([
        'thing',
        'bankUSD|USD',
        undefined,
      ])
    })

    it('進展展開成就卡、按一張 → 打開放大的成就卡', async () => {
      const sp = await play(
        S0,
        [{ to: 'progress', type: 'go' }, 'nav'],
        [{ id: 'cards', type: 'fold' }, 'main'],
      )
      const card = at(piece(screenOf(sp).main, 'cards'), 'prizes', 0)
      expect([
        Boolean(card),
        screenOf(await play(sp, [eventOf(at(card, 'on', 'press')), 'main'])).open?.key,
      ]).toEqual([true, 'prize'])
    })

    it('自訂的資料源 → 鍵是 hoya 加主機名稱，檢查服務寫出名稱、驗證與能做的事，不合規格寫原因，沒讀到規格不能存，讀到之後存進帳本', async () => {
      const discover = async (url: string | null): Promise<unknown> =>
        url === 'https://prices.example/.well-known/hoya'
          ? { auth: { type: 'key' }, capabilities: callsOf('bars', 'price'), hoya: 1, name: '例子' }
          : url === 'https://bad.example/.well-known/hoya'
            ? { capabilities: callsOf('list'), hoya: 1 }
            : null
      const base = await play(
        start(LEDGER, config({ discover })),
        [{ to: 'units', type: 'go' }, 'nav'],
        [{ kind: 'source', type: 'new' }, 'main'],
      )
      const custom = await inOpen(
        base,
        { field: 'key', type: 'set', value: 'hoya:' },
        { field: 'url', type: 'set', value: 'https://prices.example' },
      )
      const read = await inOpen(custom, { type: 'discover' })
      const bad = await inOpen(
        custom,
        { field: 'url', type: 'set', value: 'https://bad.example' },
        { type: 'discover' },
      )
      const saved = await inOpen(read, { type: 'save' })
      expect([
        at(custom.stack.at(-1), 'draft', 'body', 'key'),
        (screenOf(read).open?.body ?? []).filter((x) => x.ui === 'say').map((x) => at(x, 'text')),
        at(piece(screenOf(bad).open, 'specProblem'), 'lines', 0),
        (await inOpen(custom, { type: 'save' })).stack.length,
        saved.dev.file.ledger.sources.some((x) => x.key === 'hoya:prices.example'),
      ]).toEqual([
        'hoya:prices.example',
        ['名稱：例子', '驗證：金鑰', '能做的事：價格、K 線'],
        '缺少價格',
        1,
        true,
      ])
    })

    it('單位的表單 → 指到市場、代號打完時向設定問候選放進草稿，換了代號重問，按一個填好代號與名稱；還沒有代號時不問', async () => {
      const asked: string[] = []
      const candidates = async (
        _ledger: unknown,
        _secrets: unknown,
        market: string,
        query: string,
      ): Promise<Candidate[]> => {
        asked.push(`${market}:${query}`)
        return [{ market, name: `${query} 公司`, symbol: query }]
      }
      const base = await play(
        start(LEDGER, config({ candidates })),
        [{ to: 'units', type: 'go' }, 'nav'],
        [{ kind: 'unit', type: 'new' }, 'main'],
      )
      const market = await inOpen(base, { market: 'us', type: 'kind', value: 'market' })
      const typed = await inOpen(market, { field: 'symbol', type: 'set', value: 'APP' })
      const again = await inOpen(typed, { field: 'symbol', type: 'set', value: 'AAPL' })
      const picked = await inOpen(again, { name: 'AAPL 公司', symbol: 'AAPL', type: 'pick' })
      expect([
        asked,
        at(market.stack.at(-1), 'draft', 'found'),
        at(typed.stack.at(-1), 'draft', 'found'),
        at(again.stack.at(-1), 'draft', 'found'),
        list(at(piece(screenOf(again).open, 'found'), 'rows')).map((r) => at(r, 'name')),
        [
          at(picked.stack.at(-1), 'draft', 'body', 'symbol'),
          at(picked.stack.at(-1), 'draft', 'body', 'name'),
        ],
      ]).toEqual([
        ['us:APP', 'us:AAPL'],
        [],
        [{ market: 'us', name: 'APP 公司', symbol: 'APP' }],
        [{ market: 'us', name: 'AAPL 公司', symbol: 'AAPL' }],
        ['AAPL'],
        ['AAPL', 'AAPL 公司'],
      ])
    })

    it('儲存的地方 → 一列寫現在放在 GitHub，按了打開表單；自訂的要讀到能讀寫與留備份的規格才存得了，換回 GitHub 那一列也換', async () => {
      const discover = async (url: string | null): Promise<unknown> =>
        url === 'https://files.example/.well-known/hoya'
          ? { capabilities: callsOf('keep', 'list', 'read', 'write'), hoya: 1, name: '檔案' }
          : { capabilities: callsOf('price'), hoya: 1 }
      const stores = [{ auth: 'oauth2' as const, key: 'github', name: 'GitHub', note: '' }]
      const st = await play(start(LEDGER, config({ discover, stores })), [
        { to: 'sync', type: 'go' },
        'nav',
      ])
      const where = at(piece(screenOf(st).main, 'where'), 'rows', 0)
      const opened = await play(st, [eventOf(at(where, 'on', 'press')), 'main'])
      const custom = await inOpen(
        opened,
        { field: 'key', type: 'set', value: 'hoya:' },
        { field: 'url', type: 'set', value: 'https://files.example' },
      )
      const ok = await inOpen(custom, { type: 'discover' }, { type: 'save' })
      const back = await play(ok, [
        eventOf(at(piece(screenOf(ok).main, 'where'), 'rows', 0, 'on', 'press')),
        'main',
      ])
      const github = await inOpen(
        back,
        { field: 'key', type: 'set', value: 'github' },
        { type: 'save' },
      )
      const wrong = await inOpen(
        custom,
        { field: 'url', type: 'set', value: 'https://prices.example' },
        { type: 'discover' },
      )
      expect([
        at(where, 'value'),
        at(opened.stack.at(-1), 'form'),
        (await inOpen(custom, { type: 'save' })).stack.length,
        at(piece(screenOf(ok).main, 'where'), 'rows', 0, 'value'),
        at(piece(screenOf(github).main, 'where'), 'rows', 0, 'value'),
        at(piece(screenOf(wrong).open, 'specProblem'), 'lines', 0),
      ]).toEqual([
        'GitHub',
        'storage',
        1,
        '自訂・files.example',
        'GitHub',
        '缺少讀檔案、寫檔案、留一份備份、列出備份',
      ])
    })

    it('驗證 → 自訂讀到規格之前沒有驗證，金鑰的一格；OAuth2 還沒登入是一張卡與下面一顆登入，登入了寫帳號與登出、權杖存在本裝置，登出之後不在，過期了是重新登入', async () => {
      const now = Date.parse(NOW)
      const login = async (): Promise<{ token: string; until: string; who: string }> => ({
        token: 't',
        until: new Date(now + 36e5).toISOString(),
        who: 'me@example.com',
      })
      const discover = async (url: string | null): Promise<unknown> => ({
        auth: { type: url?.includes('keys') ? 'key' : 'oauth2' },
        capabilities: callsOf('keep', 'list', 'read', 'write'),
        hoya: 1,
        name: '檔案',
      })
      const stores = [{ auth: 'oauth2' as const, key: 'github', name: 'GitHub', note: '' }]
      const st = await play(start(LEDGER, config({ discover, login, stores })), [
        { to: 'sync', type: 'go' },
        'nav',
      ])
      const opened = await play(st, [
        eventOf(at(piece(screenOf(st).main, 'where'), 'rows', 0, 'on', 'press')),
        'main',
      ])
      const keysOf = (s: AppState): string[] => (screenOf(s).open?.body ?? []).map((y) => y.key)
      const card = (s: AppState): unknown => at(piece(screenOf(s).open, 'login'), 'rows', 0)
      const signIn = (s: AppState): unknown => at(piece(screenOf(s).open, 'signIn'), 'actions', 0)
      const inside = await inOpen(
        opened,
        eventOf(at(signIn(opened), 'on', 'press')) ?? { type: 'login' },
      )
      const out = await inOpen(
        inside,
        eventOf(at(card(inside), 'act', 'on', 'press')) ?? { type: 'logout' },
      )
      const stale = {
        ...opened,
        secrets: {
          github: { token: 't', until: new Date(now - 1).toISOString(), who: 'me@example.com' },
        },
      }
      const custom = await inOpen(
        opened,
        { field: 'key', type: 'set', value: 'hoya:' },
        { field: 'url', type: 'set', value: 'https://keys.example' },
      )
      const read = await inOpen(custom, { type: 'discover' })
      expect([
        keysOf(custom).includes('login') || keysOf(custom).includes('secret'),
        keysOf(read).includes('secret'),
        [at(card(opened), 'name'), at(signIn(opened), 'name')],
        [
          at(card(inside), 'name'),
          at(card(inside), 'act', 'name'),
          keysOf(inside).includes('signIn'),
          Boolean(inside.secrets.github),
        ],
        [at(card(out), 'name'), 'github' in out.secrets],
        [at(card(stale), 'problem'), at(signIn(stale), 'name')],
      ]).toEqual([
        false,
        true,
        ['還沒登入', '登入'],
        ['me@example.com', '登出', false, true],
        ['還沒登入', false],
        ['重新登入之後才能繼續', '重新登入'],
      ])
    })

    it('面板 → 沒有存過時是種子的面板，改一張卡的大小存進狀態，加一張卡打開挑鏡頭的那一頁，選了加到那一個面板、收起', async () => {
      const sb = await play(S0, [{ to: 'boards', type: 'go' }, 'nav'])
      const first = boardOf(sb)?.cards[0]
      const resized = await play(
        sb,
        [{ type: 'editBoard' }, 'main'],
        [{ id: first?.key ?? '', size: 'w', type: 'card' }, 'main'],
      )
      const added = await play(sb, [{ board: 'stats', type: 'addCard' }, 'main'])
      const picked = await play(added, [{ lens: '@debts', type: 'pickLens' }, 'open'])
      expect([
        screenOf(sb).main?.pick?.options.map((o) => o.name),
        boardOf(resized)?.cards[0]?.size,
        Boolean(resized.dev.file.state.boards),
        screenOf(added).open?.key,
        picked.stack.length,
        boardOf(picked)?.cards.at(-1)?.name,
      ]).toEqual([['總覽', '資產', '報表', '預算', '島嶼上'], 'w', true, 'addCard', 0, '負債'])
    })

    it('按一張卡、放到島上再拿下來、怎麼算 → 打開檢視器，任務追蹤多一段釘選，拿下來之後島上沒有它，怎麼算打開推導圖', async () => {
      const sb = await play(S0, [{ to: 'boards', type: 'go' }, 'nav'])
      const first = boardOf(sb)?.cards[0]
      const id = String(at(first, 'on', 'press', 'id'))
      const ins = await play(sb, [eventOf(at(first, 'on', 'press')), 'main'])
      const pinned = await inOpen(ins, { board: 'island', lens: id, type: 'place', value: true })
      const unpinned = await inOpen(pinned, {
        board: 'island',
        lens: id,
        type: 'place',
        value: false,
      })
      const how = await inOpen(ins, { topic: id, type: 'how' })
      const island = boardOf(
        await play(
          unpinned,
          [{ type: 'close' }, 'open'],
          [{ id: 'island', type: 'board' }, 'main'],
        ),
      )
      const tracker = screenOf(await play(pinned, [{ open: true, type: 'tracker' }, 'hud'])).tracker
      expect([
        screenOf(ins).open?.key,
        (tracker?.body ?? []).some((x) => x.key === 'pinned'),
        island?.cards.some((c) => c.name === first?.name) ?? false,
        screenOf(how).open?.key,
        list(at(screenOf(how).open?.body[0], 'flow', 'nodes')).some(
          (n) => at(n, 'key') === 'where',
        ),
      ]).toEqual([`lens:${id}`, true, false, 'how', true])
    })

    it('任務追蹤裡釘選的卡按怎麼算 → 打開那個鏡頭的推導圖', async () => {
      const sb = await play(S0, [{ to: 'boards', type: 'go' }, 'nav'])
      const id = String(at(boardOf(sb)?.cards[0], 'on', 'press', 'id'))
      const how = await play(S0, [{ topic: id, type: 'how' }, 'tracker'])
      expect([screenOf(how).open?.key, how.stack.at(-1)]).toEqual([
        'how',
        { kind: 'how', topic: id },
      ])
    })

    it('釘到島上 → 只用四欄寬的大小，放到島上的卡取它的視角在這裡能用的，編輯時大小也只列那幾種', async () => {
      const sb = await play(S0, [{ to: 'boards', type: 'go' }, 'nav'])
      const id = String(at(boardOf(sb)?.cards[0], 'on', 'press', 'id'))
      const pinned = await play(
        sb,
        [{ id, type: 'lens' }, 'main'],
        [{ board: 'island', lens: id, type: 'place', value: true }, 'open'],
      )
      const ed = await play(
        pinned,
        [{ type: 'close' }, 'open'],
        [{ id: 'island', type: 'board' }, 'main'],
        [{ type: 'editBoard' }, 'main'],
      )
      const pins = at(
        screenOf(await play(pinned, [{ open: true, type: 'tracker' }, 'hud'])).tracker?.body.find(
          (x) => x.key === 'pinned',
        ),
        'board',
      )
      expect([
        Array.isArray(pins) ? at(pins.at(-1), 'size') : null,
        boardOf(ed)
          ?.cards.at(-1)
          ?.edit?.sizes.map((x) => x.key),
        PINNED_SIZES,
      ]).toEqual(['w', ['w'], ['w', 'm', 'l']])
    })

    it('鏡頭的檢視器換成表、按欄名與一列 → 排序與選取記在那一頁，表照它畫', async () => {
      const viewer = await play(
        S0,
        [{ to: 'lenses', type: 'go' }, 'nav'],
        [{ id: '@flowMonthly', type: 'lens' }, 'main'],
        [{ type: 'view', value: 'table' }, 'open'],
      )
      const tableOf = (s: AppState): unknown =>
        at(
          screenOf(s).open?.body.find((x) => x.ui === 'table'),
          'table',
        )
      const row = at(tableOf(viewer), 'rows', 0)
      const sorted = await play(
        viewer,
        [{ card: 'lens', column: 1, type: 'sort' }, 'open'],
        [eventOf(at(row, 'on', 'press')), 'open'],
      )
      expect([
        at(tableOf(viewer), 'sort'),
        [at(tableOf(sorted), 'sort'), at(tableOf(sorted), 'dir')],
        list(at(tableOf(sorted), 'rows')).filter((r) => at(r, 'selected')).length,
        sorted.stack.length,
      ]).toEqual([undefined, [1, 'descending'], 1, viewer.stack.length])
    })

    it('分類帳 → 按期間開挑選，選上個月收起、記在那一頁，下一段回到這個月', async () => {
      const lg = await play(
        S0,
        [{ to: 'nodes', type: 'go' }, 'nav'],
        [{ id: 'bankA', type: 'node' }, 'main'],
      )
      const opened = await play(lg, [{ card: 'ledger', type: 'open', what: 'span' }, 'open'])
      const last = { since: '2026-11-01', until: '2026-11-30' }
      const picked = await play(opened, [{ type: 'span', value: last }, 'open'])
      const next = await play(picked, [
        { card: 'ledger', type: 'span', value: { since: '2026-12-01', until: '2026-12-31' } },
        'open',
      ])
      const nameOf = (s: AppState): unknown =>
        at(
          screenOf(s).open?.body.find((x) => x.key === 'span'),
          'name',
        )
      expect([
        screenOf(opened).open?.pop?.key,
        screenOf(picked).open?.pop,
        nameOf(lg),
        nameOf(picked),
        nameOf(next),
      ]).toEqual(['span', undefined, '2026 年 12 月', '2026 年 11 月', '2026 年 12 月'])
    })

    it('報表的卡 → 預設看今年，上一段是去年，按年度開期間的挑選選去年收起，選自訂多一排起訖，選起那一天填進起、月曆收起', async () => {
      const rep = await play(
        start(LEDGER, config({ firstRun: true })),
        [{ to: 'boards', type: 'go' }, 'nav'],
        [{ id: 'reports', type: 'board' }, 'main'],
      )
      const periodOf = (s: AppState): unknown =>
        (boardOf(s)?.cards[0]?.body ?? []).find((x) => x.ui === 'period')
      const sw = periodOf(rep)
      const popOf = (s: AppState): PageView['pop'] => screenOf(s).main?.pop
      const spanOpen = await play(rep, [eventOf(at(sw, 'on', 'open')), 'main'])
      const option = (k: string): unknown => {
        const options = at(popOf(spanOpen)?.body[0], 'picker', 'options')
        return Array.isArray(options) ? options.find((o) => at(o, 'key') === k) : undefined
      }
      const yearPick = await play(spanOpen, [
        eventOf(at(option('lastYear'), 'on', 'press')),
        'main',
      ])
      const customPick = await play(spanOpen, [
        eventOf(at(option('custom'), 'on', 'press')),
        'main',
      ])
      const edgePick = await play(customPick, [
        eventOf(at(popOf(customPick)?.body[0], 'picker', 'custom', 'since', 'on', 'press')),
        'main',
      ])
      const pick = eventOf(at(popOf(edgePick)?.body[1], 'calendar', 'on', 'pick'))
      const dayPick = await play(edgePick, [
        pick?.type === 'day' ? { ...pick, value: '2026-03-01' } : undefined,
        'main',
      ])
      expect([
        at(sw, 'name'),
        at(periodOf(await play(rep, [eventOf(at(sw, 'on', 'prev')), 'main'])), 'name'),
        Boolean(popOf(spanOpen)),
        at(periodOf(yearPick), 'name'),
        popOf(yearPick) ?? null,
        Boolean(at(popOf(customPick)?.body[0], 'picker', 'custom')),
        at(periodOf(dayPick), 'name'),
        popOf(dayPick)?.body.length,
      ]).toEqual(['2026 年', '2025 年', true, '2025 年', null, true, '2026/03/01 - 12/31', 1])
    })

    it('紀錄的月份按了開月曆，選 11/15 → 換成月曆、跳到那一個月的那一天，月曆收起', async () => {
      const en = await play(S0, [{ to: 'entries', type: 'go' }, 'nav'])
      const ms = screenOf(en).main?.body.find((x) => x.ui === 'period')
      const mo = await play(en, [eventOf(at(ms, 'on', 'open')), 'main'])
      const pick = eventOf(at(screenOf(mo).main?.pop?.body[0], 'calendar', 'on', 'pick'))
      const jumped = await play(mo, [
        pick?.type === 'day' ? { ...pick, value: '2026-11-15' } : undefined,
        'main',
      ])
      const page = jumped.pages.entries
      expect([
        screenOf(mo).main?.pop?.key,
        page?.view,
        page?.month,
        page?.day,
        screenOf(jumped).main?.pop ?? null,
      ]).toEqual(['month', 'calendar', '2026-11', '2026-11-15', null])
    })

    it('按美元 → 打開它的 K 線中心，向資料源問到的週 K 畫成 K 線，標題列的修改打開有刪除的單位的表單', async () => {
      const asked: string[] = []
      const su = await answered(
        await play(
          start(LEDGER, config({ bars: barsFrom(asked) })),
          [{ to: 'units', type: 'go' }, 'nav'],
          [{ code: 'USD', type: 'unit' }, 'main'],
        ),
      )
      const vu = screenOf(su)
      const sf = await play(su, [
        eventOf(vu.open?.actions.find((a) => a.key === 'form')?.on.press),
        'open',
      ])
      const top = sf.stack.at(-1)
      expect([
        vu.open?.key,
        vu.open?.body.map((x) => x.ui),
        at(top, 'form'),
        at(top, 'draft', 'existing'),
        (screenOf(sf).open?.actions ?? []).some((a) => a.kind === 'danger'),
        asked,
      ]).toEqual([
        'unit:USD',
        ['total', 'plot', 'heading', 'plot'],
        'unit',
        true,
        true,
        ['USD 2025-09-01~2026-12-07'],
      ])
    })

    it('導覽換到百科 → 打開一本書，不換頁；翻頁換成那一頁，目錄打開又收起，關掉回到原來的那一頁，下次由翻到的主題翻開', async () => {
      const s1 = await play(S0, [{ to: 'handbook', type: 'go' }, 'nav'])
      const s2 = await play(s1, [{ page: 1, topic: 'recordCases.lend', type: 'handbook' }, 'open'])
      const s3 = await play(s2, [{ type: 'open', what: 'toc' }, 'open'])
      const s4 = await play(s3, [
        { page: 0, topic: 'recordCases.advance', type: 'handbook' },
        'open',
      ])
      const s5 = await play(s4, [{ type: 'close' }, 'open'])
      const s6 = await play(s5, [{ to: 'handbook', type: 'go' }, 'nav'])
      expect([
        s1.route,
        s1.stack.length,
        screenOf(s1).open?.book?.at,
        screenOf(s2).open?.name,
        s2.stack.length,
        screenOf(s3).open?.book?.index,
        [screenOf(s4).open?.name, screenOf(s4).open?.book?.index],
        s5.stack.length,
        screenOf(s6).open?.name,
      ]).toEqual([S0.route, 1, 1, '借錢與還錢', 1, true, ['代墊', false], 0, '代墊'])
    })

    it('搜尋打借錢、按那一個主題 → 收起搜尋，翻開百科的那一個主題', async () => {
      const s1 = await play(
        S0,
        [{ type: 'open', what: 'search' }, 'hud'],
        [{ type: 'query', value: '借錢' }, 'open'],
      )
      const found = piece(screenOf(s1).open, 'handbook')
      const row = found?.ui === 'group' ? found.rows?.[0] : undefined
      const s2 = await play(s1, [row?.on?.press, 'open'])
      expect([
        row?.key,
        s2.stack.map((x) => ('kind' in x ? x.kind : x.form)),
        screenOf(s2).open?.name,
      ]).toEqual(['recordCases.lend', ['handbook'], '借錢與還錢'])
    })

    it('任務追蹤按到期的一期 → 沒有參數時照入帳算好交易，打開記帳單', async () => {
      const opened = await play(S0, [eventOf(V0.top.tracker.on.press), 'hud'])
      const due = at(
        screenOf(opened).tracker?.body.find((x) => x.key === 'due'),
        'rows',
        0,
        'on',
        'press',
      )
      const s9 = await play(opened, [eventOf(due), 'tracker'])
      expect([screenOf(s9).open?.key, at(s9.stack[0], 'draft', 'day')]).toEqual([
        'sheet',
        at(due, 'day'),
      ])
    })

    it('任務追蹤展開時再按右上角的開關 → 那一塊不畫，開關回到沒有選取', async () => {
      const opened = await play(S0, [eventOf(V0.top.tracker.on.press), 'hud'])
      const shut = screenOf(opened).top.tracker.on.press
      const s10 = await play(opened, [eventOf(shut), 'hud'])
      expect([shut, screenOf(s10).tracker, screenOf(s10).top.tracker.pressed]).toEqual([
        { open: false, type: 'tracker' },
        null,
        false,
      ])
    })

    it('頂列的搜尋打午餐、按一筆 → 交易照那一天分段，按一筆收起搜尋、打開那一筆的收據', async () => {
      const s12 = await play(S0, [eventOf(V0.top.search.on.press), 'hud'])
      const typed = await play(s12, [{ type: 'query', value: '午餐' }, 'open'])
      const body = screenOf(typed).open?.body ?? []
      const day = body.find((x) => x.ui === 'group' && x.heading && Array.isArray(x.cards))
      const opened = await play(typed, [eventOf(at(day, 'cards', 0, 'on', 'press')), 'open'])
      expect([
        V0.top.search.shortcut,
        screenOf(s12).open?.key,
        body.some((x) => x.ui === 'group' && x.heading && /^\d{2}\/\d{2}|^\d{4}/.test(x.name)),
        [opened.stack.length, at(opened.stack[0], 'kind')],
      ]).toEqual(['Mod+K', 'search', true, [1, 'entry']])
    })

    it('搜尋沒有打字、按紀錄 → 跳到哪一頁與動作，按紀錄收起搜尋、換到紀錄', async () => {
      const s12 = await play(S0, [eventOf(V0.top.search.on.press), 'hud'])
      const places = list(at(piece(screenOf(s12).open, 'places'), 'rows'))
      const entries = places.find((r) => at(r, 'key') === 'entries')
      const goEntries = await play(s12, [eventOf(at(entries, 'on', 'press')), 'open'])
      expect([
        screenOf(s12).open?.body.map((x) => x.key),
        goEntries.route,
        goEntries.stack.length,
      ]).toEqual([['search', 'places', 'doings'], 'entries', 0])
    })
  })

  describe('run', () => {
    it('市場那一頁按關閉 → 回到島嶼，畫面上的 K 棒不留', async () => {
      const opened = await play(S0, [{ to: 'market', type: 'go' }, 'nav'])
      const closed = await play(opened, [{ type: 'close' }, 'main'])
      expect([opened.route, closed.route, closed.bars]).toEqual(['market', 'island', undefined])
    })

    it('打開市場那一頁 → 先換好頁，K 線那一段是讀取中，畫面上的 K 棒是選的單位的週 K、還在問；換一根多長與單位 → 換成那一個、還在問；別的事件 → 留著同一個；回到島嶼 → 不留', async () => {
      const asked: string[] = []
      const s1 = await play(start(LEDGER, config({ bars: barsFrom(asked) })), [
        { to: 'market', type: 'go' },
        'nav',
      ])
      const kline = (s: AppState): unknown => at(piece(screenOf(s).main, 'kline'), 'name')
      const s2 = await play(s1, [{ field: 'grain', type: 'set', value: 'day' }, 'main'])
      const s3 = await play(s2, [{ code: 'ACME', type: 'unit' }, 'main'])
      const s4 = await play(s3, [{ type: 'mask', value: true }, 'hud'])
      const s5 = await play(s4, [{ to: 'island', type: 'go' }, 'nav'])
      expect([
        [s1.route, kline(s1)],
        [s1.bars, s2.bars, s3.bars],
        s4.bars === s3.bars,
        s5.bars,
        asked,
      ]).toEqual([
        ['market', 'K 線讀取中'],
        [
          { code: 'USD', grain: 'week' },
          { code: 'USD', grain: 'day' },
          { code: 'ACME', grain: 'day' },
        ],
        true,
        undefined,
        [],
      ])
    })

    it('市場那一頁問到 K 棒之後 → 畫成 K 線；同一個單位與長度的別的事件 → 不再問', async () => {
      const asked: string[] = []
      const s1 = await answered(
        await play(start(LEDGER, config({ bars: barsFrom(asked) })), [
          { to: 'market', type: 'go' },
          'nav',
        ]),
      )
      const s2 = await answered(await play(s1, [{ type: 'mask', value: true }, 'hud']))
      expect([piece(screenOf(s1).main, 'kline')?.ui, s2.bars === s1.bars, asked]).toEqual([
        'plot',
        true,
        ['USD 2025-09-01~2026-12-07'],
      ])
    })

    it('沒有網路與資料源答不出來 → K 線那一段是空的狀態，寫原因；最上面的價格照記下來的', async () => {
      const offline: AppConfig['bars'] = async () => ({ bars: [], why: 'offline' })
      const went = async (bars: AppConfig['bars']): Promise<AppState> =>
        answered(
          await play(start(LEDGER, config(bars ? { bars } : {})), [
            { to: 'market', type: 'go' },
            'nav',
          ]),
        )
      const reasons = await Promise.all(
        [offline, undefined].map(async (bars) => {
          const main = screenOf(await went(bars)).main
          return [
            at(piece(main, 'kline'), 'ui'),
            at(piece(main, 'kline'), 'note'),
            piece(main, 'price')?.ui,
          ]
        }),
      )
      expect(reasons).toEqual([
        ['empty', '沒有網路，連上網路之後再打開這一頁', 'total'],
        ['empty', '接上的資料源沒有回答這個單位的 K 棒', 'total'],
      ])
    })

    it('問要不要備份時按以後再說 → 收起，記下按否的那一刻；按現在備份 → 收起，存一份備份', async () => {
      const asking = remind(S0)
      const later = await inOpen(asking, { type: 'close' })
      const now = await inOpen(asking, { type: 'backup' })
      expect([
        later.stack,
        later.declined,
        now.stack,
        now.store.log.length - asking.store.log.length,
        screenOf(now).toast?.name,
      ]).toEqual([[], NOW, [], 1, '備份了一份'])
    })

    it('記帳單選餐飲打 120＝儲存 → 寫進本裝置的帳本，收起記帳單，頂列寫有還沒上傳的修改', async () => {
      const s2 = await lunch()
      expect([
        s2.dev.file.ledger.entries.length - LEDGER.entries.length,
        s2.stack.length,
        screenOf(s2).top.sync.name,
      ]).toEqual([1, 0, '有尚未同步的修改'])
    })

    it('按一筆交易 → 打開收據，按分錄的一列與規則疊上那一頁', async () => {
      const slip = await play(S0, [{ id: 'e18', type: 'entry' }, 'main'])
      const part = screenOf(slip).open?.body[0]
      const node = await play(slip, [eventOf(at(part, 'table', 'rows', 0, 'on', 'press')), 'open'])
      const rule = await play(slip, [eventOf(at(part, 'rows', 0, 'on', 'press')), 'open'])
      expect([slip, node, rule].map((s) => screenOf(s).open?.key)).toEqual([
        'entry',
        'ledger:tax',
        'rule:loan',
      ])
    })

    it('收據按修改、儲存 → 回到收據，寫的是改好的；按複製 → 換成記帳單，存了多一筆', async () => {
      const slip = await play(S0, [{ id: 'e18', type: 'entry' }, 'main'])
      const edited = await play(
        slip,
        [{ id: 'e18', type: 'form' }, 'open'],
        [{ type: 'note', value: '改好的備註' }, 'open'],
        [{ type: 'save' }, 'open'],
      )
      const copied = await play(slip, [{ type: 'copy' }, 'open'])
      const saved = await play(copied, [{ type: 'save' }, 'open'])
      const countOf = (s: AppState): number => s.dev.file.ledger.entries.length
      expect([
        [edited.stack.length, at(screenOf(edited).open?.body[0], 'note')],
        copied.stack.map((o) => at(o, 'form')),
        [saved.stack.length, countOf(saved) - countOf(slip)],
      ]).toEqual([[1, '改好的備註'], ['sheet'], [0, 1]])
    })

    it('收據按刪除，或進記帳單再刪除 → 先問，連按兩下也停在確認；取消時留在原本的地方，確認之後那一筆不見，打開的都收起，提示刪除了一筆', async () => {
      const slip = await play(S0, [{ id: 'e5', type: 'entry' }, 'main'])
      const form = await play(slip, [{ id: 'e5', type: 'form' }, 'open'])
      const has = (s: AppState): boolean => s.dev.file.ledger.entries.some((e) => e.id === 'e5')
      const seenAt = (s: AppState): unknown[] => [
        s.stack.length,
        has(s),
        screenOf(s).open?.key,
        screenOf(s).toast?.name,
      ]
      const steps = [slip, form].map(async (from) => {
        const asked = await play(from, [{ type: 'delete' }, 'open'])
        const kept = await play(asked, [{ type: 'close' }, 'open'])
        const twice = await play(asked, [{ type: 'delete' }, 'open'])
        return [asked, twice, kept, await confirmed(asked)].map(seenAt)
      })
      expect(await Promise.all(steps)).toEqual([
        [
          [2, true, 'drop', undefined],
          [2, true, 'drop', undefined],
          [1, true, 'entry', undefined],
          [0, false, undefined, '刪除了一筆交易'],
        ],
        [
          [3, true, 'drop', undefined],
          [3, true, 'drop', undefined],
          [2, true, 'sheet', undefined],
          [0, false, undefined, '刪除了一筆交易'],
        ],
      ])
    })

    it('規則、鏡頭、科目、單位與資料源的表單按刪除 → 先問是哪一個，確認才刪、下面那一頁也收起；還有交易用到的科目 → 不問，原因寫在表單上', async () => {
      const ledger: Ledger = {
        ...LEDGER,
        lenses: [{ id: 'mine', in: 'TWD', name: '我的鏡頭', take: 'entries()' }],
        nodes: [...LEDGER.nodes, { id: 'spare', name: '沒用到的', up: 'expense' }],
        sources: [{ key: 'yahoo', on: true, rank: 1 }],
        units: [...LEDGER.units, { code: 'PT', decimals: 0, name: '點數' }],
      }
      const from = start(ledger, config())
      const cases: Array<['lenses' | 'nodes' | 'rules' | 'sources' | 'units', AppEvent[]]> = [
        [
          'rules',
          [
            { id: 'loan', type: 'rule' },
            { id: 'loan', type: 'form' },
          ],
        ],
        [
          'lenses',
          [
            { id: 'mine', type: 'lens' },
            { id: 'mine', type: 'form' },
          ],
        ],
        [
          'nodes',
          [
            { id: 'spare', type: 'node' },
            { id: 'spare', type: 'form' },
          ],
        ],
        [
          'units',
          [
            { code: 'PT', type: 'unit' },
            { code: 'PT', type: 'form' },
          ],
        ],
        ['sources', [{ key: 'yahoo', type: 'source' }]],
      ]
      const openForm = async ([first, ...rest]: AppEvent[]): Promise<AppState> =>
        inOpen(await play(from, [first, 'main']), ...rest, { type: 'delete' })
      const rows = cases.map(async ([key, events]) => {
        const asked = await openForm(events)
        const gone = await confirmed(asked)
        const countOf = (s: AppState): number =>
          s.dev.file.ledger[key].length - from.dev.file.ledger[key].length
        return [
          screenOf(asked).open?.name,
          at(piece(screenOf(asked).open, 'what'), 'text'),
          [countOf(asked), countOf(gone)],
          screenOf(gone).toast?.name,
          gone.stack.length,
        ]
      })
      const used = await openForm([
        { id: 'food', type: 'node' },
        { id: 'food', type: 'form' },
      ])
      expect(await Promise.all(rows)).toEqual([
        ['刪除規則', '「信貸」刪了就找不回來', [0, -1], '刪除了規則', 0],
        ['刪除鏡頭', '「我的鏡頭」刪了就找不回來', [0, -1], '刪除了鏡頭', 0],
        ['刪除科目', '「沒用到的」刪了就找不回來', [0, -1], '刪除了科目', 0],
        ['刪除單位', '「點數」刪了就找不回來', [0, -1], '刪除了單位', 0],
        ['刪除資料源', '「yahoo」刪了就找不回來', [0, -1], '刪除了資料源', 0],
      ])
      expect(at(used.stack.at(-1), 'form')).toBe('node')
      expect(list(at(used.stack.at(-1), 'draft', 'problems')).length).toBeGreaterThan(0)
    })

    it('面板按刪除 → 先問，取消時留著，確認之後少那一個，確認開著時換了選的面板也刪確認上寫的那一個，那一個已經不在時不刪別的，連按也只刪一個；島嶼上的釘選不問也不刪', async () => {
      const boards = await play(S0, [{ to: 'boards', type: 'go' }, 'nav'])
      const idsOf = (s: AppState): string[] =>
        (screenOf(s).main?.pick?.options ?? []).map((o) => String(o.key))
      const [first = ''] = idsOf(boards)
      const asked = await play(boards, [{ type: 'dropBoard' }, 'main'])
      const kept = await play(asked, [{ type: 'close' }, 'open'])
      const gone = await confirmed(asked)
      const turned = await confirmed({
        ...asked,
        pages: { ...asked.pages, boards: { board: idsOf(boards)[1] } },
      })
      const missing = await confirmed({ ...gone, stack: asked.stack })
      const thrice = await inOpen(gone, { type: 'dropBoard' }, { type: 'dropBoard' })
      const pinned = await play(
        boards,
        [{ id: PINNED_BOARD, type: 'board' }, 'main'],
        [{ type: 'dropBoard' }, 'main'],
      )
      expect([
        [screenOf(asked).open?.name, asked.stack.length, idsOf(asked).includes(first)],
        [kept.stack.length, idsOf(kept).includes(first)],
        [gone.stack.length, idsOf(gone).includes(first), idsOf(boards).length - idsOf(gone).length],
        [pinned.stack.length, idsOf(pinned).length === idsOf(boards).length],
        [turned, missing, thrice].map((s) => [s.stack.length, idsOf(s)]),
      ]).toEqual([
        ['刪除這個面板', 1, true],
        [0, true],
        [0, false, 1],
        [0, true],
        [turned, missing, thrice].map(() => [0, idsOf(boards).filter((id) => id !== first)]),
      ])
    })

    it('確認開著時 AI 代理先刪了那一筆 → 確認收起；代理讓那個科目有交易用到 → 按刪除回到表單，原因寫在上面', async () => {
      const slip = await play(
        S0,
        [{ id: 'e5', type: 'entry' }, 'main'],
        [{ type: 'delete' }, 'open'],
      )
      const gone = await play(slip, [
        { action: { id: 'e5', kind: 'entry', write: 'remove' }, type: 'write' },
        'agent',
      ])
      const spare = { id: 'spare', name: '沒用到的', up: 'expense' }
      const asked = await play(
        start({ ...LEDGER, nodes: [...LEDGER.nodes, spare] }, config()),
        [{ id: 'spare', type: 'node' }, 'main'],
        [{ id: 'spare', type: 'form' }, 'open'],
        [{ type: 'delete' }, 'open'],
      )
      const body = {
        at: '2026-12-07T01:00:00.000Z',
        id: 'agent-1',
        lines: [{ amount: 100, from: 'bankA', to: 'spare', unit: 'TWD' }],
        note: '',
      }
      const used = await play(asked, [
        { action: { body, kind: 'entry', write: 'add' }, type: 'write' },
        'agent',
      ])
      const back = await confirmed(used)
      expect([
        gone.stack.length,
        [screenOf(used).open?.key, at(back.stack.at(-1), 'form')],
        back.dev.file.ledger.nodes.some((n) => n.id === 'spare'),
      ]).toEqual([0, ['drop', 'node'], true])
      expect(list(at(back.stack.at(-1), 'draft', 'problems')).length).toBeGreaterThan(0)
    })

    it('存了一筆交易、再按關閉 → 畫面下方出現一下新增了一筆交易，按了收起', async () => {
      const s2 = await lunch()
      expect([
        screenOf(s2).toast?.name,
        screenOf(event(s2, { type: 'toast' }, 'hud')).toast,
      ]).toEqual(['新增了一筆交易', null])
    })

    it('存了午餐讓預算變成注意 → 提示新增了一筆，打開需要留意的；只有一列時按了換成那個鏡頭，有幾列時疊上去，關掉回到需要留意的', async () => {
      const press = async (s: AppState): Promise<AppState> =>
        play(s, [
          eventOf(at(list(at(screenOf(s).open?.body[0], 'rows'))[0], 'on', 'press')),
          'open',
        ])
      const one = await lunch(budgeted())
      const two = await lunch(budgeted({}, { aim: 750, id: 'loose', name: '寬一點的預算' }))
      const [row] = list(at(screenOf(one).open?.body[0], 'rows'))
      const closed = await play(await press(one), [{ type: 'close' }, 'open'])
      const back = await play(await press(two), [{ type: 'close' }, 'open'])
      expect([
        [screenOf(one).open?.key, at(row, 'name'), at(row, 'note'), screenOf(one).toast?.name],
        screenOf(await press(one)).open?.key,
        [closed.stack.length, back.stack.map((o) => at(o, 'kind'))],
      ]).toEqual([
        ['worse', '餐飲的預算', '注意・89%', '新增了一筆交易'],
        'lens:budget',
        [0, ['worse']],
      ])
    })

    it('由需要留意的打開一個鏡頭刪掉它 → 那一列不見，其餘的留著；都刪掉時那一頁也收起', async () => {
      const drop = async (s: AppState, id: string): Promise<AppState> =>
        confirmed(
          await play(
            s,
            [{ id, type: 'lens' }, 'open'],
            [{ id, type: 'form' }, 'open'],
            [{ type: 'delete' }, 'open'],
          ),
        )
      const s = await lunch(budgeted({}, { aim: 750, id: 'loose', name: '寬一點的預算' }))
      const one = await drop(s, 'budget')
      const none = await drop(one, 'loose')
      expect([
        list(at(screenOf(one).open?.body[0], 'rows')).map((row) => at(row, 'name')),
        none.stack.length,
      ]).toEqual([['寬一點的預算'], 0])
    })

    it('存之前就超過、鏡頭的判定算不出來、判定用到合計而沒有超過 → 交易存了，不打開', async () => {
      const cases: Array<Partial<Lens>> = [
        { aim: 400 },
        { by: ['entry'], test: [['day > 5', 'critical']] },
        { by: ['entry'], test: [['sum(amount) > aim', 'critical']] },
      ]
      const saved = await Promise.all(cases.map((more) => lunch(budgeted(more))))
      expect(
        saved.map((s) => [
          s.stack.length,
          s.dev.file.ledger.entries.length - LEDGER.entries.length,
          screenOf(s).toast?.name,
        ]),
      ).toEqual(cases.map(() => [0, 1, '新增了一筆交易']))
    })

    it('從收據進記帳單改成更多的餐飲 → 疊在收據上面，關掉回到收據；收據按刪除 → 不打開', async () => {
      const slip = await play(budgeted(), [{ id: 'e30', type: 'entry' }, 'main'])
      const s = await play(
        slip,
        [{ id: 'e30', type: 'form' }, 'open'],
        [{ field: 'amount', type: 'edit' }, 'open'],
        ...keys('900'),
        [EQUALS, 'open'],
        [{ type: 'save' }, 'open'],
      )
      const closed = await play(s, [{ type: 'close' }, 'open'])
      const removed = await confirmed(await play(slip, [{ type: 'delete' }, 'open']))
      expect([
        s.stack.map((o) => at(o, 'kind')),
        screenOf(closed).open?.key,
        removed.stack.length,
      ]).toEqual([['entry', 'worse'], 'entry', 0])
    })

    it('每月的電費按入帳、度數打 300＝、按入帳 → 換成記帳單，數字照參數算出 1050', async () => {
      const power: Rule = {
        id: 'power',
        name: '電費',
        phases: [
          {
            lines: [{ amount: 'kwh * 3.5', from: 'cardX', to: 'food', unit: 'TWD' }],
            rrule: 'FREQ=MONTHLY;BYMONTHDAY=15',
            since: '2026-11-01',
            vars: ['kwh'],
          },
        ],
      }
      const s0 = start({ ...LEDGER, rules: [...LEDGER.rules, power] }, config())
      const filled = await play(
        s0,
        [{ day: '2026-11-15', rule: 'power', type: 'realize' }, 'tracker'],
        [{ type: 'open', what: 'kwh' }, 'open'],
        ...keys('300'),
        [EQUALS, 'open'],
      )
      const go = eventOf(at(screenOf(filled).open, 'actions', 0, 'on', 'press'))
      const done = await play(filled, [go, 'open'])
      expect([
        at(done.stack.at(-1), 'form'),
        at(done.stack.at(-1), 'draft', 'entry', 'lines', 0, 'amount'),
      ]).toEqual(['sheet', 1050])
    })

    it('記一筆之後在同步與備份那一頁按現在同步 → 上傳到儲存空間，之後兩邊相同', async () => {
      const { s3, space } = await synced()
      expect([s3.sync.route, screenOf(s3).top.sync.name, Boolean(space.peek())]).toEqual([
        'upload',
        '已經同步',
        true,
      ])
    })

    it('換了儲存的地方 → 同步的狀態回到還沒同步過；存的是同一個地方 → 同步的狀態不變', async () => {
      const stores = [{ auth: 'oauth2' as const, key: 'github', name: 'GitHub', note: '' }]
      const st = await play(
        start(LEDGER, config({ stores })),
        [{ to: 'sync', type: 'go' }, 'nav'],
        [{ type: 'open', what: 'target' }, 'main'],
      )
      const picked = await inOpen(
        st,
        { field: 'key', type: 'set', value: 'github' },
        { field: 'url', type: 'set', value: 'me/data' },
        { type: 'save' },
      )
      const again = await play({ ...picked, sync: { route: 'upload' } }, [
        { type: 'open', what: 'target' },
        'main',
      ])
      const same = await inOpen(again, { type: 'save' })
      expect([st.sync, picked.target, picked.sync, same.target, same.sync]).toEqual([
        { route: 'same' },
        { key: 'github', url: 'me/data' },
        {},
        { key: 'github', url: 'me/data' },
        { route: 'upload' },
      ])
    })

    it('選的地方的登入過期時按同步 → 先等登入的視窗，帶著上一次登入的人，登入了換上新的憑證、還沒同步；關掉登入的視窗 → 原來的狀態', async () => {
      const asked: unknown[] = []
      const fresh = { token: 'new', until: LATER, who: 'me@example.com' }
      const login: NonNullable<AppConfig['login']> = async (target, who) => {
        asked.push([target, who])
        return fresh
      }
      const s = driven(start(LEDGER, config({ login })), PAST)
      const next = await run(s, { type: 'sync' }, 'main')
      const closed = { ...s, cfg: config({ login: async () => undefined }) }
      expect([
        asked,
        next.secrets,
        next.sync === s.sync,
        (await run(closed, { type: 'login' }, 'main')).secrets === s.secrets,
      ]).toEqual([[[{ key: 'drive' }, 'me@example.com']], { drive: fresh }, true, true])
    })

    it('現在同步與現在備份 → 提示訊息寫上傳到儲存的地方了與備份了一份', async () => {
      const { s3, s4 } = await synced()
      expect([screenOf(s3).toast?.name, screenOf(s4).toast?.name]).toEqual([
        '上傳到儲存的地方了',
        '備份了一份',
      ])
    })

    it('現在備份 → 儲存空間多一份備份，那一頁列出它、寫是本裝置存的', async () => {
      const { s4 } = await synced()
      const backups = piece(screenOf(s4).main, 'backups')
      expect(seen([at(backups, 'count'), at(backups, 'cards', 0, 'note')])).toEqual([1, '本裝置'])
    })

    it('備份了幾份、按列尾的垃圾桶再確認 → 先開確認，那一份不見、剩下一份，出現提示訊息', async () => {
      const k0 = await play(
        S0,
        [{ to: 'sync', type: 'go' }, 'nav'],
        [{ type: 'backup' }, 'main'],
        [{ type: 'backup' }, 'main'],
      )
      const cards = (s: AppState): unknown[] => {
        const c = at(piece(screenOf(s).main, 'backups'), 'cards')
        return Array.isArray(c) ? c : []
      }
      const first = cards(k0)[0]
      const acts = at(first, 'act')
      const trash = Array.isArray(acts)
        ? acts.find((a) => at(a, 'on', 'press', 'type') === 'dropBackup')
        : undefined
      const k1 = await play(k0, [eventOf(at(trash, 'on', 'press')), 'main'])
      const confirm = screenOf(k1).open
      const k2 = await play(k1, [eventOf(confirm?.actions.at(-1)?.on.press), 'open'])
      expect([
        cards(k0).length,
        confirm?.key,
        cards(k2).length,
        cards(k2).some((c) => at(c, 'key') === at(first, 'key')),
        screenOf(k2).toast?.name ?? null,
      ]).toEqual([2, 'dropBackup', 1, false, '刪除了一份備份'])
    })

    it('第一次打開與清空記帳資料 → 開始使用一步一步換、最後一步按完成收起；清空要確認，刪除交易、規則與自己的鏡頭，科目留著，清空之前存一份備份', async () => {
      const g0 = start(LEDGER, config({ firstRun: true }))
      const g3 = await inOpen(g0, { step: 3, type: 'guide' })
      const done = await inOpen(
        g3,
        eventOf(at(screenOf(g3).open?.actions.at(-1), 'on', 'press')) ?? { type: 'close' },
      )
      const w0 = await play(
        start(LEDGER, config({ space: spaceOf({}, () => 0.5) })),
        [{ to: 'settings', type: 'go' }, 'hud'],
        [{ type: 'open', what: 'wipe' }, 'main'],
      )
      const wiped = await play(w0, [{ type: 'wipe' }, 'open'])
      expect([
        screenOf(g0).open?.name,
        screenOf(await inOpen(g0, { step: 1, type: 'guide' })).open?.name,
        done.stack.length,
        screenOf(w0).open?.key,
        wiped.dev.file.ledger.entries.length,
        wiped.dev.file.ledger.nodes.length > 0,
        wiped.store.log.length,
        screenOf(wiped).toast?.level,
      ]).toEqual(['開始使用・1 / 4', '開始使用・2 / 4', 0, 'wipe', 0, true, 1, 'warning'])
    })

    it('設定裡刪除所有資料 → 要確認；按全部刪除 → 刪掉本裝置存的每一樣，換成照語系的新帳、憑證與選的地方清空，先打開開始使用', async () => {
      let erased = 0
      const s0 = {
        ...start(
          LEDGER,
          config({
            erase: async () => {
              erased += 1
            },
          }),
        ),
        secrets: { github: 'pat' },
        target: { key: 'github', url: 'me/data' },
      }
      const e0 = await play(
        s0,
        [{ to: 'settings', type: 'go' }, 'hud'],
        [{ type: 'open', what: 'erase' }, 'main'],
      )
      const e1 = await play(e0, [{ type: 'erase' }, 'open'])
      expect([
        screenOf(e0).open?.key,
        erased,
        e1.dev.file.ledger.entries.length,
        e1.dev.file.ledger.nodes.map((n) => n.id),
        e1.secrets,
        e1.target,
        e1.route,
        screenOf(e1).open?.key,
      ]).toEqual([
        'erase',
        1,
        0,
        ['assets', 'liabilities', 'income', 'expense'],
        {},
        undefined,
        'island',
        'guide',
      ])
    })

    it('儲存空間交回帶語系字的錯誤 → 警告的提示訊息寫那一句，狀態不變', async () => {
      const fail = async (): Promise<never> => {
        throw new MessageError(message('file.stores.noSecret'))
      }
      const space = { ...spaceOf({}, () => 0.5), read: fail }
      const s0 = await play(start(LEDGER, config({ space })), [{ to: 'sync', type: 'go' }, 'nav'])
      const s1 = await play(s0, [{ type: 'sync' }, 'main'])
      expect([screenOf(s1).toast?.name, screenOf(s1).toast?.level, s1.dev, s1.sync]).toEqual([
        '還沒有這個儲存的地方的金鑰或登入',
        'warning',
        s0.dev,
        s0.sync,
      ])
    })

    it('儲存的地方的表單登入 → 交給設定的是整個地方，帶著填的一欄', async () => {
      const asked: StorageTarget[] = []
      const login = async (target: StorageTarget): Promise<undefined> => {
        asked.push(target)
        return undefined
      }
      const stores = [
        {
          auth: 'oauth2' as const,
          field: { hint: '', name: 'OAuth 用戶端 ID' },
          key: 'drive',
          name: '雲端硬碟',
          note: '',
        },
      ]
      const s0 = await play(
        start(LEDGER, config({ login, stores })),
        [{ to: 'sync', type: 'go' }, 'nav'],
        [{ type: 'open', what: 'target' }, 'main'],
      )
      await inOpen(
        s0,
        { field: 'key', type: 'set', value: 'drive' },
        { field: 'url', type: 'set', value: 'client.apps' },
        { type: 'login' },
      )
      expect(asked).toEqual([{ key: 'drive', url: 'client.apps' }])
    })

    it('轉移到其他裝置 → 同步與備份那一頁按轉移，打轉移碼、加密之後寫出內容，複製進剪貼簿、下載成檔；轉移碼太短 → 問題', async () => {
      const sealed: Array<[DeviceRecord, string]> = []
      const copied: string[] = []
      const saved: string[] = []
      const seal = async (record: DeviceRecord, code: string): Promise<SealResult> => {
        sealed.push([record, code])
        return code.length < 4
          ? { problem: message('file.transfer.shortCode', { n: 4 }) }
          : { code, text: `hoya1.${code}` }
      }
      const copyText = async (text: string): Promise<void> => void copied.push(text)
      const saveText = (name: string, text: string): void => void saved.push(`${name}:${text}`)
      const s0 = await play(
        {
          ...start(LEDGER, config({ copyText, saveText, seal })),
          target: { key: 'github', url: 'me/data' },
        },
        [{ to: 'sync', type: 'go' }, 'nav'],
      )
      const button = at(piece(screenOf(s0).main, 'do'), 'actions', 2, 'on', 'press')
      const s1 = await play(s0, [eventOf(button), 'main'])
      const short = await inOpen(
        s1,
        { field: 'code', type: 'set', value: 'ab' },
        { type: 'commit' },
      )
      const done = await inOpen(
        s1,
        { field: 'code', type: 'set', value: 'ABCD-EFGH' },
        { type: 'commit' },
      )
      const after = await inOpen(done, { type: 'copy' }, { type: 'export' })
      expect([
        screenOf(s1).open?.key,
        at(piece(screenOf(short).open, 'problems'), 'lines'),
        at(piece(screenOf(done).open, 'code'), 'value'),
        sealed.at(-1)?.[0].target,
        sealed.at(-1)?.[0].copy?.file.ledger,
        copied,
        saved,
        screenOf(after).toast?.name,
      ]).toEqual([
        'handoff',
        ['轉移碼至少要 4 個字'],
        'ABCD-EFGH',
        { key: 'github', url: 'me/data' },
        LEDGER,
        ['hoya1.ABCD-EFGH'],
        ['hoya-money-transfer.txt:hoya1.ABCD-EFGH'],
        '複製了轉移的內容',
      ])
    })

    it('匯出與匯入按下載與選檔 → 匯出下載整份檔案；匯入讀出選到的檔的帳本與檔名，讀不出來的檔寫出問題', async () => {
      const saved: string[] = []
      const saveText = (name: string, text: string): void => void saved.push(name, text)
      const toSync: Array<[AppEvent, From]> = [
        [{ to: 'sync', type: 'go' }, 'nav'],
        [{ type: 'open', what: 'transfer' }, 'main'],
      ]
      const exported = await play(start(LEDGER, config({ saveText })), ...toSync, [
        { type: 'export' },
        'open',
      ])
      const picked = async (text: string): Promise<AppState> => {
        const pickText = async (): Promise<PickedFile> => ({ name: 'hoya-money.json', text })
        return play(start(LEDGER, config({ pickText })), ...toSync, [{ type: 'choose' }, 'open'])
      }
      const good = await picked(saved[1] ?? '')
      const bad = await picked('{')
      expect([
        saved[0],
        exported.stack.length,
        at(good.stack.at(-1), 'page', 'file', 'name'),
        at(good.stack.at(-1), 'page', 'file', 'ledger', 'entries', 'length'),
        Boolean(at(bad.stack.at(-1), 'page', 'file', 'problem')),
      ]).toEqual(['hoya-money.json', 0, 'hoya-money.json', LEDGER.entries.length, true])
    })

    it('從其他裝置接收 → 選檔讀進內容、打轉移碼、解開之後確認，本裝置這一份存成備份，整本、憑證與選的地方換成收到的；轉移碼不符 → 問題', async () => {
      const theirs = { ...LEDGER, entries: LEDGER.entries.slice(0, 3) }
      const record: DeviceRecord = {
        copy: storedOf(deviceOf('電腦', theirs)),
        secrets: { github: 'pat' },
        target: { key: 'github', url: 'me/data' },
      }
      const unseal = async (text: string, code: string): Promise<UnsealResult> =>
        code === 'RIGHT' && text === 'hoya1.x'
          ? { record }
          : { problem: message('file.transfer.wrongCode') }
      const pickText = async (): Promise<PickedFile> => ({ name: 'hoya.txt', text: 'hoya1.x' })
      const s0 = await play(
        start(LEDGER, config({ pickText, unseal })),
        [{ to: 'sync', type: 'go' }, 'nav'],
        [{ type: 'open', what: 'receive' }, 'main'],
      )
      const picked = await inOpen(s0, { type: 'choose' })
      const wrong = await inOpen(
        picked,
        { field: 'code', type: 'set', value: 'WRONG' },
        { type: 'commit' },
      )
      const opened = await inOpen(
        picked,
        { field: 'code', type: 'set', value: 'RIGHT' },
        { type: 'commit' },
      )
      const taken = await inOpen(opened, { type: 'import' })
      expect([
        at(piece(screenOf(picked).open, 'text'), 'value'),
        at(piece(screenOf(wrong).open, 'problems'), 'lines'),
        screenOf(opened).open?.actions.map((a) => a.key),
        taken.dev.file.ledger.entries.length,
        taken.secrets,
        taken.target,
        taken.stack.length,
        taken.store.log.length,
        screenOf(taken).toast?.name,
      ]).toEqual([
        'hoya1.x',
        ['轉移碼不符，或轉移的內容不完整'],
        ['cancel', 'import'],
        3,
        { github: 'pat' },
        { key: 'github', url: 'me/data' },
        0,
        1,
        '換成了其他裝置轉移過來的那一份，換掉的那一份存成了備份',
      ])
    })
  })
})
