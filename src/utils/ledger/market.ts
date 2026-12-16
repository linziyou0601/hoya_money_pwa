/** 資料源與市場：帳本裡的市場是內建的加上啟用的資料源宣告的，宣告的市場有小寫的鍵、名稱與代號的寫法；照順序接上資料源的實作，依照順序詢問價格、K 棒與候選，採用第一個合格的回答，記下來的市場是只回答價格、一問就答的市場；更新記下來的市場時每一個單位由起點起要問哪幾段、回答怎麼併進去，與實作共用的期間和時間的寫法、指數的代號與價格和 K 棒的回答怎麼組 */

import type { Bar } from '@/types/fact'
import type { Ledger, Source, SourceMarket } from '@/types/ledger'
import type {
  BarsAnswer,
  BarSpan,
  Candidate,
  ConnectedSource,
  KeptAsk,
  KeptMarket,
  Market,
  MarketDef,
  MarketReader,
  Plug,
  PlugAnswers,
  PriceAnswer,
  PricePoint,
  Quote,
} from '@/types/market'
import type { Message } from '@/types/message'

import { BUILTIN_MARKETS } from '@/constants/markets'

import { thingKey } from './book'
import { dayNumber, dayOf, dayText, isDayText, isInstantText } from './date'
import { message, MessageError } from './message'
import { partitionPoint } from './sorted'
import { isFiniteNumber, isRecord, isText } from './value'

/** K 棒的 t 寫成那一根第一天的日期的長度，其餘的長度寫成那一根開始的世界時間 */
const DATED_SPANS: BarSpan[] = ['day', 'week', 'month']

/** 記下來的一筆當成整段的回答時的期間：每一天都在裡面 */
const WHOLE_PERIOD = { since: '0000-01-01', until: '9999-12-31' }

/** 一天有多少毫秒 */
const DAY_MS = 86_400_000

/** 問價格時往回多問幾天：週末、假日與長假沒有價格，往回找到期間開始以前最近的一筆 */
const LOOKBACK_DAYS = 14

/** 由帳本裡的單位往下接計價的單位，最多接幾站 */
const QUOTE_HOPS = 4

/** 記過的由最晚的一筆往回幾天重新問：資料源事後修正的價格換成新的 */
const OVERLAP_DAYS = 2

/** 市場的鍵的寫法：一個小寫的識別 */
const MARKET_KEY = /^[a-z][a-z0-9]*$/

/**
 * 宣告的代號的寫法換成正規表示式：整個代號要符合。
 * @param symbol 代號的寫法
 * @returns 正規表示式，寫法讀不懂時是沒有
 */
function patternOf(symbol: string): RegExp | undefined {
  try {
    return new RegExp(`^(?:${symbol})$`)
  } catch {
    return undefined
  }
}

/**
 * 宣告的一個市場：小寫的鍵、有字的名稱與讀得懂的代號的寫法。
 * @param row 宣告的一個值
 * @returns 市場，不合格時是沒有
 */
function declaredRow(row: unknown): SourceMarket | undefined {
  if (!isRecord(row)) return undefined
  const { key, name, symbol } = row
  if (!isText(key) || !isMarketKey(key) || !isText(name) || !name.trim()) return undefined
  return isText(symbol) && patternOf(symbol) ? { key, name, symbol } : undefined
}

/**
 * 時間的寫法和 K 棒的長度對得上。
 * @param time 時間
 * @param span K 棒一根多長
 * @returns 對得上時是 true
 */
function fitsSpan(time: unknown, span: BarSpan): boolean {
  return DATED_SPANS.includes(span) ? isDayText(time) : isInstantText(time)
}

/**
 * 市場上的一樣東西：市場與代號都有字。
 * @param value 任何值
 * @returns 合格時是 true
 */
function isThing(value: unknown): value is Quote {
  return (
    typeof value === 'object' &&
    value !== null &&
    'market' in value &&
    'symbol' in value &&
    isText(value.market) &&
    isText(value.symbol)
  )
}

