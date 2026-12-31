/** 元件共用的小函式：環境與照問到的 K 棒的求值、徽章、名稱、可以選的市場、日子與期間的字、數字與比例的字、價格與定價的字、週期的分解、組合與寫成字、算式；每一個元件的純函式都由這裡取，同一樣東西在每一個元件寫法相同 */

import type { MarketOption } from '@/types/app'
import type { Book } from '@/types/book'
import type { Bar } from '@/types/fact'
import type { Badge, Entry, Line } from '@/types/ledger'
import type { Ledger, Unit } from '@/types/ledger'
import type { BuiltinLens, DateSpan, Grain, Lens, Level } from '@/types/lens'
import type { MarketReader } from '@/types/market'
import type { AmountError, AmountValue, IconId } from '@/types/parts'
import type { DaySpan, Evaluator } from '@/types/result'
import type { ConvertFailure, CycleParts, Env, EnvOptions, Face } from '@/types/widgets'
import type { WorldState } from '@/types/world'

import { BUILTIN } from '@/constants/builtinLenses'
import { MAX_DECIMALS } from '@/constants/ledger'
import { REPEATS, WEEK } from '@/constants/write'
import { barsBook, bookOf } from '@/utils/ledger/book'
import { addUnit, dayNumber, dayOf, dayText } from '@/utils/ledger/date'
import { rounded } from '@/utils/ledger/decimal'
import { isIndexSymbol, marketsOf } from '@/utils/ledger/market'
import { lensesOf, makeEvaluator } from '@/utils/lens/evaluator'
import { ev, treeOf } from '@/utils/lens/formula'
import { amountText, moneyOf, weekdayNames } from '@/utils/parts/format'
import { worldOf } from '@/utils/world/world'
import { duesOf } from '@/utils/write/rule'

/** 星期幾的鍵，由星期日開始，和 Date 的 getUTCDay 對齊 */
const SUNDAY_FIRST = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

/** 平日 */
const WORKDAYS = 'MO,TU,WE,TH,FR'

/** 幾號的每一個鍵：1 到 31 與月底的 -1 */
const DAY_KEYS = [...Array.from({ length: 31 }, (_, i) => String(i + 1)), '-1']

/** 股市的單位的圖示：一般的代號是走勢，以 ^ 開頭的指數是長條 */
const STOCK_ICONS = { index: 'ph:chart-bar', stock: 'ph:chart-line-up' } as const

/** 有股市的圖示的市場 */
const STOCK_MARKETS = new Set(['tw', 'us'])

/** 算過的環境：同一本帳本、同一份狀態、同一個市場與同一天只算一次 */
const ENVS = new WeakMap<Ledger, WeakMap<WorldState, WeakMap<object, Map<string, Env>>>>()

/** 每一個環境照問到的 K 棒的求值：同一個環境的求值、同一份 K 棒、同一個單位與長度建一次 */
const BARS_EVALUATORS = new WeakMap<Evaluator, WeakMap<Bar[], Map<string, Evaluator>>>()

/** 沒有狀態時的狀態 */
const NO_STATE: WorldState = {}

/** 沒有市場時環境的快取用的鍵 */
const NO_MARKET = {}

/** 名稱是語系的鍵的鏡頭：內建的鏡頭，以識別為鍵 */
const NAMED = new Map<string, BuiltinLens>(BUILTIN.map((l) => [l.id, l]))

/**
 * 一串連續的整數寫成以逗號相接的字。
 * @param from 第一個
 * @param to 最後一個
 * @returns 以逗號相接的字
 */
function span(from: number, to: number): string {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i).join(',')
}

/**
 * 幾號與遇到週末寫成 RRULE 的幾段：29 到 31 號在沒有那一天的月份取月底；提前是那一號與前兩天裡最後一個平日，延後是那一號與後兩天裡第一個平日，月底提前是最後三天裡最後一個平日。
 * @param day 幾號，-1 是月底
 * @param weekend 遇到週末不調整、提前或延後
 * @returns RRULE 的段
 */
