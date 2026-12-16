/** Frankfurter：各國央行公布的匯率，回答法定貨幣每一天的價格與每一天一根的 K 棒，一天只公布一個匯率，所以一根的開高低收相同；每一種貨幣以美元計價，美元自己以歐元計價，帳本的換算在美元會合；網址選填，可以換成自己架的同一套服務 */

import type { Bar } from '@/types/fact'
import type { Plug, PricePoint, Quote } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { barsAnswerOf, priceAnswerOf, reachOf } from '@/utils/ledger/market'
import { isRecord, isText } from '@/utils/ledger/value'

/** 預設的網址 */
const BASE = 'https://api.frankfurter.dev/v2'

/** 會合的貨幣：每一種以它計價 */
const HUB = 'USD'

/** 會合的貨幣自己以什麼計價 */
const HUB_QUOTE = 'EUR'

/**
 * 回答裡每一天的值：日期是字、匯率是數字的那幾天。
 * @param body 回答
 * @returns 每一天的值
 */
function pointsOf(body: unknown): PricePoint[] {
  if (!Array.isArray(body)) return []
  const rows: unknown[] = body
  return rows.flatMap((row): PricePoint[] =>
    isRecord(row) && isText(row.date) && typeof row.rate === 'number' ? [[row.date, row.rate]] : [],
  )
}

/**
 * 一刻的日期。
 * @param ms 世界時間的毫秒
 * @returns 日期，YYYY-MM-DD
 */
function dateOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/**
 * 問一種貨幣一段時間裡每一天的匯率。
 * @param url 網址，沒有時是預設的
 * @param market 市場
 * @param symbol 貨幣的代號
 * @param reach 開始與結束的那一刻，世界時間的毫秒
 * @returns 每一天的值與以什麼計價；其餘的市場與讀不到時是沒有
 */
async function ratesOf(
  url: string | undefined,
  market: string,
  symbol: string,
  reach: [number, number],
): Promise<{ points: PricePoint[]; quote: Quote } | undefined> {
  if (market !== BUILTIN_MARKETS.fiat.key) return undefined
  const quote = symbol === HUB ? HUB_QUOTE : HUB
  const response = await fetch(
    `${url ?? BASE}/rates?base=${encodeURIComponent(symbol)}&quotes=${quote}&from=${dateOf(reach[0])}&to=${dateOf(reach[1])}`,
  )
  return response.ok
    ? {
        points: pointsOf(await response.json()),
        quote: { market: BUILTIN_MARKETS.fiat.key, symbol: quote },
      }
    : undefined
}

/**
 * Frankfurter 的實作。
 * @returns 資料源的實作：只回答法定貨幣的價格與每一天一根的 K 棒，不用金鑰
 */
export function frankfurter(): Plug {
  return {
    connect: ({ url }) => ({
      // 每一天一根：開高低收都是那一天的匯率；其餘的長度答不出來
      bars: async (market, symbol, since, until, span) => {
        if (span !== 'day') return undefined
        const rates = await ratesOf(url, market, symbol, reachOf(since, until, span))
        return barsAnswerOf(
          rates?.points.map(([t, rate]): Bar => ({
            close: rate,
            high: rate,
            low: rate,
            open: rate,
            t,
          })),
          rates?.quote,
          since,
          until,
        )
      },

      // 期間裡每一天，加上期間開始以前最近的一筆
      price: async (market, symbol, since, until) => {
        const rates = await ratesOf(url, market, symbol, reachOf(since, until))
        return priceAnswerOf(rates?.points ?? [], rates?.quote, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'frankfurter',
    markets: [BUILTIN_MARKETS.fiat],
    on: true,
  }
}