/**
 * 複製市場上的一樣東西的市場與代號。
 * @param thing 市場上的一樣東西
 * @returns 市場與代號
 */
function thingOf(thing: Quote): Quote {
  return { market: thing.market, symbol: thing.symbol }
}

/**
 * 留下期間裡的每一筆，加上期間開始以前最近的一筆。
 * @param values 每一天的值，照日期排序
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @returns 留下的值
 */
function withinPeriod(values: PricePoint[], since: string, until: string): PricePoint[] {
  const count = (ok: (day: string) => boolean): number =>
    partitionPoint(values.length, (i) => ok(values[i]?.[0] ?? ''))
  return values.slice(
    Math.max(0, count((day) => day < since) - 1),
    count((day) => day <= until),
  )
}

/**
 * 合格的價格：以什麼計價是市場上的一樣東西，每一筆是日期與大於 0 的值，照日期排序、日期不重複。
 * @param answer 實作交出的
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @returns 期間裡的每一筆加上期間開始以前最近的一筆，不合格或一筆都沒有時是沒有
 */
function priceOk(answer: unknown, since: string, until: string): PriceAnswer | undefined {
  if (typeof answer !== 'object' || answer === null) return undefined
  if (!('quote' in answer) || !('values' in answer)) return undefined
  const { quote, values } = answer
  if (!isThing(quote) || !Array.isArray(values)) return undefined

  // 每一筆都要合格
  const rows: unknown[] = values
  const points: PricePoint[] = []
  let last = ''
  for (const row of rows) {
    if (!Array.isArray(row)) return undefined
    const [day, value]: unknown[] = row
    if (!isDayText(day) || day <= last) return undefined
    if (!isFiniteNumber(value) || !(value > 0)) return undefined
    points.push([day, value])
    last = day
  }

  // 留下期間裡的
  const kept = withinPeriod(points, since, until)
  return kept.length ? { quote: thingOf(quote), values: kept } : undefined
}

/**
 * 合格的 K 棒：以什麼計價是市場上的一樣東西，每一根的時間照長度的寫法、照時間排序不重複，開高低收都是數字。
 * @param answer 實作交出的
 * @param since 期間的第一根
 * @param until 期間的最後一根
 * @param span K 棒一根多長
 * @returns 期間裡的每一根，不合格或一根都沒有時是沒有
 */
function barsOk(
  answer: unknown,
  since: string,
  until: string,
  span: BarSpan,
): BarsAnswer | undefined {
  if (typeof answer !== 'object' || answer === null) return undefined
  if (!('quote' in answer) || !('bars' in answer)) return undefined
  const { bars, quote } = answer
  if (!isThing(quote) || !Array.isArray(bars)) return undefined

  // 每一根都要合格，開高低收都是數字
  const rows: unknown[] = bars
  const out: Bar[] = []
  let last = ''
  for (const row of rows) {
    if (typeof row !== 'object' || row === null || !('t' in row)) return undefined
    const bar: { [K in keyof Bar]?: unknown } = row
    const { close, high, low, open, t, volume } = bar
    if (typeof t !== 'string' || !fitsSpan(t, span) || t <= last) return undefined
    if (
      !isFiniteNumber(open) ||
      !isFiniteNumber(high) ||
      !isFiniteNumber(low) ||
      !isFiniteNumber(close)
    )
      return undefined
    out.push({ close, high, low, open, t, ...(isFiniteNumber(volume) ? { volume } : {}) })
    last = t
  }

  // 留下期間裡的
  const kept = out.filter((b) => b.t >= since && b.t <= until)
  return kept.length ? { bars: kept, quote: thingOf(quote) } : undefined
}

/**
 * 法幣的候選：執行環境列得出的每一種貨幣，名稱用執行環境的語系。
 * @returns 每一種貨幣的代號與名稱
 */
