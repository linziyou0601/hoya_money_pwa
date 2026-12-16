/** 鉅亨：鉅亨網的走勢圖資料，回答台灣與美國股市的股票與指數的價格，與分、日、週、月的 K 棒；台灣的以新台幣、美國的以美元計價。介面沒有公開的文件，同一個市場排在後面的資料源當備援 */

import type { Bar } from '@/types/fact'
import type { BarSpan, Plug, Quote } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'
import {
  barsAnswerOf,
  barTimeOf,
  closesOf,
  isIndexSymbol,
  priceAnswerOf,
  reachOf,
} from '@/utils/ledger/market'
import { isFiniteNumber, isRecord } from '@/utils/ledger/value'

/** 走勢圖的資料 */
const BASE = 'https://ws.api.cnyes.com/ws/api/v1/charting/history'

/** 每一個市場在鉅亨的寫法：股票與指數的前綴、計價的貨幣 */
const MARKETS: Record<string, { stock: string; index: string; quote: string }> = {
  [BUILTIN_MARKETS.tw.key]: { index: 'TWS', quote: 'TWD', stock: 'TWS' },
  [BUILTIN_MARKETS.us.key]: { index: 'GI', quote: 'USD', stock: 'USS' },
}

/** 指數的代號和鉅亨的寫法不同的那幾個 */
const INDEXES: Record<string, string> = { '^GSPC': 'INX', '^TWII': 'TSE01', '^TWOII': 'OTC01' }

/** K 棒的長度在鉅亨的寫法 */
const RESOLUTIONS: Partial<Record<BarSpan, string>> = {
  day: 'D',
  minute: '1',
  month: 'M',
  week: 'W',
}

/**
 * 市場上的代號寫成鉅亨的代號：股票是「前綴:代號:STOCK」，指數是「前綴:代號:INDEX」。
 * @param market 市場
 * @param symbol 代號
 * @returns 鉅亨的代號與計價的單位，台灣與美國的股市以外的市場沒有
 */
function nameOf(market: string, symbol: string): { name: string; quote: Quote } | undefined {
  const m = MARKETS[market]
  if (!m) return undefined
  const quote = { market: BUILTIN_MARKETS.fiat.key, symbol: m.quote }
  if (!isIndexSymbol(symbol)) return { name: `${m.stock}:${symbol}:STOCK`, quote }
  return { name: `${m.index}:${INDEXES[symbol] ?? symbol.slice(1)}:INDEX`, quote }
}

/**
 * 問一段期間的 K 棒：鉅亨的 from 是較晚的那一刻、to 是較早的那一刻，以秒寫。
 * @param name 鉅亨的代號
 * @param span K 棒一根多長
 * @param reach 開始與結束的那一刻，毫秒
 * @returns 每一根，照時間排序；讀不到或鉅亨沒有這個長度時是沒有
 */
async function barsOf(
  name: string,
  span: BarSpan,
  reach: [number, number],
): Promise<Bar[] | undefined> {
  const resolution = RESOLUTIONS[span]
  if (!resolution) return undefined
  const [start, end] = reach
  const from = Math.floor(end / 1000)
  const to = Math.floor(start / 1000)
  const response = await fetch(
    `${BASE}?resolution=${resolution}&symbol=${encodeURIComponent(name)}&from=${from}&to=${to}`,
  )
  if (!response.ok) return undefined
  const body: unknown = await response.json()
  const data = isRecord(body) && isRecord(body.data) ? body.data : {}
  if (data.s !== 'ok' || !Array.isArray(data.t)) return undefined

  // 每一欄是一個清單，同一個位置是同一根
  const [o, h, l, c, v]: unknown[][] = [data.o, data.h, data.l, data.c, data.v].map((x) =>
    Array.isArray(x) ? x : [],
  )
  const times: unknown[] = data.t
  const bars = times.flatMap((t, i): Bar[] => {
    const [open, high, low, close, volume] = [o, h, l, c, v].map((x) => x?.[i])
    if (!isFiniteNumber(t) || !isFiniteNumber(open) || !isFiniteNumber(high)) return []
    if (!isFiniteNumber(low) || !isFiniteNumber(close)) return []
    return [
      {
        close,
        high,
        low,
        open,
        t: barTimeOf(t * 1000, span),
        ...(isFiniteNumber(volume) ? { volume } : {}),
      },
    ]
  })
  return bars.sort((a, b) => (a.t < b.t ? -1 : 1))
}

/**
 * 鉅亨的實作。
 * @returns 資料源的實作：回答台灣與美國股市，不用金鑰
 */
export function cnyes(): Plug {
  return {
    connect: () => ({
      bars: async (market, symbol, since, until, span) => {
        const named = nameOf(market, symbol)
        const bars = named && (await barsOf(named.name, span, reachOf(since, until, span)))
        return barsAnswerOf(bars, named?.quote, since, until)
      },
      price: async (market, symbol, since, until) => {
        const named = nameOf(market, symbol)
        const bars = named && (await barsOf(named.name, 'day', reachOf(since, until)))
        return priceAnswerOf(closesOf(bars), named?.quote, since, until)
      },
    }),
    fields: { secret: false, url: false },
    key: 'cnyes',
    markets: [BUILTIN_MARKETS.tw, BUILTIN_MARKETS.us],
    on: true,
  }
}
