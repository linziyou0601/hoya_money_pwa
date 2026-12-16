/** coinbase.ts 的測試：每一種幣問對美元的交易對，以美元計價，由新到舊排回由舊到新，交出期間裡每一天與開始以前最近的一筆；一次交出的根數有上限時一段一段問；分、時、日的 K 棒；候選；其餘的長度、其餘的市場與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { coinbase } from '../coinbase'

/** 問到的網址 */
const asked: string[] = []

/** 每一列是開始的那一刻的秒、低、高、開、收與成交量，由新到舊 */
const DAILY = [
  [Date.parse('2026-12-12T00:00:00Z') / 1000, 91000, 93000, 91800, 92500, 77.7],
  [Date.parse('2026-12-10T00:00:00Z') / 1000, 90000, 92000, 90500, 91800, 98.1],
  [Date.parse('2026-12-01T00:00:00Z') / 1000, 89000, 91000, 90000, 90500, 120.5],
]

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

describe('coinbase.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('coinbase', () => {
    it('比特幣的價格 → 問對美元的日 K，以美元計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch(DAILY)
      const answer = await coinbase()
        .connect({})
        .price?.('crypto', 'BTC', '2026-12-10', '2026-12-12')
      expect([answer, asked]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'USD' },
          values: [
            ['2026-12-01', 90500],
            ['2026-12-10', 91800],
            ['2026-12-12', 92500],
          ],
        },
        [
          `https://api.exchange.coinbase.com/products/BTC-USD/candles?${new URLSearchParams({
            end: '2026-12-12T23:59:59.999Z',
            granularity: '86400',
            start: '2026-11-26T00:00:00.000Z',
          })}`,
        ],
      ])
    })

    it('分 K 的期間超過一次交出的根數 → 一段一段往後問；超過問的次數的上限 → 沒有，也不問', async () => {
      stubFetch([[Date.parse('2026-12-01T00:00:00Z') / 1000, 1, 2, 1, 1.5, 3]])
      const plug = coinbase().connect({})
      const hours = await plug.bars?.(
        'crypto',
        'BTC',
        '2026-12-01T00:00:00.000Z',
        '2026-12-01T09:59:00.000Z',
        'minute',
      )
      const pages = asked.length
      const days = await plug.bars?.(
        'crypto',
        'BTC',
        '2026-12-01T00:00:00.000Z',
        '2026-12-04T00:00:00.000Z',
        'minute',
      )
      expect([hours?.bars.length, pages, days, asked.length]).toEqual([2, 2, undefined, 2])
    })

    it('週 K、其餘的市場 → 沒有，也不問；讀不到 → 沒有', async () => {
      stubFetch(DAILY, false)
      const plug = coinbase().connect({})
      expect([
        await plug.bars?.('crypto', 'BTC', '2026-12-07', '2026-12-07', 'week'),
        await plug.price?.('tw', '2330', '2026-12-10', '2026-12-12'),
        asked.length,
        await plug.price?.('crypto', 'BTC', '2026-12-10', '2026-12-12'),
      ]).toEqual([undefined, undefined, 0, undefined])
    })

    it('候選 → 加密貨幣裡代號或名稱有關鍵字的，不分大小寫；其餘的市場 → 空的', async () => {
      stubFetch([
        { details: { type: 'crypto' }, id: 'BTC', name: 'Bitcoin' },
        { details: { type: 'crypto' }, id: 'WBTC', name: 'Wrapped Bitcoin' },
        { details: { type: 'fiat' }, id: 'USD', name: 'United States Dollar' },
        { details: { type: 'crypto' }, id: 'ETH', name: 'Ethereum' },
      ])
      const plug = coinbase().connect({})
      expect([
        await plug.candidates?.('crypto', 'bitcoin'),
        await plug.candidates?.('fiat', 'usd'),
      ]).toEqual([
        [
          { market: 'crypto', name: 'Bitcoin', symbol: 'BTC' },
          { market: 'crypto', name: 'Wrapped Bitcoin', symbol: 'WBTC' },
        ],
        [],
      ])
    })
  })
})
