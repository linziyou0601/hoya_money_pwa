/** coingecko.ts 的測試：代號先搜尋成識別，問由往回多問的那一天到今天每一天的價格，以美元計價；零時的一筆算前一天，同一天留最後一筆；候選；搜尋不到、其餘的市場與讀不到時沒有 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { coingecko } from '../coingecko'

/** 問到的網址 */
const asked: string[] = []

/** 搜尋的結果：同一個代號有好幾種，照市值排名排序 */
const SEARCH = {
  coins: [
    { id: 'bitcoin', name: 'Bitcoin', symbol: 'btc' },
    { id: 'bitcoin-copy', name: 'Bitcoin Copy', symbol: 'btc' },
    { id: 'wrapped-bitcoin', name: 'Wrapped Bitcoin', symbol: 'wbtc' },
    { id: 'odd', name: 'Odd', symbol: 'a-b' },
  ],
}

/** 每一天零時的價格與現在的價格：那一刻的毫秒與價格 */
const CHART = {
  prices: [
    [Date.parse('2026-12-02T00:00:00Z'), 90500],
    [Date.parse('2026-12-11T00:00:00Z'), 91800],
    [Date.parse('2026-12-12T00:00:00Z'), 92000],
    [Date.parse('2026-12-12T08:00:00Z'), 92500],
  ],
}

/**
 * 模擬的網路：搜尋交出搜尋的結果，其餘交出價格。
 * @param ok 讀得到
 */
function stubFetch(ok = true): void {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    return { json: async () => (url.includes('/search?') ? SEARCH : CHART), ok }
  })
}

describe('coingecko.ts', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2026-12-12T08:00:00Z'), toFake: ['Date'] })
  })

  // 每一個測試之後還原
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    asked.length = 0
  })

  describe('coingecko', () => {
    it('比特幣的價格 → 搜尋成排名最前的識別，問到今天每一天，零時的一筆算前一天，以美元計價', async () => {
      stubFetch()
      const answer = await coingecko()
        .connect({})
        .price?.('crypto', 'BTC', '2026-12-10', '2026-12-12')
      expect([answer, asked]).toEqual([
        {
          quote: { market: 'fiat', symbol: 'USD' },
          values: [
            ['2026-12-01', 90500],
            ['2026-12-10', 91800],
            ['2026-12-11', 92000],
            ['2026-12-12', 92500],
          ],
        },
        [
          'https://api.coingecko.com/api/v3/search?query=BTC',
          'https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=18&interval=daily',
        ],
      ])
    })

    it('候選 → 搜尋的結果同一個代號留一種，代號寫成大寫，照市場的寫法；其餘的市場 → 空的', async () => {
      stubFetch()
      const plug = coingecko().connect({})
      expect([
        await plug.candidates?.('crypto', 'bitcoin'),
        await plug.candidates?.('us', 'bitcoin'),
      ]).toEqual([
        [
          { market: 'crypto', name: 'Bitcoin', symbol: 'BTC' },
          { market: 'crypto', name: 'Wrapped Bitcoin', symbol: 'WBTC' },
        ],
        [],
      ])
    })

    it('搜尋不到 → 沒有；其餘的市場 → 沒有，也不問；讀不到 → 沒有', async () => {
      stubFetch()
      const plug = coingecko().connect({})
      const answers = [
        await plug.price?.('crypto', 'NOPE', '2026-12-10', '2026-12-12'),
        await plug.price?.('tw', '2330', '2026-12-10', '2026-12-12'),
      ]
      const searched = asked.length
      stubFetch(false)
      answers.push(await plug.price?.('crypto', 'BTC', '2026-12-10', '2026-12-12'))
      expect([answers, searched]).toEqual([[undefined, undefined, undefined], 1])
    })
  })
})
