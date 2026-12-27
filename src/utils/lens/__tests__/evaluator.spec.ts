/** evaluator.ts 的測試：例子的鏡頭與補測、小帳本的鏡頭與手算、分類帳與淨值的例子、管線的定律 */

import { describe, expect, it } from 'vitest'

import type { Book } from '@/types/book'
import type { DueFact } from '@/types/fact'
import type { Ledger } from '@/types/ledger'
import type { ByKey, Grain, Lens, Level, Range, Where } from '@/types/lens'
import type { Evaluator, LensResult, ResultRow } from '@/types/result'

import examples from '@/__fixtures__/examples.json'
import { choose, intBetween, pick, type Random, randomOf } from '@/__fixtures__/random'
import { say } from '@/__fixtures__/say'
import { PEOPLE, seed } from '@/__fixtures__/seeds'
import {
  ACME_BARS,
  ACME_CLOSES,
  copied,
  EXAMPLE_LENSES,
  EXTRA_LENSES,
  lensDues,
  lensLedger,
  lensMarket,
  TODAY as TODAY_TEXT,
  TZ,
  USER_LENSES,
} from '@/__fixtures__/smallLedger'
import { r4OrNull } from '@/__fixtures__/tableText'
import { BUILTIN } from '@/constants/builtinLenses'
import { SPEC } from '@/constants/lens'
import { bookOf } from '@/utils/ledger/book'
import { addUnit, dayNumber, dayText } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { keptOf } from '@/utils/ledger/market'
import { MessageError } from '@/utils/ledger/message'
import { linesFacts } from '@/utils/ledger/posting'

import { lastGoodDay, lensesOf, makeEvaluator, mergeErrors } from '../evaluator'
import { hasParams } from '../lensSpec'
import { kindOfLens } from '../valueKind'

/** 定律用的一本帳 */
interface LawBook {
  /** 名稱 */
  key: string
  /** 帳本 */
  ledger: Ledger
  /** 帳本的書 */
  book: Book
  /** 第一筆交易的日 */
  first: number
  /** 預計的一端 */
  dues: (horizon: number) => DueFact[]
}

/** 今天 */
const TODAY = dayNumber(TODAY_TEXT)

/** 鏡頭的例子 */
const X = examples.examples3

/** 交易的例子 */
const L1 = examples.examples

/** 科目與單位的例子 */
const X2 = examples.examples2

/** 定律每一條試的次數 */
const N = 400

/** 日曆的粒度與 every 的定律試的次數：依日分段的現值一次要算一千多段，試滿定律的次數會超過十秒 */
const CALENDAR_TRIES = 200

/** 例子的帳本：交易的例子的科目與例子的情境裡的交易，鏡頭的例子的單位與設定 */
const EX_LEDGER = copied<Ledger>({
  ...X.ledger,
  entries: L1.cases.filter((c) => X.sets.includes(c.set)).map((c) => c.entry),
  lenses: [],
  nodes: L1.nodes,
  rules: [],
  sources: [],
  units: X.units,
})

/** 例子的帳本的書，市場是記下來的 */
const EX_BOOK = bookOf(EX_LEDGER, X.tz, keptOf(X.market))

/** 例子的帳本的求值 */
const EX = makeEvaluator(EX_BOOK, [], TODAY)

/** 小帳本加上使用者的鏡頭的書 */
const SMALL_BOOK = bookOf(lensLedger(USER_LENSES), TZ, lensMarket())

/** 小帳本的求值：例子的鏡頭當成內建的，預計的一端照規則展開 */
const SMALL = makeEvaluator(SMALL_BOOK, EXAMPLE_LENSES, TODAY, lensDues(SMALL_BOOK))

/** 沒有存鏡頭的小帳本的書 */
const PLAIN_BOOK = bookOf(lensLedger(), TZ, lensMarket())

/** 每月 1 日一期 */
const MONTHLY = { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' }

/** 手算：信貸每一期的本息 */
const PMT = Math.round((100000 * 0.0025) / (1 - 1.0025 ** -24))

/** 手算：今天活存的餘額 */
const BANK_A =
  100000 -
  12000 +
  60000 -
  32000 +
  100000 -
  5000 -
  450 +
  60000 -
  255 -
  4043 -
  1500 -
  3000 +
  1500 +
  30 -
  3810

/** 手算：今天錢包的餘額 */
const CASH_TWD = 5000 - 200 - 350

/** 手算：今天虛構卡的餘額 */
const CARD_X = -(150 + 300 + 390 + 2000 + 800 + 500 + 120 + 390 + 250 + 300 + 500) + 450 + 3810

/** 手算：今天虛構信貸的餘額 */
const LOAN_A = -100000 + 4043

/** 今天一美元的新台幣 */
const USD_TWD = 31

/** 今天一日圓的美元 */
const JPY_USD = 0.0065

/** 今天 ACME 的美元 */
const ACME_USD = 128

/** 手算：今天的淨值 */
const NET_WORTH =
  BANK_A +
  CASH_TWD +
  15000 * JPY_USD * USD_TWD +
  340 * USD_TWD +
  6 * ACME_USD * USD_TWD +
  CARD_X +
  LOAN_A

/** ACME 每一根的最高 */
const HIGHS = ACME_BARS.map((b) => b.high)

/** ACME 每一根的最低 */
const LOWS = ACME_BARS.map((b) => b.low)

/** ACME 收盤的 5 日均線，前面不夠的沒有值 */
const MA5 = ACME_CLOSES.map((_, i) =>
  i < 4 ? NaN : ACME_CLOSES.slice(i - 4, i + 1).reduce((a, x) => a + x, 0) / 5,
)

/** ACME 收盤由下往上穿過均線的每一根 */
const CROSSES: number[] = ACME_CLOSES.map((c, i) =>
  i > 0 && (ACME_CLOSES[i - 1] ?? NaN) <= (MA5[i - 1] ?? NaN) && c > (MA5[i] ?? NaN) ? 1 : 0,
)

/** 定律的帳本：小帳本與種子帳本裡的新手、有投資與有負債 */
const BOOKS: LawBook[] = [
  { dues: lensDues(PLAIN_BOOK), key: '小帳本', ledger: lensLedger() },
  ...PEOPLE.filter((p) => ['新手', '有投資', '有負債'].includes(p.key)).map((p) => {
    const { ledger, market } = seed(p)
    return { dues: () => [], key: p.key, ledger, market }
  }),
].map((b) => {
  const book = 'market' in b ? bookOf(b.ledger, TZ, b.market) : PLAIN_BOOK
  const first = Math.min(...b.ledger.entries.map((e) => dayNumber(e.at.slice(0, 10))))
  return { book, dues: b.dues, first, key: b.key, ledger: b.ledger }
})

/** 定律的篩選 */
const WHERES: Array<Where | undefined> = [
  undefined,
  { held: true },
  { held: false },
  { kinds: ['outflow'] },
  { under: ['food'] },
  { under: ['bankA'] },
  { all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] },
  { not: { under: ['housing'] } },
]

/** 定律的流量 */
const FLOWS = ['sum(amount)', 'count()', 'quantity(amount)', 'sum(max(amount, 0))']

/** 定律的週期 */
const EVERY = [
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2016-01-01' },
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=16', since: '2016-01-16' },
  { rrule: 'FREQ=MONTHLY;BYMONTHDAY=25', since: '2021-09-25' },
  { rrule: 'FREQ=WEEKLY;BYDAY=MO', since: '2016-01-04' },
  { rrule: 'FREQ=WEEKLY;INTERVAL=2', since: '2026-10-05' },
  { rrule: 'FREQ=YEARLY', since: '2016-01-01' },
  { rrule: 'FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=1', since: '2020-05-01' },
]

/** 定律的分段的鍵 */
const CUTS: ByKey[] = ['day', 'week', 'month', 'year', ...EVERY.map((every) => ({ every }))]

/** 篩選的定律的分組：沒有、依月、依科目 */
const BY_CHOICES: Array<ByKey[] | undefined> = [undefined, ['month'], ['node']]

/** 篩選的定律裡被沿用的鏡頭的分組：沒有或依週 */
const BASE_BY_CHOICES: Array<ByKey[] | undefined> = [undefined, ['week']]

/** 日、週、月 */
const SHORT_GRAINS: Grain[] = ['day', 'week', 'month']

/** 週、月 */
const NEXT_GRAINS: Grain[] = ['week', 'month']

/** 日曆的每一種粒度 */
const ALL_GRAINS: Grain[] = ['day', 'week', 'month', 'year']

/** 同一種切法的寫法：日曆的粒度與對齊日曆的週期 */
const PAIRS: Array<[Grain, string, string]> = [
  ['month', 'FREQ=MONTHLY;BYMONTHDAY=1', '2016-01-01'],
  ['week', 'FREQ=WEEKLY;BYDAY=MO', '2016-01-04'],
  ['year', 'FREQ=YEARLY', '2016-01-01'],
  ['day', 'FREQ=DAILY', '2016-01-01'],
]

/** 每一個序列的函式接在每一段的合計後面 */
const SERIES_THEN: Array<Record<string, string>> = [
  { c: 'cum(v)' },
  { m: 'mean(v, 3)' },
  { sd: 'std(v, 3)' },
  { lo: 'lowest(v, 4)' },
  { hi: 'highest(v)' },
  { tt: 'total(v, 2)' },
  { e: 'ema(v, 3)' },
  { wl: 'wilder(v, 3)' },
  { sh: 'shift(v, 1)' },
  { d: 'diff(v, 1)' },
  { r: 'ratio(v, 1)' },
  { x: 'cross(v, m)' },
  { sn: 'since(v > m)' },
  { t: 'times(v > 0)' },
  { k: 'streak(v > 0)' },
]

/** 沒有參數的內建的鏡頭：用別的單位看的定律在不用給參數就求得出值的鏡頭上檢查 */
const PLAIN: Lens[] = BUILTIN.filter((l) => !hasParams(l))

/** 每一本定律的帳的求值，讀內建的鏡頭 */
const FULL_EVALUATORS = new Map<string, Evaluator>()

/**
 * 取到小數第六位，沒有值寫成 null。
 * @param x 值
 * @returns 四捨五入的數字或 null，沒有數字時是 null
 */
function r6OrNull(x: number | undefined): number | null {
  return x !== undefined && Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : null
}

/**
 * 算出來的值裡和預期差不到 0.01 的數字換成預期的，比對時只看差得多的。
 * @param got 算出來的值
 * @param want 預期的值
 * @returns 換過的值
 */
function nearly(got: unknown, want: unknown): unknown {
  if (typeof want === 'number' && typeof got === 'number')
    return Math.abs(got - want) < 0.01 || (Number.isNaN(got) && Number.isNaN(want)) ? want : got
  if (Array.isArray(want) && Array.isArray(got)) return got.map((x, i) => nearly(x, want[i]))
  if (typeof want === 'object' && want !== null && typeof got === 'object' && got !== null)
    return Object.fromEntries(
      Object.entries(got).map(([k, v]) => [k, nearly(v, Reflect.get(want, k))]),
    )
  return got
}

/**
 * 小帳本裡一個鏡頭。
 * @param id 識別
 * @returns 鏡頭
 * @throws 小帳本裡沒有那一個鏡頭時
 */
function lens(id: string): Lens {
  const found = [...EXAMPLE_LENSES, ...USER_LENSES, ...EXTRA_LENSES].find((l) => l.id === id)
  if (!found) throw new Error(`missing lens ${id}`)
  return found
}

