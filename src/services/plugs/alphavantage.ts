/** Alpha Vantage：美國股市的股票每一天的價格與日 K，以美元計價，候選照代號搜尋；金鑰必填，放在查詢字串的 apikey。免費的金鑰交出最近的一段，期間早於那一段時交給排在後面的資料源 */

import type { Bar } from '@/types/fact'
import type { Plug } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import {
  barsAnswerOf,
  closesOf,
  isIndexSymbol,
  priceAnswerOf,
  reachOf,
} from '@/utils/ledger/market'
import { isRecord, isText } from '@/utils/ledger/value'

/** 查詢的網址 */
const BASE = 'https://www.alphavantage.co/query'

/** 免費的金鑰一次交出最近的幾天 */
const COMPACT = 100

/** 候選的地區 */
const REGION = 'United States'

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'USD' }

/**
 * 問一個功能。
 * @param params 查詢的參數
 * @param secret 金鑰
 * @returns 回答，讀不到時是沒有
 */
async function ask(params: Record<string, string>, secret: string): Promise<unknown> {
  const response = await fetch(`${BASE}?${new URLSearchParams({ ...params, apikey: secret })}`)
  return response.ok ? response.json() : undefined
}

/**
 * 一檔股票由開始到結束的每一根日 K。
 * @param symbol 代號
 * @param start 開始的那一天
 * @param secret 金鑰
 * @returns 每一根日 K，照日期排序；讀不到、一根都沒有或交出的那一段沒有到開始的那一天時是沒有
 */
async function dailyOf(symbol: string, start: string, secret: string): Promise<Bar[] | undefined> {
  const body = await ask({ function: 'TIME_SERIES_DAILY', outputsize: 'compact', symbol }, secret)
  const series = isRecord(body) ? body['Time Series (Daily)'] : undefined
  if (!isRecord(series)) return undefined

  // 每一天的開高低收與成交量都寫成字
  const bars = Object.entries(series)
    .flatMap(([t, row]): Bar[] => {
      if (!isRecord(row)) return []
      const open = Number(row['1. open'])
      const high = Number(row['2. high'])
      const low = Number(row['3. low'])
      const close = Number(row['4. close'])
      const volume = Number(row['5. volume'])
      if (![open, high, low, close].every(Number.isFinite)) return []
      return [{ close, high, low, open, t, ...(Number.isFinite(volume) ? { volume } : {}) }]
    })
    .sort((a, b) => (a.t < b.t ? -1 : 1))

  // 交出最近的一段：開始的那一天比那一段早時答不出來
  const first = bars[0]?.t
  return first !== undefined && (bars.length < COMPACT || first <= start) ? bars : undefined
}

/**
 * Alpha Vantage 的實作。
 * @returns 資料源的實作：回答美國股市的股票，金鑰必填
 */
export function alphavantage(): Plug {
  const us = BUILTIN_MARKETS.us
  const isStock = (market: string, symbol: string): boolean =>
    market === us.key && !isIndexSymbol(symbol)
  return {
    connect: ({ secret = '' }) => ({
      bars: async (market, symbol, since, until, span) => {
        if (!isStock(market, symbol) || span !== 'day') return undefined
        const bars = await dailyOf(symbol, since, secret)
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      candidates: async (market, query) => {
        if (market !== us.key) return []
        const body = await ask({ function: 'SYMBOL_SEARCH', keywords: query }, secret)
        const rows: unknown[] =
          isRecord(body) && Array.isArray(body.bestMatches) ? body.bestMatches : []

        // 美國的、代號照市場的寫法的每一檔
        return rows.flatMap((row) => {
          if (!isRecord(row) || row['4. region'] !== REGION) return []
          const symbol = row['1. symbol']
          const name = row['2. name']
          return isText(symbol) && isText(name) && us.symbol.test(symbol)
            ? [{ market: us.key, name, symbol }]
            : []
        })
      },
      price: async (market, symbol, since, until) => {
        if (!isStock(market, symbol)) return undefined
        const start = new Date(reachOf(since, until)[0]).toISOString().slice(0, 10)
        const bars = await dailyOf(symbol, start, secret)
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: true, url: false },
    key: 'alphavantage',
    markets: [us],
    on: true,
  }
}
