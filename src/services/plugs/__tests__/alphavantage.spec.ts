/** alphavantage.ts 的測試：美國股市的股票問最近的每一天，金鑰帶在 apikey，以美元計價；交出的那一段沒有到期間開始以前時沒有；日 K、候選；指數、其餘的市場與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { alphavantage } from '../alphavantage'

/** 問到的網址 */
const asked: string[] = []

/** 每一天的開高低收與成交量 */
const SERIES = {
  '2026-12-01': {
    '1. open': '350.99',
    '2. high': '351.72',
    '3. low': '348.45',
    '4. close': '351.19',
    '5. volume': '38480700',
  },
  '2026-12-10': {
    '1. open': '348.82',
    '2. high': '352.16',
    '3. low': '345.33',
    '4. close': '349.46',
    '5. volume': '29904146',
  },
  '2026-12-11': {
    '1. open': '349.76',
    '2. high': '350.92',
    '3. low': '344.27',
    '4. close': '345.87',
    '5. volume': '33381662',
  },
}

/**
 * 模擬的網路：每一個網址交出同一份回答。
 * @param body 回答的內容
 * @param ok 讀得到
 */
function stubFetch(body: unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => body, ok }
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

describe('alphavantage.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('alphavantage', () => {
    it('蘋果的價格 → 帶著金鑰問最近的每一天，以美元計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch({ 'Time Series (Daily)': SERIES })
      const answer = await alphavantage()
        .connect({ secret: 'key' })
        .price?.('us', 'AAPL', '2026-12-10', '2026-12-12')
      expect([answer, params(0)]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'USD' },
          values: [
            ['2026-12-01', 351.19],
            ['2026-12-10', 349.46],
            ['2026-12-11', 345.87],
          ],
        },
        { apikey: 'key', function: 'TIME_SERIES_DAILY', outputsize: 'compact', symbol: 'AAPL' },
      ])
    })

    it('交出滿滿一段、最早的一天晚於往回多問的那一天 → 沒有；早於那一天 → 期間開始以前最近的一筆與期間裡每一天', async () => {
      const full = Object.fromEntries(
        Array.from({ length: 100 }, (_, i) => [
          new Date(Date.UTC(2026, 7, 1 + i)).toISOString().slice(0, 10),
          SERIES['2026-12-10'],
        ]),
      )
      stubFetch({ 'Time Series (Daily)': full })
      const plug = alphavantage().connect({ secret: 'key' })
      expect([
        await plug.price?.('us', 'AAPL', '2026-08-01', '2026-11-08'),
        (await plug.price?.('us', 'AAPL', '2026-08-20', '2026-11-08'))?.values.length,
      ]).toEqual([undefined, 82])
    })

    it('日 K → 期間裡的每一根，帶著成交量；週 K → 沒有', async () => {
      stubFetch({ 'Time Series (Daily)': SERIES })
      const plug = alphavantage().connect({ secret: 'key' })
      expect([
        (await plug.bars?.('us', 'AAPL', '2026-12-10', '2026-12-10', 'day'))?.bars,
        await plug.bars?.('us', 'AAPL', '2026-12-07', '2026-12-07', 'week'),
      ]).toEqual([
        [
          {
            close: 349.46,
            high: 352.16,
            low: 345.33,
            open: 348.82,
            t: '2026-12-10',
            volume: 29904146,
          },
        ],
        undefined,
      ])
    })

    it('候選 → 美國的、代號照市場的寫法的每一檔；其餘的市場 → 空的', async () => {
      stubFetch({
        bestMatches: [
          { '1. symbol': 'AAPL', '2. name': 'Apple Inc', '4. region': 'United States' },
          { '1. symbol': 'AAPL.TRT', '2. name': 'Apple CDR', '4. region': 'Toronto' },
          {
            '1. symbol': 'APLE',
            '2. name': 'Apple Hospitality REIT Inc',
            '4. region': 'United States',
          },
        ],
      })
      const plug = alphavantage().connect({ secret: 'key' })
      expect([
        await plug.candidates?.('us', 'apple'),
        await plug.candidates?.('tw', 'apple'),
        params(0),
      ]).toEqual([
        [
          { market: 'us', name: 'Apple Inc', symbol: 'AAPL' },
          { market: 'us', name: 'Apple Hospitality REIT Inc', symbol: 'APLE' },
        ],
        [],
        { apikey: 'key', function: 'SYMBOL_SEARCH', keywords: 'apple' },
      ])
    })

    it('指數、其餘的市場 → 沒有，也不問；超過次數的說明或讀不到 → 沒有', async () => {
      stubFetch({ Information: 'rate limit' })
      const plug = alphavantage().connect({ secret: 'key' })
      const answers = [
        await plug.price?.('us', '^GSPC', '2026-12-10', '2026-12-12'),
        await plug.price?.('tw', '2330', '2026-12-10', '2026-12-12'),
        await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12'),
      ]
      stubFetch({ 'Time Series (Daily)': SERIES }, false)
      answers.push(await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12'))
      expect([answers, asked.length]).toEqual([[undefined, undefined, undefined, undefined], 2])
    })
  })
})
