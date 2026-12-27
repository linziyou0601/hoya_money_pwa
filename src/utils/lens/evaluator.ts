/** 求值：一本帳在今天的每一個鏡頭的結果，讀事實、篩選、期間、分段、分組、合計、接著計算與判定，到今天為止最後一次成立的那一天，換算不了的值往上傳 */

import type { Book } from '@/types/book'
import type { DueFact, Fact, LineFact, ResultFact } from '@/types/fact'
import type { Entry } from '@/types/ledger'
import type {
  ByKey,
  CellName,
  FactName,
  FormulaTree,
  FormulaValue,
  Lens,
  Level,
  Range,
  SourceName,
} from '@/types/lens'
import type {
  Cell,
  ConvertError,
  DaySpan,
  Evaluator,
  HeldRun,
  LensResult,
  ResultRow,
  WorthGroup,
} from '@/types/result'

import { GRAINS, SEVERITY } from '@/constants/lens'
import { addUnit, bucketStart, dayNumber, dayText, isDayText, rruleDays } from '@/utils/ledger/date'
import { plus, sumOf, sumsOf, times } from '@/utils/ledger/decimal'
import { message, MessageError } from '@/utils/ledger/message'
import { linesFacts } from '@/utils/ledger/posting'
import { partitionPoint } from '@/utils/ledger/sorted'
import { isFiniteNumber } from '@/utils/ledger/value'

import { costOf } from './cost'
import { ev, isCellName, isFactName, isTrue, treeOf } from './formula'
import { hasParams, isCutKey, isSource, keyName, sourcesOf, withParams } from './lensSpec'
import { isMatch } from './match'
import { kindOfLens } from './valueKind'

/** every 的候選展開到要的那一天再往後多少天 */
const EVERY_REACH = 800

/**
 * 算式的值當成一段的數字：序列與字串沒有值。
 * @param v 算式的值
 * @returns 數字，其餘是 NaN
 */
function numberOf(v: FormulaValue | undefined): number {
  return typeof v === 'number' ? v : NaN
}

/**
 * 判斷一筆事實有數字：明細的一端與預計的一端。
 * @param f 事實
 * @returns 有數字時是 true
 */
function hasAmount(f: Fact): f is DueFact | LineFact {
  return f.src === 'lines' || f.src === 'dues'
}

/**
 * 事實上的一個欄位。
 * @param fact 事實
 * @param name 欄位的名稱
 * @returns 欄位的值，那一種事實沒有這個欄位時是沒有
 */
function factValue(fact: Fact, name: FactName): FormulaValue | undefined {
  switch (name) {
    case 'amount':
      return hasAmount(fact) ? fact.amount : undefined
    case 'open':
    case 'high':
    case 'low':
    case 'close':
      return fact.src === 'bars' ? fact[name] : undefined
    case 'volume':
      return fact.src === 'bars' ? fact.volume : undefined
    case 'result':
    case 'passed':
      return fact.src === 'results' ? fact[name] : undefined
    case 'day':
      return fact.day
  }
}

/**
 * 一筆事實的日在期間裡，兩頭都算。
 * @param fact 事實
 * @param since 由第幾天起
 * @param until 到第幾天
 * @returns 在期間裡時是 true
 */
function within(fact: Pick<Fact, 'dayNumber'>, since: number, until: number): boolean {
  return fact.dayNumber >= since && fact.dayNumber <= until
}

/**
 * 照日排好的事實裡，第一筆日在那一天以後的位置。
 * @param sorted 照日排好的事實
 * @param day 第幾天
 * @param after 要嚴格晚於那一天
 * @returns 位置，都更早時是長度
 */
function firstIndex(sorted: Fact[], day: number, after: boolean): number {
  return partitionPoint(sorted.length, (i) => {
    const d = sorted[i]?.dayNumber ?? Infinity
    return after ? d <= day : d < day
  })
}

/**
 * 清單裡最後一個符合的位置。
 * @param list 清單
 * @param ok 符合的條件
 * @returns 位置，都不符合時是 -1
 */
function lastIndexOf<T>(list: T[], ok: (x: T) => boolean): number {
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i]
    if (x !== undefined && ok(x)) return i
  }
  return -1
}

/**
 * 截止那天以前最近的一段：每一段看它的最後一天與今天較早的那一天。
 * @param ends 每一段的最後一天
 * @param today 今天
 * @param day 截止的那一天
 * @returns 那一段的位置，沒有一段在截止那天以前時是 -1
 */
function cellIndexAt(ends: number[], today: number, day: number): number {
  return lastIndexOf(ends, (end) => Math.min(end, today) <= day)
}

/**
 * 一筆事實在一個分組的鍵上的識別與名稱：標籤有幾個就交出幾組。
 * @param book 帳本的書
 * @param fact 事實
 * @param key 分組的鍵
 * @returns 識別與名稱，事實上沒有那一個欄位時是空字串
 */
