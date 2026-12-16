/** FinMind：台灣上市櫃股票與指數每一天的價格與日 K，以新台幣計價，候選照股票的清單；金鑰選填，填了放在查詢字串的 token，能問的次數多一些 */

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
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'

/** 資料的網址 */
const BASE = 'https://api.finmindtrade.com/api/v4/data'

/** 指數的代號在 FinMind 的寫法 */
const INDEXES: Record<string, string> = { '^TWII': 'TAIEX', '^TWOII': 'TPEx' }

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'TWD' }

/**
 * 問一個資料集：有金鑰時帶在 token。
 * @param params 查詢的參數
 * @param secret 金鑰
 * @returns 每一列，讀不到時是沒有
 */
async function rowsOf(
  params: Record<string, string>,
  secret: string | undefined,
): Promise<unknown[] | undefined> {
  const query = new URLSearchParams({ ...params, ...(secret ? { token: secret } : {}) })
  const response = await fetch(`${BASE}?${query}`)
  if (!response.ok) return undefined
  const body: unknown = await response.json()
  return isRecord(body) && Array.isArray(body.data) ? body.data : undefined
}

/**
 * 一檔股票或指數由開始到結束的每一根日 K：收盤大於 0 的那幾天。
 * @param symbol 市場上的代號
 * @param reach 開始與結束的那一刻，毫秒
 * @param secret 金鑰
 * @returns 每一根日 K，照日期排序；讀不到或一根都沒有時是沒有
 */
async function dailyOf(
  symbol: string,
  reach: [number, number],
  secret: string | undefined,
): Promise<Bar[] | undefined> {
  const [start, end] = reach
  const rows = await rowsOf(
    {
      data_id: isIndexSymbol(symbol) ? (INDEXES[symbol] ?? symbol.slice(1)) : symbol,
      dataset: 'TaiwanStockPrice',
      end_date: new Date(end).toISOString().slice(0, 10),
      start_date: new Date(start).toISOString().slice(0, 10),
    },
    secret,
  )

  // 每一列是一天：開、最高、最低、收與成交股數
  const bars = (rows ?? []).flatMap((row): Bar[] => {
    if (!isRecord(row) || !isText(row.date)) return []
    const { close, max: high, min: low, open, Trading_Volume: volume } = row
    if (!isFiniteNumber(open) || !isFiniteNumber(high) || !isFiniteNumber(low)) return []
    if (!isFiniteNumber(close) || close <= 0) return []
    return [{ close, high, low, open, t: row.date, ...(isFiniteNumber(volume) ? { volume } : {}) }]
  })
  return bars.length ? bars.sort((a, b) => (a.t < b.t ? -1 : 1)) : undefined
}

/**
 * FinMind 的實作。
 * @returns 資料源的實作：回答台灣股市，金鑰選填
 */
export function finmind(): Plug {
  const tw = BUILTIN_MARKETS.tw
  return {
    connect: ({ secret }) => ({
      bars: async (market, symbol, since, until, span) => {
        if (market !== tw.key || span !== 'day') return undefined
        const bars = await dailyOf(symbol, reachOf(since, until, span), secret)
        return barsAnswerOf(bars, QUOTE, since, until)
      },
      candidates: async (market, query) => {
        if (market !== tw.key) return []
        const rows = await rowsOf({ dataset: 'TaiwanStockInfo' }, secret)

        // 代號或名稱有關鍵字的每一檔，同一檔留一筆
        const found = new Map<string, string>()
        for (const row of rows ?? []) {
          if (!isRecord(row) || !isText(row.stock_id) || !isText(row.stock_name)) continue
          const { stock_id: symbol, stock_name: name } = row
          if (!tw.symbol.test(symbol) || found.has(symbol)) continue
          if (symbol.includes(query) || name.includes(query)) found.set(symbol, name)
        }
        return [...found].map(([symbol, name]) => ({ market: tw.key, name, symbol }))
      },
      price: async (market, symbol, since, until) => {
        if (market !== tw.key) return undefined
        const bars = await dailyOf(symbol, reachOf(since, until), secret)
        return priceAnswerOf(closesOf(bars), QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'finmind',
    markets: [tw],
    on: true,
  }
}
