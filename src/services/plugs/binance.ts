/** Binance：公開行情的 K 線，回答加密貨幣的價格與分、時、日、週、月的 K 棒。每一種幣問它對 USDT 的交易對，USDT 當成美元，以美元計價，USDT 自己由排在後面的資料源回答 */

import type { Bar } from '@/types/fact'
import type { BarSpan, Plug } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { barsAnswerOf, barTimeOf, closesOf, priceAnswerOf, reachOf } from '@/utils/ledger/market'

/** K 線的網址 */
const BASE = 'https://data-api.binance.vision/api/v3/klines'

/** 交易對的另一邊 */
const PAIR = 'USDT'

/** 一次最多交出幾根 */
const PAGE = 1000

/** 最多問幾次：期間更長時交給排在後面的資料源 */
const PAGE_LIMIT = 10

/** K 棒的長度在 Binance 的寫法 */
const INTERVALS: Record<BarSpan, string> = {
  day: '1d',
  hour: '1h',
  minute: '1m',
  month: '1M',
  week: '1w',
}

/** 計價的單位：USDT 當成美元 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'USD' }

/**
 * 問一段期間的 K 棒：一次交出的根數有上限，由開始一段一段往後問到結束。
 * @param symbol 幣的代號
 * @param span K 棒一根多長
 * @param reach 開始與結束的那一刻，毫秒
 * @returns 每一根，照時間排序；讀不到或問的次數超過上限時是沒有
 */
async function barsOf(
  symbol: string,
  span: BarSpan,
  reach: [number, number],
): Promise<Bar[] | undefined> {
  const bars: Bar[] = []
  for (let start = reach[0], page = 0; start <= reach[1]; page++) {
    if (page >= PAGE_LIMIT) return undefined
    const query = new URLSearchParams({
      endTime: String(reach[1]),
      interval: INTERVALS[span],
      limit: String(PAGE),
      startTime: String(start),
      symbol: `${symbol}${PAIR}`,
    })
    const response = await fetch(`${BASE}?${query}`)
    if (!response.ok) return undefined
    const body: unknown = await response.json()
    const rows: unknown[] = Array.isArray(body) ? body : []

    // 每一列是開始的那一刻、開、高、低、收與成交量，數字寫成字
    for (const row of rows) {
      if (!Array.isArray(row) || typeof row[0] !== 'number') continue
      start = row[0] + 1
      const open = Number(row[1])
      const high = Number(row[2])
      const low = Number(row[3])
      const close = Number(row[4])
      const volume = Number(row[5])
      if (![open, high, low, close].every(Number.isFinite)) continue
      const t = barTimeOf(row[0], span)
      bars.push({ close, high, low, open, t, ...(Number.isFinite(volume) ? { volume } : {}) })
    }
    if (rows.length < PAGE) break
  }
  return bars
}

/**
 * Binance 的實作。
 * @returns 資料源的實作：回答加密貨幣，不用金鑰
 */
export function binance(): Plug {
  const coins = BUILTIN_MARKETS.crypto
  return {
    connect: () => ({
      bars: async (market, symbol, since, until, span) => {
        if (market !== coins.key || symbol === PAIR) return undefined
        const bars = await barsOf(symbol, span, reachOf(since, until, span))
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      price: async (market, symbol, since, until) => {
        if (market !== coins.key || symbol === PAIR) return undefined
        const bars = await barsOf(symbol, 'day', reachOf(since, until))
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'binance',
    markets: [coins],
    on: true,
  }
}