function rowKeysOf(book: Book, fact: Fact, key: ByKey): Array<[string, string]> {
  const name = keyName(key)
  if (name === 'tag')
    return hasAmount(fact) && fact.tags.length ? fact.tags.map((t) => [t, t]) : [['', '']]
  if (!hasAmount(fact)) return [['', '']]
  if (name === 'node') return [[fact.node, book.nodes.get(fact.node)?.name ?? fact.node]]
  if (name === 'level') {
    const level = typeof key === 'object' && 'level' in key ? Number(key.level) : 0
    const group = book.groupOf(fact.node, level || book.level)
    return group ? [[group.id, group.name]] : [['', '']]
  }
  if (name === 'unit') return [[fact.unit, fact.unit]]
  return name === 'kind' ? [[fact.kind, fact.kind]] : [['', '']]
}

/**
 * 幾段裡最嚴重的等級，neutral 與沒有等級的不算。
 * @param levels 每一段的等級
 * @returns 最嚴重的等級，都沒有時是沒有
 */
function worst(levels: Array<Level | undefined>): Level | undefined {
  let out: Level | undefined
  for (const l of levels) {
    const rank = SEVERITY.findIndex((s) => s === l)
    if (rank >= 0 && (out === undefined || rank < SEVERITY.indexOf(out))) out = l
  }
  return out
}

/**
 * 現值：每一組的數量乘上那一天的價格與比例，加起來是零或不計入的那一組是零。
 * @param book 帳本的書
 * @param groups 到那一天為止的每一組：同一個單位、同一個計入比例的數量與筆數
 * @param until 那一天
 * @param unit 要看的單位
 * @param fail 查不到價格的那一組：單位與幾筆
 * @returns 現值，有一組查不到價格時是 NaN
 */
function worthOf(
  book: Book,
  groups: WorthGroup[],
  until: number,
  unit: string,
  fail: (code: string, n: number) => void,
): number {
  const worths: number[] = []
  for (const g of groups) {
    if (g.quantity === 0 || !g.ratio) {
      worths.push(0)
      continue
    }
    const v = times(times(g.quantity, book.priceOf(g.code, unit, until) || NaN), g.ratio)
    if (!isFiniteNumber(v)) fail(g.code, g.n)
    worths.push(v)
  }
  return worths.every(isFiniteNumber) ? sumOf(worths) : NaN
}

/**
 * 一串有數字的事實一路加好：前幾筆的餘額、現值的每一組與持有的科目和單位，每一樣第一次問到才加，之後每一次用二分取。
 * @param book 帳本的書
 * @param facts 有數字的事實，照要取的順序排好
 * @param ratioOf 科目的計入比例，沒有填寫的是 0
 * @returns 一路加好的合計
 */
function heldRun(
  book: Book,
  facts: Array<DueFact | LineFact>,
  ratioOf: (node: string) => number,
): HeldRun {
  let balances: number[] | undefined
  let groups: Array<{ at: number[]; code: string; ratio: number; sums: number[] }> | undefined
  let pairs: Array<{ at: number; code: string; node: string }> | undefined

  // 現值的每一組：同一個單位、同一個計入比例的事實在第幾筆，與它們一路加好的數量
  const grouped = (): NonNullable<typeof groups> => {
    const byRatio = new Map<number, Map<string, { amounts: number[]; at: number[] }>>()
    facts.forEach((f, i) => {
      const ratio = ratioOf(f.node)
      const byUnit = byRatio.get(ratio) ?? new Map<string, { amounts: number[]; at: number[] }>()
      const group = byUnit.get(f.unit) ?? { amounts: [], at: [] }
      group.amounts.push(f.amount)
      group.at.push(i)
      byUnit.set(f.unit, group)
      byRatio.set(ratio, byUnit)
    })
    return [...byRatio].flatMap(([ratio, byUnit]) =>
      [...byUnit].map(([code, g]) => ({ at: g.at, code, ratio, sums: sumsOf(g.amounts) })),
    )
  }

  // 持有的科目和單位：每一對第一次出現在第幾筆
  const paired = (): NonNullable<typeof pairs> => {
    const seen = new Map<string, { at: number; code: string; node: string }>()
    facts.forEach((f, i) => {
      const key = `${f.node}\u0000${f.unit}`
      if (book.isHeld(f.node) && !seen.has(key))
        seen.set(key, { at: i, code: f.unit, node: f.node })
    })
    return [...seen.values()]
  }
  return {
    balance: (end) => (end ? ((balances ??= sumsOf(facts.map((f) => f.amount)))[end - 1] ?? 0) : 0),
    groups: (end) =>
      (groups ??= grouped()).flatMap((g) => {
        const n = partitionPoint(g.at.length, (i) => (g.at[i] ?? Infinity) < end)
        return n ? [{ code: g.code, n, quantity: g.sums[n - 1] ?? 0, ratio: g.ratio }] : []
      }),
    pairs: (end) => {
      const all = (pairs ??= paired())
      return all.slice(
        0,
        partitionPoint(all.length, (i) => (all[i]?.at ?? Infinity) < end),
      )
    },
  }
}

