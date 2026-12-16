/** hoya 開放介面的實作：自訂的資料源，帶著服務在規格裡宣告的市場；第一次問的時候讀網址根的 /.well-known/hoya，規格寫明的能力照它寫的方法與路徑問、參數放在查詢；有金鑰或權杖時放在 Authorization 標頭。服務交回的形狀在這裡讀成價格、K 棒與候選，合不合格由市場檢查 */

import type { Capability, CapabilityCall, CapabilityCalls } from '@/types/app'
import type { Bar } from '@/types/fact'
import type {
  BarsAnswer,
  Candidate,
  MarketDef,
  Plug,
  PriceAnswer,
  PricePoint,
  Quote,
} from '@/types/market'

import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'
import { callUrl } from '@/utils/pages/openApi'

import { capabilitiesOf } from '../discover'

/**
 * 服務交回的以什麼計價。
 * @param value 交回的值
 * @returns 市場與代號，形狀不對時是沒有
 */
function quoteOf(value: unknown): Quote | undefined {
  return isRecord(value) && isText(value.market) && isText(value.symbol)
    ? { market: value.market, symbol: value.symbol }
    : undefined
}

/**
 * 服務交回的價格：每一筆是日期與數字。
 * @param body 交回的值
 * @returns 價格，形狀不對時是沒有
 */
function priceOf(body: unknown): PriceAnswer | undefined {
  const quote = isRecord(body) ? quoteOf(body.quote) : undefined
  if (!isRecord(body) || !quote || !Array.isArray(body.values)) return undefined
  const rows: unknown[] = body.values
  const values = rows.flatMap((row): PricePoint[] =>
    Array.isArray(row) && isText(row[0]) && isFiniteNumber(row[1]) ? [[row[0], row[1]]] : [],
  )
  return values.length === rows.length ? { quote, values } : undefined
}

/**
 * 服務交回的 K 棒：每一根有時間與開高低收。
 * @param body 交回的值
 * @returns K 棒，形狀不對時是沒有
 */
function barsOf(body: unknown): BarsAnswer | undefined {
  const quote = isRecord(body) ? quoteOf(body.quote) : undefined
  if (!isRecord(body) || !quote || !Array.isArray(body.bars)) return undefined
  const rows: unknown[] = body.bars
  const bars = rows.flatMap((row): Bar[] => {
    if (!isRecord(row)) return []
    const { close, high, low, open, t, volume } = row
    if (!isText(t) || !isFiniteNumber(open) || !isFiniteNumber(high)) return []
    if (!isFiniteNumber(low) || !isFiniteNumber(close)) return []
    return [{ close, high, low, open, t, ...(isFiniteNumber(volume) ? { volume } : {}) }]
  })
  return bars.length === rows.length ? { bars, quote } : undefined
}

/**
 * 服務交回的候選：每一筆有代號與名稱。
 * @param market 市場
 * @param body 交回的值
 * @returns 每一筆候選，形狀不對的不留
 */
function candidatesOf(market: string, body: unknown): Candidate[] {
  const rows: unknown[] = Array.isArray(body) ? body : []
  return rows.flatMap((row) =>
    isRecord(row) && isText(row.symbol) && isText(row.name)
      ? [{ market, name: row.name, symbol: row.symbol }]
      : [],
  )
}

/**
 * hoya 開放介面的實作。
 * @param key 自訂的資料源的鍵，hoya: 加上網址的主機名稱
 * @param markets 服務在規格裡宣告的市場
 * @returns 資料源的實作：要網址，帶著宣告的市場
 */
export function hoya(key: string, markets: MarketDef[]): Plug {
  return {
    connect: ({ secret, url }) => {
      // 服務的規格寫明的每一項能力怎麼呼叫：讀到的留著，讀不到或不合規格時沒有能力，下一次再讀
      let spec: Promise<CapabilityCalls> | undefined
      const callOf = async (capability: Capability): Promise<CapabilityCall | undefined> => {
        const calls = await (spec ??= capabilitiesOf(url, 'source'))
        if (!Object.keys(calls).length) spec = undefined
        return calls[capability]
      }

      // 照規格寫的方法與路徑問，參數放在查詢，有金鑰或權杖時放在 Authorization 標頭
      const ask = async (call: CapabilityCall, query: Record<string, string>): Promise<unknown> => {
        const response = await fetch(callUrl(url ?? '', call.path, { query }), {
          headers: secret ? { Authorization: `Bearer ${secret}` } : {},
          method: call.method,
        })
        return response.ok ? response.json() : undefined
      }
      return {
        bars: async (market, symbol, since, until, span) => {
          const call = await callOf('bars')
          return call ? barsOf(await ask(call, { market, since, span, symbol, until })) : undefined
        },
        candidates: async (market, query) => {
          const call = await callOf('candidates')
          return call ? candidatesOf(market, await ask(call, { market, q: query })) : []
        },
        price: async (market, symbol, since, until) => {
          const call = await callOf('price')
          return call ? priceOf(await ask(call, { market, since, symbol, until })) : undefined
        },
      }
    },
    fields: { secret: false, url: true },
    key,
    markets,
    on: true,
  }
}