/**
 * 例子的一個鏡頭的結果照它的看法取出來。
 * @param view 看法：value、list、rows、series 或 level
 * @param cols 要看的欄
 * @param r 結果
 * @returns 那一種看法的值
 */
function viewOf(view: string, cols: string[], r: LensResult): unknown {
  const row = r.rows[0]
  if (view === 'value') return r6OrNull(r.value)
  if (view === 'list')
    return (row?.cells ?? []).map((c, i) => {
      const f = c.fact
      const line = f && (f.src === 'lines' || f.src === 'dues') ? f : undefined
      return [f?.day, line?.note, line?.amount, row?.columns.bal?.[i]]
    })
  if (view === 'rows')
    return Object.fromEntries(
      r.rows.map((w) => [w.label, cols.map((k) => r6OrNull(w.columns[k]?.at(-1)))]),
    )
  if (view === 'series')
    return Object.fromEntries(cols.map((k) => [k, (row?.columns[k] ?? []).map(r6OrNull)]))
  return [row?.levels[0] ?? null, r.level ?? null]
}

/**
 * 每一列最後一段的那幾欄，照列的名稱。
 * @param r 結果
 * @param cols 欄
 * @returns 列的名稱 → 欄 → 值
 */
function lastColumnsOf(r: LensResult, cols: string[]): Record<string, Record<string, number>> {
  return Object.fromEntries(
    r.rows.map((row) => [
      row.label,
      Object.fromEntries(cols.map((c) => [c, row.columns[c]?.[row.cells.length - 1] ?? NaN])),
    ]),
  )
}

/**
 * 一列裡屬於第幾期的最後一段。
 * @param row 列
 * @param period 第幾期
 * @returns 第幾段，沒有時是 -1
 */
function lastIndex(row: ResultRow, period: number): number {
  let k = -1
  row.cells.forEach((c, i) => {
    if (c.period === period) k = i
  })
  return k
}

/**
 * 每一期的值：第一列那一期最後一段的那一欄，沒有給欄時是整個鏡頭那一期的值。
 * @param r 結果
 * @param col 欄
 * @returns 每一期的值
 */
function perPeriod(r: LensResult, col?: string): number[] {
  const row = r.rows[0]
  return r.periods.map((_, p) =>
    col && row ? (row.columns[col]?.[lastIndex(row, p)] ?? NaN) : r.periodValue(p),
  )
}

/**
 * 每一期的等級，沒有等級的寫成 -。
 * @param r 結果
 * @returns 每一期的等級
 */
function levelsPerPeriod(r: LensResult): string[] {
  return r.periods.map((_, p) => r.periodLevel(p) ?? '-')
}

/**
 * 整個鏡頭的值的那一列的最後一段的每一欄。
 * @param r 結果
 * @returns 欄 → 值
 */
function current(r: LensResult): Record<string, number> {
  return r.current[''] ?? {}
}

/**
 * 依指數平滑由第一個值開始。
 * @param s 序列
 * @param n 幾段
 * @returns 每一段的值
 */
function emaFirst(s: number[], n: number): number[] {
  const a = 2 / (n + 1)
  let e = s[0] ?? NaN
  return s.map((x) => (e = a * x + (1 - a) * e))
}

/**
 * ACME 收盤的 RSI14：前 14 根的漲跌平均當起點，接著 Wilder 的平滑。
 * @returns 每一根的值，起點以前沒有值
 */
function rsiSeries(): number[] {
  const c = ACME_CLOSES
  const out = c.map(() => NaN)
  let g = 0
  let l = 0
  for (let i = 1; i <= 14; i++) {
    const d = (c[i] ?? 0) - (c[i - 1] ?? 0)
    g += Math.max(d, 0)
    l += Math.max(-d, 0)
  }
  g /= 14
  l /= 14
  out[14] = 100 - 100 / (1 + g / l)
  for (let i = 15; i < c.length; i++) {
    const d = (c[i] ?? 0) - (c[i - 1] ?? 0)
    g = (g * 13 + Math.max(d, 0)) / 14
    l = (l * 13 + Math.max(-d, 0)) / 14
    out[i] = 100 - 100 / (1 + g / l)
  }
  return out
}

/**
 * ACME 的 KD 9：K 與 D 由 50 起算，第 9 根起每一根以三分之一的比重更新。
 * @returns 第 9 根與最後一根的 K 與 D
 */
function kdOf(): { k8: number; d8: number; k: number; d: number } {
  let k = 50
  let d = 50
  let k8 = NaN
  let d8 = NaN
  for (let i = 8; i < ACME_CLOSES.length; i++) {
    const hh = Math.max(...HIGHS.slice(i - 8, i + 1))
    const ll = Math.min(...LOWS.slice(i - 8, i + 1))
    const rsv = (((ACME_CLOSES[i] ?? 0) - ll) / (hh - ll)) * 100
    k = (k * 2) / 3 + rsv / 3
    d = (d * 2) / 3 + k / 3
    if (i === 8) [k8, d8] = [k, d]
  }
  return { d, d8, k, k8 }
}

/**
 * 定律的鏡頭：識別是 law，單位是新台幣。
 * @param o 其餘的欄位
 * @returns 鏡頭
 */
function lawLens(o: Partial<Lens>): Lens {
  return { id: 'law', in: 'TWD', name: '定律', take: 'count()', ...o }
}

/**
 * 在一本定律的帳上求一個鏡頭的值。
 * @param b 帳
 * @param l 鏡頭
 * @param builtin 內建的鏡頭
 * @returns 結果
 */
function run(b: LawBook, l: Lens, builtin: Lens[] = []): LensResult {
  return makeEvaluator(b.book, builtin, TODAY, b.dues).resultOf(l)
}

/**
 * 一個值和另一個值相同或差得很少，都沒有值也算相同。
 * @param a 一個值
 * @param b 另一個值
 * @returns 相同時是 true
 */
function near(a: number | undefined, b: number | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  if (Number.isNaN(a) && Number.isNaN(b)) return true
  return a === b || Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
}

/**
 * 兩串值每一個都相同或差得很少。
 * @param a 一串
 * @param b 另一串
 * @returns 相同時是 true
 */
function sameList(
  a: Array<string | number | undefined>,
  b: Array<string | number | undefined>,
): boolean {
  return (
    a.length === b.length &&
    a.every((x, i) => {
      const y = b[i]
      return typeof x === 'number' && typeof y === 'number' ? near(x, y) : x === y
    })
  )
}

/**
 * 有值的相加。
 * @param xs 數字
 * @returns 合計
 */
function finiteSum(xs: number[]): number {
  return xs.reduce((a, x) => a + (Number.isFinite(x) ? x : 0), 0)
}

/**
 * 隨機的一段期間：由第一筆交易到今天之間起，到今天以後 40 天以內。
 * @param random 亂數的來源
 * @param b 帳
 * @returns 期間
 */
function randomSpan(random: Random, b: LawBook): { span: { since: string; until: string } } {
  const a = intBetween(random, b.first, TODAY)
  const c = intBetween(random, a, TODAY + 39)
  return { span: { since: dayText(a), until: dayText(c) } }
}

/**
 * 隨機的期間：沒有填寫、一段期間、最近幾個或接下來幾個粒度。
 * @param random 亂數的來源
 * @param b 帳
 * @returns 期間，沒有填寫時是沒有
 */
function randomRange(random: Random, b: LawBook): Range | undefined {
  const k = intBetween(random, 0, 5)
  if (k < 2) return undefined
  if (k < 4) return randomSpan(random, b)
  if (k === 4) return { last: { n: intBetween(random, 1, 14), unit: pick(random, SHORT_GRAINS) } }
  return { next: { n: intBetween(random, 1, 3), unit: pick(random, NEXT_GRAINS) } }
}

/**
 * 期間的每一種都只交出起訖：沒有分段時整個期間一段。
 * @returns 第一個反例，每一種都成立時是沒有
 */
function rangeKindsCounterexample(): string | undefined {
  const kinds: Record<string, Range> = {
    all: { all: {} },
    last: { last: { n: 1, unit: 'month' } },
    next: { next: { n: 1, unit: 'month' } },
    span: { span: { since: '2026-10-01', until: '2026-10-31' } },
  }
  for (const k of Object.keys(SPEC.range).filter((x) => x !== 'after')) {
    const b = BOOKS[0]
    const range = kinds[k]
    if (!b || !range) return `沒有 ${k}`
    const r = run(b, lawLens({ range, take: 'sum(amount)' }))
    if (r.periods.length !== 1 || r.rows[0]?.cells.length !== 1) return k
  }
  return undefined
}

/**
 * 篩選的條件合成一個 = 先一個再一個：沿用另一個鏡頭的來源與篩選，另一個鏡頭自己的期間與分段不影響。
 * @returns 第一個反例，都成立時是沒有
 */
function combineCounterexample(): string | undefined {
  const random = randomOf(20261209 + 2)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const p = pick(random, WHERES.slice(1))
    const q = pick(random, WHERES.slice(1))
    const take = pick(random, FLOWS)
    const range = randomRange(random, b)
    const by = choose(random, BY_CHOICES)
    const base = lawLens({
      by: choose(random, BASE_BY_CHOICES),
      id: 'lawA',
      name: '甲',
      range: randomRange(random, b),
      where: p,
    })
    const one = run(b, lawLens({ by, range, take, where: { all: [p ?? {}, q ?? {}] } }), [base])
    const two = run(b, lawLens({ by, from: 'lawA', range, take, where: q }), [base])
    const cut = (r: LensResult): string =>
      [...r.periods, ...(r.rows[0]?.cells ?? [])].map((c) => `${c.since}~${c.until}`).join()
    if (!near(one.value, two.value) || one.rows.length !== two.rows.length || cut(one) !== cut(two))
      return JSON.stringify({ book: b.key, by, one: one.value, p, q, range, take, two: two.value })
  }
  return undefined
}

/**
 * 符合的加上不符合的 = 全部。
 * @returns 第一個反例，都成立時是沒有
 */
function complementCounterexample(): string | undefined {
  const random = randomOf(20261209 + 2)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const p = pick(random, WHERES.slice(1)) ?? {}
    const take = pick(random, FLOWS)
    const range = randomSpan(random, b)
    const yes = run(b, lawLens({ range, take, where: p })).value
    const no = run(b, lawLens({ range, take, where: { not: p } })).value
    const all = run(b, lawLens({ range, take })).value
    if (!near(yes + no, all)) return JSON.stringify({ all, book: b.key, no, p, range, take, yes })
  }
  return undefined
}

/**
 * 分段：段不重疊、一段接一段，每一段的流量相加 = 整段的流量，存量是流量的累計。
 * @param law 看哪一條：一段接一段、流量相加或存量
 * @returns 第一個反例，都成立時是沒有
 */
function segmentCounterexample(law: 'adjacent' | 'flow' | 'stock'): string | undefined {
  const random = randomOf(20261209 + 3)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const cut = pick(random, CUTS)
    const where = choose(random, WHERES)
    const take = pick(random, FLOWS)
    const range = randomRange(random, b)
    const r = run(
      b,
      lawLens({
        by: [cut],
        range,
        take: { bal: 'balance()', q: 'quantity(amount)', v: take },
        where,
      }),
    )
    const row = r.rows[0]
    const cells = row?.cells ?? []
    const first = cells[0]
    const last = cells.at(-1)
    if (!row || !first || !last) continue
    const shown = JSON.stringify({ book: b.key, cut, range, take, where })
    if (
      law === 'adjacent' &&
      cells.some(
        (c, k) => c.since > c.until || (k > 0 && c.since !== (cells[k - 1]?.until ?? NaN) + 1),
      )
    )
      return shown
    if (law === 'flow') {
      const span = { span: { since: dayText(first.since), until: dayText(last.until) } }
      const whole = run(b, lawLens({ range: span, take, where })).value
      if (!near(finiteSum(row.columns.v ?? []), whole)) return shown
    }
    const bal = row.columns.bal ?? []
    const q = row.columns.q ?? []
    if (
      law === 'stock' &&
      cells.some((_, k) => k > 0 && !near((bal[k] ?? NaN) - (bal[k - 1] ?? NaN), q[k]))
    )
      return shown
  }
  return undefined
}