function fiat(): Array<{ symbol: string; name: string }> {
  const names = new Intl.DisplayNames(undefined, { type: 'currency' })
  return Intl.supportedValuesOf('currency').map((symbol) => ({
    name: names.of(symbol) ?? symbol,
    symbol,
  }))
}

/**
 * 合格的候選：每一筆的代號符合那個市場的寫法、名稱有字。
 * @param answer 實作交出的
 * @param market 市場的宣告
 * @returns 每一筆候選，有一筆不合格或一筆都沒有時是沒有
 */
function candidatesOk(answer: unknown, market: MarketDef): Candidate[] | undefined {
  if (!Array.isArray(answer) || !answer.length) return undefined
  const rows: unknown[] = answer
  const out: Candidate[] = []
  for (const row of rows) {
    if (typeof row !== 'object' || row === null || !('symbol' in row) || !('name' in row))
      return undefined
    const { name, symbol } = row
    if (typeof symbol !== 'string' || !market.symbol.test(symbol) || typeof name !== 'string')
      return undefined
    if (name === '') return undefined
    out.push({ market: market.key, name, symbol })
  }
  return out
}

/**
 * 記下來的一筆當成整段的回答，不合格時當成沒有記過。
 * @param r 記下來的一筆
 * @returns 整段的回答，不合格時是沒有
 */
function keptAnswer(r: unknown): PriceAnswer | undefined {
  return isThing(r) ? priceOk(r, WHOLE_PERIOD.since, WHOLE_PERIOD.until) : undefined
}

/**
 * 記下來的市場裡合格的每一樣東西，不合格的當成沒有記過。
 * @param kept 記下來的市場
 * @returns 市場上的東西的鍵 → 以什麼計價與每一天的值
 */
function keptByThing(kept: readonly unknown[]): Map<string, PriceAnswer> {
  const out = new Map<string, PriceAnswer>()
  for (const r of kept) {
    const ok = keptAnswer(r)
    if (isThing(r) && ok) out.set(thingKey(r) ?? '', ok)
  }
  return out
}

/**
 * 照順序詢問接上的資料源：回答不出這個問題、拋出錯誤或不合格時詢問下一個。
 * @param sources 接上的資料源
 * @param ask 怎麼問一份資料源
 * @param ok 回答 → 合格的回答
 * @returns 第一個合格的回答，都沒有時是沒有
 */
async function firstAnswer<T>(
  sources: ConnectedSource[],
  ask: (answers: PlugAnswers) => Promise<unknown> | undefined,
  ok: (answer: unknown) => T | undefined,
): Promise<T | undefined> {
  for (const source of sources) {
    if ('why' in source) continue
    let answer: unknown
    try {
      answer = await ask(source)
    } catch {
      answer = undefined
    }
    const good = ok(answer)
    if (good !== undefined) return good
  }
  return undefined
}

/**
 * 每一個單位的起點，要有價格的第一天：明細上的單位是那一筆明細的日，交易當地的日與歸帳的日期取早的；歸帳的單位、帳本裡的鏡頭看成的單位與另外要看成的單位是整本帳的第一天；定價以它計價的單位取那個自訂的單位的起點；同一個單位取早的。
 * @param ledger 帳本
 * @param tz 時區
 * @param seen 另外要看成的單位
 * @returns 單位的代號 → 起點；沒有交易時是空的
 */
function startsOf(ledger: Ledger, tz: string, seen: readonly string[] = []): Map<string, string> {
  const starts = new Map<string, string>()
  const put = (code: string | undefined, day: string): boolean => {
    const known = code === undefined ? undefined : starts.get(code)
    if (code === undefined || (known !== undefined && known <= day)) return false
    starts.set(code, day)
    return true
  }

  // 明細上的單位：那一筆明細的日，同時找出整本帳的第一天
  let first: string | undefined
  for (const e of ledger.entries) {
    const local = dayOf(e.at, tz)
    for (const line of e.lines) {
      const day = line.on !== undefined && line.on < local ? line.on : local
      if (first === undefined || day < first) first = day
      put(line.unit, day)
      put(line.toUnit, day)
    }
  }
  if (first === undefined) return starts

  // 歸帳的單位、鏡頭看成的單位與另外要看成的單位：整本帳的第一天
  for (const code of [ledger.unit, ...ledger.lenses.map((l) => l.in), ...seen]) put(code, first)

  // 定價以它計價的單位：一路接下去，直到沒有一個起點再變早
  for (let changed = true; changed;) {
    changed = false
    for (const u of ledger.units) {
      const start = starts.get(u.code)
      if (start !== undefined)
        for (const p of u.pricing ?? []) changed = put(p.quote, start) || changed
    }
  }
  return starts
}

