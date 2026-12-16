/** cnyes.ts 的測試：台灣與美國的股票與指數換成鉅亨的代號，台灣的以新台幣、美國的以美元計價，交出期間裡每一天與開始以前最近的一筆；分、日、週、月的 K 棒；其餘的市場、沒有的長度與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { cnyes } from '../cnyes'

/** 問到的網址 */
const asked: string[] = []

/** 每一根由新到舊：那一刻的秒、開、高、低、收與成交量 */
const DAILY = {
  c: [2260, 2315, 2280],
  h: [2335, 2330, 2335],
  l: [2255, 2280, 2270],
  o: [2330, 2300, 2270],
  s: 'ok',
  t: [
    Date.parse('2026-12-12T00:00:00Z') / 1000,
    Date.parse('2026-12-10T00:00:00Z') / 1000,
    Date.parse('2026-12-01T00:00:00Z') / 1000,
  ],
  v: [29037.807, null, 40249.937],
}

/**
 * 模擬的網路：照網址交出回答。
 * @param data 回答裡的 data
 * @param ok 讀得到
 */
function stubFetch(data: unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => ({ data, statusCode: 200 }), ok }
  })
}

/**
 * 問到的網址裡的一個參數。
 * @param i 第幾個問到的
 * @param name 參數的名稱
 * @returns 參數的值，沒有時是沒有
 */
function param(i: number, name: string): string | undefined {
  return new URL(asked[i] ?? 'https://x').searchParams.get(name) ?? undefined
}

describe('cnyes.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('cnyes', () => {
    it('台積電的價格 → 問鉅亨的日 K，由新到舊排回由舊到新，以新台幣計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch(DAILY)
      const answer = await cnyes().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')
      expect([
        answer,
        param(0, 'symbol'),
        param(0, 'resolution'),
        param(0, 'from'),
        param(0, 'to'),
      ]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'TWD' },
          values: [
            ['2026-12-01', 2280],
            ['2026-12-10', 2315],
            ['2026-12-12', 2260],
          ],
        },
        'TWS:2330:STOCK',
        'D',
        String(Math.floor((Date.parse('2026-12-13T00:00:00Z') - 1) / 1000)),
        String(Date.parse('2026-11-26T00:00:00Z') / 1000),
      ])
    })

    it('美國的股票與指數、台灣的指數 → 換成鉅亨的代號，美國的以美元計價', async () => {
      stubFetch(DAILY)
      const plug = cnyes().connect({})
      const apple = await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12')
      for (const [market, symbol] of [
        ['us', '^GSPC'],
        ['us', '^DJI'],
        ['tw', '^TWII'],
        ['tw', '^TWOII'],
      ] as const)
        await plug.price?.(market, symbol, '2026-12-10', '2026-12-12')
      expect([apple?.quote, asked.map((_, i) => param(i, 'symbol'))]).toEqual([
        { market: 'fiat', symbol: 'USD' },
        ['USS:AAPL:STOCK', 'GI:INX:INDEX', 'GI:DJI:INDEX', 'TWS:TSE01:INDEX', 'TWS:OTC01:INDEX'],
      ])
    })

    it('日 K → 期間裡的每一根，沒有成交量的那一根不帶成交量；分 K → 時間寫成世界時間；時 K → 沒有，也不問', async () => {
      stubFetch(DAILY)
      const plug = cnyes().connect({})
      const day = await plug.bars?.('tw', '2330', '2026-12-10', '2026-12-12', 'day')
      const minute = await plug.bars?.(
        'tw',
        '2330',
        '2026-12-01T00:00:00.000Z',
        '2026-12-12T00:00:00.000Z',
        'minute',
      )
      const hour = await plug.bars?.(
        'tw',
        '2330',
        '2026-12-01T00:00:00.000Z',
        '2026-12-12T00:00:00.000Z',
        'hour',
      )
      expect([
        day?.bars,
        minute?.bars[0]?.t,
        hour,
        asked.map((_, i) => param(i, 'resolution')),
      ]).toEqual([
        [
          { close: 2315, high: 2330, low: 2280, open: 2300, t: '2026-12-10' },
          { close: 2260, high: 2335, low: 2255, open: 2330, t: '2026-12-12', volume: 29037.807 },
        ],
        '2026-12-01T00:00:00.000Z',
        undefined,
        ['D', '1'],
      ])
    })

    it('加密貨幣 → 沒有，也不問；鉅亨查不到或讀不到 → 沒有', async () => {
      stubFetch({ s: 'no_data' })
      const plug = cnyes().connect({})
      const crypto = await plug.price?.('crypto', 'BTC', '2026-12-10', '2026-12-12')
      const none = await plug.price?.('tw', '9999', '2026-12-10', '2026-12-12')
      stubFetch(DAILY, false)
      const failed = await cnyes().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')
      expect([crypto, none, failed, asked.length]).toEqual([undefined, undefined, undefined, 2])
    })
  })
})