/**
 * 填寫了期間時，每一段都在期間裡。
 * @returns 第一個反例，都成立時是沒有
 */
function insideCounterexample(): string | undefined {
  const random = randomOf(20261209 + 3)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const cut = pick(random, CUTS)
    const rg = randomSpan(random, b)
    const cells = run(b, lawLens({ by: [cut], range: rg })).rows[0]?.cells ?? []
    if (cells.some((c) => c.since < dayNumber(rg.span.since) || c.until > dayNumber(rg.span.until)))
      return JSON.stringify({ book: b.key, cut, rg })
  }
  return undefined
}

/**
 * 同一種切法寫成日曆的粒度與對齊日曆的 every，每一段的起訖、值與等級都相同。
 * @returns 第一個反例，都成立時是沒有
 */
function calendarCounterexample(): string | undefined {
  const random = randomOf(20261209 + 3)
  for (let i = 0; i < CALENDAR_TRIES; i++) {
    const b = pick(random, BOOKS)
    const [grain, rrule, since] = pick(random, PAIRS)
    const where = choose(random, WHERES)
    const range = choose(random, [undefined, randomSpan(random, b)])
    const take = { bal: 'balance()', v: pick(random, FLOWS), w: 'worth()' }
    const then: Lens['then'] = [{ c: 'cum(v)' }, { k: 'streak(v > 0)' }]
    const test: Lens['test'] = [
      ['v > 0', 'good'],
      ['1', 'warning'],
    ]
    const a = run(b, lawLens({ by: [grain], range, take, test, then, where }))
    const e = run(b, lawLens({ by: [{ every: { rrule, since } }], range, take, test, then, where }))

    // 沒有填寫期間時，粒度由第一筆事實的日開始，every 由它的起算日開始：對到終點相同的那幾段來比
    const ra = a.rows[0]
    const re = e.rows[0]
    if (!ra || !re || (!ra.cells.length && !re.cells.length)) continue
    const k = re.cells.findIndex((c) => c.until === ra.cells[0]?.until)
    const cols = ['v', 'bal', 'w', ...(range ? ['c', 'k'] : [])]
    const ok =
      k >= 0 &&
      re.cells.length - k === ra.cells.length &&
      cols.every((col) => sameList(ra.columns[col] ?? [], (re.columns[col] ?? []).slice(k))) &&
      sameList(ra.levels, re.levels.slice(k)) &&
      near(a.value, e.value) &&
      a.level === e.level &&
      ra.cells.every(
        (c, j) =>
          c.until === re.cells[k + j]?.until && (j === 0 || c.since === re.cells[k + j]?.since),
      )
    if (!ok) return JSON.stringify({ book: b.key, grain, range, where })
  }
  return undefined
}

/**
 * 期間的種類互相寫得出來：last 與 next 是算得出起訖的 span。
 * @returns 第一個反例，都成立時是沒有
 */
function spanCounterexample(): string | undefined {
  const random = randomOf(20261209 + 3)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const cut = choose(random, [undefined, ...CUTS])
    const where = choose(random, WHERES)
    const take = pick(random, FLOWS)
    const n = intBetween(random, 1, 14)
    const unit = pick(random, ALL_GRAINS)
    const forward = random() < 0.3
    const kind: Range = forward ? { next: { n, unit } } : { last: { n, unit } }
    const span = forward
      ? { since: dayText(TODAY + 1), until: dayText(addUnit(TODAY + 1, n, unit) - 1) }
      : { since: dayText(addUnit(TODAY, -n, unit) + 1), until: dayText(TODAY) }
    const by = cut === undefined ? undefined : [cut]
    const x = run(b, lawLens({ by, range: kind, take, where }))
    const y = run(b, lawLens({ by, range: { span }, take, where }))
    if (!sameList(x.rows[0]?.value ?? [], y.rows[0]?.value ?? []))
      return JSON.stringify({ book: b.key, cut, kind, span })
  }
  return undefined
}

/**
 * 分組：各列相加 = 不分組的，分組的鍵和分段的鍵順序互換結果相同。
 * @returns 第一個反例，都成立時是沒有
 */
function groupByCounterexample(): string | undefined {
  const random = randomOf(20261209 + 4)
  const keys: ByKey[] = ['node', 'level', { level: 1 }, 'unit', 'kind']
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const key = pick(random, keys)
    const cut = choose(random, [undefined, ...CUTS])
    const where = choose(random, WHERES)
    const take = pick(random, ['count()', 'quantity(amount)'])
    const range = randomRange(random, b)
    const g = run(b, lawLens({ by: cut ? [key, cut] : [key], range, take, where }))
    const u = run(b, lawLens({ by: cut && [cut], range, take, where }))
    const cells = u.rows[0]?.cells ?? []

    // 每一段：各列相加 = 不分組的那一段
    const sums = cells.map((c) =>
      finiteSum(
        g.rows.map((r) => {
          const k = r.cells.findIndex((x) => x.since === c.since && x.until === c.until)
          return k < 0 ? 0 : (r.value[k] ?? 0)
        }),
      ),
    )
    const flat = (u.rows[0]?.value ?? []).map((v) => (Number.isFinite(v) ? v : 0))
    if (!sameList(sums, flat)) return JSON.stringify({ book: b.key, cut, key, range, take, where })

    // 順序互換
    if (!cut) continue
    const h = run(b, lawLens({ by: [cut, key], range, take, where }))
    const shape = (r: LensResult): string => JSON.stringify(r.rows.map((x) => [x.id, x.value]))
    if (shape(h) !== shape(g)) return JSON.stringify({ book: b.key, cut, key, order: true })
  }
  return undefined
}

/**
 * 接著計算：期間往後延長，前面每一段的值不變。
 * @returns 第一個反例，都成立時是沒有
 */
function prefixCounterexample(): string | undefined {
  const random = randomOf(20261209 + 5)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const cut = pick(random, CUTS)
    const where = choose(random, WHERES)
    const a = b.first + intBetween(random, 0, 199)
    const mid = a + 30 + intBetween(random, 0, 199)
    const end = mid + 1 + intBetween(random, 0, 199)
    const rowUntil = (until: number): ResultRow | undefined =>
      run(
        b,
        lawLens({
          by: [cut],
          range: { span: { since: dayText(a), until: dayText(until) } },
          take: { v: 'sum(amount)' },
          then: SERIES_THEN,
          where,
        }),
      ).rows[0]
    const short = rowUntil(mid)
    const long = rowUntil(end)
    if (!short || !long) continue

    // 最後一段的終點不同，比到倒數第二段
    const k = short.cells.length - 1
    for (const col of Object.keys(short.columns))
      if (!sameList((short.columns[col] ?? []).slice(0, k), (long.columns[col] ?? []).slice(0, k)))
        return JSON.stringify({
          book: b.key,
          col,
          cut,
          end: dayText(end),
          mid: dayText(mid),
          since: dayText(a),
        })
  }
  return undefined
}

/**
 * 判定：每一段的等級只由那一段的值與目標值決定。
 * @returns 第一個反例，都成立時是沒有
 */
function levelCounterexample(): string | undefined {
  const random = randomOf(20261209 + 6)
  for (let i = 0; i < N; i++) {
    const b = pick(random, BOOKS)
    const cut = pick(random, CUTS)
    const aim = Math.round(random() * 5000)
    const test: Lens['test'] = [
      ['value > aim', 'critical'],
      ['value > aim * 0.5', 'warning'],
      ['1', 'good'],
    ]
    const range = randomRange(random, b)
    const row = run(
      b,
      lawLens({ aim, by: [cut], range, take: 'sum(amount)', test, where: { held: false } }),
    ).rows[0]
    const want = (v: number): string => (v > aim ? 'critical' : v > aim * 0.5 ? 'warning' : 'good')
    if (row?.value.some((v, k) => row.levels[k] !== want(v)))
      return JSON.stringify({ aim, book: b.key, cut })
  }
  return undefined
}

/**
 * 目標值是日期對數字：沒有分段的鍵時一個日期一段，依日分段時日期落在那一段的對到它。
 * @param law 看哪一條：一個日期一段，或依日分段
 * @returns 第一個反例，都成立時是沒有
 */
function aimDatesCounterexample(law: 'dates' | 'days'): string | undefined {
  const random = randomOf(20261209 + 6)
  for (let i = 0; i < 120; i++) {
    const b = pick(random, BOOKS)
    const where: Where = { under: ['bankA'] }
    const count = intBetween(random, 2, 6)
    const days = [
      ...new Set(Array.from({ length: count }, () => intBetween(random, b.first, TODAY + 59))),
    ].sort((x, y) => x - y)
    const balAt = (d: number): number =>
      run(
        b,
        lawLens({
          range: { span: { since: dayText(b.first - 1), until: dayText(d) } },
          take: 'balance()',
          where,
        }),
      ).value
    const aim = Object.fromEntries(days.map((d) => [dayText(d), balAt(d)]))
    const shown = JSON.stringify({ book: b.key, days: days.map(dayText) })
    if (law === 'dates') {
      // 列到今天所在的那一段為止，一段接一段，每一個日期的那一段的餘額是到那一天的
      const test: Lens['test'] = [
        ['value == aim', 'good'],
        ['1', 'serious'],
      ]
      const r = run(
        b,
        lawLens({
          aim,
          take: { bal: 'balance()', q: 'quantity(amount)' },
          test,
          then: [{ value: 'bal' }],
          where,
        }),
      )
      const row = r.rows[0]
      const cells = row?.cells ?? []
      const bal = row?.columns.bal ?? []
      const q = row?.columns.q ?? []
      const okCells =
        cells.every((c, k) => !k || c.since === (cells[k - 1]?.until ?? NaN) + 1) &&
        cells.every((c) => days.includes(c.until) || c.until === cells.at(-1)?.until)
      const okValues = cells.every(
        (c, k) =>
          !days.includes(c.until) ||
          (near(bal[k], aim[dayText(c.until)]) && row?.levels[k] === 'good'),
      )
      const okFlow = cells.every((_, k) => !k || near((bal[k] ?? NaN) - (bal[k - 1] ?? NaN), q[k]))
      if (!okCells || !okValues || !okFlow || !cells.length) return shown
    } else {
      // 同一份目標值配上依日分段：日期落在那一段的對到它，其餘的段沒有目標值
      const test: Lens['test'] = [
        ['value == aim', 'good'],
        ['aim == aim', 'serious'],
      ]
      const row = run(b, lawLens({ aim, by: ['day'], take: 'balance()', test, where })).rows[0]
      if (
        row?.cells.some((c, k) =>
          days.includes(c.until) ? row.levels[k] !== 'good' : row.levels[k] !== undefined,
        )
      )
        return shown
    }
  }
  return undefined
}

/**
 * 讀另一個鏡頭：甲每一段的值 = 把甲的結果當成事實原樣合計 = 用 result 讀甲。
 * @returns 第一個反例，都成立時是沒有
 */
