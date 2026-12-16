/** finmind.ts 的測試：台灣股市的股票與指數問每一天的價格，以新台幣計價，金鑰填了帶在 token；日 K、候選；其餘的市場、其餘的長度與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { finmind } from '../finmind'

/** 問到的網址 */
const asked: string[] = []

/** 每一天的價格：收盤是 0 的那一天沒有成交 */
const DAILY = [
  { close: 2280, date: '2026-12-01', max: 2335, min: 2270, open: 2270, Trading_Volume: 40249937 },
  { close: 2315, date: '2026-12-10', max: 2330, min: 2280, open: 2300, Trading_Volume: 25137280 },
  { close: 0, date: '2026-12-11', max: 0, min: 0, open: 0, Trading_Volume: 0 },
  { close: 2260, date: '2026-12-12', max: 2335, min: 2255, open: 2330, Trading_Volume: 29037807 },
]

/**
 * 模擬的網路：每一個網址交出同一份資料。
 * @param data 回答裡的 data
 * @param ok 讀得到
 */
function stubFetch(data: unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => ({ data, msg: 'success', status: 200 }), ok }
  })
}

/**
 * 問到的網址的查詢參數。
 * @param i 第幾個問到的
 * @returns 每一個參數
 */
function params(i: number): Record<string, string> {
  return Object.fromEntries(new URL(asked[i] ?? 'https://x').searchParams)
}

describe('finmind.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('finmind', () => {
    it('台積電的價格、填了金鑰 → 由往回多問的那一天問到最後一天，帶著 token，以新台幣計價，期間開始以前最近的一筆與期間裡有成交的每一天', async () => {
      stubFetch(DAILY)
      const answer = await finmind()
        .connect({ secret: 'key' })
        .price?.('tw', '2330', '2026-12-10', '2026-12-12')
      expect([answer, params(0)]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'TWD' },
          values: [
            ['2026-12-01', 2280],
            ['2026-12-10', 2315],
            ['2026-12-12', 2260],
          ],
        },
        {
          data_id: '2330',
          dataset: 'TaiwanStockPrice',
          end_date: '2026-12-12',
          start_date: '2026-11-26',
          token: 'key',
        },
      ])
    })

    it('加權指數與櫃買指數、沒有金鑰 → 換成 FinMind 的代號，不帶 token', async () => {
      stubFetch(DAILY)
      const plug = finmind().connect({})
      await plug.price?.('tw', '^TWII', '2026-12-10', '2026-12-12')
      await plug.price?.('tw', '^TWOII', '2026-12-10', '2026-12-12')
      expect([params(0).data_id, params(1).data_id, 'token' in params(0)]).toEqual([
        'TAIEX',
        'TPEx',
        false,
      ])
    })

    it('日 K → 期間裡有成交的每一根，帶著成交股數；週 K → 沒有', async () => {
      stubFetch(DAILY)
      const plug = finmind().connect({})
      expect([
        (await plug.bars?.('tw', '2330', '2026-12-10', '2026-12-12', 'day'))?.bars,
        await plug.bars?.('tw', '2330', '2026-12-07', '2026-12-07', 'week'),
      ]).toEqual([
        [
          { close: 2315, high: 2330, low: 2280, open: 2300, t: '2026-12-10', volume: 25137280 },
          { close: 2260, high: 2335, low: 2255, open: 2330, t: '2026-12-12', volume: 29037807 },
        ],
        undefined,
      ])
    })

    it('候選 → 股票的清單裡代號或名稱有關鍵字的，同一檔留一筆；其餘的市場 → 空的', async () => {
      stubFetch([
        { stock_id: '2330', stock_name: '台積電', type: 'twse' },
        { stock_id: '2330', stock_name: '台積電', type: 'twse' },
        { stock_id: '2317', stock_name: '鴻海', type: 'twse' },
        { stock_id: '6488', stock_name: '環球晶', type: 'tpex' },
      ])
      const plug = finmind().connect({})
      expect([
        await plug.candidates?.('tw', '23'),
        await plug.candidates?.('tw', '環球'),
        await plug.candidates?.('us', 'AAPL'),
        params(0).dataset,
      ]).toEqual([
        [
          { market: 'tw', name: '台積電', symbol: '2330' },
          { market: 'tw', name: '鴻海', symbol: '2317' },
        ],
        [{ market: 'tw', name: '環球晶', symbol: '6488' }],
        [],
        'TaiwanStockInfo',
      ])
    })

    it('其餘的市場 → 沒有；讀不到或沒有資料 → 沒有', async () => {
      stubFetch([])
      const plug = finmind().connect({})
      const us = await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12')
      const empty = await plug.price?.('tw', '2330', '2026-12-10', '2026-12-12')
      stubFetch(DAILY, false)
      const failed = await finmind().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')
      expect([us, empty, failed]).toEqual([undefined, undefined, undefined])
    })
  })
})
