/** kraken.ts 的測試：每一種幣問對美元的交易對，以美元計價，交出期間裡每一天與開始以前最近的一筆；交出的那一段沒有到開始的那一刻時沒有；分、時、日、週的 K 棒；其餘的長度、其餘的市場、錯誤與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { kraken } from '../kraken'

/** 問到的網址 */
const asked: string[] = []

/** 每一列是開始的那一刻的秒、開、高、低、收、均價、成交量與筆數，價格寫成字 */
const DAILY = [
  [
    Date.parse('2026-12-01T00:00:00Z') / 1000,
    '90000.0',
    '91000.0',
    '89000.0',
    '90500.0',
    '90100.0',
    '120.5',
    10,
  ],
  [
    Date.parse('2026-12-10T00:00:00Z') / 1000,
    '90500.0',
    '92000.0',
    '90000.0',
    '91800.0',
    '91000.0',
    '98.1',
    9,
  ],
  [
    Date.parse('2026-12-12T00:00:00Z') / 1000,
    '91800.0',
    '93000.0',
    '91000.0',
    '92500.0',
    '92000.0',
    '77.7',
    8,
  ],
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

/**
 * 問到的網址的查詢參數。
 * @param i 第幾個問到的
 * @returns 每一個參數
 */
function params(i: number): Record<string, string> {
  return Object.fromEntries(new URL(asked[i] ?? 'https://x').searchParams)
}

describe('kraken.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('kraken', () => {
    it('比特幣的價格 → 由往回多問的前一根問起，以美元計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch({ error: [], result: { last: 0, XXBTZUSD: DAILY } })
      const answer = await kraken().connect({}).price?.('crypto', 'BTC', '2026-12-10', '2026-12-12')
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
          interval: '1440',
          pair: 'BTCUSD',
          since: String(Date.parse('2026-11-25T00:00:00Z') / 1000),
        },
      ])
    })

    it('交出滿滿一段、最早的一根晚於開始的那一刻 → 沒有', async () => {
      const start = Date.parse('2026-12-01T00:00:00Z') / 1000
      const full = Array.from({ length: 720 }, (_, i) => [
        start + i * 60,
        '1',
        '1',
        '1',
        '1',
        '1',
        '1',
        1,
      ])
      stubFetch({ error: [], result: { last: 0, XXBTZUSD: full } })
      const answer = await kraken()
        .connect({})
        .bars?.('crypto', 'BTC', '2026-11-30T00:00:00.000Z', '2026-12-01T01:00:00.000Z', 'minute')
      expect(answer).toBeUndefined()
    })

    it('時 K、週 K → 換成 Kraken 的寫法，時 K 的時間寫成世界時間；月 K → 沒有，也不問', async () => {
      stubFetch({ error: [], result: { last: 0, XXBTZUSD: DAILY } })
      const plug = kraken().connect({})
      const hour = await plug.bars?.(
        'crypto',
        'BTC',
        '2026-12-10T00:00:00.000Z',
        '2026-12-10T00:00:00.000Z',
        'hour',
      )
      await plug.bars?.('crypto', 'BTC', '2026-12-07', '2026-12-07', 'week')
      const month = await plug.bars?.('crypto', 'BTC', '2026-12-01', '2026-12-01', 'month')
      expect([hour?.bars, month, asked.map((_, i) => params(i).interval)]).toEqual([
        [
          {
            close: 91800,
            high: 92000,
            low: 90000,
            open: 90500,
            t: '2026-12-10T00:00:00.000Z',
            volume: 98.1,
          },
        ],
        undefined,
        ['60', '10080'],
      ])
    })

    it('其餘的市場 → 沒有，也不問；交易對不存在的錯誤或讀不到 → 沒有', async () => {
      stubFetch({ error: ['EQuery:Unknown asset pair'], result: {} })
      const plug = kraken().connect({})
      const answers = [
        await plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12'),
        await plug.price?.('crypto', 'NOPE', '2026-12-10', '2026-12-12'),
      ]
      stubFetch({ error: [], result: { last: 0, XXBTZUSD: DAILY } }, false)
      answers.push(await plug.price?.('crypto', 'BTC', '2026-12-10', '2026-12-12'))
      expect([answers, asked.length]).toEqual([[undefined, undefined, undefined], 2])
    })
  })
})