function readCounterexample(): string | undefined {
  const random = randomOf(20261209 + 7)
  const cuts: ByKey[] = [
    'month',
    'year',
    { every: EVERY[0] ?? MONTHLY },
    { every: EVERY[5] ?? MONTHLY },
  ]
  for (let i = 0; i < 200; i++) {
    const b = pick(random, BOOKS)
    const cut = pick(random, cuts)
    const where = pick(random, WHERES.slice(1))
    const take = pick(random, FLOWS)
    const base = lawLens({ by: [cut], id: 'lawA', name: '甲', take, where })
    const E = makeEvaluator(b.book, [base], TODAY, b.dues)
    const a = E.resultOf(base).rows[0]
    const asFacts = E.resultOf(
      lawLens({ by: [cut], from: 'results', take: 'sum(result)', where: { lenses: ['lawA'] } }),
    ).rows[0]
    const asValue = E.resultOf(lawLens({ by: [cut], take: 'result("lawA")', where })).rows[0]
    const at = (row: ResultRow | undefined, until: number): number => {
      const k = row?.cells.findIndex((x) => x.until === until) ?? -1
      return k < 0 ? NaN : (row?.value[k] ?? NaN)
    }
    if (
      a?.cells.some(
        (c, k) =>
          !near(at(asFacts, c.until), a.value[k]) || !near(at(asValue, c.until), a.value[k]),
      )
    )
      return JSON.stringify({ book: b.key, cut, take, where })
  }
  return undefined
}

/**
 * 同一個單位的金額：合計是精確的，每一段相加、每一列相加都和整段的完全相同。
 * @returns 第一個反例，都成立時是沒有
 */