/**
 * 市場的鍵是一個小寫的識別。
 * @param key 鍵
 * @returns 是小寫的識別時是 true
 */
export function isMarketKey(key: string): boolean {
  return MARKET_KEY.test(key)
}

/**
 * 讀宣告的市場：一串市場，每一個要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵和內建的市場與彼此不重複。
 * @param value 宣告的值，沒有宣告時是沒有
 * @returns 每一個市場，或第一個不合格的問題
 */
export function readMarkets(value: unknown): { markets: SourceMarket[] } | { problem: Message } {
  if (value === undefined) return { markets: [] }
  if (!Array.isArray(value)) return { problem: message('problems.marketsList') }
  const rows: unknown[] = value
  const taken = new Set<string>(Object.keys(BUILTIN_MARKETS))
  const markets: SourceMarket[] = []
  for (const [i, row] of rows.entries()) {
    const m = declaredRow(row)
    if (!m || taken.has(m.key)) return { problem: message('problems.sourceMarket', { n: i + 1 }) }
    taken.add(m.key)
    markets.push(m)
  }
  return { markets }
}

/**
 * 一份資料源宣告的市場：名稱原樣，代號的寫法換成正規表示式，讀不懂的略過。
 * @param source 資料源
 * @returns 每一個市場的宣告，沒有宣告時是空的
 */
export function declaredOf(source: Source): MarketDef[] {
  return (source.markets ?? []).flatMap((m): MarketDef[] => {
    const symbol = patternOf(m.symbol)
    return symbol
      ? [
          {
            hint: message('markets.declaredHint', { symbol: m.symbol }),
            key: m.key,
            name: message('common.text', { text: m.name }),
            symbol,
          },
        ]
      : []
  })
}

/**
 * 帳本裡的市場：內建的市場加上帳本裡啟用的資料源宣告的，照資料源的順序，同一個鍵留第一個。
 * @param sources 帳本裡的資料源
 * @returns 每一個市場的宣告
 */
export function marketsOf(sources: Source[]): MarketDef[] {
  const declared = [...sources]
    .sort((a, b) => a.rank - b.rank)
    .filter((s) => s.on)
    .flatMap(declaredOf)
  const out = new Map<string, MarketDef>()
  for (const m of [...Object.values(BUILTIN_MARKETS), ...declared])
    if (!out.has(m.key)) out.set(m.key, m)
  return [...out.values()]
}

/**
 * 資料源的清單：帳本裡的照 rank 由小到大，一樣時照鍵；帳本裡沒有的實作排在後面，用它預設的開關。
 * @param stored 帳本裡的資料源
 * @param plugs 這個應用程式有的實作
 * @returns 每一份資料源的鍵、開關與網址，照詢問的順序
 */
export function listOf(stored: Source[], plugs: Plug[]): Array<Omit<Source, 'rank'>> {
  const listed = new Set(stored.map((s) => s.key))
  const mine = [...stored]
    .sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1))
    .map(({ key, on, url }) => (url === undefined ? { key, on } : { key, on, url }))
  return [
    ...mine,
    ...plugs.filter((p) => !listed.has(p.key)).map((p) => ({ key: p.key, on: p.on })),
  ]
}

