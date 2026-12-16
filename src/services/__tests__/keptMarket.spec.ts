/** keptMarket.ts 的測試：指到市場的單位與問到的計價的單位由起點起一輪一輪問缺的與最晚的幾天，還沒用到的由今天起，回答併進記下來的市場；金鑰交給要金鑰的實作，自訂的資料源照開放介面問；什麼都沒有問到時交回原本的那一份；K 棒照資料源的順序問日 K，沒有網路時不問；打的代號照資料源的順序問候選 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { BarsAnswer, Candidate, KeptMarket, Plug, PriceAnswer } from '@/types/market'

import { callsOf } from '@/__fixtures__/spec'

import { barsOf, candidatesOf, refreshKept } from '../keptMarket'

/** 今天 */
const TODAY = '2026-12-12'

/** 帳本：歸帳的新台幣與虛構公司都指到市場，月初用新台幣買進虛構公司 */
const LEDGER: Ledger = {
  entries: [
    {
      at: '2026-12-01T02:00:00.000Z',
      id: 'e1',
      lines: [{ amount: 1, from: 'cash', to: 'stock', toAmount: 1, toUnit: 'ACME', unit: 'TWD' }],
      note: '',
    },
  ],
  lenses: [],
  level: 2,
  nodes: [],
  rules: [],
  sources: [],
  unit: 'TWD',
  units: [
    { code: 'TWD', decimals: 0, market: 'fiat', name: '新台幣', symbol: 'TWD' },
    { code: 'ACME', decimals: 0, market: 'us', name: '虛構公司', symbol: 'ACME' },
  ],
  week: 'MO',
}

/** 每一樣東西的回答：新台幣與虛構公司以美元計價，美元以歐元計價，歐元以美元計價 */
const ANSWERS: Record<string, PriceAnswer> = {
  'fiat:EUR': { quote: { market: 'fiat', symbol: 'USD' }, values: [['2026-12-11', 1.08]] },
  'fiat:TWD': { quote: { market: 'fiat', symbol: 'USD' }, values: [['2026-12-11', 0.031]] },
  'fiat:USD': { quote: { market: 'fiat', symbol: 'EUR' }, values: [['2026-12-11', 0.93]] },
  'us:ACME': { quote: { market: 'fiat', symbol: 'USD' }, values: [['2026-12-11', 128]] },
}

/**
 * 一份模擬的實作：照市場與代號交出回答，記下問到的東西、期間與金鑰。
 * @param key 鍵
 * @param asked 問到的每一次
 * @param secret 要不要金鑰
 * @returns 實作
 */
function plugOf(key: string, asked: string[], secret = false): Plug {
  return {
    connect: (values) => ({
      price: async (market, symbol, since, until) => {
        asked.push(`${key} ${market}:${symbol} ${since}..${until} ${values.secret ?? '-'}`)
        return ANSWERS[`${market}:${symbol}`]
      },
    }),
    fields: { secret, url: false },
    key,
    markets: [],
    on: true,
  }
}

