/** app.ts 的測試：沒有存過時開一本新帳、先打開開始使用；存過時接著用，本裝置的名稱與同步的狀態照存的，打開之後自己看一次儲存的地方，登入過期時按同步先登入再同步；最新的備份太久以前時問要不要備份，按否的那一刻存進本裝置；事件依序交給狀態機；換了狀態之後存進本裝置，刪除所有資料之後到下一個事件之前不存；打開時與換了選的地方之後接上那一個儲存空間、讀回備份；打開之後、每一次回到這一頁與新增指到市場的單位之後檢查記下來的市場、補上缺的與最晚的幾天；K 線的那一頁先換頁再問 K 棒，同一個單位與長度只問一次，晚回來的舊的回答不換掉新的；換上照語系寫的名稱 */

import 'fake-indexeddb/auto'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { AppConfig, ScreenView } from '@/types/app'
import type { SaveFile } from '@/types/file'
import type { BarsReply } from '@/types/market'

import { say } from '@/__fixtures__/say'
import { lensLedger, lensMarket, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { spaceOf } from '@/__fixtures__/space'
import { callsOf } from '@/__fixtures__/spec'
import { NOW } from '@/__fixtures__/widgetEnv'
import { loadDevice } from '@/services/deviceStore'
import { dropAll } from '@/services/indexedDb'
import { deviceOf, storedOf } from '@/utils/file/device'
import { screenOf } from '@/utils/pages/app'
import { starterLedger } from '@/utils/pages/seeds'

import { useAppStore } from '../app'

/** 設定：台北的今天、手機、模擬的儲存空間，字照正體中文 */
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

/** 存過的一本帳：新台幣的新帳，月中記了一筆收入 */
const COPY = storedOf(
  deviceOf('手機', {
    ...starterLedger(say, 'zh-TW'),
    entries: [
      {
        at: '2026-12-10T02:00:00.000Z',
        id: 'e1',
        lines: [{ amount: 100, from: 'income', to: 'assets', unit: 'TWD' }],
        note: '',
      },
    ],
  }),
)

/** 自訂的儲存的地方 */
const TARGET = { key: 'hoya:files.example', url: 'https://files.example' }

/** 雲端上別的裝置寫的那一份：同一本帳，沒有交易 */
const OTHER: SaveFile = { ...COPY.file, ledger: { ...COPY.file.ledger, entries: [] } }

/** 問到的網址 */
const asked: string[] = []

/** 等更新做完最多等多久：問網路、排在事件後面與存進本裝置都是非同步的 */
const WAIT = { timeout: 5000 }

/** 比存進本裝置的等待長一點的毫秒：過了這麼久還沒存，表示不會存 */
const SAVE_WAIT = 600

/**
 * 向資料源問 K 棒的問法：每一次問的代號與交出回答的函式記下來，回答等測試交給它。
 * @param asked 記下每一次問的代號與交出回答的函式
 * @returns 問法
 */
function barsHeld(
  asked: Array<[string, (reply: BarsReply) => void]>,
): NonNullable<AppConfig['bars']> {
  return (_ledger, _secrets, thing) =>
    new Promise((resolve) => {
      asked.push([thing.symbol, resolve])
    })
}

/**
 * 目前的頁面的 K 線那一段：空的狀態寫它的名稱，其餘寫它是哪一種段。
 * @param view 畫面，還沒打開時是沒有
 * @returns 名稱或段的種類，沒有那一段時是沒有
 */
function klineOf(view: ScreenView | undefined): string | undefined {
  const kline = view?.main?.body.find((x) => x.key === 'kline')
  return kline?.ui === 'empty' ? kline.name : kline?.ui
}

/**
 * 模擬的自訂的儲存的地方：規格宣告留、列出、讀與寫，沒有備份，最新的一份是交進來的那一份檔案。
 * @param file 最新的一份
 */
function stubService(file: SaveFile): void {
  vi.stubGlobal('fetch', async (url: URL | string) => {
    const path = new URL(String(url)).pathname
    const spec = { capabilities: callsOf('keep', 'list', 'read', 'write'), hoya: 1 }
    const head = { body: JSON.stringify(file), tag: 'v1' }
    const body = path === '/.well-known/hoya' ? spec : path === '/file' ? head : []
    return { json: async () => body, ok: true, status: 200 }
  })
}

/**
 * 模擬的匯率：照網址的期間與計價的貨幣，在期間的最後一天交出一個值；讀不到時每一個網址都讀不到。
 * @param ok 讀得到
 */
function stubRates(ok: boolean): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    const until = new URL(url).searchParams.get('to') ?? ''
    return { json: async () => [{ date: until, rate: 0.5 }], ok }
  })
}