/**
 * 照清單的順序接上每一份資料源。
 * @param list 資料源的清單
 * @param plugs 這個應用程式有的實作
 * @param secrets 這一台裝置填寫的金鑰：資料源的鍵 → 金鑰
 * @returns 每一份資料源的問法，或接不上的原因：沒有這一份實作、停用、缺少網址、缺少金鑰
 */
export function connect(
  list: Array<Omit<Source, 'rank'>>,
  plugs: Plug[],
  secrets: Record<string, string> = {},
): ConnectedSource[] {
  return list.map((s): ConnectedSource => {
    const plug = plugs.find((p) => p.key === s.key)
    const secret = secrets[s.key]
    if (!plug) return { key: s.key, why: 'unknownPlug' }
    if (!s.on) return { key: s.key, why: 'disabled' }
    if (plug.fields.url && !s.url) return { key: s.key, why: 'missingUrl' }
    if (plug.fields.secret && !secret) return { key: s.key, why: 'missingSecret' }
    return { key: s.key, ...plug.connect({ secret, url: s.url }) }
  })
}

/**
 * 向資料源詢問的市場：照順序問，第一個合格的回答是答案。問題寫錯是呼叫的地方的錯，交出的問法拋出 MessageError。
 * @param sources 接上的資料源
 * @param markets 回答候選的市場的宣告
 * @returns 價格、K 棒與候選的問法
 */
export function marketOf(
  sources: ConnectedSource[],
  markets: MarketDef[] = Object.values(BUILTIN_MARKETS),
): Market {
  const none = message('problems.none')
  const checkThing = (market: string, symbol: string): void => {
    if (!market || !symbol)
      throw new MessageError(
        message('problems.thingMissing', { market: market || none, symbol: symbol || none }),
      )
  }
  return {
    bars: async (market, symbol, since, until, span) => {
      checkThing(market, symbol)
      if (!fitsSpan(since, span) || !fitsSpan(until, span))
        throw new MessageError(message('problems.periodSpan', { since, until }))
      return firstAnswer(
        sources,
        (s) => s.bars?.(market, symbol, since, until, span),
        (a) => barsOk(a, since, until, span),
      )
    },
    candidates: async (market, query) => {
      const m = markets.find((x) => x.key === market)
      if (!m) return []

      // 法幣的候選由執行環境列出：代號忽略大小寫，名稱裡有關鍵字的也是候選
      if (m.key === BUILTIN_MARKETS.fiat.key) {
        const lower = query.toLowerCase()
        return fiat()
          .filter((x) => x.symbol.toLowerCase().includes(lower) || x.name.includes(query))
          .map((x) => ({ market: m.key, name: x.name, symbol: x.symbol }))
      }

      // 其餘的市場依照順序詢問
      const found = await firstAnswer(
        sources,
        (s) => s.candidates?.(market, query),
        (a) => candidatesOk(a, m),
      )
      return found ?? []
    },
    price: async (market, symbol, since, until) => {
      checkThing(market, symbol)
      if (!isDayText(since) || !isDayText(until))
        throw new MessageError(message('problems.periodFormat', { since, until }))
      return firstAnswer(
        sources,
        (s) => s.price?.(market, symbol, since, until),
        (a) => priceOk(a, since, until),
      )
    },
  }
}

/**
 * 讀記下來的市場：只回答價格，每一筆自己是整段的回答，不合格的那一筆當成沒有記過。
 * @param kept 記下來的市場
 * @returns 一問就答的市場
 */
export function keptOf(kept: readonly unknown[]): MarketReader {
  const byThing = keptByThing(kept)
  return {
    price: (market, symbol, since, until) => {
      const r = byThing.get(thingKey({ market, symbol }) ?? '')
      const values = r ? withinPeriod(r.values, since, until) : []
      return r && values.length ? { quote: r.quote, values } : undefined
    },
  }
}