function dayParts(day: string, weekend: CycleParts['weekend']): Record<string, string> {
  const n = Number(day)
  if (weekend === 'before')
    return {
      BYDAY: WORKDAYS,
      BYMONTHDAY: n === -1 ? '-3,-2,-1' : span(n >= 29 ? 26 : n - 2, n),
      BYSETPOS: '-1',
    }
  if (weekend === 'after') return { BYDAY: WORKDAYS, BYMONTHDAY: span(n, n + 2), BYSETPOS: '1' }
  return n >= 29 ? { BYMONTHDAY: span(28, n), BYSETPOS: '-1' } : { BYMONTHDAY: day }
}

/**
 * 一個字是圖示的名稱：「圖示集:名稱」。
 * @param value 字
 * @returns 是圖示的名稱時是 true
 */
function isIconId(value: string): value is IconId {
  return /^[a-z][a-z0-9]*:[a-z0-9-]+$/.test(value)
}

/**
 * 元件、區塊與頁面的函式要的環境：帳本、書、時區、今天、現在、算鏡頭的求值、全部的鏡頭與世界；同一本帳本、同一份狀態、同一個市場與同一天只算一次，現在換了時書、求值與世界沿用算好的那一份。
 * @param ledger 帳本
 * @param options 時區、今天、現在、市場與正在問價格與否
 * @param state 檔案裡的狀態
 * @param say 一句字照語系換成字
 * @param locale 語系
 * @returns 環境
 */
export function envOf(
  ledger: Ledger,
  options: EnvOptions,
  state: WorldState,
  say: Env['say'],
  locale: Env['locale'],
): Env {
  const byState = ENVS.get(ledger) ?? new WeakMap<WorldState, WeakMap<object, Map<string, Env>>>()
  ENVS.set(ledger, byState)
  const key = state ?? NO_STATE
  const byMarket = byState.get(key) ?? new WeakMap<object, Map<string, Env>>()
  byState.set(key, byMarket)
  const reader = options.market ?? NO_MARKET
  const byDay = byMarket.get(reader) ?? new Map<string, Env>()
  byMarket.set(reader, byDay)
  const asking = options.asking === true
  const dayKey = `${options.today}|${locale}`
  const known = byDay.get(`${dayKey}|${asking}`)
  if (known?.now === options.now) return known

  // 只差在現在與正在問價格與否的：書、求值與世界沿用算好的那一份
  const other = known ?? byDay.get(`${dayKey}|${!asking}`)
  if (other) {
    const same: Env = { ...other, asking, now: options.now }
    byDay.set(`${dayKey}|${asking}`, same)
    return same
  }

  // 書、求值與世界
  const { market, now, today, tz } = options
  const book = bookOf(ledger, tz, market)
  const day = dayNumber(today)
  const evaluator = makeEvaluator(book, BUILTIN, day, (horizon) => duesOf(book, day, horizon))
  const all = lensesOf(book, BUILTIN)
  const world = worldOf({
    all,
    evaluator,
    held: book.isHeld,
    ledger,
    price: (from, to) => book.priceOf(from, to, day),
    state: key,
    today: day,
  })
  const env: Env = { all, asking, book, evaluator, ledger, locale, now, say, today, tz, world }
  byDay.set(`${dayKey}|${asking}`, env)
  return env
}

/**
 * 照問到的 K 棒求值：價格讀環境的市場，那個單位的 K 棒是問到的每一天一根，日 K 照原樣，週 K 與月 K 照週或月合成；同一個環境的求值、同一份 K 棒、同一個單位與長度建一次。
 * @param env 環境
 * @param code 單位的代號
 * @param bars 問到的每一天一根
 * @param grain 一根多長
 * @returns 求值
 */