function exactCounterexample(): string | undefined {
  const random = randomOf(20261209 + 10)
  const big = (k: number | bigint, d: number): number => Number(`${k}e-${d}`)
  const signed = (n: number): number => (random() < 0.3 ? -1 : 1) * Math.floor(random() * n)
  for (let i = 0; i < Math.ceil(N / 4); i++) {
    const cents = Array.from({ length: 30 + Math.floor(random() * 60) }, () => signed(1e6))
    const ledger: Ledger = {
      entries: cents.map((c, k) => ({
        at: new Date(
          Date.UTC(2026, Math.floor(random() * 12), 1 + Math.floor(random() * 28), 4),
        ).toISOString(),
        id: `e${k}`,
        lines: [{ amount: big(c, 2), from: 'X', to: random() < 0.5 ? 'b1' : 'b2', unit: 'USD' }],
        note: '',
      })),
      lenses: [],
      level: 2,
      nodes: [
        { id: 'A', name: '資產', up: null, worth: 1 },
        { id: 'b1', name: '甲', up: 'A' },
        { id: 'b2', name: '乙', up: 'A' },
        { id: 'X', name: '支出', up: null },
      ],
      rules: [],
      sources: [],
      unit: 'USD',
      units: [{ code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' }],
      week: 'MO',
    }
    const E = makeEvaluator(bookOf(ledger, TZ), [], dayNumber('2026-12-31'))
    const byOf = (by?: ByKey): LensResult =>
      E.resultOf({
        by: by ? [by] : undefined,
        id: `x${String(by)}`,
        in: 'USD',
        name: 'x',
        range: { span: { since: '2026-01-01', until: '2026-12-31' } },
        take: 'sum(amount)',
        where: { held: true },
      })
    const want = big(
      cents.reduce((a, c) => a + BigInt(c), 0n),
      2,
    )
    const whole = byOf().rows[0]?.value[0]
    const months = sumOf(byOf('month').rows[0]?.value ?? [])
    const nodes = sumOf(byOf('node').rows.map((r) => r.value[0] ?? NaN))
    if (whole !== want || months !== want || nodes !== want)
      return JSON.stringify({ months, nodes, want, whole })
  }
  return undefined
}

/**
 * 一本定律的帳讀內建的鏡頭的求值，建一次留著。
 * @param b 帳
 * @returns 求值
 */
function fullEvaluator(b: LawBook): Evaluator {
  const known = FULL_EVALUATORS.get(b.key)
  if (known) return known
  const E = makeEvaluator(b.book, BUILTIN, TODAY, b.dues)
  FULL_EVALUATORS.set(b.key, E)
  return E
}

/**
 * 用別的單位求值：值用要看的單位，等級用自己的單位。
 * @param law 看哪一條：等級、數或數量的值、讀別的鏡頭，或現值
 * @param tries 試幾次
 * @returns 第一個反例，都成立時是沒有
 */
function viewCounterexample(
  law: 'kinds' | 'levels' | 'reads' | 'worth',
  tries: number,
): string | undefined {
  const random = randomOf(20261209 + 11)
  const readers = new Map<string, Evaluator>()
  const shape = (r: LensResult): string =>
    JSON.stringify(
      r.rows.map((w) => [w.id, w.value]),
      (_, v: unknown) => (typeof v === 'number' && !Number.isFinite(v) ? null : v),
    )
  const levels = (r: LensResult): string => JSON.stringify(r.rows.map((w) => [w.id, w.levels]))
  for (let i = 0; i < tries; i++) {
    const b = pick(random, BOOKS)
    const l = pick(random, PLAIN)
    const u = pick(random, b.ledger.units).code
    const E = fullEvaluator(b)
    const mine = E.resultOf(l)
    const seen = E.resultOf(l, {}, u)
    const shown = JSON.stringify({ book: b.key, lens: l.id, unit: u })
    if (law === 'levels' && levels(mine) !== levels(seen)) return shown
    const kind = kindOfLens(l, BUILTIN).value
    if (
      law === 'kinds' &&
      (kind === 'number' || kind === 'quantity') &&
      shape(mine) !== shape(seen)
    )
      return shown

    // 用 result 讀它的鏡頭：在另一個求值上讀，讀到的是它用同一個單位看的值
    if (law === 'reads') {
      const key = `${b.key}|${u}`
      const reader = readers.get(key) ?? makeEvaluator(b.book, BUILTIN, TODAY, b.dues)
      readers.set(key, reader)
      const got = reader.resultOf({
        id: 'reader',
        in: u,
        name: 'reader',
        take: `result("${l.id}")`,
      }).value
      if (!near(got, seen.value))
        return JSON.stringify({ book: b.key, got, lens: l.id, seen: seen.value, unit: u })
    }

    // 現值：用別的單位看的每一段，是用自己的單位看的乘上那一段最後一天的換算
    if (law === 'worth' && l.take === 'worth()')
      for (const [k, w] of seen.rows.entries())
        for (const [j, v] of w.value.entries()) {
          const c = w.cells[j]
          const p = c ? b.book.priceOf(l.in, u, Math.min(c.until, TODAY)) : 0
          const want = (mine.rows[k]?.value[j] ?? NaN) * (p || NaN)
          if (!near(v, want)) return JSON.stringify({ book: b.key, lens: l.id, unit: u, v, want })
        }
  }
  return undefined
}

describe('evaluator.ts', () => {
  describe('mergeErrors', () => {
    it('同一個單位的筆數 → 相加，照第一次出現的順序', () => {
      expect(
        mergeErrors([
          [['ZZZ', 2]],
          undefined,
          [
            ['USD', 1],
            ['ZZZ', 3],
          ],
        ]),
      ).toEqual([
        ['ZZZ', 5],
        ['USD', 1],
      ])
    })

    it('每一段都沒有錯誤 → 沒有', () => {
      expect(mergeErrors([undefined, []])).toBeUndefined()
    })
  })

  describe('lensesOf', () => {
    it('內建的與帳本裡的 → 內建的在前', () => {
      const ids = lensesOf(SMALL_BOOK, EXAMPLE_LENSES).map((l) => l.id)
      expect(ids).toEqual([...EXAMPLE_LENSES, ...USER_LENSES].map((l) => l.id))
    })

    it('帳本裡存了識別相同的鏡頭 → 以帳本的為準', () => {
      const mine = { ...lens('bookDays'), where: { held: true } }
      const book = bookOf(lensLedger([mine]), TZ, lensMarket())
      const all = lensesOf(book, EXAMPLE_LENSES)
      expect(all.filter((l) => l.id === 'bookDays')).toEqual([mine])
      expect(all.length).toBe(EXAMPLE_LENSES.length)
    })
  })

  describe('lastGoodDay', () => {
    // 一列只有每一段的最後一天與等級的結果
    const rowsOf = (cells: Array<[number, Level | undefined]>): Pick<LensResult, 'rows'> => ({
      rows: [
        {
          cells: cells.map(([until], i) => ({ label: '', period: i, since: until, until })),
          columns: {},
          errors: [],
          id: '',
          label: '',
          levels: cells.map(([, level]) => level),
          value: [],
        },
      ],
    })

    it('到今天為止有幾段成立 → 最後一次成立的那一段的最後一天', () => {
      const result = rowsOf([
        [10, 'good'],
        [20, 'good'],
        [30, 'warning'],
        [40, 'good'],
      ])
      expect(lastGoodDay(result, 35)).toBe(20)
    })

    it('成立的那一段的最後一天晚於今天 → 不算', () => {
      expect(lastGoodDay(rowsOf([[40, 'good']]), 35)).toBeUndefined()
    })

    it('沒有一段成立 → 沒有', () => {
      expect(
        lastGoodDay(
          rowsOf([
            [10, 'serious'],
            [20, undefined],
          ]),
          35,
        ),
      ).toBeUndefined()
    })
  })

  describe('makeEvaluator', () => {
    it('例子的鏡頭 → 和畫的相同', () => {
      for (const x of X.lenses) {
        const r = EX.resultOf(copied<Lens>(x.lens), 'params' in x ? x.params : undefined)
        const cols = ('cols' in x ? x.cols : undefined) ?? []
        expect([x.key, viewOf(x.view, cols, r)]).toEqual([x.key, x.drawn])
      }
    })

    it('試算表的每一種單位的餘額合計 → 和畫的相同，也是跨單位的明細淨流進流出的量', () => {
      const x = X.lenses.find((l) => l.key === 'trial')
      const totals: Record<string, number> = {}
      for (const row of EX.resultOf(copied<Lens>(x?.lens)).rows) {
        const u = row.label.split(' / ')[1] ?? ''
        totals[u] = (totals[u] ?? 0) + (row.columns.bal?.at(-1) ?? NaN)
      }
      expect(totals).toEqual(x && 'totals' in x ? x.totals : undefined)
      const cross: Record<string, number> = {}
      for (const e of EX_LEDGER.entries)
        for (const l of e.lines)
          if (l.toUnit && l.toUnit !== l.unit && EX_BOOK.dayOf(e.at) <= X.today) {
            cross[l.unit] = (cross[l.unit] ?? 0) - l.amount
            cross[l.toUnit] = (cross[l.toUnit] ?? 0) + (l.toAmount ?? l.amount)
          }
      expect(totals).toEqual(cross)
    })

    it('一端看成別的單位 → 明細上有那個單位的數字時直接使用，沒有時用離它最近的數字與那一天的換算', () => {
      const lines = linesFacts(EX_BOOK)
      for (const v of X.values) {
        const f = lines.filter((x) => x.entry === v.entry)[v.end > 0 ? 0 : 1]
        expect([v.say, r6OrNull(f ? EX_BOOK.valueIn(f, v.in) : NaN)]).toEqual([v.say, v.drawn])
      }
    })

    it('市場只有今天的價格 → 以新台幣看的成本沒有值，以美元看的照常', () => {
      const all = keptOf(X.market)
      const only = bookOf(EX_LEDGER, X.tz, {
        bars: () => [],
        price: (m, s, since, until) =>
          until === X.today ? all.price(m, s, since, until) : undefined,
      })
      const E = makeEvaluator(only, [], TODAY)
      const costs = (key: string): Record<string, number | null> => {
        const x = X.lenses.find((l) => l.key === key)
        return Object.fromEntries(
          E.resultOf(copied<Lens>(x?.lens)).rows.map((row) => [
            row.label,
            r6OrNull(row.columns.c?.at(-1)),
          ]),
        )
      }
      expect({ TWD: costs('holdings'), USD: costs('holdingsUSD') }).toEqual(
        X.others.todayOnly.drawn,
      )
    })

    it('統計照種類只取流出 → 重新歸類的 200 留在餐飲', () => {
      const r = EX.resultOf({
        by: ['level'],
        id: 's',
        in: 'TWD',
        name: 's',
        take: 'sum(amount)',
        where: { all: [{ held: false }, { kinds: ['outflow'] }] },
      })
      expect(viewOf('rows', ['value'], r)).toEqual({
        呆帳損失: [3000],
        居住: [13970],
        餐飲: [1908],
      })
    })

    it('補測的鏡頭 → 和畫的相同', () => {
      for (const x of X.extra) {
        const r = EX.resultOf(copied<Lens>(x.lens))
        const cols = ('cols' in x ? x.cols : undefined) ?? []
        expect([x.say, viewOf(x.view, cols, r)]).toEqual([x.say, x.drawn])
      }
    })

    it('篩選的鍵 rules → 帶薪資那一條規則的戳記的交易，活存那一端的合計', () => {
      const r = makeEvaluator(PLAIN_BOOK, [], TODAY).resultOf({
        id: 'r',
        in: 'TWD',
        name: 'r',
        take: 'sum(amount)',
        where: { all: [{ held: true }, { rules: ['salary'] }] },
      })
      expect(r.value).toBe(120000)
    })

    it('篩選的組合 → 分類那一端裡，娛樂底下或帶旅行的標籤、備註沒有電影的明細的合計', () => {
      const r = makeEvaluator(PLAIN_BOOK, [], TODAY).resultOf({
        id: 'c',
        in: 'TWD',
        name: 'c',
        take: 'sum(amount)',
        where: {
          all: [
            { held: false },
            { any: [{ under: ['fun'] }, { tags: ['旅行'] }] },
            { not: { text: ['電影'] } },
          ],
        },
      })
      expect(r.value).toBe(390 + 2000 + 350 + 390 + 200 + 3000)
    })

    it('換不了的合計與市值 → 那一段沒有值，錯誤寫出單位與筆數，讀它的鏡頭與分組的合計也是錯誤', () => {
      const zzz = {
        code: 'ZZZ',
        decimals: 0,
        market: 'void',
        name: '沒有價格的單位',
        symbol: 'ZZZ',
      }
      const ledger = lensLedger()
      const entries = [50, 30].map((amount, k) => ({
        at: `2026-12-0${k + 1}T04:00:00.000Z`,
        id: `z${k + 1}`,
        lines: [{ amount, from: 'bankA', to: 'fun', unit: 'ZZZ' }],
        note: '換不了',
      }))
      const book = bookOf(
        { ...ledger, entries: [...ledger.entries, ...entries], units: [...ledger.units, zzz] },
        TZ,
        lensMarket(),
      )
      const spend: Lens = {
        id: 'zs',
        in: 'TWD',
        name: 'zs',
        take: 'sum(amount)',
        where: { all: [{ held: false }, { under: ['fun'] }] },
      }
      const twice: Lens = { id: 'zr', in: 'TWD', name: 'zr', take: 'result("zs") * 2' }
      const E = makeEvaluator(book, [spend, twice], TODAY)
      const sp = E.resultOf(spend)
      const tw = E.resultOf(twice)
      expect([sp.value, sp.error, tw.value, tw.error]).toEqual([
        NaN,
        [['ZZZ', 2]],
        NaN,
        [['ZZZ', 2]],
      ])
      const held = E.resultOf({
        id: 'zw',
        in: 'TWD',
        name: 'zw',
        take: 'worth()',
        where: { all: [{ held: true }, { under: ['bankA'] }] },
      })
      const grouped = E.resultOf({ ...spend, by: ['unit'], id: 'zg' })
      expect([held.value, held.error?.[0]?.[0], grouped.value, Boolean(grouped.error)]).toEqual([
        NaN,
        'ZZZ',
        NaN,
        true,
      ])
    })

    it('沒有換不了的 → 合計照常是數字，沒有錯誤', () => {
      const r = makeEvaluator(PLAIN_BOOK, [], TODAY).resultOf({
        id: 'zs',
        in: 'TWD',
        name: 'zs',
        take: 'sum(amount)',
        where: { all: [{ held: false }, { under: ['fun'] }] },
      })
      expect([Number.isFinite(r.value), r.error]).toEqual([true, undefined])
    })

    it('result 讀另一個鏡頭 → 淨值除以之前完整的月的平均支出，每一段讀到那一段以前最近的一段', () => {
      const nw: Lens = { id: 'nw', in: 'TWD', name: '淨值', take: 'worth()', where: { held: true } }
      const out: Lens = {
        by: ['month'],
        id: 'out',
        in: 'TWD',
        name: '前兩個完整的月平均的支出',
        take: { o: 'abs(sum(amount))' },
        then: [{ p: 'shift(o, 1)' }, { avg: 'mean(p, 2)' }],
        where: { all: [{ held: false }, { kinds: ['outflow'] }] },
      }
      const months: Lens = {
        id: 'months',
        in: 'TWD',
        name: '淨值夠過幾個月',
        take: 'result("nw") / result("out")',
      }
      const each: Lens = {
        by: ['month'],
        id: 'each',
        in: 'TWD',
        name: '每個月讀到的',
        take: 'result("out")',
        where: { held: true },
      }
      const E = makeEvaluator(PLAIN_BOOK, [nw, out, months, each], TODAY)
      expect(r4OrNull(E.resultOf(months).value)).toBe(37.0551)
      expect(E.resultOf(each).rows[0]?.value.map(r4OrNull)).toEqual([null, null, 5502.5])
    })

    it('aim 讀另一個鏡頭的目標值 → 一個數字每一段都是它，每一列各有的相加，沒有的沒有值', () => {
      const plan = (id: string, aim?: Lens['aim']): Lens => ({
        id,
        in: 'TWD',
        name: id,
        take: 'sum(amount)',
        ...(aim === undefined ? {} : { aim }),
      })
      const plans = [plan('one', 700), plan('rows', { food: 600, traffic: 100 }), plan('none')]
      const E = makeEvaluator(PLAIN_BOOK, plans, TODAY)
      const read = (id: string): Lens => ({
        by: ['month'],
        id: 'read',
        in: 'TWD',
        name: '讀到的目標值',
        take: `aim("${id}")`,
        where: { held: true },
      })
      expect(plans.map((l) => E.resultOf(read(l.id)).rows[0]?.value.map(r4OrNull))).toEqual([
        [700, 700, 700],
        [700, 700, 700],
        [null, null, null],
      ])
    })

    it('aim 讀的鏡頭每一個日期各有目標值 → 和 result 讀同一段的，日期在月中或過了最後一個日期也相同', () => {
      const read = (id: string): Lens => ({
        by: ['month'],
        id: 'read',
        in: 'TWD',
        name: '讀到的值與目標值',
        take: { a: `aim("${id}")`, v: `result("${id}")` },
        where: { held: true },
      })
      const plan: Lens = {
        aim: { '2026-10-15': 100, '2026-11-15': 200 },
        id: 'plan',
        in: 'TWD',
        name: '每一個日期的餘額',
        take: 'balance()',
        where: { under: ['bankA'] },
      }
      const E = makeEvaluator(PLAIN_BOOK, [plan], TODAY)
      const own = E.resultOf(plan).rows[0]
      const [oct = NaN, nov = NaN] = own?.value ?? []
      const row = E.resultOf(read('plan')).rows[0]
      expect([row?.columns.a, row?.columns.v]).toEqual([
        [100, 200, 200],
        [oct, nov, nov],
      ])
    })

    it('aim 讀的鏡頭用別的單位 → 目標值是金額時換成要看的單位，換不到的寫出它的單位，沒有目標值的不寫；是數時不換', () => {
      const plan: Lens = { aim: 10, id: 'usd', in: 'USD', name: '美元', take: 'sum(amount)' }
      const days: Lens = { ...plan, id: 'days', take: 'count()' }
      const lost: Lens = { ...plan, id: 'lost', in: 'ZZZ' }
      const blank: Lens = { ...lost, aim: undefined, id: 'blank' }
      const read = (id: string): Lens => ({ id: 'r', in: 'TWD', name: 'r', take: `aim("${id}")` })
      const E = makeEvaluator(PLAIN_BOOK, [plan, days, lost, blank], TODAY)
      expect([
        E.resultOf(read('usd')).value,
        E.resultOf(read('days')).value,
        E.resultOf(read('lost')).error,
        E.resultOf(read('blank')).error,
      ]).toEqual([10 * PLAIN_BOOK.priceOf('USD', 'TWD', TODAY), 10, [['ZZZ', 1]], undefined])
    })

    it('result 讀不存在的鏡頭 → 拋出錯誤', () => {
      const E = makeEvaluator(PLAIN_BOOK, [], TODAY)
      expect(() => E.resultOf({ id: 'z', in: 'TWD', name: 'z', take: 'result("nope")' })).toThrow(
        expect.objectContaining({
          detail: { key: 'problems.lensMissing', params: { id: 'nope' } },
        }),
      )
    })

    it('Object.prototype 上的名字當成函式或名稱 → 拋出錯誤，take 與 then 都讀不到', () => {
      const E = makeEvaluator(PLAIN_BOOK, [], TODAY)
      const tryOut = (l: Lens): string => {
        try {
          E.resultOf(l)
          return '算出來了'
        } catch (e) {
          return e instanceof MessageError ? say(e.detail).replace(/，位置 \d+/, '') : String(e)
        }
      }
      for (const n of [
        'constructor',
        'toString',
        'valueOf',
        'hasOwnProperty',
        '__proto__',
        '__defineGetter__',
      ]) {
        const then: Lens = {
          by: ['month'],
          id: 'c',
          in: 'TWD',
          name: 'c',
          take: { w: 'worth()' },
          then: [{ x: n }],
          where: { held: true },
        }
        expect([
          tryOut({ id: 'c', in: 'TWD', name: 'c', take: `${n}(1)` }),
          tryOut({ id: 'c', in: 'TWD', name: 'c', take: n }),
          tryOut(then),
        ]).toEqual([
          `函式不在清單：${n}`,
          `名稱不在清單或沒有值：${n}`,
          `名稱不在清單或沒有值：${n}`,
        ])
      }
      expect(Object.keys(Object.prototype)).toEqual([])
    })

    it('期間的兩頭 → 兩頭那一天的事實算在期間裡，前一天與後一天的不算', () => {
      const ledger: Ledger = {
        entries: ['2026-10-09', '2026-10-10', '2026-10-12', '2026-10-13'].map((day, k) => ({
          at: `${day}T04:00:00.000Z`,
          id: `e${k}`,
          lines: [{ amount: 1, from: 'X', to: 'b1', unit: 'USD' }],
          note: '',
        })),
        lenses: [],
        level: 2,
        nodes: [
          { id: 'A', name: '資產', up: null, worth: 1 },
          { id: 'b1', name: '甲', up: 'A' },
          { id: 'X', name: '支出', up: null },
        ],
        rules: [],
        sources: [],
        unit: 'USD',
        units: [{ code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' }],
        week: 'MO',
      }
      const lens: Lens = {
        id: 'ends',
        in: 'USD',
        name: 'ends',
        range: { span: { since: '2026-10-10', until: '2026-10-12' } },
        take: 'sum(amount)',
        where: { held: true },
      }
      expect(makeEvaluator(bookOf(ledger, TZ), [], TODAY).resultOf(lens).value).toBe(2)
    })

    it('同一天裡的分類帳 → 照 at 的先後排，累計成餘額', () => {
      const o = L1.order
      const ledger = copied<Ledger>({
        ...X.ledger,
        entries: o.entries,
        lenses: [],
        nodes: L1.nodes,
        rules: [],
        sources: [],
        units: L1.units,
      })
      const r = makeEvaluator(bookOf(ledger, L1.tz), [], TODAY).resultOf({
        by: ['entry'],
        id: 'ledgerView',
        in: 'TWD',
        name: '分類帳',
        show: 'list',
        take: { amt: 'amount' },
        then: [{ bal: 'cum(amt)' }],
        where: { under: [o.node] },
      })
      const cells = r.rows[0]?.cells ?? []
      expect({
        balance: r.rows[0]?.columns.bal,
        days: cells.map((c) => c.fact?.day),
        entries: cells.map((c) => (c.fact && c.fact.src !== 'bars' ? c.fact.entry : undefined)),
      }).toEqual(o.drawn)
    })

    it('持有的科目算進淨值的 → 餘額乘換算乘計入比例，淨值是它們的合計', () => {
      const ledger = copied<Ledger>({
        ...X.ledger,
        entries: X2.worth.entries,
        lenses: [],
        nodes: X2.nodes,
        rules: [],
        sources: [],
        unit: X2.unit,
        units: X2.units,
      })
      const E = makeEvaluator(bookOf(ledger, X2.tz, keptOf(X2.market)), [], dayNumber(X2.today))
      const worthOf = (where: Where): number =>
        E.resultOf({ id: 'w', in: 'TWD', name: 'w', show: 'number', take: 'worth()', where }).value
      const each = Object.fromEntries(
        Object.keys(X2.worth.drawn.each).map((id) => [id, worthOf({ under: [id] })]),
      )
      expect(each).toEqual(X2.worth.drawn.each)
      expect(worthOf({ held: true })).toBe(X2.worth.drawn.netWorth)
    })

    it('淨值 → 每一個持有的科目的餘額換成新台幣的合計', () => {
      expect(nearly(SMALL.resultOf(lens('netWorth')).value, NET_WORTH)).toBe(NET_WORTH)
    })

    it('淨值以美元看 → 新台幣的部分逆著除', () => {
      const want =
        (BANK_A + CASH_TWD + CARD_X + LOAN_A) / USD_TWD + 340 + 15000 * JPY_USD + 6 * ACME_USD
      expect(nearly(SMALL.resultOf(lens('nwUSD')).value, want)).toBe(want)
    })

    it('淨值以日圓看 → 新台幣的淨值除以美元再除以日圓', () => {
      const want = NET_WORTH / USD_TWD / JPY_USD
      expect(nearly(SMALL.resultOf(lens('nwJPY')).value, want)).toBe(want)
    })

    it('每一個帳戶的餘額 → 數量與現值，封存的期初也交出', () => {
      const want = {
        '小美 / TWD': { qty: 0, w: 0 },
        '日圓現鈔 / JPY': { qty: 15000, w: 15000 * JPY_USD * USD_TWD },
        '期初 / TWD': { qty: -105000, w: 0 },
        '虛構信貸 / TWD': { qty: LOAN_A, w: LOAN_A },
        '虛構卡 / TWD': { qty: CARD_X, w: CARD_X },
        '虛構複委託 / ACME': { qty: 6, w: 6 * ACME_USD * USD_TWD },
        '虛構銀行外幣 / USD': { qty: 340, w: 340 * USD_TWD },
        '虛構銀行活存 / TWD': { qty: BANK_A, w: BANK_A },
        '錢包 / TWD': { qty: CASH_TWD, w: CASH_TWD },
        '阿明 / TWD': { qty: 5000, w: 0 },
      }
      expect(nearly(lastColumnsOf(SMALL.resultOf(lens('balances')), ['qty', 'w']), want)).toEqual(
        want,
      )
    })

    it('月底預計的餘額 → 預計的一端展開到月底，記在未來的那一筆也在這一期', () => {
      const want = NET_WORTH - 1000 + 60000 - 237 - 4061 + 4061 - 390
      expect(nearly(SMALL.resultOf(lens('monthEnd')).value, want)).toBe(want)
    })

    it('收支依月與種類 → 持有那一端是付款的那一天，記在未來的那一筆在今天所在的月', () => {
      const r = SMALL.resultOf(lens('tide'))
      const got = Object.fromEntries(
        r.rows.map((row) => [
          row.label,
          Object.fromEntries(row.cells.map((c, i) => [c.label, row.value[i]])),
        ]),
      )
      expect(got).toEqual({
        inflow: { '2026-10-01': 60000, '2026-11-01': 60030, '2026-12-01': 0 },
        outflow: {
          '2026-10-01': -16340,
          '2026-11-01': -(120 + 255 + 3000 + 350 + 390 + 250 + 300),
          '2026-12-01': -(500 + 1000),
        },
      })
    })

    it('這個月依類別的統計 → 居住是年繳的那一期加上歸帳在月底的電費', () => {
      const got = Object.fromEntries(
        Object.entries(lastColumnsOf(SMALL.resultOf(lens('stats')), ['value'])).filter(([, v]) =>
          Object.values(v).some((x) => Math.abs(x) > 1e-9),
        ),
      )
      expect(got).toEqual({ 娛樂: { value: 1000 }, 居住: { value: 1800 }, 餐飲: { value: 500 } })
    })

    it('依類別與月的報表 → 每一個非零的格子和手算的相同', () => {
      const r = SMALL.resultOf(lens('report'))
      const got: Record<string, number> = {}
      for (const row of r.rows)
        row.cells.forEach((c, i) => {
          const v = row.value[i] ?? NaN
          if (Math.abs(v) > 1e-9) got[`${row.label} / ${c.label}`] = v
        })
      expect(got).toEqual({
        '交通 / 2026-10-01': 200,
        '利息與股利 / 2026-11-01': -30,
        '娛樂 / 2026-10-01': 3190,
        '娛樂 / 2026-11-01': 740,
        '娛樂 / 2026-12-01': 1000,
        '居住 / 2026-10-01': 1000,
        '居住 / 2026-11-01': 4000,
        '居住 / 2026-12-01': 1800,
        '稅與手續費 / 2026-11-01': 255,
        '薪資 / 2026-10-01': -60000,
        '薪資 / 2026-11-01': -60000,
        '餐飲 / 2026-10-01': 950,
        '餐飲 / 2026-11-01': 670,
        '餐飲 / 2026-12-01': 500,
      })
    })

    it('活存的分類帳 → 一筆交易一段，年繳與貸款那一期的幾筆明細各合成一段', () => {
      const r = SMALL.resultOf(lens('ledgerView'), { node: 'bankA' })
      expect({ last: r.rows[0]?.columns.bal?.at(-1), rows: r.rows[0]?.cells.length }).toEqual({
        last: BANK_A,
        rows: 14,
      })
    })

    it('試算表依科目與單位 → 居住的借方 6000、新台幣合計 -41000，和手算的 15000、-32000 差在歸帳在今天以後的那幾端，是已知的不相符', () => {
      const r = SMALL.resultOf(lens('trial'))
      const t = Object.fromEntries(
        r.rows.map((row) => [
          row.label,
          ['dr', 'cr', 'bal'].map((c) => row.columns[c]?.at(-1) ?? NaN),
        ]),
      )
      const perUnit: Record<string, number> = {}
      for (const [k, [dr = 0, cr = 0] = []] of Object.entries(t)) {
        const u = k.split(' / ')[1] ?? ''
        perUnit[u] = (perUnit[u] ?? 0) + dr + cr
      }
      expect({ housingDr: t['居住 / TWD']?.[0], perUnit }).toEqual({
        housingDr: 6000,
        perUnit: { ACME: 6, JPY: 15000, TWD: -41000, USD: 340 },
      })
    })

    it('持倉 → 成本是取得的每一筆看成新台幣的合計，賣出時照比例減少', () => {
      const want = {
        '日圓現鈔 / JPY': {
          c: 100 * 31.5,
          gain: 15000 * JPY_USD * USD_TWD - 100 * 31.5,
          qty: 15000,
          w: 15000 * JPY_USD * USD_TWD,
        },
        '虛構複委託 / ACME': {
          c: 1000 * 32 * 0.6,
          gain: 6 * ACME_USD * USD_TWD - 1000 * 32 * 0.6,
          qty: 6,
          w: 6 * ACME_USD * USD_TWD,
        },
        '虛構銀行外幣 / USD': {
          c: (440 * 32.4 * 340) / 440,
          gain: 340 * USD_TWD - (440 * 32.4 * 340) / 440,
          qty: 340,
          w: 340 * USD_TWD,
        },
      }
      expect(
        nearly(lastColumnsOf(SMALL.resultOf(lens('holdings')), ['qty', 'c', 'w', 'gain']), want),
      ).toEqual(want)
    })

    it('固定支出的月平均 → 接下來一年的訂閱與每一期的利息平均到每個月', () => {
      const dates = [
        '2026-11-10',
        '2026-12-10',
        '2027-01-10',
        '2027-02-10',
        '2027-03-10',
        '2027-04-10',
        '2027-05-10',
        '2027-06-10',
        '2027-07-10',
        '2027-08-10',
        '2027-09-10',
        '2027-10-10',
        '2027-11-10',
      ]
      let bal = -LOAN_A
      let interest = 0
      for (let i = 1; i < dates.length; i++) {
        const days = dayNumber(dates[i] ?? '') - dayNumber(dates[i - 1] ?? '')
        const due = Math.round((bal * 0.03 * days) / 365)
        interest += due
        bal -= PMT - due
      }
      const want = (390 * 12 + interest) / 12
      expect(nearly(SMALL.resultOf(lens('fixedAvg')).value, want)).toBe(want)
    })

    it('有記帳的日子 → 由篩過的第一筆事實那一天起每天一段，今天沒有記帳', () => {
      const r = SMALL.resultOf(lens('booked'))
      expect({
        days: r.rows[0]?.cells.length,
        today: r.value,
        withEntries: r.rows[0]?.value.filter((v) => v > 0).length,
      }).toEqual({ days: 68, today: 0, withEntries: 27 })
    })

    it('記帳的天數 → 數有記帳的日子裡有值的', () => {
      expect(SMALL.resultOf(lens('bookDays')).value).toBe(27)
    })

    it('連續記帳的天數 → 今天是 0，最長的是 3', () => {
      const r = SMALL.resultOf(lens('streakDays'))
      expect({ best: Math.max(...(r.rows[0]?.value ?? [])), today: r.value }).toEqual({
        best: 3,
        today: 0,
      })
    })

    it('到期的期數 → 還沒入帳的上一期薪資', () => {
      expect(SMALL.resultOf(lens('dueCount')).value).toBe(1)
    })

    it('有通過對帳的月份 → 第一段裁到期間的起點，終點是今天所在那一段的最後一天', () => {
      const r = SMALL.resultOf(lens('monthsPassed'))
      const row = r.rows[0]
      expect(
        Object.fromEntries(
          (row?.cells ?? []).map((c, i) => [
            `${dayText(c.since)}~${dayText(c.until)}`,
            row?.value[i],
          ]),
        ),
      ).toEqual({
        '2026-10-31~2026-10-31': 1,
        '2026-11-01~2026-11-30': 0,
        '2026-12-01~2026-12-31': 0,
      })
    })

    it('均線 MA5 → 最後五根收盤的平均', () => {
      const ma5 = current(SMALL.resultOf(lens('ind_ma'), { unit: 'ACME' })).ma5
      expect(ma5).toBe((123 + 125 + 127 + 126 + 128) / 5)
    })

    it('RSI14（Wilder） → 前 14 根的平均當起點，接著平滑', () => {
      const want = rsiSeries().at(-1) ?? NaN
      expect(nearly(current(SMALL.resultOf(lens('ind_rsi'), { unit: 'ACME' })).rsi, want)).toBe(
        want,
      )
    })

    it('MACD 12/26/9 → 收盤的快慢指數移動平均的差與它的訊號線', () => {
      const e12 = emaFirst(ACME_CLOSES, 12)
      const e26 = emaFirst(ACME_CLOSES, 26)
      const macd = ACME_CLOSES.map((_, i) => (e12[i] ?? NaN) - (e26[i] ?? NaN))
      const sig = emaFirst(macd, 9)
      const want = {
        hist: (macd.at(-1) ?? NaN) - (sig.at(-1) ?? NaN),
        macd: macd.at(-1),
        sig: sig.at(-1),
      }
      const got = current(SMALL.resultOf(lens('ind_macd'), { unit: 'ACME' }))
      expect(nearly({ hist: got.hist, macd: got.macd, sig: got.sig }, want)).toEqual(want)
    })

    it('布林通道 20/2 → 最後 20 根的平均加減兩倍標準差', () => {
      const last20 = ACME_CLOSES.slice(-20)
      const mid = last20.reduce((a, x) => a + x, 0) / 20
      const sd = Math.sqrt(last20.reduce((a, x) => a + (x - mid) ** 2, 0) / 20)
      const want = { lower: mid - 2 * sd, mid, upper: mid + 2 * sd }
      const got = current(SMALL.resultOf(lens('ind_boll'), { unit: 'ACME' }))
      expect(nearly({ lower: got.lower, mid: got.mid, upper: got.upper }, want)).toEqual(want)
    })

    it('KD 9 → K 與 D 由 50 起算，接在第一個有值的那一根之前', () => {
      const r = SMALL.resultOf(lens('ind_kd'), { unit: 'ACME' })
      const cols = r.rows[0]?.columns
      const want = kdOf()
      const got = { d: cols?.d?.at(-1), d8: cols?.d?.[8], k: cols?.k?.at(-1), k8: cols?.k?.[8] }
      expect(nearly(got, want)).toEqual(want)
    })

    it('每週的記帳任務 → 讀有記帳的日子，週期以 rrule 與 since 為準', () => {
      const r = SMALL.resultOf(lens('task_book'))
      expect({
        days: perPeriod(r).slice(-3),
        level: r.level ?? '-',
        levels: levelsPerPeriod(r).slice(-3),
      }).toEqual({
        days: [4, 1, 0],
        level: '-',
        levels: ['good', '-', '-'],
      })
    })

    it('每月的入帳任務 → 到期的期數算在今天，落在這個月', () => {
      const r = SMALL.resultOf(lens('task_realize'))
      expect({ level: r.level ?? '-', value: r.value }).toEqual({ level: '-', value: 1 })
    })

    it('每月的對帳任務 → 只有第一個月通過', () => {
      const r = SMALL.resultOf(lens('task_reconcile'))
      expect({ level: r.level ?? '-', levels: levelsPerPeriod(r) }).toEqual({
        level: '-',
        levels: ['good', '-', '-'],
      })
    })

    it('每月的預算任務 → 每一期的預算有幾個、通過幾個', () => {
      const r = SMALL.resultOf(lens('task_budget'))
      expect({
        level: r.level ?? '-',
        levels: levelsPerPeriod(r),
        n: perPeriod(r, 'n'),
        ok: perPeriod(r, 'ok'),
      }).toEqual({
        level: '-',
        levels: ['-', '-', '-'],
        n: [3, 5, 3],
        ok: [1, 2, 2],
      })
    })

    it('每年的回顧任務 → 這一年只有十月有通過的對帳點', () => {
      const r = SMALL.resultOf(lens('task_review'))
      expect({ level: r.level ?? '-', months: r.value }).toEqual({ level: '-', months: 1 })
    })

    it('第一筆的成就卡 → 數到今天為止的交易', () => {
      const r = SMALL.resultOf(lens('card_first'))
      expect({ level: r.level, value: r.value }).toEqual({ level: 'good', value: 30 })
    })

    it('一週不間斷的成就卡 → 連續記帳的天數沒有到過 7', () => {
      const r = SMALL.resultOf(lens('card_week'))
      expect({ level: r.level ?? '-', value: r.value }).toEqual({ level: '-', value: 0 })
    })

    it('百日與一年的成就卡 → 讀記帳的天數', () => {
      for (const id of ['card_100', 'card_365']) {
        const r = SMALL.resultOf(lens(id))
        expect({ level: r.level ?? '-', n: r.value }).toEqual({ level: '-', n: 27 })
      }
    })

    it('帳實相符與守住預算的成就卡 → 每一期的等級、成立過幾期與連續幾期', () => {
      const card = (id: string): Record<string, unknown> => {
        const r = SMALL.resultOf(lens(id))
        return {
          level: r.level ?? '-',
          levels: levelsPerPeriod(r),
          streak: current(r).streak,
          times: current(r).times,
        }
      }
      expect(card('card_match')).toEqual({
        level: '-',
        levels: ['good', '-', '-'],
        streak: 0,
        times: 1,
      })
      expect(card('card_budget')).toEqual({
        level: '-',
        levels: ['-', '-', '-'],
        streak: 0,
        times: 0,
      })
    })

    it('存下三成的成就卡 → 這個月流入是 0，比例沒有值', () => {
      const r = SMALL.resultOf(lens('card_save'))
      const want = {
        level: '-',
        levels: ['good', 'good', '-'],
        r: [(60000 - 16340) / 60000, (60030 - 4665) / 60030, NaN],
        streak: 0,
        times: 2,
      }
      const got = {
        level: r.level ?? '-',
        levels: levelsPerPeriod(r),
        r: perPeriod(r, 'r'),
        streak: current(r).streak,
        times: current(r).times,
      }
      expect(nearly(got, want)).toEqual(want)
    })

    it('淨值新高的成就卡 → 每個月底的淨值', () => {
      const r = SMALL.resultOf(lens('card_high'))
      const w = [
        210550 + 4800 + 10 * 110 * 32.4 - 3690 - 100000,
        259472 + 4450 + 15000 * JPY_USD * 31.5 + 340 * 31.5 + 6 * 128 * 31.5 - 940 - 95957,
        NET_WORTH - 1000,
      ]
      const want = { level: '-', levels: ['good', 'good', '-'], streak: 0, times: 2, w }
      const got = {
        level: r.level ?? '-',
        levels: levelsPerPeriod(r),
        streak: current(r).streak,
        times: current(r).times,
        w: perPeriod(r, 'w'),
      }
      expect(nearly(got, want)).toEqual(want)
    })

    it('沒有負債的成就卡 → 各組最嚴重的等級，負的是卡與信貸', () => {
      const r = SMALL.resultOf(lens('card_nodebt'))
      const debts = Object.fromEntries(
        Object.entries(r.current).flatMap(([k, v]) => ((v.value ?? 0) < 0 ? [[k, v.value]] : [])),
      )
      expect({ debts, level: r.level }).toEqual({
        debts: { cardX: CARD_X, loanA: LOAN_A },
        level: 'serious',
      })
    })

    it('餐飲每月的預算 → 每一期的值與等級', () => {
      const r = SMALL.resultOf(lens('bud_food'))
      expect({ levels: levelsPerPeriod(r), values: perPeriod(r) }).toEqual({
        levels: ['critical', 'warning', 'good'],
        values: [950, 670, 500],
      })
    })

    it('娛樂每兩週的預算 → 每一期由週期的起算日起', () => {
      const r = SMALL.resultOf(lens('bud_fun2w'))
      expect({
        levels: levelsPerPeriod(r),
        since: r.periods.map((p) => dayText(p.since)),
        values: perPeriod(r),
      }).toEqual({
        levels: ['good', 'critical', 'good', 'good', 'good'],
        since: ['2026-10-05', '2026-10-19', '2026-11-02', '2026-11-16', '2026-11-30'],
        values: [0, 3190, 350, 390, 0],
      })
    })

    it('每月 25 日起算的全部支出的預算 → 每一期各看到年繳的一期', () => {
      const r = SMALL.resultOf(lens('bud_25'))
      expect({ levels: levelsPerPeriod(r), values: perPeriod(r) }).toEqual({
        levels: ['warning', 'critical', 'warning'],
        values: [
          1000 + 150 + 300 + 200 + 390,
          1000 + 2000 + 800 + 500 + 120 + 255 + 3000 + 350 + 390 + 250 + 300,
          1000 + 500 + 1000,
        ],
      })
    })

    it('活存存到 30 萬的目標 → 值、還差多少與等級', () => {
      const r = SMALL.resultOf(lens('goal_save'))
      expect({ left: 300000 - r.value, level: r.level, value: r.value }).toEqual({
        left: 300000 - BANK_A,
        level: 'warning',
        value: BANK_A,
      })
    })

    it('淨值 20 萬與 100 萬的目標 → 沿用淨值的篩選，達到的是第一階段', () => {
      const r = SMALL.resultOf(lens('goal_nw1'))
      expect(
        nearly({ level: r.level, value: r.value }, { level: 'good', value: NET_WORTH }),
      ).toEqual({
        level: 'good',
        value: NET_WORTH,
      })
      const stage = ['goal_nw1', 'goal_nw2'].filter(
        (id) => SMALL.resultOf(lens(id)).level === 'good',
      ).length
      expect({ level: SMALL.resultOf(lens('goal_nw2')).level ?? '-', stage }).toEqual({
        level: '-',
        stage: 1,
      })
    })

    it('活存的對帳點 → 10/31 通過、11/30 不通過，沒有今天那一段時取今天以前最後一段', () => {
      const r = SMALL.resultOf(lens('ck_bankA'))
      expect({ level: r.level, levels: levelsPerPeriod(r), values: perPeriod(r) }).toEqual({
        level: 'serious',
        levels: ['good', 'serious'],
        values: [210550, BANK_A],
      })
    })

    it('旅行的專案 → 帶旅行的標籤的明細的分類那一端', () => {
      expect(SMALL.resultOf(lens('proj_trip')).value).toBe(200 + 3000)
    })

    it('信用卡的對帳單 → 目標值的日期落在那一期，其餘的期沒有等級', () => {
      const r = SMALL.resultOf(lens('stmt_card'))
      expect({ levels: levelsPerPeriod(r), values: perPeriod(r) }).toEqual({
        levels: ['-', 'good', '-'],
        values: [450, 3810, 1440],
      })
    })

    it('搜尋備註有咖啡、金額 100 到 300 的交易 → 一筆交易一列，兩端都符合時出現一次', () => {
      const where: Where = { all: [{ text: ['咖啡'] }, { amount: [100, 300] }] }
      const got = SMALL.entriesOf(where, undefined).map(
        (e) => `${SMALL_BOOK.dayOf(e.at)} ${e.note}`,
      )
      expect(got).toEqual(['2026-10-08 咖啡 拿鐵', '2026-11-06 咖啡', '2026-11-22 咖啡豆'])
    })

    it('期間的 after → 對帳點上一次通過那一天起 30 天活存的進出', () => {
      const r = SMALL.resultOf(lens('after_demo'))
      expect({
        since: dayText(r.periods[0]?.since ?? NaN),
        until: dayText(r.periods[0]?.until ?? NaN),
        value: r.value,
      }).toEqual({
        since: '2026-10-31',
        until: '2026-11-29',
        value: 60000 - 255 - 4043 - 1500 - 3000 + 1500 + 30 - 3810,
      })
    })

    it('期間的 span、last 與 all → 十月的餐飲、最近一個月的餐飲、記在未來的交易在期間之外', () => {
      expect(SMALL.resultOf(lens('q_span')).value).toBe(950)
      const last = SMALL.resultOf(lens('q_last'))
      expect({ since: dayText(last.periods[0]?.since ?? NaN), value: last.value }).toEqual({
        since: '2026-11-08',
        value: 1050,
      })
      expect(SMALL.resultOf(lens('q_all')).value).toBe(3930)
    })

    it('asif → 32000 元在 10/6 換成美元，再以今天的價格換回', () => {
      expect(nearly(SMALL.resultOf(lens('x_asif')).value, (32000 / 32) * 31)).toBe(
        (32000 / 32) * 31,
      )
    })

    it('elapsed 與 left → 這一期過了幾天、還剩幾天，都含今天，上一期整期過去', () => {
      const r = SMALL.resultOf(lens('x_pace'))
      const cols = r.rows[0]?.columns
      const want = { e: 7, l: 25, nov: { e: 30, l: 0 }, pace: (500 / 7) * 31, spent: 500 }
      const got = { ...current(r), nov: { e: cols?.e?.[1], l: cols?.l?.[1] } }
      expect(nearly(got, want)).toEqual(want)
    })

    it('依週分組 → 帳本的一週由週一開始，第一段裁成期間的第一天', () => {
      const r = SMALL.resultOf(lens('x_week'))
      expect(r.rows[0]?.cells.map((c, i) => `${dayText(c.since)} ${r.rows[0]?.value[i]}`)).toEqual([
        '2026-11-01 0',
        '2026-11-02 120',
        '2026-11-09 0',
        '2026-11-16 250',
        '2026-11-23 300',
        '2026-11-30 0',
      ])
    })

    it('同一本帳改成一週由週日開始 → 咖啡豆與早午餐落在同一週', () => {
      const book = bookOf({ ...lensLedger(USER_LENSES), week: 'SU' }, TZ, lensMarket())
      const r = makeEvaluator(book, EXAMPLE_LENSES, TODAY).resultOf(lens('x_week'))
      expect(r.rows[0]?.cells.map((c, i) => `${dayText(c.since)} ${r.rows[0]?.value[i]}`)).toEqual([
        '2026-11-01 120',
        '2026-11-08 0',
        '2026-11-15 0',
        '2026-11-22 550',
        '2026-11-29 0',
      ])
    })

    it('cross、above、below、since 與 ratio → ACME 收盤對 MA5，均線前面沒有值的那幾根比較不成立', () => {
      const c = current(SMALL.resultOf(lens('x_win'), { unit: 'ACME' }))
      const closes = ACME_CLOSES
      const last = closes.at(-1) ?? NaN
      const want = {
        aboveCount: closes.filter((x, i) => x > (MA5[i] ?? NaN)).length,
        aboveNow: Number(last > (MA5.at(-1) ?? NaN)),
        belowNow: Number(last < (MA5.at(-1) ?? NaN)),
        crosses: CROSSES.reduce((a, x) => a + x, 0),
        ratio: last / (closes.at(-2) ?? NaN) - 1,
        sinceCross: closes.length - 1 - CROSSES.lastIndexOf(1),
      }
      const got = {
        aboveCount: c.nab,
        aboveNow: c.ab,
        belowNow: c.be,
        crosses: c.nx,
        ratio: c.r,
        sinceCross: c.sx,
      }
      expect(nearly(got, want)).toEqual(want)
    })

    it('within → RSI 落在 30 到 70 的根數', () => {
      const rsi = rsiSeries()
      const c = current(SMALL.resultOf(lens('x_within'), { unit: 'ACME' }))
      const now = rsi.at(-1) ?? NaN
      expect({ count: c.nw, now: c.w }).toEqual({
        count: rsi.filter((x) => x >= 30 && x <= 70).length,
        now: Number(now >= 30 && now <= 70),
      })
    })

    it('quantity 與 sum → quantity 不換算，sum 每一筆以那一天的價格換成新台幣', () => {
      const want = { q: 340, s: 1000 * 32 - 1000 * 32 + 440 * 32.4 - 100 * 31.5 }
      expect(nearly(current(SMALL.resultOf(lens('x_qty'))), want)).toEqual(want)
    })

    it('依標籤分組 → 沒有標籤的那一組的識別與名稱是空字串', () => {
      const r = SMALL.resultOf(lens('x_tag'))
      expect(Object.fromEntries(r.rows.map((row) => [row.label, row.value.at(-1)]))).toEqual({
        '': 3000 + 2120 + 390 + 2000 + 800 + 350 + 390 + 255,
        旅行: 200 + 3000,
      })
    })

    it('封存的期初 → 鏡頭交出它那一組', () => {
      expect(SMALL.resultOf(lens('balances')).rows.map((row) => row.label)).toContain('期初 / TWD')
    })

    it('年繳的每一筆明細 → 每個月的預算與統計的居住各看到一筆，收支在付款的十月看到整筆', () => {
      expect(perPeriod(SMALL.resultOf(lens('z_net')))).toEqual([1000, 1000, 1000])
      const stats = SMALL.resultOf(lens('stats'))
      const housing = stats.rows.find((x) => x.label === '居住')
      expect(stats.periods.map((_, p) => housing?.value[p])).toEqual([1000, 4000, 1800])
      const tide = SMALL.resultOf(lens('z_tide')).rows[0]
      expect(
        Object.fromEntries((tide?.cells ?? []).map((c, i) => [c.label, tide?.value[i]])),
      ).toEqual({
        '2026-10-01': -12000,
        '2026-11-01': 0,
        '2026-12-01': 0,
      })
    })

    it('歸帳的日期早於付款的那一天 → 電費的帳戶那一端在一月，分類那一端在十二月', () => {
      expect(SMALL.resultOf(lens('z_at')).rows[0]?.value).toEqual([0, -800])
      expect(SMALL.resultOf(lens('z_on')).rows[0]?.value).toEqual([800, 0])
      expect(SMALL.resultOf(lens('z_bal')).rows[0]?.value).toEqual([
        BANK_A - 1000,
        BANK_A - 1000 - 800,
      ])
    })

    it('asif 用每一筆的日 → 每一筆餐飲在它那一天換成美元，現在值多少', () => {
      const want = { now: (950 / 32 + 670 / 32.4 + 500 / 31.5) * 31, paid: 2120 }
      expect(nearly(current(SMALL.resultOf(lens('z_asif'))), want)).toEqual(want)
    })

    it('期間的每一種 → 只交出起訖，沒有分段時整個期間一段', () => {
      expect(rangeKindsCounterexample()).toBeUndefined()
    })

    it('篩選 all[甲, 乙] → 和先甲再乙相同', () => {
      expect(combineCounterexample()).toBeUndefined()
    })

    it('符合的加上不符合的 → 等於全部', () => {
      expect(complementCounterexample()).toBeUndefined()
    })

    it('隨機的分段 → 段不重疊、照時間排好、一段接一段', () => {
      expect(segmentCounterexample('adjacent')).toBeUndefined()
    })

    it('每一段的流量相加 → 等於整個一段的流量', () => {
      expect(segmentCounterexample('flow')).toBeUndefined()
    })

    it('這一段的餘額減上一段的餘額 → 等於這一段的流量', () => {
      expect(segmentCounterexample('stock')).toBeUndefined()
    })

    it('填寫了期間 → 每一段都在期間裡', () => {
      expect(insideCounterexample()).toBeUndefined()
    })

    it('日曆的粒度與對齊日曆的 every → 每一段的起訖、值、等級都相同', () => {
      expect(calendarCounterexample()).toBeUndefined()
    })

    it('last 與 next → 和起訖相同的 span 相同', () => {
      expect(spanCounterexample()).toBeUndefined()
    })

    it('分組 → 各列相加等於不分組的，分組的鍵和分段的鍵順序互換結果相同', () => {
      expect(groupByCounterexample()).toBeUndefined()
    })

    it('期間往後延長 → 每一個序列的函式前面每一段的值不變', () => {
      expect(prefixCounterexample()).toBeUndefined()
    })

    it('每一段的等級 → 只由那一段的值與目標值決定', () => {
      expect(levelCounterexample()).toBeUndefined()
    })

    it('目標值是日期對數字、沒有分段的鍵 → 一個日期一段，一段接一段，餘額是到那一天的', () => {
      expect(aimDatesCounterexample('dates')).toBeUndefined()
    })

    it('目標值是日期對數字、依日分段 → 日期落在那一段的對到它，其餘的段沒有目標值', () => {
      expect(aimDatesCounterexample('days')).toBeUndefined()
    })

    it('甲每一段的值 → 等於把甲的結果當成事實原樣合計，也等於用 result 讀甲', () => {
      expect(readCounterexample()).toBeUndefined()
    })

    it('同一個單位的金額 → 合計是精確的，每一段相加、每一列相加都和整段的完全相同', () => {
      expect(exactCounterexample()).toBeUndefined()
    })

    it('美元花 0.1、花 0.2、退回 0.3 → 餘額是 0，等於 0 的條件成立', () => {
      const ledger: Ledger = {
        entries: (
          [
            ['card', 'X', 0.1],
            ['card', 'X', 0.2],
            ['X', 'card', 0.3],
          ] as const
        ).map(([from, to, amount], k) => ({
          at: `2026-12-0${k + 1}T04:00:00.000Z`,
          id: `e${k}`,
          lines: [{ amount, from, to, unit: 'USD' }],
          note: '',
        })),
        lenses: [],
        level: 2,
        nodes: [
          { id: 'A', name: '資產', up: null, worth: 1 },
          { id: 'card', name: '卡', up: 'A' },
          { id: 'X', name: '支出', up: null },
        ],
        rules: [],
        sources: [],
        unit: 'USD',
        units: [{ code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' }],
        week: 'MO',
      }
      const r = makeEvaluator(bookOf(ledger, TZ), [], TODAY).resultOf({
        id: 'z',
        in: 'USD',
        name: 'z',
        take: 'sum(amount)',
        test: [
          ['value == 0', 'good'],
          ['1', 'serious'],
        ],
        where: { under: ['card'] },
      })
      expect([r.value, r.level]).toEqual([0, 'good'])
    })

    it('用哪一個單位看 → 每一列每一段的等級都相同', () => {
      expect(viewCounterexample('levels', N)).toBeUndefined()
    })

    it('值是數或數量的鏡頭 → 用哪一個單位看值都相同', () => {
      expect(viewCounterexample('kinds', N)).toBeUndefined()
    })

    it('用 result 讀別的鏡頭 → 讀到的是它用同一個單位看的值', () => {
      expect(viewCounterexample('reads', N)).toBeUndefined()
    })

    it('現值的鏡頭用別的單位看 → 自己的單位的值乘上那一段最後一天的換算，換算走不到時沒有值', () => {
      expect(viewCounterexample('worth', N)).toBeUndefined()
    })
  })
})
