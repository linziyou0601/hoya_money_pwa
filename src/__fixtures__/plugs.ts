/** 測試用的資料源的實作：把例子裡虛構的資料做成實作，回答和網路上的服務一樣經過 JSON 交回 */

import type { Bar } from '@/types/fact'
import type { Candidate, Plug, PlugAnswers, Quote } from '@/types/market'

import { BUILTIN_MARKETS } from '@/constants/markets'

import examples from './examples.json'

/** 例子裡市場上的一樣東西：每一天的值與日 K、週 K 寫成 [時間, 開, 高, 低, 收] */
export interface Holding {
  /** 市場 */
  market: string
  /** 代號 */
  symbol: string
  /** 以什麼計價 */
  quote: Quote
  /** 每一天的值 */
  values?: Array<Array<number | string>>
  /** 日 K */
  day?: Array<Array<number | string>>
  /** 週 K */
  week?: Array<Array<number | string>>
}

/**
 * 外部服務交回的樣子：照 JSON 寫出再讀回來，型別由呼叫的地方宣告，內容照原樣交回。
 * @param value 要交回的值
 * @returns 讀回來的值，沒有值時是沒有
 */
function wire<T>(value: unknown): T | undefined {
  const text = JSON.stringify(value)
  return text === undefined ? undefined : JSON.parse(text)
}

/**
 * 一根 K 棒。
 * @param row [時間, 開, 高, 低, 收]
 * @returns K 棒
 */
function barOf(row: Array<number | string>): Bar {
  const [t, open, high, low, close] = row
  return {
    close: Number(close),
    high: Number(high),
    low: Number(low),
    open: Number(open),
    t: String(t),
  }
}

/**
 * 一份實作的問法：有候選的清單時交出那個市場裡代號或名稱有關鍵字的，價格用每一天的值或每一根日 K 的收回答，價格與 K 棒交出資料的整份。
 * @param data 市場上的每一樣東西
 * @param list 候選的清單
 * @returns 答得出來的問法
 */
function implOf(data: Holding[], list?: Candidate[]): PlugAnswers {
  const find = (market: string, symbol: string): Holding | undefined =>
    data.find((d) => d.market === market && d.symbol === symbol)
  const answers: PlugAnswers = {}

  // 價格：每一天的值，或每一根日 K 的收
  if (data.some((d) => d.values || d.day))
    answers.price = async (market, symbol) => {
      const d = find(market, symbol)
      const values = d?.values ?? d?.day?.map((r) => [r[0], r.at(-1)])
      return wire(d && { quote: d.quote, values })
    }

  // K 棒：那一種長度的每一根
  if (data.some((d) => d.day || d.week))
    answers.bars = async (market, symbol, _since, _until, span) => {
      const d = find(market, symbol)
      const rows = span === 'day' ? d?.day : span === 'week' ? d?.week : undefined
      return wire(d && rows && { bars: rows.map(barOf), quote: d.quote })
    }

  // 候選：代號忽略大小寫，代號或名稱裡有關鍵字的
  if (list)
    answers.candidates = async (market, query) =>
      wire<Candidate[]>(
        list.filter(
          (x) =>
            x.market === market &&
            (x.symbol.toLowerCase().includes(query.toLowerCase()) || x.name.includes(query)),
        ),
      ) ?? []
  return answers
}

/**
 * 例子登記的每一份實作：資料寫成 market 的用記下來的市場那一張表，寫成 throw 的一問就拋出錯誤。
 * @returns 鍵 → 實作，與照鍵列出實作的函式，沒有給鍵時列出例子登記的那幾份
 */
export function examplePlugs(): {
  PLUGS: Record<string, Plug>
  plugsOf: (keys?: string[]) => Plug[]
} {
  const sources = examples.examples2.sources
  const broken = async (): Promise<never> => {
    throw new Error('連不上')
  }
  const PLUGS: Record<string, Plug> = {}
  for (const p of sources.plugs) {
    const data: Holding[] =
      typeof p.data !== 'string' ? p.data : p.data === 'market' ? examples.examples2.market : []
    const list: Candidate[] | undefined = p.list
    PLUGS[p.key] = {
      connect: () =>
        p.data === 'throw'
          ? { bars: broken, candidates: broken, price: broken }
          : implOf(data, list),
      fields: { secret: p.fields.secret ?? false, url: p.fields.url ?? false },
      key: p.key,
      markets: [...new Set([...data, ...(list ?? [])].map((x) => x.market))].flatMap(
        (key) => Object.values(BUILTIN_MARKETS).filter((m) => m.key === key),
      ),
      on: p.on,
    }
  }
  return {
    PLUGS,
    plugsOf: (keys = sources.registered) => keys.flatMap((k) => PLUGS[k] ?? []),
  }
}
