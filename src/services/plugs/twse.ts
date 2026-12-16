/** 證交所：台灣證券交易所網站上每一檔上市股票一個月的每日成交，回答台灣股市的上市股票的價格與日 K，以新台幣計價，候選照網站的代號查詢；網站限制連續的請求，每一次請求和上一次隔一段時間，一次最多問幾個月，更長的期間交給排在後面的資料源 */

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

/** 每一檔一個月的每日成交 */
const DAY_URL = 'https://www.twse.com.tw/exchangeReport/STOCK_DAY'

/** 代號查詢 */
const QUERY_URL = 'https://www.twse.com.tw/zh/api/codeQuery'

/** 一次最多問幾個月 */
const MONTH_LIMIT = 3

/** 每一次請求和上一次至少隔多久，毫秒 */
const GAP_MS = 2500

/** 民國的年加上多少是西元的年 */
const ROC_YEAR = 1911

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'TWD' }

/** 下一次請求最早在哪一刻，毫秒 */
let nextAt = 0

/**
 * 和上一次請求隔夠久再問。
 * @param url 網址
 * @returns 回答
 */
async function spaced(url: string): Promise<Response> {
  const at = Math.max(Date.now(), nextAt)
  nextAt = at + GAP_MS
  if (at > Date.now()) await new Promise((resolve) => setTimeout(resolve, at - Date.now()))
  return fetch(url)
}

/**
 * 網站寫的數字：去掉千分位的逗號。
 * @param text 網站寫的字
 * @returns 數字，讀不出數字時是 NaN
 */
function numberOf(text: unknown): number {
  return isText(text) ? Number(text.replaceAll(',', '')) : NaN
}

/**
 * 一個月的回答裡的每一根日 K：日期由民國年換成西元年，開高低收都是數字的那幾天。
 * @param body 回答
 * @returns 每一根日 K，那個月沒有資料時是空的
 */
function barsOf(body: unknown): Bar[] {
  if (!isRecord(body) || body.stat !== 'OK' || !Array.isArray(body.data)) return []
  const rows: unknown[] = body.data
  return rows.flatMap((row): Bar[] => {
    if (!Array.isArray(row) || !isText(row[0])) return []
    const [year = '', month = '', day = ''] = row[0].split('/')
    const open = numberOf(row[3])
    const high = numberOf(row[4])
    const low = numberOf(row[5])
    const close = numberOf(row[6])
    const volume = numberOf(row[1])
    if (![open, high, low, close].every(Number.isFinite)) return []
    const t = `${Number(year) + ROC_YEAR}-${month}-${day}`
    return [{ close, high, low, open, t, ...(Number.isFinite(volume) ? { volume } : {}) }]
  })
}

/**
 * 一檔股票由開始到結束的每一根日 K：一個月問一次。
 * @param symbol 代號
 * @param reach 開始與結束的那一刻，毫秒
 * @returns 每一根日 K，照日期排序；要問的月份太多、有一個月讀不到或一根都沒有時是沒有
 */
async function dailyOf(symbol: string, reach: [number, number]): Promise<Bar[] | undefined> {
  const start = new Date(reach[0])
  const end = new Date(reach[1])
  const count =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    end.getUTCMonth() -
    start.getUTCMonth() +
    1
  if (count > MONTH_LIMIT) return undefined

  // 一個月問一次，日期寫那個月的第一天
  const bars: Bar[] = []
  for (let i = 0; i < count; i++) {
    const first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1))
    const date = first.toISOString().slice(0, 10).replaceAll('-', '')
    const response = await spaced(
      `${DAY_URL}?response=json&date=${date}&stockNo=${encodeURIComponent(symbol)}`,
    )
    if (!response.ok) return undefined
    bars.push(...barsOf(await response.json()))
  }
  return bars.length ? bars.sort((a, b) => (a.t < b.t ? -1 : 1)) : undefined
}

/**
 * 證交所的實作。
 * @returns 資料源的實作：回答台灣股市的上市股票，不用金鑰
 */
export function twse(): Plug {
  const tw = BUILTIN_MARKETS.tw
  const isStock = (market: string, symbol: string): boolean =>
    market === tw.key && !isIndexSymbol(symbol)
  return {
    connect: () => ({
      bars: async (market, symbol, since, until, span) => {
        if (!isStock(market, symbol) || span !== 'day') return undefined
        const bars = await dailyOf(symbol, reachOf(since, until, span))
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      candidates: async (market, query) => {
        if (market !== tw.key) return []
        const response = await spaced(`${QUERY_URL}?query=${encodeURIComponent(query)}`)
        const body: unknown = response.ok ? await response.json() : undefined
        const rows: unknown[] =
          isRecord(body) && Array.isArray(body.suggestions) ? body.suggestions : []

        // 每一筆是代號與名稱，中間隔一個 tab
        return rows.flatMap((row) => {
          const [symbol = '', name = ''] = isText(row) ? row.split('\t') : []
          return tw.symbol.test(symbol) && name ? [{ market: tw.key, name, symbol }] : []
        })
      },
      price: async (market, symbol, since, until) => {
        if (!isStock(market, symbol)) return undefined
        const bars = await dailyOf(symbol, reachOf(since, until))
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'twse',
    markets: [tw],
    on: true,
  }
}