/**
 * 期間：沒有填寫時由候選的第一段或第一筆事實的日，到今天所在那一段的最後一天或今天。
 * @param range 期間
 * @param today 今天
 * @param firstDay 篩過的第一筆事實的日
 * @param candidate 分段的候選
 * @param candidate.first 第一段的起點，沒有時由第一筆事實的日起
 * @param candidate.endOfToday 今天所在那一段的最後一天，沒有時到今天
 * @param resultOf 一個鏡頭的結果，after 讀它
 * @returns 起點與終點，after 讀的鏡頭沒有成立過時起點晚於終點
 * @throws 期間的種類不在清單時
 */
function rangeOf(
  range: Range | undefined,
  today: number,
  firstDay: number,
  candidate: { first?: number; endOfToday?: number },
  resultOf: (id: string) => LensResult,
): DaySpan {
  const n = (x: unknown): number => (typeof x === 'number' ? x : NaN)
  if (!range || 'all' in range)
    return { since: candidate.first ?? firstDay, until: candidate.endOfToday ?? today }
  if ('span' in range)
    return { since: dayNumber(range.span.since), until: dayNumber(range.span.until) }
  if ('last' in range)
    return { since: addUnit(today, -n(range.last.n), range.last.unit) + 1, until: today }
  if ('next' in range)
    return { since: today + 1, until: addUnit(today + 1, n(range.next.n), range.next.unit) - 1 }
  if ('after' in range) {
    // 讀的鏡頭到今天為止最後一次成立的那一段的最後一天起
    const last = lastGoodDay(resultOf(range.after.lens), today)
    if (last === undefined) return { since: today + 1, until: today }
    return { since: last, until: addUnit(last, n(range.after.n), range.after.unit) - 1 }
  }
  throw new MessageError(
    message('problems.rangeKindUnknown', { kind: Object.keys(range)[0] ?? '' }),
  )
}

/**
 * 合起來的錯誤：同一個單位的筆數相加，幾段合成一段時也用它。
 * @param errors 每一段的錯誤
 * @returns 每一個單位與筆數，每一段都沒有錯誤時是沒有
 */
export function mergeErrors(errors: Array<ConvertError | undefined>): ConvertError | undefined {
  const merged = new Map<string, number>()
  for (const e of errors)
    for (const [unit, n] of e ?? []) merged.set(unit, (merged.get(unit) ?? 0) + n)
  return merged.size ? [...merged] : undefined
}

/**
 * 全部的鏡頭：內建的加上帳本裡的，帳本裡存了識別相同的鏡頭時以帳本的為準。
 * @param book 帳本的書
 * @param builtin 內建的鏡頭
 * @returns 每一個鏡頭，內建的在前
 */
export function lensesOf(book: Book, builtin: readonly Lens[]): Lens[] {
  const own = new Set(book.ledger.lenses.map((l) => l.id))
  return [...builtin.filter((l) => !own.has(l.id)), ...book.ledger.lenses]
}

/**
 * 到今天為止最後一次成立的那一段的最後一天：每一列的每一段，等級是 good 而且最後一天不晚於今天。
 * @param result 鏡頭的結果
 * @param today 今天，由 1970-01-01 起第幾天
 * @returns 那一天，到今天為止沒有成立過時是沒有
 */
export function lastGoodDay(result: Pick<LensResult, 'rows'>, today: number): number | undefined {
  let last: number | undefined
  for (const row of result.rows)
    row.cells.forEach((c, i) => {
      if (row.levels[i] === 'good' && c.until <= today) last = Math.max(last ?? -Infinity, c.until)
    })
  return last
}

/**
 * 建一本帳在今天的求值：算過的結果留著，同一本帳、同一天重複讀時不重算。
 * @param book 帳本的書
 * @param builtin 內建的鏡頭
 * @param today 今天，由 1970-01-01 起第幾天
 * @param dues 預計的一端：到第幾天為止 → 每一端，來源是 dues 的鏡頭讀它，沒有給時沒有預計的一端
 * @returns 求值
 */