describe('app.ts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    stubRates(false)
  })

  // 每一個測試之後收掉 store、還原時間；網路一直是模擬的，收掉之前還在問的也問不到外面
  afterEach(() => {
    useAppStore().$dispose()
    vi.useRealTimers()
    asked.length = 0
  })

  // 全部的測試之後還原網路
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  describe('useAppStore', () => {
    it('沒有存過 → 新帳的最上層是資產、負債、收入與支出，先打開開始使用，憑證照存的', () => {
      const store = useAppStore()
      store.open({ secrets: { github: 'token' } }, CONFIG)
      expect([
        store.state?.dev.file.ledger.nodes.map((n) => n.id),
        store.view?.open?.key,
        store.state?.secrets,
      ]).toEqual([['assets', 'liabilities', 'income', 'expense'], 'guide', { github: 'token' }])
    })

    it('存過 → 接著用存的帳本，不打開開始使用；事件依序做完，換了頁', async () => {
      const store = useAppStore()
      const copy = storedOf(deviceOf('手機', lensLedger()))
      store.open({ copy, secrets: {} }, CONFIG)
      await Promise.all([
        store.send({ to: 'nodes', type: 'go' }, 'nav'),
        store.send({ to: 'rules', type: 'go' }, 'nav'),
      ])
      expect([store.state?.dev.file.ledger, store.view?.open, store.view?.route]).toEqual([
        copy.file.ledger,
        null,
        'rules',
      ])
    })

    it('送出一個事件 → 換上這一刻的時間，今天照那一刻', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-20T01:30:00.000Z'))
      const store = useAppStore()
      store.open({ secrets: {} }, CONFIG)
      await store.send({ to: 'nodes', type: 'go' }, 'nav')
      vi.useRealTimers()
      expect([store.state?.cfg.now, store.state?.cfg.today]).toEqual([
        '2026-12-20T01:30:00.000Z',
        '2026-12-20',
      ])
    })

    it('換了狀態 → 過一下子把本機的那一份與憑證存進本裝置', async () => {
      vi.useFakeTimers()
      const store = useAppStore()
      store.open({ secrets: { finmind: 'key' } }, CONFIG)
      await vi.runOnlyPendingTimersAsync()
      vi.useRealTimers()
      await vi.waitFor(async () => expect((await loadDevice()).secrets).toEqual({ finmind: 'key' }))
      expect((await loadDevice()).copy?.file.ledger.unit).toBe('TWD')
    })

    it('存過選的地方 → 打開時接上它的空間、讀回備份，時間由識別讀出；存進本裝置時帶著選的地方', async () => {
      vi.stubGlobal('fetch', async (url: URL | string) => {
        asked.push(String(url))
        const backups = [{ body: '{}', id: '2026-12-14T03-00-00-000Z-abcd1234' }]
        const spec = { capabilities: callsOf('keep', 'list', 'read', 'write'), hoya: 1 }
        const body = String(url).endsWith('/.well-known/hoya') ? spec : backups
        return {
          json: async () => body,
          ok: body === spec || String(url).endsWith('/backups'),
          status: 200,
        }
      })
      const target = { key: 'hoya:files.example', url: 'https://files.example' }
      const store = useAppStore()
      store.open({ secrets: {}, target }, CONFIG)
      await vi.waitFor(() => expect(store.state?.store.log).toHaveLength(1), WAIT)
      await vi.waitFor(async () => expect((await loadDevice()).target).toEqual(target), WAIT)
      expect([store.state?.target, store.state?.store.log[0]?.at]).toEqual([
        target,
        '2026-12-14T03:00:00.000Z',
      ])
    })

    it('沒有存過本裝置的名稱 → 取一個，檔案記著它', () => {
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      expect(store.state?.dev.file.device).toMatch(/^\S+ [0-9A-F]{4}$/)
    })

    it('存過本裝置的名稱與同步的狀態 → 打開時照存的，檔案記著那個名稱；存進本裝置時帶著', async () => {
      const sync = { last: '2026-12-06T04:00:00.000Z', route: 'upload' } as const
      const store = useAppStore()
      store.open({ copy: COPY, name: 'Mac 1A2B', secrets: {}, sync }, CONFIG)
      expect([store.state?.dev.file.device, store.state?.sync]).toEqual(['Mac 1A2B', sync])
      await vi.waitFor(
        async () => expect(await loadDevice()).toMatchObject({ name: 'Mac 1A2B', sync }),
        WAIT,
      )
    })

    it('選了地方、沒有存過同步的狀態 → 還沒同步；打開之後自己看一次，那裡的內容相同 → 記下相同與看的那一刻', async () => {
      stubService(COPY.file)
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {}, target: TARGET }, CONFIG)
      const before = store.state?.sync
      await vi.waitFor(() => expect(store.state?.sync.route).toBe('same'), WAIT)
      expect([before, typeof store.state?.sync.last, store.state?.toast ?? null]).toEqual([
        {},
        'string',
        null,
      ])
    })

    it('打開時儲存的地方的內容換了 → 自己同步，換成那一份，寫一句', async () => {
      stubService(OTHER)
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {}, sync: { route: 'same' }, target: TARGET }, CONFIG)
      await vi.waitFor(() => expect(store.state?.sync.route).toBe('adoptRemote'), WAIT)
      expect([store.state?.dev.file.ledger.entries, store.state?.toast?.name]).toEqual([
        [],
        '換成了其他裝置的版本',
      ])
    })

    it('選的地方的登入過期時按同步 → 帶著上一次登入的人先登入，接上新的儲存空間之後接著同步，不再記著正在等', async () => {
      stubService(OTHER)
      const calls: unknown[] = []
      const login: NonNullable<AppConfig['login']> = async (target, who) => {
        calls.push([target, who])
        return { token: 'new', until: '2099-01-01T00:00:00.000Z', who: 'me' }
      }
      const stale = { token: 'stale', until: '2026-01-01T00:00:00.000Z', who: 'me' }
      const store = useAppStore()
      store.open(
        { copy: COPY, secrets: { [TARGET.key]: stale }, sync: { route: 'same' }, target: TARGET },
        { ...CONFIG, login },
      )
      await store.send({ type: 'sync' }, 'main')
      await vi.waitFor(() => expect(store.state?.sync.route).toBe('adoptRemote'), WAIT)
      expect([calls, store.state?.doing, store.state?.dev.file.ledger.entries]).toEqual([
        [[TARGET, 'me']],
        undefined,
        [],
      ])
    })

    it('在儲存的地方的表單換成 GitHub、填 repo 與金鑰 → 接上那一個 repo，讀它的備份', async () => {
      const store = useAppStore()
      store.open({ secrets: {} }, CONFIG)
      await store.send({ type: 'open', what: 'target' }, 'main')
      for (const e of [
        { field: 'key', type: 'set', value: 'github' },
        { field: 'url', type: 'set', value: 'me/data' },
        { type: 'secret', value: 'pat' },
        { type: 'save' },
      ] as const)
        await store.send(e, 'open')
      expect([
        store.state?.target,
        store.state?.secrets,
        asked.includes('https://api.github.com/repos/me/data/contents/backups'),
      ]).toEqual([{ key: 'github', url: 'me/data' }, { github: 'pat' }, true])
    })

    it('刪除所有資料 → 本裝置存的那一筆不見，換成新帳、先打開開始使用；下一個事件之前不存，關掉開始使用之後照常存', async () => {
      const store = useAppStore()
      const target = { key: 'github', url: 'me/data' }
      store.open({ copy: COPY, secrets: { github: 'pat' }, target }, { ...CONFIG, erase: dropAll })
      await vi.waitFor(async () => expect((await loadDevice()).copy).toBeDefined(), WAIT)
      await store.send({ type: 'open', what: 'erase' }, 'main')
      await store.send({ type: 'erase' }, 'open')
      await new Promise((resolve) => setTimeout(resolve, SAVE_WAIT))
      const erased = await loadDevice()
      const fresh = [store.view?.open?.key, store.state?.secrets, store.state?.target]
      await store.send({ type: 'close' }, 'open')
      await vi.waitFor(async () => expect((await loadDevice()).copy).toBeDefined(), WAIT)
      expect([erased, fresh]).toEqual([{ secrets: {} }, ['guide', {}, undefined]])
    })

    it('存過、還沒有備份 → 打開問要不要備份；按以後再說 → 收起，按否的那一刻存進本裝置', async () => {
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      await vi.waitFor(() => expect(store.view?.open?.key).toBe('backupAsk'), WAIT)
      await store.send({ type: 'close' }, 'open')
      await vi.waitFor(async () => expect((await loadDevice()).declined).toBeDefined(), WAIT)
      expect([store.view?.open, (await loadDevice()).declined]).toEqual([
        null,
        store.state?.declined,
      ])
    })

    it('打開 → 用到的新台幣與問到的美元、歐元的匯率寫進本裝置的檔案，再存進本裝置；沒有交易的新帳 → 不問', async () => {
      stubRates(true)
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      await vi.waitFor(
        () =>
          expect(store.state?.dev.file.market.map((m) => [m.symbol, m.quote.symbol])).toEqual([
            ['TWD', 'USD'],
            ['USD', 'EUR'],
            ['EUR', 'USD'],
          ]),
        WAIT,
      )
      await vi.waitFor(
        async () => expect((await loadDevice()).copy?.file.market).toHaveLength(3),
        WAIT,
      )
      const fresh = useAppStore()
      asked.length = 0
      fresh.open({ secrets: {} }, CONFIG)
      await Promise.resolve()
      expect(asked).toEqual([])
    })

    it('每一次回到這一頁 → 再檢查一次，補起點到第一筆之前並問最晚的幾天；換了一天回到這一頁 → 記下那一天的匯率', async () => {
      vi.useFakeTimers({ now: Date.parse('2026-12-14T04:00:00Z'), toFake: ['Date'] })
      stubRates(true)
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      await vi.waitFor(() => expect(store.state?.dev.file.market).toHaveLength(3), WAIT)
      const first = asked.length
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.waitFor(() => expect(asked).toHaveLength(9), WAIT)
      await vi.waitFor(
        () => expect(store.state?.dev.file.market[0]?.values.map(([day]) => day)).toHaveLength(2),
        WAIT,
      )
      vi.setSystemTime(Date.parse('2026-12-15T04:00:00Z'))
      document.dispatchEvent(new Event('visibilitychange'))
      await vi.waitFor(
        () => expect(store.state?.dev.file.market[0]?.values.at(-1)).toEqual(['2026-12-15', 0.5]),
        WAIT,
      )
      expect(first).toBe(3)
    })

    it('打開之後馬上新增指到市場的日圓 → 不用重新打開，打開的那一輪換上之後再問一輪，記下來的市場有日圓', async () => {
      stubRates(true)
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      await store.send(
        {
          action: {
            body: { code: 'JPY', decimals: 0, market: 'fiat', name: '日圓', symbol: 'JPY' },
            kind: 'unit',
            write: 'add',
          },
          type: 'write',
        },
        'main',
      )
      await vi.waitFor(
        () => expect(store.state?.dev.file.market.map((m) => m.symbol)).toContain('JPY'),
        WAIT,
      )
      expect(store.state?.dev.file.ledger.units.map((u) => u.code)).toContain('JPY')
    })

    it('備份的期間 → 狀態記著正在備份，做完之後不再記著；儲存的地方出錯 → 不再記著，寫一句沒有完成', async () => {
      let release = (): void => undefined
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      const inner = spaceOf({}, () => 0.5)
      const broken = { now: false }
      const space = {
        ...inner,
        keep: async (body: string) => {
          await gate
          if (broken.now) throw new Error('offline')
          return inner.keep(body)
        },
      }
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, { ...CONFIG, space })
      const sent = store.send({ type: 'backup' }, 'main')
      await vi.waitFor(() => expect(store.state?.doing).toBe('backup'), WAIT)
      release()
      await sent
      expect([store.state?.doing, store.state?.toast?.name]).toEqual([undefined, '備份了一份'])
      broken.now = true
      await store.send({ type: 'backup' }, 'main')
      expect([store.state?.doing, store.state?.toast?.name]).toEqual([
        undefined,
        '沒有完成，請再試一次',
      ])
    })

    it('問價格的期間 → 狀態記著正在問，問完之後不再記著', async () => {
      let release = (): void => undefined
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      vi.stubGlobal('fetch', async () => {
        await gate
        return new Response('{}', { status: 500 })
      })
      const store = useAppStore()
      store.open({ copy: COPY, secrets: {} }, CONFIG)
      await vi.waitFor(() => expect(store.state?.asking).toBe(true), WAIT)
      release()
      await vi.waitFor(() => expect(store.state?.asking).toBe(false), WAIT)
    })

    it('記下來的市場更新之後 → 同一天裡畫面照新的市場算，和換一本帳本重算的相同', async () => {
      stubRates(true)
      const store = useAppStore()
      const copy = storedOf(deviceOf('手機', lensLedger()))
      store.open({ copy, secrets: {} }, CONFIG)
      await store.send({ to: 'nodes', type: 'go' }, 'nav')
      await vi.waitFor(() => expect(store.state?.dev.file.market.length).toBeGreaterThan(0), WAIT)
      const { state } = store
      if (!state) throw new Error('store 還沒打開')
      const { file } = state.dev
      const again = {
        ...state,
        dev: { ...state.dev, file: { ...file, ledger: { ...file.ledger } } },
      }
      expect(JSON.stringify(store.view)).toBe(JSON.stringify(screenOf(again)))
    })

    it('換到市場那一頁 → 不等 K 棒先換好頁，K 線那一段是讀取中；問到之後畫成 K 線；同一個單位與長度的別的事件 → 不再問', async () => {
      const asked: Array<[string, (reply: BarsReply) => void]> = []
      const store = useAppStore()
      const copy = storedOf(deviceOf('手機', lensLedger()))
      store.open({ copy, secrets: {} }, { ...CONFIG, bars: barsHeld(asked), market: lensMarket() })
      await store.send({ to: 'market', type: 'go' }, 'nav')
      const loading = [store.view?.route, klineOf(store.view)]
      await store.send({ type: 'mask', value: true }, 'hud')
      asked[0]?.[1]({ bars: lensMarket().bars?.('fiat', 'USD') ?? [] })
      await vi.waitFor(() => expect(klineOf(store.view)).toBe('plot'), WAIT)
      expect([loading, asked.map(([symbol]) => symbol)]).toEqual([
        ['market', 'K 線讀取中'],
        ['USD'],
      ])
    })

    it('問的當中換了單位 → 晚回來的美元的回答不換掉 ACME 的；ACME 問到之後 → 畫成 K 線', async () => {
      const asked: Array<[string, (reply: BarsReply) => void]> = []
      const store = useAppStore()
      const copy = storedOf(deviceOf('手機', lensLedger()))
      store.open({ copy, secrets: {} }, { ...CONFIG, bars: barsHeld(asked), market: lensMarket() })
      await store.send({ to: 'market', type: 'go' }, 'nav')
      await store.send({ code: 'ACME', type: 'unit' }, 'main')
      asked[0]?.[1]({ bars: lensMarket().bars?.('fiat', 'USD') ?? [] })
      await new Promise((resolve) => setTimeout(resolve))
      await store.send({ type: 'mask', value: true }, 'hud')
      const late = [store.state?.bars, klineOf(store.view)]
      asked[1]?.[1]({ bars: lensMarket().bars?.('us', 'ACME') ?? [] })
      await vi.waitFor(() => expect(klineOf(store.view)).toBe('plot'), WAIT)
      expect([asked.map(([symbol]) => symbol), late, store.state?.bars?.code]).toEqual([
        ['USD', 'ACME'],
        [{ code: 'ACME', grain: 'week' }, 'K 線讀取中'],
        'ACME',
      ])
    })

    it('換上照語系寫的名稱 → 排在事件後面，設定的資料源的實作與儲存的地方換成交進來的', async () => {
      const store = useAppStore()
      store.open({ secrets: {} }, CONFIG)
      const names = { plugs: [{ key: 'twse', name: 'TWSE' }], stores: [] }
      store.localize(names)
      await store.send({ to: 'nodes', type: 'go' }, 'nav')
      expect([store.state?.cfg.plugs, store.state?.cfg.stores]).toEqual([names.plugs, []])
    })
  })
})
