/** binance.ts 的測試：每一種幣問對 USDT 的交易對，USDT 當成美元，交出期間裡每一天與開始以前最近的一筆；一次交出的根數滿了往後接著問；每一種長度的 K 棒；USDT、其餘的市場與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { binance } from '../binance'

/** 問到的網址 */
const asked: string[] = []

/** 每一列是開始的那一刻、開、高、低、收與成交量，數字寫成字 */
const DAILY = [
  [Date.parse('2026-12-01T00:00:00Z'), '90000.00', '91000.00', '89000.00', '90500.00', '120.5'],
  [Date.parse('2026-12-10T00:00:00Z'), '90500.00', '92000.00', '90000.00', '91800.00', '98.1'],
  [Date.parse('2026-12-12T00:00:00Z'), '91800.00', '93000.00', '91000.00', '92500.00', '77.7'],
]

/**
 * 模擬的網路：照網址交出回答。
 * @param answer 網址 → 回答的內容
 * @param ok 讀得到
 */
function stubFetch(answer: (url: string) => unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => answer(url), ok }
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

describe('binance.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('binance', () => {
    it('比特幣的價格 → 問對 USDT 的日 K，以美元計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch(() => DAILY)
      const answer = await binance()
        .connect({})
        .price?.('crypto', 'BTC', '2026-12-10', '2026-12-12')
      expect([answer, params(0)]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'USD' },
          values: [
            ['2026-12-01', 90500],
            ['2026-12-10', 91800],
            ['2026-12-12', 92500],
          ],
        },
        {
          endTime: String(Date.parse('2026-12-13T00:00:00Z') - 1),
          interval: '1d',
          limit: '1000',
          startTime: String(Date.parse('2026-11-26T00:00:00Z')),
          symbol: 'BTCUSDT',
        },
      ])
    })

    it('一次交出的根數滿了 → 由最後一根的下一刻接著問', async () => {
      const start = Date.parse('2026-12-01T00:00:00Z')
      const full = Array.from({ length: 1000 }, (_, i) => [
        start + i * 60_000,
        '1',
        '1',
        '1',
        '1',
        '1',
      ])
      const rest = [[start + 1000 * 60_000, '2', '2', '2', '2', '2']]
      stubFetch(() => (asked.length === 1 ? full : rest))
      const answer = await binance()
        .connect({})
        .bars?.('crypto', 'BTC', '2026-12-01T00:00:00.000Z', '2026-12-01T23:59:00.000Z', 'minute')
      expect([answer?.bars.length, answer?.bars.at(-1)?.t, params(1).startTime]).toEqual([
        1001,
        '2026-12-01T16:40:00.000Z',
        String(start + 999 * 60_000 + 1),
      ])
    })

    it('每一種長度 → 換成 Binance 的寫法，週 K 的時間是那一週的第一天', async () => {
      stubFetch(() => [[Date.parse('2026-12-07T00:00:00Z'), '1', '2', '0.5', '1.5', '10']])
      const plug = binance().connect({})
      const week = await plug.bars?.('crypto', 'ETH', '2026-12-07', '2026-12-07', 'week')
      await plug.bars?.(
        'crypto',
        'ETH',
        '2026-12-07T00:00:00.000Z',
        '2026-12-07T00:00:00.000Z',
        'hour',
      )
      await plug.bars?.('crypto', 'ETH', '2026-12-01', '2026-12-01', 'month')
      expect([week?.bars, asked.map((_, i) => params(i).interval)]).toEqual([
        [{ close: 1.5, high: 2, low: 0.5, open: 1, t: '2026-12-07', volume: 10 }],
        ['1w', '1h', '1M'],
      ])
    })

    it('USDT、其餘的市場 → 沒有，也不問；讀不到 → 沒有', async () => {
      stubFetch(() => DAILY)
      const plug = binance().connect({})
      const answers = [
        await plug.price?.('crypto', 'USDT', '2026-12-10', '2026-12-12'),
        await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12'),
      ]
      stubFetch(() => ({ code: -1121, msg: 'Invalid symbol.' }), false)
      answers.push(await plug.price?.('crypto', 'NOPE', '2026-12-10', '2026-12-12'))
      expect([answers, asked.length]).toEqual([[undefined, undefined, undefined], 1])
    })
  })
})