export function barsEvaluator(env: Env, code: string, bars: Bar[], grain: Grain): Evaluator {
  const byBars = BARS_EVALUATORS.get(env.evaluator) ?? new WeakMap<Bar[], Map<string, Evaluator>>()
  BARS_EVALUATORS.set(env.evaluator, byBars)
  const known = byBars.get(bars) ?? new Map<string, Evaluator>()
  byBars.set(bars, known)
  const key = `${code}|${grain}`
  const found = known.get(key)
  if (found) return found

  // 價格照環境的市場，K 棒只有那個單位問到的
  const unit = env.book.units.get(code)
  const market: MarketReader = {
    bars: (m, s) => (unit && m === unit.market && s === unit.symbol ? bars : []),
    price: env.book.market.price,
  }
  const daily = bookOf(env.ledger, env.tz, market)
  const book = grain === 'day' ? daily : barsBook(daily, grain)
  const evaluator = makeEvaluator(book, BUILTIN, dayNumber(env.today))
  known.set(key, evaluator)
  return evaluator
}

/**
 * 寫成字的個人的金額：和 amountText 相同，前後包上隔離符號，隱藏金額時換成點；格數、筆數、天數、市場的價格不用它。
 * @param env 環境
 * @param value 數值
 * @param decimals 小數位數
 * @param signed 正數也帶正號
 * @returns 字
 */
export function moneyText(env: Env, value: number, decimals = 0, signed = false): string {
  return moneyOf(amountText(value, env.locale, decimals, signed))
}

/**
 * 比例寫成百分比。
 * @param env 環境
 * @param ratio 比例
 * @returns 字
 */
export function percentText(env: Env, ratio: number): string {
  return env.say({ key: 'widgets.percent', params: { n: Math.round(ratio * 100) } })
}

/**
 * 格數寫成字。
 * @param env 環境
 * @param n 格數
 * @param decimals 小數位數
 * @returns 字
 */
export function cellsText(env: Env, n: number, decimals = 0): string {
  return env.say({
    key: 'widgets.detail.cells',
    params: { count: amountText(n, env.locale, decimals), n },
  })
}

/**
 * 一個數的小數位數：整數不寫小數，其餘兩位。
 * @param value 數值
 * @returns 小數位數
 */
export function countDecimals(value: number): number {
  return Number.isInteger(value) ? 0 : 2
}

/**
 * 一個數寫成字：整數不寫小數，其餘兩位小數。
 * @param env 環境
 * @param value 數值
 * @returns 字
 */
export function countOf(env: Env, value: number): string {
  return amountText(value, env.locale, countDecimals(value))
}

/**
 * 換不了的數字的名稱：正在向資料源問價格時是正在詢問價格，其餘是無法換算。
 * @param env 環境
 * @returns 名稱
 */
export function failName(env: Env): string {
  return env.say({ key: env.asking ? 'widgets.asking' : 'widgets.fail' })
}

/**
 * 換不了的數字：一個單位一句提示，寫幾筆換不到看的單位。
 * @param env 環境
 * @param failure 換不了的單位與筆數
 * @param target 看的單位
 * @returns 錯誤的名稱與提示，沒有換不了的時是沒有
 */
export function failOf(
  env: Env,
  failure: ConvertFailure | undefined,
  target: string,
): AmountError | undefined {
  if (!failure?.length) return undefined
  return {
    name: failName(env),
    tip: failure.map(([unit, count]) =>
      env.say({
        key: 'widgets.failTip',
        params: { count: amountText(count, env.locale), target, unit },
      }),
    ),
  }
}

/**
 * 燈號的等級的名稱。
 * @param env 環境
 * @param level 等級
 * @returns 名稱，沒有等級時是沒有
 */
export function levelName(env: Env, level: Level): string | undefined {
  return level === 'neutral' ? undefined : env.say({ key: `widgets.levels.${level}` })
}

/**
 * 交易的種類的名稱。
 * @param env 環境
 * @param kind 種類
 * @returns 名稱
 */
export function kindName(
  env: Env,
  kind: 'exchange' | 'inflow' | 'outflow' | 'regroup' | 'transfer',
): string {
  return env.say({ key: `widgets.kinds.${kind}` })
}

/**
 * 鏡頭的名稱：內建的鏡頭與成就卡的名稱照語系換成字，帳本裡的鏡頭原樣。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 名稱
 */
export function lensName(env: Env, lens: Lens): string {
  const named = NAMED.get(lens.id)
  return named && !env.ledger.lenses.some((l) => l.id === lens.id)
    ? env.say({ key: named.name })
    : lens.name
}

