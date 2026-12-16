/** Kraken：交易所的公開 K 線，回答加密貨幣的價格與分、時、日、週的 K 棒，每一種幣問它對美元的交易對，以美元計價；交易所交出最近的一段，期間早於那一段時交給排在後面的資料源 */

import type { Bar } from '@/types/fact'
import type { BarSpan, Plug } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { barsAnswerOf, barTimeOf, closesOf, priceAnswerOf, reachOf } from '@/utils/ledger/market'
import { isFiniteNumber, isRecord } from '@/utils/ledger/value'

/** K 線的網址 */
const BASE = 'https://api.kraken.com/0/public/OHLC'

/** 一次最多交出最近的幾根 */
const ROWS = 720

/** K 棒的長度在 Kraken 的寫法：一根幾分鐘 */
const INTERVALS: Partial<Record<BarSpan, number>> = {
  day: 1440,
  hour: 60,
  minute: 1,
  week: 10_080,
}

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'USD' }

/**
 * 問一段期間的 K 棒：由開始的前一根問起，交出的那一段沒有到開始的那一刻時答不出來。
 * @param symbol 幣的代號
 * @param span K 棒一根多長
 * @param reach 開始與結束的那一刻，毫秒
 * @returns 每一根，照時間排序；讀不到、Kraken 沒有這個長度或期間早於交出的那一段時是沒有
 */
async function barsOf(
  symbol: string,
  span: BarSpan,
  reach: [number, number],
): Promise<Bar[] | undefined> {
  const minutes = INTERVALS[span]
  if (minutes === undefined) return undefined
  const query = new URLSearchParams({
    interval: String(minutes),
    pair: `${symbol}USD`,
    since: String(Math.floor(reach[0] / 1000) - minutes * 60),
  })
  const response = await fetch(`${BASE}?${query}`)
  if (!response.ok) return undefined
  const body: unknown = await response.json()
  if (!isRecord(body) || !isRecord(body.result)) return undefined
  if (Array.isArray(body.error) && body.error.length) return undefined
  const rows: unknown[] = Object.values(body.result).find(Array.isArray) ?? []

  // 每一列是開始的那一刻的秒、開、高、低、收、均價與成交量，價格寫成字
  const bars: Bar[] = []
  for (const row of rows) {
    if (!Array.isArray(row) || !isFiniteNumber(row[0]) || row[0] * 1000 > reach[1]) continue
    const open = Number(row[1])
    const high = Number(row[2])
    const low = Number(row[3])
    const close = Number(row[4])
    const volume = Number(row[6])
    if (![open, high, low, close].every(Number.isFinite)) continue
    const t = barTimeOf(row[0] * 1000, span)
    bars.push({ close, high, low, open, t, ...(Number.isFinite(volume) ? { volume } : {}) })
  }

  // 交出的那一段沒有到開始的那一刻
  const first = rows[0]
  const late = Array.isArray(first) && isFiniteNumber(first[0]) && first[0] * 1000 > reach[0]
  return late && rows.length >= ROWS ? undefined : bars.sort((a, b) => (a.t < b.t ? -1 : 1))
}

/**
 * Kraken 的實作。
 * @returns 資料源的實作：回答加密貨幣，不用金鑰
 */
export function kraken(): Plug {
  const coins = BUILTIN_MARKETS.crypto
  return {
    connect: () => ({
      bars: async (market, symbol, since, until, span) => {
        if (market !== coins.key) return undefined
        const bars = await barsOf(symbol, span, reachOf(since, until, span))
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      price: async (market, symbol, since, until) => {
        if (market !== coins.key) return undefined
        const bars = await barsOf(symbol, 'day', reachOf(since, until))
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'kraken',
    markets: [coins],
    on: true,
  }
}