/**
 * 向資料源詢問的時間範圍：價格由期間的第一天往回多問幾天，K 棒由第一根開始；以日期寫的問到最後一天結束，以世界時間寫的問到最後一根開始的那一刻。
 * @param since 期間的第一天或第一根
 * @param until 期間的最後一天或最後一根
 * @param span K 棒一根多長，問價格時沒有
 * @returns 開始與結束的那一刻，世界時間的毫秒
 */
export function reachOf(since: string, until: string, span?: BarSpan): [number, number] {
  if (span !== undefined && !DATED_SPANS.includes(span))
    return [Date.parse(since), Date.parse(until)]
  const start = Date.parse(`${since}T00:00:00Z`)
  const end = Date.parse(`${until}T00:00:00Z`) + DAY_MS - 1
  return [span === undefined ? start - LOOKBACK_DAYS * DAY_MS : start, end]
}

/**
 * 一根 K 棒的 t：以日期寫的長度是那一刻在世界時間的日期，其餘是那一刻的世界時間。
 * @param ms 那一根開始的那一刻，世界時間的毫秒
 * @param span K 棒一根多長
 * @returns K 棒的 t
 */
export function barTimeOf(ms: number, span: BarSpan): string {
  const at = new Date(ms).toISOString()
  return DATED_SPANS.includes(span) ? at.slice(0, 10) : at
}

/**
 * 實作交出的價格：大於 0 的每一天照日期排序，留下期間裡的與期間開始以前最近的一筆。
 * @param points 每一天的值，日期不重複
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @returns 每一天的值
 */
export function pricesOf(
  points: readonly PricePoint[],
  since: string,
  until: string,
): PricePoint[] {
  const sorted = points.filter(([, value]) => value > 0).sort(([a], [b]) => (a < b ? -1 : 1))
  return withinPeriod(sorted, since, until)
}

/**
 * 指數的代號：以 ^ 開頭的代號是指數。
 * @param symbol 市場上的代號
 * @returns 是指數時是 true
 */
export function isIndexSymbol(symbol: string): boolean {
  return symbol.startsWith('^')
}

/**
 * 實作交出的 K 棒的收盤價：每一根的 t 與收盤。
 * @param bars 每一根，沒有時是空的
 * @returns 每一天的值
 */
export function closesOf(bars: readonly Bar[] = []): PricePoint[] {
  return bars.map((b): PricePoint => [b.t, b.close])
}

/**
 * 實作交出的價格的回答：照 pricesOf 留下期間裡的與期間開始以前最近的一筆。
 * @param points 每一天的值
 * @param quote 以什麼計價，沒有時答不出來
 * @param since 期間的第一天
 * @param until 期間的最後一天
 * @returns 價格的回答；沒有計價或留下的一筆都沒有時是沒有
 */
export function priceAnswerOf(
  points: readonly PricePoint[],
  quote: Quote | undefined,
  since: string,
  until: string,
): PriceAnswer | undefined {
  const values = pricesOf(points, since, until)
  return quote && values.length ? { quote, values } : undefined
}

/**
 * 實作交出的 K 棒的回答：留下期間裡的每一根。
 * @param bars 每一根，讀不到時是沒有
 * @param quote 以什麼計價，沒有時答不出來
 * @param since 期間的第一根
 * @param until 期間的最後一根
 * @returns K 棒的回答；沒有計價或留下的一根都沒有時是沒有
 */
export function barsAnswerOf(
  bars: readonly Bar[] | undefined,
  quote: Quote | undefined,
  since: string,
  until: string,
): BarsAnswer | undefined {
  const inside = (bars ?? []).filter((b) => b.t >= since && b.t <= until)
  return quote && inside.length ? { bars: inside, quote } : undefined
}