/**
 * 市場的名稱：帳本裡的市場照語系換成字，內建的照語系、資料源宣告的照它寫的名稱，其餘的寫市場的鍵。
 * @param env 環境
 * @param key 市場的鍵
 * @returns 名稱
 */
export function marketName(env: Env, key: string): string {
  const known = marketsOf(env.ledger.sources).find((m) => m.key === key)
  return known ? env.say(known.name) : key
}

/**
 * 可以選的市場：內建的市場加上帳本裡啟用的資料源宣告的，名稱與代號的寫法的說明照語系。
 * @param env 環境
 * @returns 每一個市場的鍵、名稱與說明
 */
export function marketOptions(env: Env): MarketOption[] {
  return marketsOf(env.ledger.sources).map((m) => ({
    hint: env.say(m.hint),
    key: m.key,
    name: env.say(m.name),
  }))
}

/**
 * 幾段字以語系的間隔號接起來，空的略過。
 * @param env 環境
 * @param parts 每一段
 * @returns 字
 */
export function dotted(env: Env, parts: Array<string | undefined>): string {
  return parts.filter(Boolean).join(env.say({ key: 'widgets.dot' }))
}

/**
 * 星期幾的名稱，照語系。
 * @param env 環境
 * @param key 星期幾的鍵，照 RRULE
 * @param width short 是「週一」這一種，narrow 是一個字
 * @returns 名稱，讀不懂的鍵原樣
 */
export function weekdayName(env: Env, key: string, width: 'narrow' | 'short'): string {
  const i = SUNDAY_FIRST.findIndex((k) => k === key)
  if (i < 0) return key
  return weekdayNames(env.locale, 0, width)[i] ?? key
}

/**
 * 存下來的徽章換成零件的樣子。
 * @param badge 存下來的徽章
 * @returns 徽章的屬性與主色
 */
export function lookOf(badge: Badge): Face {
  return {
    badge: {
      base: badge.base,
      ...(badge.main !== undefined && isIconId(badge.main) ? { main: badge.main } : {}),
      secondary: badge.secondary,
      trim: badge.trim,
    },
    hue: badge.hue,
  }
}

/**
 * 單位的樣子：法幣是幣別的符號，股市是走勢的圖示，指數是長條的圖示，都是天藍色；其餘的單位是代號的第一個字、中性的顏色。
 * @param unit 單位
 * @param locale 語系
 * @returns 徽章的屬性與主色
 */
export function unitFace(unit: Unit, locale: string): Face {
  if (unit.market === 'fiat') {
    try {
      const symbol = new Intl.NumberFormat(locale, {
        currency: unit.symbol ?? unit.code,
        currencyDisplay: 'narrowSymbol',
        style: 'currency',
      })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value
      return { badge: { name: symbol ?? unit.code }, hue: 'sky' }
    } catch {
      return { badge: { name: unit.code }, hue: 'sky' }
    }
  }
  if (unit.market !== undefined && STOCK_MARKETS.has(unit.market)) {
    const main = isIndexSymbol(unit.symbol ?? unit.code) ? STOCK_ICONS.index : STOCK_ICONS.stock
    return { badge: { main }, hue: 'sky' }
  }
  return { badge: { name: unit.code }, hue: 'ink' }
}

/**
 * 一個科目的樣子：自己或上層的徽章；整條都沒有時是名稱的第一個字、中性的顏色。
 * @param book 帳本的書
 * @param id 科目的識別
 * @returns 徽章的屬性與主色
 */
export function faceOf(book: Book, id: string): Face {
  const badge = book.badgeOf(id)
  return badge ? lookOf(badge) : { badge: { name: nameOf(book, id) }, hue: 'ink' }
}

/**
 * 自己有徽章的東西的樣子：規則或鏡頭，沒有徽章時是名稱的第一個字。
 * @param owner 規則或鏡頭
 * @param owner.badge 它的徽章
 * @param owner.name 它的名稱
 * @returns 徽章的屬性與主色
 */
export function ownFace(owner: { badge?: Badge; name: string }): Face {
  return owner.badge ? lookOf(owner.badge) : { badge: { name: owner.name }, hue: 'ink' }
}

