/** twse.ts 的測試：上市股票一個月問一次，民國年換成西元年，以新台幣計價，交出期間裡每一天與開始以前最近的一筆；日 K、候選、隔一段時間再問；指數、其餘的市場、太長的期間與讀不到時沒有 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { twse } from '../twse'

/** 問到的網址與那一刻 */
const asked: Array<{ url: string; at: number }> = []

/** 每一個月的每日成交：網址裡的日期 → 每一列 */
const MONTHS: Record<string, string[][]> = {
  '20261101': [['115/11/27', '30,000', '-', '2,200.00', '2,250.00', '2,190.00', '2,240.00']],
  '20261201': [
    ['115/12/01', '40,249,937', '-', '2,270.00', '2,335.00', '2,270.00', '2,280.00'],
    ['115/12/10', '25,137,280', '-', '2,300.00', '2,330.00', '2,280.00', '2,315.00'],
    ['115/12/11', '--', '-', '--', '--', '--', '--'],
    ['115/12/12', '29,037,807', '-', '2,330.00', '2,335.00', '2,255.00', '2,260.00'],
  ],
}

/**
 * 模擬的網路：照網址交出回答，記下問到的網址與那一刻。
 * @param answer 網址 → 回答的內容
 * @param ok 讀得到
 */
function stubFetch(answer: (url: string) => unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push({ at: Date.now(), url })
    return { json: async () => answer(url), ok }
  })
}

/**
 * 每日成交的回答：照網址裡的日期交出那個月的每一列。
 * @param url 網址
 * @returns 回答
 */
function monthly(url: string): unknown {
  const rows = MONTHS[new URL(url).searchParams.get('date') ?? '']
  return rows ? { data: rows, stat: 'OK' } : { stat: '很抱歉，沒有符合條件的資料!' }
}

/**
 * 等到每一次隔開的請求都問完。
 * @param run 正在問的
 * @returns 問到的
 */
async function settled<T>(run: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync()
  return run
}

describe('twse.ts', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('twse', () => {
    it('台積電的價格 → 往回多問的那個月與這個月各問一次，以新台幣計價，期間開始以前最近的一筆與期間裡每一天', async () => {
      stubFetch(monthly)
      const answer = await settled(
        Promise.resolve(twse().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')),
      )
      expect([answer, asked.map((a) => a.url)]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'TWD' },
          values: [
            ['2026-12-01', 2280],
            ['2026-12-10', 2315],
            ['2026-12-12', 2260],
          ],
        },
        [
          'https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&date=20261101&stockNo=2330',
          'https://www.twse.com.tw/exchangeReport/STOCK_DAY?response=json&date=20261201&stockNo=2330',
        ],
      ])
    })

    it('連續的請求 → 每一次和上一次隔一段時間', async () => {
      stubFetch(monthly)
      await settled(
        Promise.resolve(twse().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')),
      )
      const [first, second] = asked
      expect((second?.at ?? 0) - (first?.at ?? 0)).toBeGreaterThanOrEqual(2500)
    })

    it('日 K → 期間裡的每一根，帶著成交股數；週 K → 沒有', async () => {
      stubFetch(monthly)
      const plug = twse().connect({})
      const day = await settled(
        Promise.resolve(plug.bars?.('tw', '2330', '2026-12-10', '2026-12-12', 'day')),
      )
      const week = await settled(
        Promise.resolve(plug.bars?.('tw', '2330', '2026-12-07', '2026-12-07', 'week')),
      )
      expect([day?.bars, week]).toEqual([
        [
          { close: 2315, high: 2330, low: 2280, open: 2300, t: '2026-12-10', volume: 25137280 },
          { close: 2260, high: 2335, low: 2255, open: 2330, t: '2026-12-12', volume: 29037807 },
        ],
        undefined,
      ])
    })

    it('候選 → 代號查詢的每一筆分成代號與名稱，查不到的那一句不留；其餘的市場 → 空的', async () => {
      stubFetch(() => ({ suggestions: ['2330\t台積電', '2330R\t台積甲', '(無符合之代碼或名稱)'] }))
      const plug = twse().connect({})
      const found = await settled(Promise.resolve(plug.candidates?.('tw', '台積')))
      const other = await settled(Promise.resolve(plug.candidates?.('us', 'AAPL')))
      expect([found, other, asked.map((a) => a.url)]).toEqual([
        [
          { market: 'tw', name: '台積電', symbol: '2330' },
          { market: 'tw', name: '台積甲', symbol: '2330R' },
        ],
        [],
        [`https://www.twse.com.tw/zh/api/codeQuery?query=${encodeURIComponent('台積')}`],
      ])
    })

    it('指數、其餘的市場、超過幾個月的期間 → 沒有，也不問', async () => {
      stubFetch(monthly)
      const plug = twse().connect({})
      const answers = await settled(
        Promise.all([
          plug.price?.('tw', '^TWII', '2026-12-10', '2026-12-12'),
          plug.price?.('us', 'AAPL', '2026-12-10', '2026-12-12'),
          plug.price?.('tw', '2330', '2026-01-10', '2026-12-12'),
        ]),
      )
      expect([answers, asked]).toEqual([[undefined, undefined, undefined], []])
    })

    it('上櫃股票查不到資料 → 沒有；讀不到 → 沒有', async () => {
      stubFetch(() => ({ stat: '很抱歉，沒有符合條件的資料!' }))
      const missing = await settled(
        Promise.resolve(twse().connect({}).price?.('tw', '6488', '2026-12-10', '2026-12-12')),
      )
      stubFetch(monthly, false)
      const failed = await settled(
        Promise.resolve(twse().connect({}).price?.('tw', '2330', '2026-12-10', '2026-12-12')),
      )
      expect([missing, failed]).toEqual([undefined, undefined])
    })
  })
})
