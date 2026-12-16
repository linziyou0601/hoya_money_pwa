/** CoinGecko：不用金鑰的公開介面，回答加密貨幣最近一年每一天的價格，以美元計價，候選照搜尋；代號先搜尋成 CoinGecko 的識別，同一個代號取搜尋結果的第一種，搜尋照市值排名排序 */

import type { Plug } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import { priceAnswerOf, reachOf } from '@/utils/ledger/market'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'

/** 公開介面的網址 */
const BASE = 'https://api.coingecko.com/api/v3'

/** 一天有多少毫秒 */
const DAY_MS = 86_400_000

/** 計價的單位 */
const QUOTE = { market: BUILTIN_MARKETS.fiat.key, symbol: 'USD' }

/**
 * 問公開介面的一個路徑。
 * @param path 路徑與查詢的參數
 * @returns 回答，讀不到時是沒有
 */
async function ask(path: string): Promise<unknown> {
  const response = await fetch(`${BASE}${path}`)
  return response.ok ? response.json() : undefined
}

/**
 * 搜尋一個關鍵字：每一種幣的識別、代號與名稱，同一個代號留第一種。
 * @param query 關鍵字
 * @returns 每一種幣，代號寫成大寫，照搜尋的順序
 */
async function search(query: string): Promise<Array<{ id: string; symbol: string; name: string }>> {
  const body = await ask(`/search?query=${encodeURIComponent(query)}`)
  const rows: unknown[] = isRecord(body) && Array.isArray(body.coins) ? body.coins : []
  const found = new Map<string, { id: string; symbol: string; name: string }>()
  for (const row of rows) {
    if (!isRecord(row) || !isText(row.id) || !isText(row.symbol) || !isText(row.name)) continue
    const symbol = row.symbol.toUpperCase()
    if (!found.has(symbol)) found.set(symbol, { id: row.id, name: row.name, symbol })
  }
  return [...found.values()]
}

/**
 * CoinGecko 的實作。
 * @returns 資料源的實作：回答加密貨幣的價格，不用金鑰
 */
export function coingecko(): Plug {
  const coins = BUILTIN_MARKETS.crypto
  return {
    connect: () => ({
      candidates: async (market, query) => {
        if (market !== coins.key) return []
        const found = await search(query)
        return found.flatMap(({ name, symbol }) =>
          coins.symbol.test(symbol) ? [{ market: coins.key, name, symbol }] : [],
        )
      },
      price: async (market, symbol, since, until) => {
        if (market !== coins.key) return undefined
        const id = (await search(symbol)).find((c) => c.symbol === symbol)?.id
        if (id === undefined) return undefined

        // 由往回多問的那一天問到今天，一天一筆
        const days = Math.ceil((Date.now() - reachOf(since, until)[0]) / DAY_MS) + 1
        const body = await ask(
          `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}&interval=daily`,
        )
        const rows: unknown[] = isRecord(body) && Array.isArray(body.prices) ? body.prices : []

        // 每一筆是那一刻的毫秒與價格：零時的那一筆是前一天收盤的價格，同一天留最後一筆
        const byDay = new Map<string, number>()
        for (const row of rows) {
          if (!Array.isArray(row) || !isFiniteNumber(row[0]) || !isFiniteNumber(row[1])) continue
          const at = row[0] % DAY_MS === 0 ? row[0] - 1 : row[0]
          byDay.set(new Date(at).toISOString().slice(0, 10), row[1])
        }
        return priceAnswerOf([...byDay], QUOTE, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'coingecko',
    markets: [coins],
    on: true,
  }
}
