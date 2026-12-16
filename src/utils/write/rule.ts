/** 規則：範本的明細、展開與配對的每一期、預計的交易與它們的一端，某一天生效的階段 */

import type { Book } from '@/types/book'
import type { DueFact } from '@/types/fact'
import type { Entry, Line, Phase, Rule } from '@/types/ledger'
import type { PlannedEntry, RulePeriod, TemplateContext } from '@/types/rule'

import { dayNumber, dayText, rruleDays, startOf } from '@/utils/ledger/date'
import { rounded, sumOf } from '@/utils/ledger/decimal'
import { message, MessageError } from '@/utils/ledger/message'
import { endsOf, linesFacts } from '@/utils/ledger/posting'
import { isFiniteNumber } from '@/utils/ledger/value'
import { ev, treeOf } from '@/utils/lens/formula'

/** 展開到要的那一天與帶戳記的交易最晚的日裡晚的那一個，再多留的天數 */
const EXPAND_MARGIN = 800

/** 只有一期時，配對看的一期的長度 */
const LONE_STEP = 62

/**
 * 一筆交易歸在哪一天：每一筆明細的歸帳的日期，沒有填寫的是交易在當地的那一天，取最早的。
 * @param book 帳本的書
 * @param entry 交易
 * @returns 由 1970-01-01 起第幾天
 */
function entryDay(book: Book, entry: Entry): number {
  return Math.min(...entry.lines.map((line) => dayNumber(line.on ?? book.dayOf(entry.at))))
}

/**
 * 範本的明細：照寫的數字不動，算式算出來的四捨五入到單位的小數位數，明細取的名字給後面的明細引用。
 * @param book 帳本的書
 * @param phase 階段
 * @param context 讀得到的一端、那一期的日、天數與參數
 * @returns 每一筆明細，名字只在算的時候用
 * @throws 算式寫錯，或範本裡用了 balance 以外的合計時
 */
export function templateLines(book: Book, phase: Phase, context: TemplateContext): Line[] {
  const named = new Map<string, number>(Object.entries(context.params ?? {}))
  return phase.lines.map(({ name, ...line }) => {
    let amount = typeof line.amount === 'number' ? line.amount : NaN
    if (typeof line.amount === 'string') {
      const value = ev(treeOf(line.amount), {
        agg: (fn, args) => {
          if (fn !== 'balance')
            throw new MessageError(message('problems.templateAggregate', { name: fn }))
          const node = args[0] ? ev(args[0], { get: () => undefined }) : undefined
          return sumOf(
            context.known
              .filter((f) => f.node === node && f.dayNumber <= context.dayNumber)
              .map((f) => f.amount),
          )
        },
        get: (n) => (n === 'days' ? context.days : named.get(n)),
        template: true,
      })
      const decimals = book.decimalsOf(line.unit)
      if (!isFiniteNumber(value)) amount = NaN
      else
        amount =
          decimals !== undefined && Number.isInteger(decimals) ? rounded(value, decimals) : value
    }

    // 取了名字的明細給後面的明細引用
    if (name) named.set(name, amount)
    return { ...line, amount }
  })
}

/**
 * 一條規則的每一期：每一個有週期的階段由開始日展開到下一個階段的前一天或規則結束那一天，帶戳記的交易各自對到日期最近的那一期。
 * @param book 帳本的書
 * @param rule 規則
 * @param today 今天，由 1970-01-01 起第幾天
 * @param horizon 展開到第幾天
 * @returns 每一期，照日期由早到晚，對到交易的是已實現，其餘今天以後的是預計，今天以前最後一期是到期，更早的是跳過
 */