export function makeEvaluator(
  book: Book,
  builtin: readonly Lens[],
  today: number,
  dues: (horizon: number) => DueFact[] = () => [],
): Evaluator {
  const lines = linesFacts(book)
  const all = lensesOf(book, builtin)
  const plain = all.filter((l) => !hasParams(l))
  const byId = new Map(all.map((l) => [l.id, l]))
  const duesKept = new Map<number, DueFact[]>()
  const matched = new Map<string, Fact[]>()
  const cache = new Map<string, LensResult>()
  const busy = new Set<string>()
  const kept = new WeakMap<Lens, LensResult>()
  const ratios = new Map<string, number>()

  // 科目的計入比例：一本帳不會變，問過的留著
  const ratioOf = (node: string): number => {
    const known = ratios.get(node)
    if (known !== undefined) return known
    const ratio = book.ratioOf(node) ?? 0
    ratios.set(node, ratio)
    return ratio
  }

  // 識別 → 鏡頭
  const lensById = (id: string): Lens => {
    const lens = byId.get(id)
    if (!lens) throw new MessageError(message('problems.lensMissing', { id }))
    return lens
  }

  // 預計的一端：同一個終點展開一次就留著
  const duesUntil = (horizon: number): DueFact[] => {
    const known = duesKept.get(horizon)
    if (known) return known
    const facts = dues(horizon)
    duesKept.set(horizon, facts)
    return facts
  }

  // from 一個鏡頭：沿用它的來源與篩選，篩選兩邊都要成立
  const resolve = (lens: Lens): { sources: SourceName[]; where: Lens['where'] } => {
    const from = sourcesOf(lens.from)
    const sources = from.filter(isSource)
    if (sources.length === from.length) return { sources, where: lens.where }
    const base = resolve(lensById(from.find((x) => !isSource(x)) ?? ''))
    const where =
      base.where && lens.where ? { all: [base.where, lens.where] } : (base.where ?? lens.where)
    return { sources: base.sources, where }
  }

  // 別的鏡頭的結果當成事實：帶參數的鏡頭不在裡面，每一段算在它的最後一天，晚於今天時算在今天
  const resultsFacts = (where: Lens['where'], unit: string): ResultFact[] => {
    const out: ResultFact[] = []
    for (const l of plain) {
      const show = l.show || 'number'
      if (!isMatch(book, where, { lens: l.id, show, src: 'results' })) continue
      const r = cached(l, unit)
      r.cellEnds.forEach((end, i) => {
        const d = Math.min(end, today)
        out.push({
          day: dayText(d),
          dayNumber: d,
          entry: `${l.id}@${i}`,
          lens: l.id,
          passed: r.cellLevel(i) === 'good' ? 1 : 0,
          result: r.cellValue(i),
          show,
          src: 'results',
        })
      })
    }
    return out
  }

  // 一個鏡頭用一個單位看的結果，算過的留著，算到一半又讀到自己時是讀回自己
  const cached = (lens: Lens, unit?: string): LensResult => {
    const key = `${lens.id}|${unit ?? lens.in}`
    const known = cache.get(key)
    if (known) return known
    if (busy.has(key)) throw new MessageError(message('problems.lensReadsItself', { id: lens.id }))
    busy.add(key)
    try {
      const r = resultOf(lens, {}, unit)
      cache.set(key, r)
      return r
    } finally {
      busy.delete(key)
    }
  }

  // 一個鏡頭在那一天以前最近的一段的值與換算不了的，分了組、一列都沒有時是整個鏡頭的值
  const valueAt = (id: string, day: number, unit?: string): number => {
    const r = cached(lensById(id), unit)
    if (!r.rows.length) return r.value
    const i = cellIndexAt(r.cellEnds, today, day)
    return i < 0 ? NaN : r.cellValue(i)
  }
  const errorAt = (id: string, day: number, unit?: string): ConvertError | undefined => {
    const r = cached(lensById(id), unit)
    const i = cellIndexAt(r.cellEnds, today, day)
    return i < 0 ? undefined : r.cellError(i)
  }

  // 和 valueAt 同一段的目標值，用鏡頭自己的單位
  const aimAt = (id: string, day: number): number => {
    const r = cached(lensById(id))
    return r.cellAim(cellIndexAt(r.cellEnds, today, day))
  }

  // 求值：值用要看的單位算，等級用鏡頭自己的單位算，沒有參數、用自己的單位看的鏡頭物件算一次就留著
  const resultOf = (
    lens: Lens,
    params: Record<string, unknown> = {},
    view?: string,
  ): LensResult => {
    const plain = Object.keys(params).length === 0 && (view === undefined || view === lens.in)
    const known = plain ? kept.get(lens) : undefined
    if (known) return known
    const mine = core(lens, params)
    if (plain) kept.set(lens, mine)
    if (view === undefined || view === mine.unit) return mine

    // 值是數或數量的鏡頭沒有單位可以換，用哪一個單位看都是自己的值
    const kind = kindOfLens(lens, all).value
    return kind === 'number' || kind === 'quantity' ? mine : core(lens, params, view, mine)
  }

  // 一次求值：mine 是用自己的單位看的那一次，有它時等級沿用它的
  const core = (
    lens0: Lens,
    params: Record<string, unknown>,
    view?: string,
    mine?: LensResult,
  ): LensResult => {
    const lens = withParams(lens0, params)
    const { sources, where } = resolve(lens)
    if (!lens.in) throw new MessageError(message('problems.lensNeedsIn', { id: lens.id }))
    const inUnit = view ?? lens.in
    const money = !!mine && kindOfLens(lens, all).value === 'money'
    const seenAim = (a: number, c: DaySpan): number =>
      money && isFiniteNumber(a)
        ? times(a, book.priceOf(lens.in, inUnit, Math.min(c.until, today)) || NaN)
        : a

    // 先篩，再決定期間的起點：all 由篩過的第一筆事實那一天起；同一組來源與篩選篩過的留著，讀別的鏡頭的結果時每一次重篩
    const gather = (horizon: number): Fact[] => {
      const shared = sources.includes('results')
        ? undefined
        : JSON.stringify([sources, sources.includes('dues') ? horizon : null, where ?? null])
      const known = shared === undefined ? undefined : matched.get(shared)
      if (known) return known
      const facts: Fact[] = []
      for (const s of sources) {
        if (s === 'lines') for (const f of lines) facts.push(f)
        if (s === 'dues') for (const f of duesUntil(horizon)) facts.push(f)
        if (s === 'bars') for (const list of book.bars.values()) for (const f of list) facts.push(f)
        if (s === 'results') for (const f of resultsFacts(where, inUnit)) facts.push(f)
      }
      const hit = facts.filter((f) => isMatch(book, where, f))
      if (shared !== undefined) matched.set(shared, hit)
      return hit
    }
    const aimTable = typeof lens.aim === 'object' ? lens.aim : undefined
    const aimDates = aimTable !== undefined && Object.keys(aimTable).every(isDayText)
    const aimDays = aimDates
      ? Object.keys(aimTable)
          .map(dayNumber)
          .sort((a, c) => a - c)
      : []
    const pre = gather(today)
    let firstDay = pre.length ? Infinity : today
    for (const f of pre) firstDay = Math.min(firstDay, f.dayNumber)

    // 分段的候選：一串不重疊、照時間排好的段，和期間無關
    const by = lens.by ?? []
    const cutKey = by.find(isCutKey)
    const rowKeys = by.filter((k) => !isCutKey(k))
    const cutName = cutKey === undefined ? undefined : keyName(cutKey)
    const cut =
      cutName !== undefined && cutName !== 'entry'
        ? cutName
        : sources.includes('bars')
          ? 'bar'
          : cutName !== undefined
            ? 'entry'
            : aimDates
              ? 'dates'
              : 'none'
    const grain = GRAINS.find((g) => g === cut)
    const week = book.ledger.week
    const every = typeof cutKey === 'object' && 'every' in cutKey ? cutKey.every : undefined
    let candidates = (_since: number, _until: number): DaySpan[] => []
    let candidate: { first?: number; endOfToday?: number } = {}
    if (cut === 'every' && every) {
      // 照週期一期一段：每一期由那一天到下一期的前一天
      const starts = (to: number): number[] =>
        rruleDays(every.since, every.rrule, dayNumber(every.since), to + EVERY_REACH)
      candidates = (since, until) => {
        const ds = starts(Math.max(until, today))
        const out: DaySpan[] = []
        for (let i = 0; i + 1 < ds.length && (ds[i] ?? Infinity) <= until; i++) {
          const end = (ds[i + 1] ?? Infinity) - 1
          if (end >= since) out.push({ since: ds[i] ?? NaN, until: end })
        }
        return out
      }
      const ds = starts(today)
      const i = lastIndexOf(ds, (d) => d <= today)
      const next = ds[i + 1]
      candidate = { endOfToday: i >= 0 && next !== undefined ? next - 1 : undefined, first: ds[0] }
    } else if (grain) {
      // 日曆的粒度：週由帳本的一週的開始算起
      candidates = (since, until) => {
        const out: DaySpan[] = []
        for (let a = bucketStart(since, grain, week); a <= until;) {
          const end = addUnit(a, 1, grain) - 1
          out.push({ since: a, until: end })
          a = end + 1
        }
        return out
      }
      candidate = { endOfToday: addUnit(bucketStart(today, grain, week), 1, grain) - 1 }
    } else if (cut === 'dates') {
      // 目標值的日期：一個日期一段，上一個日期的隔天到這一個日期
      candidates = (since, until) =>
        aimDays
          .map((d, i) => ({ since: i ? (aimDays[i - 1] ?? 0) + 1 : -Infinity, until: d }))
          .filter((c) => c.until >= since && c.since <= until)
      candidate = { endOfToday: aimDays.find((d) => d >= today) }
    }

    // 段：候選和期間重疊的部分，沒有分段時整個期間一段；every 與目標值的日期一段一期，其餘整個期間一期
    const rg = rangeOf(lens.range, today, firstDay, candidate, (id) => cached(lensById(id)))
    const facts = sources.includes('dues') ? gather(rg.until) : pre
    const segmented = cut === 'every' || cut === 'dates' || grain !== undefined
    const cutCells: DaySpan[] = !segmented
      ? [{ since: rg.since, until: rg.until }]
      : rg.since <= rg.until
        ? candidates(rg.since, rg.until).map((c) => ({
            since: Math.max(c.since, rg.since),
            until: Math.min(c.until, rg.until),
          }))
        : []
    const periods: DaySpan[] =
      cut === 'every' || cut === 'dates' ? cutCells : [{ since: rg.since, until: rg.until }]
    const perFact = cut === 'bar' || cut === 'entry'
    const dateAim = (c: DaySpan): number => {
      const d = aimDays.find((x) => x >= c.since && x <= c.until)
      return d === undefined ? NaN : (aimTable?.[dayText(d)] ?? NaN)
    }

    // 分組：每一個分組的鍵交出的識別與名稱接起來，標籤有幾個就分到幾組；沒有分組的鍵時每一筆都在同一列
    const rowsMap = new Map<string, { id: string; label: string; facts: Fact[] }>()
    if (!rowKeys.length) rowsMap.set('', { facts, id: '', label: '' })
    else
      for (const f of facts) {
        let keys: Array<[string[], string[]]> = [[[], []]]
        for (const k of rowKeys)
          keys = keys.flatMap(([ids, names]) =>
            rowKeysOf(book, f, k).map(([id, name]): [string[], string[]] => [
              [...ids, id],
              [...names, name],
            ]),
          )
        for (const [ids, names] of keys) {
          const id = ids.join('|')
          const row = rowsMap.get(id) ?? { facts: [], id, label: names.join(' / ') }
          row.facts.push(f)
          rowsMap.set(id, row)
        }
      }

    // 每一列的段：一筆事實一段時，同一筆交易在同一天、同一個單位的幾端合成一段，數字相加
    const cellsOf = (rowFacts: Fact[]): Cell[] => {
      const cells: Cell[] = []
      periods.forEach((p, period) => {
        if (perFact) {
          const merged = new Map<string, Cell>()
          const timeOf = (f: Fact): number => (hasAmount(f) ? f.time : 0)
          rowFacts
            .filter((f) => within(f, p.since, p.until))
            .sort((a, c) => a.dayNumber - c.dayNumber || timeOf(a) - timeOf(c))
            .forEach((f, i) => {
              const entry = f.src === 'bars' ? undefined : f.entry
              const unit = hasAmount(f) ? f.unit : ''
              const key = entry === undefined ? `#${i}` : `${entry}|${f.dayNumber}|${unit}`
              const known = merged.get(key)
              if (known?.fact && hasAmount(known.fact) && hasAmount(f))
                known.fact = { ...known.fact, amount: plus(known.fact.amount, f.amount) }
              else if (!known)
                merged.set(key, {
                  fact: f,
                  label: dayText(f.dayNumber),
                  period,
                  since: f.dayNumber,
                  until: f.dayNumber,
                })
            })
          cells.push(...merged.values())
        } else if (grain)
          for (const c of cutCells)
            cells.push({ label: dayText(bucketStart(c.since, grain, week)), period, ...c })
        else
          cells.push({
            label: `${dayText(p.since)}~${dayText(p.until)}`,
            period,
            since: p.since,
            until: p.until,
          })
      })
      return cells
    }

    // 算式先讀好：take 是一句時欄的名稱是 value
    const take: Array<[string, FormulaTree]> =
      typeof lens.take === 'object'
        ? Object.entries(lens.take).map(([k, f]): [string, FormulaTree] => [k, treeOf(f)])
        : [['value', treeOf(lens.take)]]
    const usesBalance = /balance\(|worth\(|cost\(/.test(JSON.stringify([lens.take, lens.test]))
    const lastStep = lens.then?.at(-1)
    const valueCol = (lastStep ? Object.keys(lastStep).at(-1) : take.at(-1)?.[0]) ?? 'value'
    const asif = ([amount, date, code]: FormulaValue[]): FormulaValue => {
      if (typeof amount !== 'number' || typeof code !== 'string') return NaN
      const day = typeof date === 'string' ? dayNumber(date) : numberOf(date)
      const there = book.priceOf(inUnit, code, day) || NaN
      return times(times(amount, there), book.priceOf(code, inUnit, today) || NaN)
    }

    // 每一列
    const rows: ResultRow[] = []
    for (const row of rowsMap.values()) {
      const cells = cellsOf(row.facts)
      const fails = new Map<number, Map<string, number>>()
      const fail = (i: number, code: string, n: number): void => {
        const m = fails.get(i) ?? new Map<string, number>()
        m.set(code, (m.get(code) ?? 0) + n)
        fails.set(i, m)
      }

      // 這一列的事實照日排好，一段裡的、到一段為止的都用二分找出來
      const sorted = row.facts.every((f) => Number.isFinite(f.dayNumber))
        ? [...row.facts].sort((a, b) => a.dayNumber - b.dayNumber)
        : undefined
      const inside = (c: DaySpan): Fact[] =>
        sorted
          ? sorted.slice(firstIndex(sorted, c.since, false), firstIndex(sorted, c.until, true))
          : row.facts.filter((f) => within(f, c.since, c.until))
      const upTo = (c: DaySpan): Fact[] => row.facts.filter((f) => f.dayNumber <= c.until)

      // 到一段為止的：照日排好的有數字的事實一路加好一次，每一段取到那一天為止的那幾筆
      const sortedHeld = sorted?.filter(hasAmount)
      let rowRun: HeldRun | undefined
      const listed = (list: Array<DueFact | LineFact>): { end: number; run: HeldRun } => ({
        end: list.length,
        run: heldRun(book, list, ratioOf),
      })
      const touched = (c: DaySpan): boolean => {
        if (!sorted) return (usesBalance ? upTo(c) : inside(c)).length > 0
        const end = firstIndex(sorted, c.until, true)
        return usesBalance ? end > 0 : firstIndex(sorted, c.since, false) < end
      }
      if (rowKeys.length && !cells.some(touched)) continue

      // 一段的量：目標值、天數、過了幾天、還剩幾天
      const cellVar = (c: Cell, name: CellName): number | undefined => {
        switch (name) {
          case 'aim': {
            const a = lens.aim
            if (aimDates) return seenAim(dateAim(c), c)
            if (typeof a === 'object')
              return seenAim(Object.hasOwn(a, row.id) ? (a[row.id] ?? NaN) : NaN, c)
            return seenAim(typeof a === 'number' ? a : NaN, c)
          }
          case 'days':
            return c.until - c.since + 1
          case 'elapsed':
            return today < c.since ? 0 : Math.min(today, c.until) - c.since + 1
          case 'left':
            return today > c.until ? 0 : c.until - Math.max(today, c.since) + 1
        }
      }

      // 合計：一筆事實一段時算的是那一筆，其餘是這一段裡的或到這一段為止的，同一段的事實找一次就共用
      const aggFor = (c: Cell, ci: number) => {
        let pooled: Fact[] | undefined
        let held: { end: number; run: HeldRun } | undefined
        const poolOf = (): Fact[] => (pooled ??= c.fact ? [c.fact] : inside(c))
        const heldOf = (): { end: number; run: HeldRun } =>
          (held ??= c.fact
            ? listed([c.fact].filter((f) => f.dayNumber <= c.until).filter(hasAmount))
            : sortedHeld
              ? {
                  end: firstIndex(sortedHeld, c.until, true),
                  run: (rowRun ??= heldRun(book, sortedHeld, ratioOf)),
                }
              : listed(upTo(c).filter(hasAmount)))
        return (name: string, args: FormulaTree[]): FormulaValue => {
          const factCtx = (f: Fact, amount: number | undefined) => ({
            asif,
            get: (n: string): FormulaValue | undefined =>
              n === 'amount'
                ? amount
                : ((isFactName(n) ? factValue(f, n) : undefined) ??
                  (isCellName(n) ? cellVar(c, n) : undefined)),
          })
          const formula = args[0]
          if (name === 'result' || name === 'aim') {
            const id = String(formula ? ev(formula, { get: () => undefined }) : '')
            const day = Math.min(c.until, today)
            if (name === 'result') {
              for (const [code, n] of errorAt(id, day, inUnit) ?? []) fail(ci, code, n)
              return valueAt(id, day, inUnit)
            }

            // 目標值：那個鏡頭的值是金額時換成要看的單位，換不到的記下它的單位
            const target = aimAt(id, day)
            const other = lensById(id)
            const isMoney = kindOfLens(other, all).value === 'money'
            const rate = isMoney ? book.priceOf(other.in, inUnit, day) : 1
            if (isFiniteNumber(target) && !rate) fail(ci, other.in, 1)
            return times(target, rate || NaN)
          }
          if (name === 'sum' || name === 'quantity') {
            // 換成要看的單位：明細上有記的用記的，沒有時用這一端那一天的換算，查不到的記下它的單位
            const terms: number[] = []
            let missed = 0
            for (const f of poolOf()) {
              const amount = !hasAmount(f)
                ? undefined
                : name === 'sum' && f.unit !== inUnit
                  ? book.valueIn(f, inUnit)
                  : f.amount
              const v = formula ? ev(formula, factCtx(f, amount)) : NaN
              if (typeof v === 'number' && Number.isNaN(v)) {
                fail(ci, hasAmount(f) ? f.unit : '', 1)
                missed++
              } else if (isFiniteNumber(v)) terms.push(v)
            }
            return missed ? NaN : sumOf(terms)
          }
          if (name === 'count')
            return poolOf().filter(
              (f) =>
                !formula || isTrue(ev(formula, factCtx(f, hasAmount(f) ? f.amount : undefined))),
            ).length
          if (name === 'entries')
            return new Set(poolOf().map((f) => (f.src === 'bars' ? undefined : f.entry))).size

          // 到這一段為止：餘額、現值與成本
          const { end, run } = heldOf()
          if (name === 'balance') return run.balance(end)
          if (name === 'worth')
            return worthOf(book, run.groups(end), c.until, inUnit, (code, n) => fail(ci, code, n))
          if (name !== 'cost') return NaN
          return sumOf(
            run.pairs(end).map((p) => costOf(book, lines, p.node, p.code, c.until, inUnit)),
          )
        }
      }
      const cellCtx = (c: Cell, ci: number, extra?: (n: string) => FormulaValue | undefined) => ({
        agg: aggFor(c, ci),
        asif,
        get: (n: string): FormulaValue | undefined =>
          extra?.(n) ??
          (isCellName(n) ? cellVar(c, n) : undefined) ??
          (c.fact && isFactName(n) ? factValue(c.fact, n) : undefined),
      })

      // 每一欄：take 一段一段算，同一段的每一欄共用找到的事實，then 一欄一欄在整串上算，算出一個數字時每一段都是它
      const columns: Record<string, number[]> = Object.create(null)
      const taken = take.map((): number[] => [])
      cells.forEach((c, i) => {
        const ctx = cellCtx(c, i)
        take.forEach(([, t], j) => taken[j]?.push(numberOf(ev(t, ctx))))
      })
      take.forEach(([k], j) => (columns[k] = taken[j] ?? []))
      const series = (n: string): number[] | undefined =>
        Object.hasOwn(columns, n)
          ? columns[n]
          : isCellName(n)
            ? cells.map((c) => cellVar(c, n) ?? NaN)
            : undefined
      for (const step of lens.then ?? [])
        for (const [k, s] of Object.entries(step)) {
          const v = ev(treeOf(s), { asif, get: series })
          columns[k] = Array.isArray(v) ? v : cells.map(() => numberOf(v))
        }

      // 用別的單位看金額：那一段的最後一天自己的單位換不到那個單位時，那一段是換不了的
      if (money)
        cells.forEach((c, i) => {
          if (book.priceOf(lens.in, inUnit, Math.min(c.until, today))) return
          for (const col of Object.values(columns)) col[i] = NaN
          fail(i, lens.in, 1)
        })
      const value = columns[valueCol] ?? cells.map(() => NaN)

      // 等級：採用第一個成立的條件，用別的單位看時沿用自己的單位那一次的
      const judged = mine?.rows.find((r) => r.id === row.id)?.levels
      const levels: Array<Level | undefined> = judged ? [...judged] : cells.map(() => undefined)
      for (const [cond, level] of judged ? [] : (lens.test ?? [])) {
        const t = treeOf(cond)
        cells.forEach((c, i) => {
          if (levels[i] !== undefined) return
          const extra = (n: string): FormulaValue | undefined =>
            n === 'value'
              ? (value[i] ?? NaN)
              : Object.hasOwn(columns, n)
                ? (columns[n]?.[i] ?? NaN)
                : undefined
          if (isTrue(ev(t, cellCtx(c, i, extra)))) levels[i] = level
        })
      }

      // 換不了的：值沒有算出來、那一段有換不了的時是單位與幾筆
      const errors = cells.map((_, i) => {
        const m = fails.get(i)
        return !isFiniteNumber(value[i]) && m ? [...m] : undefined
      })
      rows.push({ cells, columns, errors, id: row.id, label: row.label, levels, value })
    }

    // 整個鏡頭：分組時各列相加，有一組是錯誤時合計也是錯誤，等級取最嚴重的
    const lastCellOf = (r: ResultRow, period: number): number =>
      lastIndexOf(r.cells, (c) => c.period === period)
    const todayCell = (r: ResultRow): number => {
      const k = r.cells.findIndex((c) => c.since <= today && today <= c.until)
      if (k >= 0) return k
      const j = lastIndexOf(r.cells, (c) => c.until < today)
      return j >= 0 ? j : 0
    }
    const errAt = (r: ResultRow, k: number): ConvertError | undefined =>
      k >= 0 ? r.errors[k] : undefined
    const sumRows = (
      vals: Array<number | undefined>,
      errs: Array<ConvertError | undefined>,
    ): number => {
      if (errs.some(Boolean)) return NaN
      return rowKeys.length ? sumOf(vals.filter(isFiniteNumber)) : (vals[0] ?? NaN)
    }
    const at = (
      pick: (r: ResultRow) => number,
    ): {
      values: Array<number | undefined>
      errors: Array<ConvertError | undefined>
      levels: Array<Level | undefined>
    } => ({
      errors: rows.map((r) => errAt(r, pick(r))),
      levels: rows.map((r) => r.levels[pick(r)]),
      values: rows.map((r) => r.value[pick(r)]),
    })
    const now = at(todayCell)
    return {
      cellAim: (i) => {
        if (typeof lens.aim === 'number') return lens.aim
        const c = rows[0]?.cells[i]
        if (aimDates) return c ? dateAim(c) : NaN
        return aimTable ? sumOf(Object.values(aimTable)) : NaN
      },
      cellEnds: (rows[0]?.cells ?? []).map((c) => c.until),
      cellError: (i) => mergeErrors(rows.map((r) => r.errors[i])),
      cellLevel: (i) => worst(rows.map((r) => r.levels[i])),
      cellValue: (i) =>
        sumRows(
          rows.map((r) => r.value[i]),
          rows.map((r) => r.errors[i]),
        ),
      current: Object.fromEntries(
        rows.map((r) => [
          r.id,
          Object.fromEntries(
            Object.entries(r.columns).map(([k, v]) => [k, v[r.cells.length - 1] ?? NaN]),
          ),
        ]),
      ),
      error: mergeErrors(now.errors),
      lens: lens0,
      level: worst(now.levels),
      periodError: (p) => mergeErrors(at((r) => lastCellOf(r, p)).errors),
      periodLevel: (p) => worst(at((r) => lastCellOf(r, p)).levels),
      periodValue: (p) => {
        const x = at((r) => lastCellOf(r, p))
        return sumRows(x.values, x.errors)
      },
      periods,
      rows,
      todayIndex: rows[0] ? todayCell(rows[0]) : -1,
      unit: inUnit,
      value: sumRows(now.values, now.errors),
    }
  }

  // 搜尋：同一種篩選與期間，有任何一端符合的交易
  const entriesOf = (where: Lens['where'], range: Range | undefined): Entry[] => {
    const found = lines.filter((f) => isMatch(book, where, f))
    let firstDay = found.length ? Infinity : today
    for (const f of found) firstDay = Math.min(firstDay, f.dayNumber)
    const rg = rangeOf(range, today, firstDay, {}, (id) => cached(lensById(id)))
    const ids = new Set(found.filter((f) => within(f, rg.since, rg.until)).map((f) => f.entry))
    return book.ledger.entries.filter((e) => ids.has(e.id))
  }

  // 交出求值
  return { cached, entriesOf, errorAt, lensById, resultOf, resultsFacts, valueAt }
}