/**
 * 更新記下來的市場時要問的每一段：指到市場的每一個單位，由它的起點到今天，記下來的市場裡沒有的那一段；沒有起點的單位由今天起，市場那一頁列出它今天換成歸帳的單位的價格，只有歸帳的單位指到市場時不問；記過的由最晚的一筆往回幾天重新問到今天，起點早於記過的第一天時另外問起點到那一天的前一天。記下來的計價的單位一路往下接，起點照接到它的那一個，接到已經要問的東西就會合，最多接幾站。這一次已經由同一個起點或更早問過的不再問。
 * @param ledger 帳本
 * @param kept 記下來的市場
 * @param asked 這一次問過的東西與它們的起點
 * @param tz 時區
 * @param today 今天
 * @param seen 另外要看成的單位
 * @returns 每一段要問的東西、期間與它的起點，帳本裡的單位照帳本的順序，計價的單位接在後面
 */
export function asksOf(
  ledger: Ledger,
  kept: readonly unknown[],
  asked: ReadonlyArray<Quote & { start: string }>,
  tz: string,
  today: string,
  seen: readonly string[] = [],
): KeptAsk[] {
  const byThing = keptByThing(kept)
  const starts = startsOf(ledger, tz, seen)

  // 指到市場的每一個單位，沒有起點的由今天起，只有歸帳的單位指到市場時不問；一站一站往下接記下來的計價的單位，起點照接到它的那一個
  const onMarket = ledger.units.filter((u) => u.market !== undefined && u.symbol !== undefined)
  const alone = onMarket.every((u) => u.code === ledger.unit)
  const needed = new Map<string, Quote & { start: string }>()
  let hop = onMarket.flatMap((u) => {
    const start = starts.get(u.code) ?? (alone ? undefined : today)
    return u.market !== undefined && u.symbol !== undefined && start !== undefined && start <= today
      ? [{ market: u.market, start, symbol: u.symbol }]
      : []
  })
  for (let step = 0; step <= QUOTE_HOPS && hop.length; step++) {
    const next: typeof hop = []
    for (const thing of hop) {
      const key = thingKey(thing) ?? ''
      const known = needed.get(key)
      if (known && known.start <= thing.start) continue
      needed.set(key, thing)
      const quote = byThing.get(key)?.quote
      if (quote) next.push({ ...thingOf(quote), start: thing.start })
    }
    hop = next
  }

  // 每一樣的每一段：沒有記過的整段，記過的補起點到第一筆之前與最晚的一筆往回幾天到今天
  return [...needed].flatMap(([key, thing]): KeptAsk[] => {
    if (asked.some((a) => thingKey(a) === key && a.start <= thing.start)) return []
    const values = byThing.get(key)?.values ?? []
    const head = values[0]?.[0]
    const last = values.at(-1)?.[0]
    if (head === undefined || last === undefined)
      return [{ ...thing, since: thing.start, until: today }]
    const before = dayText(dayNumber(head) - 1)
    return [
      ...(thing.start < head ? [{ ...thing, since: thing.start, until: before }] : []),
      { ...thing, since: dayText(dayNumber(last) - OVERLAP_DAYS), until: today },
    ]
  })
}

/**
 * 把一個回答併進記下來的市場：以什麼計價和記下來的相同時，同一天以回答的為準、照日期排序，不同時整筆換成回答的；還沒記過的接在最後。
 * @param kept 記下來的市場
 * @param thing 問的東西
 * @param answer 回答
 * @returns 新的記下來的市場
 */
export function keptWith(
  kept: readonly KeptMarket[],
  thing: Quote,
  answer: PriceAnswer,
): KeptMarket[] {
  const key = thingKey(thing)
  const at = kept.findIndex((k) => isThing(k) && thingKey(k) === key)
  const known = at < 0 ? undefined : keptAnswer(kept[at])

  // 同一天以回答的為準，照日期排序
  const byDay = new Map(
    known && thingKey(known.quote) === thingKey(answer.quote) ? known.values : [],
  )
  for (const [day, value] of answer.values) byDay.set(day, value)
  const entry: KeptMarket = {
    market: thing.market,
    quote: thingOf(answer.quote),
    symbol: thing.symbol,
    values: [...byDay].sort(([a], [b]) => (a < b ? -1 : 1)),
  }
  return at < 0 ? [...kept, entry] : kept.map((k, i) => (i === at ? entry : k))
}