export function periodsOf(book: Book, rule: Rule, today: number, horizon: number): RulePeriod[] {
  const stamped = book.ledger.entries
    .filter((e) => e.rule === rule.id)
    .map((entry) => ({ day: entryDay(book, entry), entry }))
    .sort((a, c) => a.day - c.day || Date.parse(a.entry.at) - Date.parse(c.entry.at))

  // 展開：每一期記著上一期的日，第一期是開始日的前一天
  const far = Math.max(horizon, ...stamped.map((s) => s.day)) + EXPAND_MARGIN
  const all: Array<Omit<RulePeriod, 'state'>> = []
  rule.phases.forEach((phase, phaseIndex) => {
    if (!phase.rrule) return
    const next = rule.phases[phaseIndex + 1]
    const end = Math.min(
      far,
      rule.until ? dayNumber(rule.until) : Infinity,
      next ? dayNumber(next.since) - 1 : Infinity,
    )
    const days = rruleDays(phase.since, phase.rrule, dayNumber(phase.since), end)
    days.forEach((day, i) =>
      all.push({
        dayNumber: day,
        entries: [],
        phase,
        phaseIndex,
        previous: days[i - 1] ?? dayNumber(phase.since) - 1,
      }),
    )
  })
  all.sort((a, c) => a.dayNumber - c.dayNumber)

  // 配對：日期最近的那一期，一樣近取較早的；比第一期早、比最後一期晚超過半期的不佔任何一期
  for (const s of stamped) {
    let best = -1
    all.forEach((p, i) => {
      const current = all[best]
      if (!current || Math.abs(p.dayNumber - s.day) < Math.abs(current.dayNumber - s.day)) best = i
    })
    const period = all[best]
    if (!period) continue
    const after = all[best + 1]
    const before = all[best - 1]
    const step = after
      ? after.dayNumber - period.dayNumber
      : before
        ? period.dayNumber - before.dayNumber
        : LONE_STEP
    const outside =
      (best === 0 && s.day < period.dayNumber - step / 2) ||
      (best === all.length - 1 && s.day > period.dayNumber + step / 2)
    if (!outside) period.entries.push(s.entry.id)
  }

  // 狀態
  const lastPast = all.filter((p) => p.dayNumber <= today).at(-1)
  return all.map((p) => ({
    ...p,
    state: p.entries.length
      ? 'done'
      : p.dayNumber > today
        ? 'planned'
        : p === lastPast
          ? 'due'
          : 'skipped',
  }))
}

/**
 * 預計的交易：每一條規則還沒入帳的到期與預計的每一期一筆，階段有參數的不算；它們的一端給來源是 dues 的鏡頭讀。
 * @param book 帳本的書
 * @param today 今天，由 1970-01-01 起第幾天
 * @param horizon 展開到第幾天
 * @returns 每一筆預計的交易，照日期由早到晚，與它們過帳的每一端
 */
export function plannedOf(
  book: Book,
  today: number,
  horizon: number,
): { entries: PlannedEntry[]; ends: DueFact[] } {
  const occurrences = book.ledger.rules
    .flatMap((rule) => periodsOf(book, rule, today, horizon).map((period) => ({ period, rule })))
    .filter(
      ({ period }) =>
        (period.state === 'due' || period.state === 'planned') && period.dayNumber <= horizon,
    )
    .sort((a, c) => a.period.dayNumber - c.period.dayNumber)

  // 一期一筆：範本的明細照那一期算，更早的預計的一端也讀得到
  const lines = linesFacts(book)
  const entries: PlannedEntry[] = []
  const ends: DueFact[] = []
  for (const { period, rule } of occurrences) {
    const state = period.state
    if (period.phase.vars?.length || (state !== 'due' && state !== 'planned')) continue
    const day = dayText(period.dayNumber)
    const entry: PlannedEntry = {
      at: startOf(day, book.tz),
      id: `${rule.id}@${day}`,
      lines: [],
      note: period.phase.note ?? rule.name,
      rule: rule.id,
      state,
    }
    entry.lines = templateLines(book, period.phase, {
      dayNumber: period.dayNumber,
      days: period.dayNumber - period.previous,
      known: [...lines, ...ends],
    })
    for (const line of entry.lines) {
      for (const end of endsOf(book, entry, line)) ends.push({ ...end, src: 'dues', state })
    }
    entries.push(entry)
  }
  return { ends, entries }
}

/**
 * 預計的一端：預計的交易過帳的結果。
 * @param book 帳本的書
 * @param today 今天，由 1970-01-01 起第幾天
 * @param horizon 展開到第幾天
 * @returns 每一端
 */
export function duesOf(book: Book, today: number, horizon: number): DueFact[] {
  return plannedOf(book, today, horizon).ends
}

/**
 * 某一天生效的階段：開始日在那一天或之前的最後一個階段，那一天比第一個階段早時取第一個。
 * @param rule 規則
 * @param day 那一天
 * @returns 階段，規則沒有階段時是沒有
 */
export function phaseOn(rule: Rule, day: string): Phase | undefined {
  return rule.phases.findLast((p) => p.since <= day) ?? rule.phases[0]
}