/**
 * 科目的名稱。
 * @param book 帳本的書
 * @param id 科目的識別
 * @returns 名稱，帳本裡沒有時是識別
 */
export function nameOf(book: Book, id: string): string {
  return book.nodes.get(id)?.name ?? id
}

/**
 * 結果的一列的識別寫成名稱：分組的每一個鍵的值以 | 相接，是科目的寫科目的名稱，以 / 相接。
 * @param book 帳本的書
 * @param id 列的識別
 * @returns 名稱
 */
export function rowName(book: Book, id: string): string {
  return id
    .split('|')
    .map((x) => nameOf(book, x))
    .join(' / ')
}

/**
 * 科目在樹裡的位置：由最上層到上一層的名稱，以斜線隔開。
 * @param book 帳本的書
 * @param id 科目的識別
 * @returns 字，最上層的科目是空的
 */
export function pathOf(book: Book, id: string): string {
  return book
    .chain(id)
    .slice(1)
    .reverse()
    .map((n) => n.name)
    .join(' / ')
}

/**
 * 帶類別的名稱：在類別的層底下的寫成「類別 - 名稱」。
 * @param book 帳本的書
 * @param id 科目的識別
 * @returns 名稱
 */
export function pathName(book: Book, id: string): string {
  const top = book.groupOf(id, book.level)
  return top && top.id !== id ? `${top.name} - ${nameOf(book, id)}` : nameOf(book, id)
}

/**
 * 來去的理由那一端：照書的 kindOf，流出是到的那一端、流入是從的那一端。
 * @param book 帳本的書
 * @param line 明細
 * @returns 科目的識別，轉移、兌換、重新歸類與還沒選齊兩端的是沒有
 */
export function reasonOf(book: Book, line: Partial<Line>): string | undefined {
  if (line.from === undefined || line.to === undefined) return undefined
  const kind = book.kindOf({
    ...line,
    amount: line.amount ?? 0,
    from: line.from,
    to: line.to,
    unit: line.unit ?? '',
  })
  if (kind === 'outflow') return line.to
  return kind === 'inflow' ? line.from : undefined
}

/**
 * 短的日子：12/07；年份和對照的日不同時寫成 2027/01/01。
 * @param day 日，YYYY-MM-DD
 * @param base 對照的日
 * @returns 字
 */
export function shortDay(day: string, base?: string): string {
  return base && day.slice(0, 4) !== base.slice(0, 4)
    ? day.replaceAll('-', '/')
    : `${day.slice(5, 7)}/${day.slice(8, 10)}`
}

/**
 * 完整的日子：2026/12/07。
 * @param day 日，YYYY-MM-DD
 * @returns 字
 */
export function fullDay(day: string): string {
  return day.replaceAll('-', '/')
}

/**
 * 起訖寫成字：起寫完整的日子，訖和起同一年時只寫月與日。
 * @param since 起，YYYY-MM-DD
 * @param until 訖，YYYY-MM-DD
 * @returns 字
 */
export function rangeText(since: string, until: string): string {
  return `${fullDay(since)} - ${shortDay(until, since)}`
}

/**
 * 月份的加減。
 * @param month 年-月
 * @param k 幾個月，負的往前
 * @returns 年-月
 */
export function monthPlus(month: string, k: number): string {
  return dayText(addUnit(dayNumber(`${month}-01`), k, 'month')).slice(0, 7)
}

/**
 * 一個月的最後一天。
 * @param month 年-月
 * @returns 日
 */
export function monthEnd(month: string): string {
  return dayText(addUnit(dayNumber(`${month}-01`), 1, 'month') - 1)
}

/**
 * 一個月的期間：第一天到最後一天。
 * @param month 年-月
 * @returns 期間
 */
export function monthSpan(month: string): DateSpan {
  return { since: `${month}-01`, until: monthEnd(month) }
}

/**
 * 年與月的名稱：2026 年 12 月。
 * @param env 環境
 * @param month 年-月
 * @returns 名稱
 */