describe('keptMarket.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('refreshKept', () => {
    it('還沒有記下來的 → 單位由第一筆交易問起，問到的美元與歐元接著問，每一個回答併進記下來的市場', async () => {
      const asked: string[] = []
      const kept = await refreshKept(LEDGER, [], {}, 'Asia/Taipei', TODAY, [plugOf('a', asked)])
      expect([asked, kept.map((k) => [k.market, k.symbol, k.quote.symbol, k.values])]).toEqual([
        [
          'a fiat:TWD 2026-12-01..2026-12-12 -',
          'a us:ACME 2026-12-01..2026-12-12 -',
          'a fiat:USD 2026-12-01..2026-12-12 -',
          'a fiat:EUR 2026-12-01..2026-12-12 -',
        ],
        [
          ['fiat', 'TWD', 'USD', [['2026-12-11', 0.031]]],
          ['us', 'ACME', 'USD', [['2026-12-11', 128]]],
          ['fiat', 'USD', 'EUR', [['2026-12-11', 0.93]]],
          ['fiat', 'EUR', 'USD', [['2026-12-11', 1.08]]],
        ],
      ])
    })

    it('記過的 → 起點到第一筆之前另外問，由最晚的一筆往回兩天問到今天；每一次檢查都再問最晚的幾天', async () => {
      const once: KeptMarket[] = Object.entries(ANSWERS).map(([thing, answer]) => {
        const [market = '', symbol = ''] = thing.split(':')
        return { market, symbol, ...answer }
      })
      const whole = once.map((k) => ({
        ...k,
        values: [['2026-12-01', 1], ...k.values, [TODAY, 1]] satisfies typeof k.values,
      }))
      const first: string[] = []
      const again: string[] = []
      const filled = await refreshKept(LEDGER, once, {}, 'Asia/Taipei', TODAY, [plugOf('a', first)])
      const checked = await refreshKept(LEDGER, whole, {}, 'Asia/Taipei', TODAY, [
        plugOf('a', again),
      ])
      expect([first, again, filled === once, checked === whole]).toEqual([
        [
          'a fiat:TWD 2026-12-01..2026-12-10 -',
          'a fiat:TWD 2026-12-09..2026-12-12 -',
          'a us:ACME 2026-12-01..2026-12-10 -',
          'a us:ACME 2026-12-09..2026-12-12 -',
          'a fiat:USD 2026-12-01..2026-12-10 -',
          'a fiat:USD 2026-12-09..2026-12-12 -',
          'a fiat:EUR 2026-12-01..2026-12-10 -',
          'a fiat:EUR 2026-12-09..2026-12-12 -',
        ],
        [
          'a fiat:TWD 2026-12-10..2026-12-12 -',
          'a us:ACME 2026-12-10..2026-12-12 -',
          'a fiat:USD 2026-12-10..2026-12-12 -',
          'a fiat:EUR 2026-12-10..2026-12-12 -',
        ],
        false,
        false,
      ])
    })

    it('沒有交易 → 指到市場的虛構公司、歸帳的新台幣與計價的單位只問今天；只有歸帳的單位 → 什麼都不問，交回原本的那一份', async () => {
      const asked: string[] = []
      const quiet: string[] = []
      const idle = { ...LEDGER, entries: [] }
      const own = { ...idle, units: LEDGER.units.filter((u) => u.code === 'TWD') }
      const kept: KeptMarket[] = []
      await refreshKept(idle, kept, {}, 'Asia/Taipei', TODAY, [plugOf('a', asked)])
      const same = await refreshKept(own, kept, {}, 'Asia/Taipei', TODAY, [plugOf('a', quiet)])
      expect([asked, same === kept, quiet]).toEqual([
        [
          'a fiat:TWD 2026-12-12..2026-12-12 -',
          'a us:ACME 2026-12-12..2026-12-12 -',
          'a fiat:USD 2026-12-12..2026-12-12 -',
          'a fiat:EUR 2026-12-12..2026-12-12 -',
        ],
        true,
        [],
      ])
    })

    it('要金鑰的實作 → 拿到本裝置存的金鑰或還沒過期的登入權杖，過期的不交給它，排在前面的答不出來時問下一個', async () => {
      const asked: string[] = []
      const secrets = {
        b: 'key',
        c: { token: 'token', until: '2099-01-01T00:00:00.000Z', who: 'me' },
        d: { token: 'old', until: '2000-01-01T00:00:00.000Z', who: 'me' },
      }
      const ledger = { ...LEDGER, units: LEDGER.units.slice(1) }
      const broken: Plug = {
        ...plugOf('z', asked),
        connect: () => ({
          price: async () => {
            throw new Error('壞了')
          },
        }),
      }
      await refreshKept(ledger, [], secrets, 'Asia/Taipei', TODAY, [
        broken,
        plugOf('d', asked, true),
        plugOf('c', asked, true),
        plugOf('b', asked, true),
      ])
      expect(asked[0]).toBe('c us:ACME 2026-12-01..2026-12-12 token')
    })

    it('帳本裡自訂的資料源 → 照開放介面讀規格再問價格', async () => {
      vi.stubGlobal('fetch', async (url: URL | string) => {
        const path = new URL(url).pathname
        const body =
          path === '/.well-known/hoya'
            ? { capabilities: callsOf('price'), hoya: 1 }
            : { quote: { market: 'fiat', symbol: 'USD' }, values: [['2026-12-11', 130]] }
        return { json: async () => body, ok: true }
      })
      const ledger: Ledger = {
        ...LEDGER,
        sources: [{ key: 'hoya:prices.example', on: true, rank: 1, url: 'https://prices.example' }],
        units: LEDGER.units.slice(1),
      }
      const kept = await refreshKept(ledger, [], {}, 'Asia/Taipei', TODAY, [])
      expect(kept.map((k) => [k.symbol, k.values])).toEqual([
        ['ACME', [['2026-12-11', 130]]],
        ['USD', [['2026-12-11', 130]]],
      ])
    })
  })
  describe('barsOf', () => {
    it('ACME 每一天的 K 棒 → 照資料源的順序問日 K，答不出來的換下一個；都答不出來 → 空的，寫資料源沒有回答', async () => {
      const asked: string[] = []
      const bar = { close: 128, high: 129, low: 125, open: 126, t: '2026-12-11' }
      const plug = (key: string, answer: BarsAnswer | undefined): Plug => ({
        connect: () => ({
          bars: async (market, symbol, since, until, span) => {
            asked.push(`${key} ${market}:${symbol} ${since}..${until} ${span}`)
            return answer
          },
        }),
        fields: { secret: false, url: false },
        key,
        markets: [],
        on: true,
      })
      const thing = { market: 'us', symbol: 'ACME' }
      const got = await barsOf(LEDGER, {}, thing, '2026-12-01', TODAY, [
        plug('a', undefined),
        plug('b', { bars: [bar], quote: { market: 'fiat', symbol: 'USD' } }),
      ])
      const none = await barsOf(LEDGER, {}, thing, '2026-12-01', TODAY, [plug('a', undefined)])
      expect([got, none, asked]).toEqual([
        { bars: [bar] },
        { bars: [], why: 'unanswered' },
        [
          'a us:ACME 2026-12-01..2026-12-12 day',
          'b us:ACME 2026-12-01..2026-12-12 day',
          'a us:ACME 2026-12-01..2026-12-12 day',
        ],
      ])
    })

    it('這台裝置沒有網路 → 不問，寫沒有網路', async () => {
      vi.stubGlobal('navigator', { onLine: false })
      const asked: string[] = []
      const got = await barsOf(LEDGER, {}, { market: 'us', symbol: 'ACME' }, '2026-12-01', TODAY, [
        plugOf('a', asked),
      ])
      expect([got, asked]).toEqual([{ bars: [], why: 'offline' }, []])
    })
  })

  describe('candidatesOf', () => {
    it('美國股市打 AC → 照資料源的順序問，答不出來的換下一個，金鑰交給要金鑰的實作', async () => {
      const found: Candidate[] = [{ market: 'us', name: '虛構公司', symbol: 'ACME' }]
      const asked: string[] = []
      const plug = (key: string, answer: Candidate[]): Plug => ({
        connect: ({ secret }) => ({
          candidates: async (market, query) => {
            asked.push(`${key} ${market}:${query} ${secret ?? '-'}`)
            return answer
          },
        }),
        fields: { secret: true, url: false },
        key,
        markets: [],
        on: true,
      })
      const answer = await candidatesOf(LEDGER, { a: 'k1', b: 'k2' }, 'us', 'AC', [
        plug('a', []),
        plug('b', found),
      ])
      expect([answer, asked]).toEqual([found, ['a us:AC k1', 'b us:AC k2']])
    })
  })
})
