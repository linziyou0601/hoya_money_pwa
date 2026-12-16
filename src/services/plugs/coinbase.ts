/** Coinbase：交易所的公開 K 線，回答加密貨幣的價格與分、時、日的 K 棒，每一種幣問它對美元的交易對，以美元計價；候選照交易所列出的加密貨幣 */

import type { Bar } from '@/types/fact'
import type { BarSpan, Plug } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { barsAnswerOf, barTimeOf, closesOf, priceAnswerOf, reachOf } from '@/utils/ledger/market'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'

/** 交易所的網址 */
const BASE = 'https://api.exchange.coinbase.com'

/** 一次最多交出幾根 */
const PAGE = 300

/** 最多問幾次：期間更長時交給排在後面的資料源 */
const PAGE_LIMIT = 10

/** K 棒的長度在 Coinbase 的寫法：一根幾秒 */
const GRANULARITY: Partial<Record<BarSpan, number>> = { day: 86_400, hour: 3_600, minute: 60 }

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'USD' }

/**
 * 問一段期間的 K 棒：一次交出的根數有上限，由開始一段一段往後問到結束。
 * @param symbol 幣的代號
 * @param span K 棒一根多長
 * @param reach 開始與結束的那一刻，毫秒
 * @returns 每一根，照時間排序；讀不到、Coinbase 沒有這個長度或問的次數超過上限時是沒有
 */
async function barsOf(
  symbol: string,
  span: BarSpan,
  reach: [number, number],
): Promise<Bar[] | undefined> {
  const seconds = GRANULARITY[span]
  if (seconds === undefined) return undefined
  const step = seconds * 1000
  const pages = Math.ceil((reach[1] - reach[0] + step) / (PAGE * step))
  if (pages > PAGE_LIMIT) return undefined

  // 一段一段往後問
  const bars: Bar[] = []
  for (let page = 0; page < pages; page++) {
    const start = reach[0] + page * PAGE * step
    const query = new URLSearchParams({
      end: new Date(Math.min(reach[1], start + (PAGE - 1) * step)).toISOString(),
      granularity: String(seconds),
      start: new Date(start).toISOString(),
    })
    const response = await fetch(
      `${BASE}/products/${encodeURIComponent(symbol)}-USD/candles?${query}`,
    )
    if (!response.ok) return undefined
    const body: unknown = await response.json()
    const rows: unknown[] = Array.isArray(body) ? body : []

    // 每一列是開始的那一刻的秒、低、高、開、收與成交量，由新到舊
    for (const row of rows) {
      if (!Array.isArray(row)) continue
      const [time, low, high, open, close, volume] = row
      if (!isFiniteNumber(time) || !isFiniteNumber(open) || !isFiniteNumber(high)) continue
      if (!isFiniteNumber(low) || !isFiniteNumber(close)) continue
      const t = barTimeOf(time * 1000, span)
      bars.push({ close, high, low, open, t, ...(isFiniteNumber(volume) ? { volume } : {}) })
    }
  }
  return bars.sort((a, b) => (a.t < b.t ? -1 : 1))
}

/**
 * Coinbase 的實作。
 * @returns 資料源的實作：回答加密貨幣，不用金鑰
 */
export function coinbase(): Plug {
  const coins = BUILTIN_MARKETS.crypto
  return {
    connect: () => ({
      bars: async (market, symbol, since, until, span) => {
        if (market !== coins.key) return undefined
        const bars = await barsOf(symbol, span, reachOf(since, until, span))
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      candidates: async (market, query) => {
        if (market !== coins.key) return []
        const response = await fetch(`${BASE}/currencies`)
        const body: unknown = response.ok ? await response.json() : undefined
        const rows: unknown[] = Array.isArray(body) ? body : []

        // 加密貨幣裡代號或名稱有關鍵字的，不分大小寫
        const lower = query.toLowerCase()
        return rows.flatMap((row) => {
          if (!isRecord(row) || !isRecord(row.details) || row.details.type !== 'crypto') return []
          const { id: symbol, name } = row
          if (!isText(symbol) || !isText(name) || !coins.symbol.test(symbol)) return []
          const hit = symbol.toLowerCase().includes(lower) || name.toLowerCase().includes(lower)
          return hit ? [{ market: coins.key, name, symbol }] : []
        })
      },
      price: async (market, symbol, since, until) => {
        if (market !== coins.key) return undefined
        const bars = await barsOf(symbol, 'day', reachOf(since, until))
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'coinbase',
    markets: [coins],
    on: true,
  }
}