export function monthName(env: Env, month: string): string {
  return env.say({
    key: 'widgets.span.month',
    params: { month: Number(month.slice(5, 7)), year: month.slice(0, 4) },
  })
}

/**
 * 一段的名稱：整個月的寫年與月，一天的寫那一天，其餘寫起訖。
 * @param span 一段
 * @returns 字
 */
export function spanText(span: DaySpan): string {
  const since = dayText(span.since)
  const until = dayText(span.until)
  if (since === until) return fullDay(since)
  if (since.endsWith('-01') && until === monthEnd(since.slice(0, 7)))
    return fullDay(since).slice(0, 7)
  return rangeText(since, until)
}

/**
 * 合併的鍵：兩端、單位、流入的單位與排好的標籤，和合併明細時比的相同。
 * @param line 明細
 * @returns 字
 */
export function mergeKey(line: Line): string {
  return JSON.stringify([
    line.from,
    line.to,
    line.unit,
    line.toUnit ?? null,
    [...(line.tags ?? [])].sort(),
  ])
}

/**
 * 一筆明細歸帳的日子：有來去的理由那一端時是歸帳的日期，沒有填寫時是發生的那一天；兩端都是帳戶時是發生的那一天。
 * @param line 明細
 * @param at 發生的那一天
 * @param book 帳本的書
 * @returns 日
 */
export function bookedDay(line: Line, at: string, book: Book): string {
  return line.on && [line.from, line.to].some((id) => !book.isHeld(id)) ? line.on : at
}

/**
 * 一筆交易出現的日子：發生的那一天與每一筆明細歸帳的日子。
 * @param entry 交易
 * @param tz 時區
 * @param book 帳本的書
 * @returns 不重複的日子，由早到晚
 */
export function daysOf(entry: Entry, tz: string, book: Book): string[] {
  const at = dayOf(entry.at, tz)
  return [...new Set([at, ...entry.lines.map((line) => bookedDay(line, at, book))])].sort()
}

/**
 * 新的排在前面：照發生的時刻由晚到早，排序用的比較。
 * @param a 一筆
 * @param a.at 發生的時刻
 * @param b 另一筆
 * @param b.at 發生的時刻
 * @returns 負的是 a 在前，正的是 b 在前，相同是 0
 */
export function newestFirst(a: { at: string }, b: { at: string }): number {
  return a.at < b.at ? 1 : a.at > b.at ? -1 : 0
}

/**
 * 數字的屬性：單位和歸帳的單位不同時寫出單位。
 * @param value 數值
 * @param unit 單位
 * @param book 帳本的書
 * @param home 歸帳的單位
 * @param more 其餘的屬性
 * @returns 數字的屬性
 */
export function amountOf(
  value: number,
  unit: string,
  book: Book,
  home: string,
  more: Partial<AmountValue> = {},
): AmountValue {
  return {
    ...more,
    decimals: book.decimalsOf(unit) ?? 0,
    value,
    ...(unit === home ? {} : { unit }),
  }
}

/**
 * 四捨五入到一個單位的小數位數。
 * @param value 數值
 * @param unit 單位
 * @param book 帳本的書
 * @returns 數值
 */
export function roundTo(value: number, unit: string, book: Book): number {
  return rounded(value, book.decimalsOf(unit) ?? 0)
}

/**
 * 一個單位的價格的小數位數：不少於單位自己的位數，價格小於 1 時至少四位，其餘至少兩位。
 * @param book 帳本的書
 * @param unit 價格計的單位
 * @param price 價格
 * @returns 小數位數
 */
export function priceDecimals(book: Book, unit: string, price: number): number {
  return Math.max(book.decimalsOf(unit) ?? 0, price < 1 ? 4 : 2)
}

/**
 * 定價的來歷：有定價的日寫從哪一天起，沒有日寫定價。
 * @param env 環境
 * @param day 最近一筆定價的日，YYYY-MM-DD
 * @returns 字
 */
export function pricingText(env: Env, day: string | null | undefined): string {
  return day
    ? env.say({ key: 'widgets.unit.pricingSince', params: { day: shortDay(day, env.today) } })
    : env.say({ key: 'widgets.unit.pricing' })
}

