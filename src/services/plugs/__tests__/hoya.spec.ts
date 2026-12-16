/** hoya.ts 的測試：第一次問的時候讀網址根的服務的規格，規格寫明的能力照規格的路徑問，有金鑰時放在 Authorization 標頭；規格沒有的能力、讀不到的規格與形狀不對的回答沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { callsOf } from '@/__fixtures__/spec'
import { declaredOf } from '@/utils/ledger/market'

import { hoya } from '../hoya'

/** 問到的網址與帶的標頭 */
const asked: Array<{ url: string; headers: unknown }> = []

/** 服務的規格：回答價格與候選 */
const SPEC = { capabilities: callsOf('candidates', 'price'), hoya: 1, name: '自己的報價' }

/** 服務交回的價格 */
const PRICE = {
  quote: { market: 'fiat', symbol: 'USD' },
  values: [
    ['2026-12-01', 10],
    ['2026-12-10', 11],
  ],
}

/**
 * 模擬的服務：照路徑交出回答。
 * @param answers 路徑 → 回答的內容
 */
function stubFetch(answers: Record<string, unknown>): void {
  vi.stubGlobal('fetch', async (url: URL | string, init?: { headers?: unknown }) => {
    const u = new URL(url)
    asked.push({ headers: init?.headers, url: u.href })
    const body = answers[u.pathname]
    return { json: async () => body, ok: body !== undefined }
  })
}

describe('hoya.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('hoya', () => {
    it('規格有價格、填了金鑰 → 讀一次規格，價格照規格的路徑問，金鑰放在 Authorization 標頭', async () => {
      stubFetch({ '/.well-known/hoya': SPEC, '/price': PRICE })
      const plug = hoya('hoya:prices.example', []).connect({
        secret: 'key',
        url: 'https://prices.example/app',
      })
      const first = await plug.price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      await plug.price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      expect([first, asked.map((a) => a.url), asked[1]?.headers]).toEqual([
        PRICE,
        [
          'https://prices.example/.well-known/hoya',
          'https://prices.example/price?market=us&since=2026-12-10&symbol=ACME&until=2026-12-12',
          'https://prices.example/price?market=us&since=2026-12-10&symbol=ACME&until=2026-12-12',
        ],
        { Authorization: 'Bearer key' },
      ])
    })

    it('規格有候選、沒有 K 線 → 候選照規格的路徑問；K 棒沒有，也不問', async () => {
      stubFetch({
        '/.well-known/hoya': SPEC,
        '/candidates': [{ name: '虛構公司', symbol: 'ACME' }, { symbol: 'NONAME' }],
      })
      const plug = hoya('hoya:prices.example', []).connect({ url: 'https://prices.example' })
      const found = await plug.candidates?.('us', 'AC')
      const bars = await plug.bars?.('us', 'ACME', '2026-12-10', '2026-12-12', 'day')
      expect([found, bars, asked.map((a) => a.url), asked[1]?.headers]).toEqual([
        [{ market: 'us', name: '虛構公司', symbol: 'ACME' }],
        undefined,
        [
          'https://prices.example/.well-known/hoya',
          'https://prices.example/candidates?market=us&q=AC',
        ],
        {},
      ])
    })

    it('規格有 K 線 → K 棒照規格的路徑問，帶著長度', async () => {
      const bars = {
        bars: [{ close: 2, high: 3, low: 1, open: 2, t: '2026-12-10' }],
        quote: { market: 'fiat', symbol: 'USD' },
      }
      stubFetch({
        '/.well-known/hoya': { capabilities: callsOf('bars', 'price'), hoya: 1 },
        '/bars': bars,
      })
      const answer = await hoya('hoya:prices.example', [])
        .connect({ url: 'https://prices.example' })
        .bars?.('us', 'ACME', '2026-12-10', '2026-12-12', 'day')
      expect([answer, asked[1]?.url]).toEqual([
        bars,
        'https://prices.example/bars?market=us&since=2026-12-10&span=day&symbol=ACME&until=2026-12-12',
      ])
    })

    it('規格寫自己的方法與路徑 → 價格照它寫的問，參數接在查詢', async () => {
      const methods: Array<string | undefined> = []
      vi.stubGlobal('fetch', async (url: URL | string, init?: { method?: string }) => {
        const u = new URL(url)
        asked.push({ headers: undefined, url: u.href })
        methods.push(init?.method)
        const body =
          u.pathname === '/.well-known/hoya'
            ? { capabilities: { price: { method: 'POST', path: '/v2/quotes' } }, hoya: 1 }
            : PRICE
        return { json: async () => body, ok: true }
      })
      const answer = await hoya('hoya:prices.example', [])
        .connect({ url: 'https://prices.example' })
        .price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      expect([answer, asked[1]?.url, methods[1]]).toEqual([
        PRICE,
        'https://prices.example/v2/quotes?market=us&since=2026-12-10&symbol=ACME&until=2026-12-12',
        'POST',
      ])
    })

    it('讀不到規格、規格的版本不對 → 沒有能力，價格沒有；回答的形狀不對 → 沒有', async () => {
      stubFetch({})
      const unread = await hoya('hoya:a.example', [])
        .connect({ url: 'https://a.example' })
        .price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      stubFetch({ '/.well-known/hoya': { ...SPEC, hoya: 2 }, '/price': PRICE })
      const version = await hoya('hoya:b.example', [])
        .connect({ url: 'https://b.example' })
        .price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      stubFetch({
        '/.well-known/hoya': SPEC,
        '/price': { ...PRICE, values: [['2026-12-10', '11']] },
      })
      const broken = await hoya('hoya:c.example', [])
        .connect({ url: 'https://c.example' })
        .price?.('us', 'ACME', '2026-12-10', '2026-12-12')
      expect([unread, version, broken]).toEqual([undefined, undefined, undefined])
    })

    it('實作的鍵、欄位與市場 → 鍵照交進來的，要網址，帶著服務宣告的市場', () => {
      const markets = declaredOf({
        key: 'hoya:prices.example',
        markets: [{ key: 'jp', name: '東京證券交易所', symbol: '[0-9]{4}' }],
        on: true,
        rank: 1,
      })
      const plug = hoya('hoya:prices.example', markets)
      expect([plug.key, plug.fields, plug.markets.map((m) => m.key)]).toEqual([
        'hoya:prices.example',
        { secret: false, url: true },
        ['jp'],
      ])
    })
  })
})
