/** frankfurter.ts 的測試：法定貨幣照期間問，以美元計價、美元以歐元計價，交出期間裡每一天與開始以前最近的一筆；每一天的 K 棒一天一根、開高低收相同；其餘的市場與讀不到時沒有 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { frankfurter } from '../frankfurter'

/** 問到的網址 */
const asked: string[] = []

/**
 * 模擬的網路：照網址交出回答。
 * @param body 回答的內容
 * @param ok 讀得到
 */
function stubFetch(body: unknown, ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => body, ok }
  })
}

describe('frankfurter.ts', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('frankfurter', () => {
    it('新台幣 → 以美元計價，期間開始以前最近的一筆與期間裡每一天，往回多問幾天', async () => {
      stubFetch([
        { date: '2026-12-09', rate: 0.031 },
        { date: '2026-12-11', rate: 0.0312 },
        { date: '2026-12-12', rate: 0.0313 },
      ])
      const answer = await frankfurter()
        .connect({})
        .price?.('fiat', 'TWD', '2026-12-10', '2026-12-12')
      expect([answer, asked[0]]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'USD' },
          values: [
            ['2026-12-09', 0.031],
            ['2026-12-11', 0.0312],
            ['2026-12-12', 0.0313],
          ],
        },
        'https://api.frankfurter.dev/v2/rates?base=TWD&quotes=USD&from=2026-11-26&to=2026-12-12',
      ])
    })

    it('美元 → 以歐元計價；填了網址 → 問那一個網址', async () => {
      stubFetch([{ date: '2026-12-12', rate: 0.95 }])
      const answer = await frankfurter()
        .connect({ url: 'https://rates.example' })
        .price?.('fiat', 'USD', '2026-12-12', '2026-12-12')
      expect([answer?.quote.symbol, asked[0]?.startsWith('https://rates.example/')]).toEqual([
        'EUR',
        true,
      ])
    })

    it('每一天的 K 棒 → 期間裡每一天一根，開高低收都是那一天的匯率，由第一天問起；其餘的長度 → 沒有', async () => {
      stubFetch([
        { date: '2026-12-09', rate: 0.031 },
        { date: '2026-12-11', rate: 0.0312 },
      ])
      const plug = frankfurter().connect({})
      const answer = await plug.bars?.('fiat', 'TWD', '2026-12-10', '2026-12-12', 'day')
      expect([
        answer,
        asked[0],
        await plug.bars?.('fiat', 'TWD', '2026-12-10', '2026-12-12', 'week'),
      ]).toEqual([
        {
          bars: [{ close: 0.0312, high: 0.0312, low: 0.0312, open: 0.0312, t: '2026-12-11' }],
          quote: { market: 'fiat', symbol: 'USD' },
        },
        'https://api.frankfurter.dev/v2/rates?base=TWD&quotes=USD&from=2026-12-10&to=2026-12-12',
        undefined,
      ])
    })

    it('其餘的市場 → 沒有；讀不到 → 沒有', async () => {
      stubFetch({}, false)
      const plug = frankfurter().connect({})
      expect([
        await plug.price?.('tw', '2330', '2026-12-12', '2026-12-12'),
        await plug.price?.('fiat', 'JPY', '2026-12-12', '2026-12-12'),
      ]).toEqual([undefined, undefined])
    })
  })
})