/**
 * 一天是星期幾的鍵。
 * @param day 日，YYYY-MM-DD
 * @returns 鍵
 */
export function weekKeyOf(day: string): (typeof SUNDAY_FIRST)[number] {
  return SUNDAY_FIRST[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? 'SU'
}

/**
 * 月曆的一週由哪一天開始。
 * @param key 帳本的設定的星期幾的鍵
 * @returns 0 是星期日、1 是星期一
 */
export function weekStartOf(key: string): number {
  return Math.max(
    0,
    SUNDAY_FIRST.findIndex((k) => k === key),
  )
}

/**
 * 那一號遇到週末能不能提前或延後：提前要前兩天在同一個月裡，延後要後兩天在每一個月都有。
 * @param day 幾號，-1 是月底
 * @returns 能不能提前與能不能延後
 */
export function shiftsOf(day: string): { after: boolean; before: boolean } {
  const n = Number(day)
  return { after: n >= 1 && n <= 26, before: n === -1 || n >= 3 }
}

/**
 * 週期的分解：幾號的那幾段照 dayParts 讀回幾號與遇到週末，讀不回時原樣留著並標上 strict，其餘讀不懂的段留在 rest。
 * @param rrule 週期
 * @returns 分解的週期，沒有週期時 freq 是 none
 */
export function cycleParts(rrule: string | undefined): CycleParts {
  const fields = new Map<string, string>(
    (rrule ?? '')
      .split(';')
      .filter(Boolean)
      .map((part): [string, string] => {
        const [name = '', value = ''] = part.split('=')
        return [name, value]
      }),
  )
  const take = (name: string): string | undefined => {
    const value = fields.get(name)
    fields.delete(name)
    return value
  }
  const freq = take('FREQ') ?? 'none'
  const interval = Number(take('INTERVAL') ?? 1)
  const bymonth = take('BYMONTH') ?? null
  const byday = take('BYDAY')
  const monthday = take('BYMONTHDAY')
  const setpos = take('BYSETPOS')
  const rest = Object.fromEntries(fields)
  const base: CycleParts = {
    byday: [],
    bymonth,
    freq,
    interval,
    monthday: null,
    rest,
    weekend: 'none',
  }
  if (monthday) {
    for (const weekend of ['none', 'before', 'after'] as const) {
      const day = DAY_KEYS.find((d) => {
        const parts = dayParts(d, weekend)
        return (
          parts.BYMONTHDAY === monthday &&
          (parts.BYDAY ?? null) === (byday ?? null) &&
          (parts.BYSETPOS ?? null) === (setpos ?? null)
        )
      })
      if (day) return { ...base, monthday: day, weekend }
    }
  }
  return {
    ...base,
    byday: byday ? byday.split(',') : [],
    monthday: monthday ?? null,
    rest: { ...rest, ...(setpos ? { BYSETPOS: setpos } : {}) },
    strict: true,
  }
}

/**
 * 週期組起來：每週沒有選星期幾、每月沒有選幾號、每年沒有選幾月時不寫那幾段，照開始的那一天；每年選了幾月才有幾號。
 * @param cycle 分解的週期
 * @returns 週期，沒有週期時是沒有
 */
export function cycleRule(cycle: CycleParts): string | undefined {
  if (cycle.freq === 'none') return undefined
  const dated =
    (cycle.freq === 'MONTHLY' || (cycle.freq === 'YEARLY' && cycle.bymonth)) && cycle.monthday
  const day =
    dated && cycle.monthday
      ? DAY_KEYS.includes(cycle.monthday)
        ? dayParts(cycle.monthday, cycle.weekend)
        : { BYMONTHDAY: cycle.monthday }
      : {}
  const parts: Record<string, string | number> = {
    FREQ: cycle.freq,
    ...(cycle.interval > 1 ? { INTERVAL: cycle.interval } : {}),
    ...(cycle.freq === 'YEARLY' && cycle.bymonth ? { BYMONTH: cycle.bymonth } : {}),
    ...(cycle.freq === 'WEEKLY' && cycle.byday.length
      ? { BYDAY: WEEK.filter((k) => cycle.byday.includes(k)).join(',') }
      : {}),
    ...day,
    ...cycle.rest,
  }
  return Object.entries(parts)
    .map(([name, value]) => `${name}=${value}`)
    .join(';')
}

/**
 * 從一天算起的週期：每週照那一天是星期幾，每月照幾號，每年照幾月幾號，沒有那一天的月份取月底。
 * @param freq 頻率
 * @param since 起算日
 * @returns 週期
 */
export function cycleFrom(freq: 'MONTHLY' | 'WEEKLY' | 'YEARLY', since: string): string {
  const [, month, day] = since.split('-').map(Number)
  const rule = cycleRule({
    ...cycleParts(undefined),
    bymonth: freq === 'YEARLY' ? String(month) : null,
    freq,
    monthday: freq === 'WEEKLY' ? null : String(day),
  })
  return rule ?? `FREQ=${freq}`
}

/**
 * 週期的字：照分解的週期寫頻率、幾月、幾號、星期幾，再接沒有那一天的月份、遇到週末與其餘的段。
 * @param env 環境
 * @param rrule 週期
 * @returns 字，沒有週期時是沒有
 */
export function cycleText(env: Env, rrule: string | undefined): string | undefined {
  if (!rrule) return undefined
  const c = cycleParts(rrule)
  const freq = REPEATS.find((f) => f === c.freq)

  // 頻率與每幾個一次
  const head = !freq
    ? c.freq
    : c.interval === 1
      ? env.say({ key: `widgets.cycle.once.${freq}` })
      : env.say({ key: `widgets.cycle.many.${freq}`, params: { n: c.interval } })

  // 幾月、幾號與星期幾
  const month = c.bymonth
    ? env.say({ key: 'widgets.cycle.month', params: { month: c.bymonth } })
    : c.freq === 'YEARLY' && c.monthday
      ? env.say({ key: 'widgets.cycle.everyMonth' })
      : ''
  const day =
    c.monthday === '-1'
      ? env.say({ key: 'widgets.cycle.monthEnd' })
      : c.monthday
        ? env.say({ key: 'widgets.cycle.day', params: { day: c.monthday } })
        : ''
  const week = c.byday.map((d) => weekdayName(env, d, 'short'))

  // 沒有那一天的月份、遇到週末與其餘的段
  const late =
    Number(c.monthday) >= 29
      ? env.say({ key: c.strict ? 'widgets.cycle.skip' : 'widgets.cycle.last' })
      : ''
  const shift = c.weekend === 'none' ? '' : env.say({ key: `widgets.cycle.${c.weekend}` })
  const rest = Object.entries(c.rest)
  const more = rest.length
    ? env.say({
        key: 'widgets.cycle.rest',
        params: { rest: rest.map(([k, v]) => `${k}=${v}`).join(';') },
      })
    : ''
  const main = [head, month, day, week.join(env.say({ key: 'common.listSeparator' }))]
    .filter(Boolean)
    .join(' ')
  return [main, late, shift, more].filter(Boolean).join(env.say({ key: 'widgets.comma' }))
}

/**
 * 算出一句算式：結尾的運算符號先去掉，由引擎的解析與求值算出十進位的結果。
 * @param text 算式
 * @returns 數字，算不出來或算出無限大與 NaN 時是沒有
 */
export function valueOf(text: string): number | undefined {
  const source = text.replace(/[+\-*/.\s]+$/, '')
  if (!source) return undefined
  try {
    const value = ev(treeOf(source), { get: () => undefined })
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined
  } catch {
    return undefined
  }
}

/**
 * 鍵盤打完存下的值：算出算式，有給小數位數時照它四捨五入，沒有給時到寫得下的位數；鍵盤上大的數字也照它。
 * @param text 打的字
 * @param decimals 小數位數，沒有給時到寫得下的位數
 * @returns 數字，算不出來時是沒有
 */
export function typedValue(text: string, decimals?: number): number | undefined {
  const value = valueOf(text)
  return value === undefined ? undefined : rounded(value, decimals ?? MAX_DECIMALS)
}
