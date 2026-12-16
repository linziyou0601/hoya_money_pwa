/** rule.ts 的測試：範本的明細、每一條規則的每一期與配對的幾種變化、預計的交易與它們的一端、鏡頭讀預計的一端，與展開、配對、狀態和預計的交易的性質 */

import { describe, expect, it } from 'vitest'

import type { Book } from '@/types/book'
import type { Entry, Ledger, Rule } from '@/types/ledger'
import type { PeriodState, PlannedEntry, RulePeriod } from '@/types/rule'

import examples from '@/__fixtures__/examples.json'
import { intBetween } from '@/__fixtures__/random'
import { entryDay, randomRuleCase } from '@/__fixtures__/ruleLedger'
import { say } from '@/__fixtures__/say'
import {
  lensLedger,
  lensMarket,
  TODAY as SMALL_TODAY_TEXT,
  TZ as SMALL_TZ,
} from '@/__fixtures__/smallLedger'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber, dayOf, dayText, startOf } from '@/utils/ledger/date'
import { MessageError } from '@/utils/ledger/message'
import { linesFacts } from '@/utils/ledger/posting'
import { makeEvaluator } from '@/utils/lens/evaluator'

import { problemsOf } from '../check'
import { duesOf, periodsOf, phaseOn, plannedOf, templateLines } from '../rule'

/** 一條規則的每一期的做法：真的，或故意弄壞的 */
type Periods = (
  ledger: Ledger,
  tz: string,
  rule: Rule,
  today: string,
  horizon: string,
) => RulePeriod[]

/** 預計的交易的做法：真的，或故意弄壞的 */
type Planned = (ledger: Ledger, tz: string, today: string, horizon: string) => PlannedEntry[]

/** 一期的一列：日、第幾個階段、狀態、對到的交易、明細的數字 */
type Row = [string, number, string | undefined, string | null, Array<number | string>]

/** 規則的例子 */
const X = examples.examples4

/** 今天 */
const TODAY = dayNumber(X.today)

/** 看到哪一天為止 */
const HORIZON = dayNumber(X.horizon)

/** 每一種狀態在例子裡的名稱 */
const STATES: Record<string, string> = X.states

/** 小帳本的今天 */
const SMALL_TODAY = dayNumber(SMALL_TODAY_TEXT)

/** 小帳本的書：信貸與兩杯咖啡的範本 */
const SMALL_BOOK = bookOf(lensLedger(), SMALL_TZ, lensMarket())

/** 手算：信貸每一期的本息 */
const PMT = Math.round((100000 * 0.0025) / (1 - 1.0025 ** -24))

/** 展開、配對與預計的交易的性質跑幾本帳：展開一次要一毫秒以上，跑滿三千本時整個 utils 一起跑會超過十秒 */
const RULE_SEEDS = 1200

/** 狀態的性質跑幾本帳，每一本連續 40 天：跑滿一千五百本時整個 utils 一起跑接近十秒 */
const STATE_SEEDS = 1000

/** 今天往後一天，每一期的狀態可以變成的狀態 */
const NEXT_STATES: Record<PeriodState, PeriodState[]> = {
  done: ['done'],
  due: ['due', 'skipped'],
  planned: ['planned', 'due', 'skipped'],
  skipped: ['skipped'],
}

/** 性質用的書：同一本帳、同一個時區只建一次 */
const BOOKS = new WeakMap<Ledger, Map<string, Book>>()

/**
 * 例子的帳本。
 * @param entries 交易
 * @param rules 規則
 * @returns 帳本
 */
function ruleLedgerOf(entries: Entry[], rules: Rule[] = X.rules): Ledger {
  return {
    entries,
    lenses: [],
    level: X.ledger.level,
    nodes: X.nodes,
    rules,
    sources: [],
    unit: X.ledger.unit,
    units: X.units,
    week: 'MO',
  }
}

/**
 * 一條規則看到那一天為止的每一期：日、第幾個階段、狀態、對到的交易、明細的數字。
 * @param book 帳本的書
 * @param rule 規則
 * @param today 今天，沒有給時是例子的今天
 * @returns 每一期一列，已實現的數字看對到的交易，到期與預計的看預計的交易，跳過的看那個階段的範本
 */
function periodRowsOf(book: Book, rule: Rule, today = TODAY): Row[] {
  const planned = plannedOf(book, today, HORIZON).entries
  return periodsOf(book, rule, today, HORIZON)
    .filter((p) => p.dayNumber <= HORIZON)
    .map((p): Row => {
      const matched = book.ledger.entries.filter((e) => p.entries.includes(e.id))
      const shown = matched.length
        ? matched
        : [
            planned.find((e) => e.id === `${rule.id}@${dayText(p.dayNumber)}`) ?? {
              lines: p.phase.lines,
            },
          ]
      return [
        dayText(p.dayNumber),
        p.phaseIndex + 1,
        STATES[p.state],
        p.entries.join('、') || null,
        shown.flatMap((e) => e.lines.map((l) => l.amount)),
      ]
    })
}

/**
 * 例子裡的一條規則。
 * @param id 規則的識別
 * @returns 規則
 * @throws 例子裡沒有那一條時
 */
function exampleRuleOf(id: string): Rule {
  const rule = X.rules.find((r) => r.id === id)
  if (!rule) throw new Error(`missing rule ${id}`)
  return rule
}

/**
 * 移除戳記的交易。
 * @param entry 交易
 * @returns 沒有戳記的交易
 */
function unstamped(entry: Entry): Entry {
  return { at: entry.at, id: entry.id, lines: entry.lines, note: entry.note }
}

/**
 * 性質用的書：同一本帳、同一個時區只建一次。
 * @param ledger 帳本
 * @param tz 時區
 * @returns 帳本的書
 */
function bookFor(ledger: Ledger, tz: string): Book {
  const byZone = BOOKS.get(ledger) ?? new Map<string, Book>()
  BOOKS.set(ledger, byZone)
  const book = byZone.get(tz) ?? bookOf(ledger, tz)
  byZone.set(tz, book)
  return book
}

/**
 * 真的每一期。
 * @param ledger 帳本
 * @param tz 時區
 * @param rule 規則
 * @param today 今天
 * @param horizon 看到哪一天
 * @returns 每一期
 */
function realPeriods(
  ledger: Ledger,
  tz: string,
  rule: Rule,
  today: string,
  horizon: string,
): RulePeriod[] {
  return periodsOf(bookFor(ledger, tz), rule, dayNumber(today), dayNumber(horizon))
}

/**
 * 真的預計的交易。
 * @param ledger 帳本
 * @param tz 時區
 * @param today 今天
 * @param horizon 看到哪一天
 * @returns 每一筆預計的交易
 */
function realPlanned(ledger: Ledger, tz: string, today: string, horizon: string): PlannedEntry[] {
  return plannedOf(bookFor(ledger, tz), dayNumber(today), dayNumber(horizon)).entries
}

/**
 * 到那一天為止的每一期寫成一段字：日、第幾個階段、對到的交易與狀態。
 * @param periods 每一期
 * @param upTo 到第幾天
 * @returns 一段字
 */
function periodsTextOf(periods: RulePeriod[], upTo: number): string {
  return JSON.stringify(
    periods
      .filter((p) => p.dayNumber <= upTo)
      .map((p) => [dayText(p.dayNumber), p.phaseIndex, p.entries, p.state]),
  )
}

/**
 * 展開：每一期的日由早到晚、不重複，落在它那個階段的開始日到下一個階段的前一天、規則結束那一天以前，上一期的日是同一個階段的前一期，第一期是開始日的前一天。
 * @param periods 要檢查的每一期的做法
 * @returns 第一個反例，都成立時是沒有
 */
function expandCounterexample(periods: Periods): string | undefined {
  for (let seed = 1; seed <= RULE_SEEDS; seed++) {
    const { horizon, ledger, rule, today, tz } = randomRuleCase(seed)
    const ps = periods(ledger, tz, rule, today, horizon)
    for (const [k, p] of ps.entries()) {
      const phase = rule.phases[p.phaseIndex]
      const next = rule.phases[p.phaseIndex + 1]
      const where = `種子 ${seed} 的 ${dayText(p.dayNumber)}`
      const before = ps[k - 1]
      if (before && before.dayNumber >= p.dayNumber) return `${where} 不晚於上一期`
      const outside =
        !phase ||
        p.dayNumber < dayNumber(phase.since) ||
        (next && p.dayNumber >= dayNumber(next.since)) ||
        (rule.until && p.dayNumber > dayNumber(rule.until))
      if (!phase || outside) return `${where} 不在它的階段裡`
      const same = ps
        .slice(0, k)
        .filter((x) => x.phaseIndex === p.phaseIndex)
        .at(-1)
      const want = same ? same.dayNumber : dayNumber(phase.since) - 1
      if (p.previous !== want) return `${where} 的上一期是 ${dayText(p.previous)}`
    }
  }
  return undefined
}

/**
 * 每一期對到哪幾筆、是什麼狀態和看到哪一天無關，帶戳記的每一筆對到哪一期也無關，每一期的日與對到哪幾筆和今天無關。
 * @param periods 要檢查的每一期的做法
 * @returns 第一個反例，都成立時是沒有
 */
function horizonCounterexample(periods: Periods): string | undefined {
  for (let seed = 1; seed <= RULE_SEEDS; seed++) {
    const { horizon, ledger, random, rule, today, tz } = randomRuleCase(seed)
    const far = dayText(dayNumber(horizon) + intBetween(random, 1, 900))
    const other = dayText(dayNumber(today) + intBetween(random, -300, 300))
    const a = periods(ledger, tz, rule, today, horizon)
    const b = periods(ledger, tz, rule, today, far)
    const c = periods(ledger, tz, rule, other, horizon)
    const upTo = dayNumber(horizon)
    if (periodsTextOf(a, upTo) !== periodsTextOf(b, upTo))
      return `種子 ${seed}：看到 ${horizon} 與 ${far} 不同`

    // 帶戳記的每一筆對到哪一期，看到的那一天以前與以後的期都算
    const whose = (ps: RulePeriod[]): string =>
      JSON.stringify(
        ledger.entries
          .filter((e) => e.rule === 'r')
          .map((e) => ps.find((p) => p.entries.includes(e.id))?.dayNumber ?? null),
      )
    if (whose(a) !== whose(b)) return `種子 ${seed}：看到 ${far} 時對到的期不同`
    const core = (ps: RulePeriod[]): string =>
      JSON.stringify(
        ps.filter((p) => p.dayNumber <= upTo).map((p) => [p.dayNumber, p.phaseIndex, p.entries]),
      )
    if (core(a) !== core(c)) return `種子 ${seed}：今天是 ${today} 與 ${other} 時對到的交易不同`
  }
  return undefined
}

/**
 * 配對：帶戳記的每一筆最多對到一期，對到日期離它最近的那一期，一樣近時是較早的那一期，沒有對到的日期在第一期以前或最後一期以後。
 * @param periods 要檢查的每一期的做法
 * @returns 第一個反例，都成立時是沒有
 */
function matchCounterexample(periods: Periods): string | undefined {
  for (let seed = 1; seed <= RULE_SEEDS; seed++) {
    const { horizon, ledger, rule, today, tz } = randomRuleCase(seed)
    const ps = periods(ledger, tz, rule, today, horizon)
    for (const e of ledger.entries.filter((x) => x.rule === 'r')) {
      const d = entryDay(e, tz)
      const hit = ps.filter((p) => p.entries.includes(e.id))
      const where = `種子 ${seed}：${dayText(d)} 的交易`
      if (hit.length > 1) return `${where}對到 ${hit.length} 期`
      const [only] = hit
      const first = ps[0]
      const last = ps.at(-1)
      if (!only) {
        if (first && last && d >= first.dayNumber && d <= last.dayNumber)
          return `${where}在第一期與最後一期之間，沒有對到任何一期`
        continue
      }
      const gap = Math.abs(only.dayNumber - d)
      const closer = ps.find(
        (p) =>
          Math.abs(p.dayNumber - d) < gap ||
          (Math.abs(p.dayNumber - d) === gap && p.dayNumber < only.dayNumber),
      )
      if (closer)
        return `${where}對到 ${dayText(only.dayNumber)}，${dayText(closer.dayNumber)} 更近`
    }
  }
  return undefined
}

/**
 * 狀態：對到交易的是已實現，沒有對到的日子還沒到是預計，日子到了的最後一期是到期，更早的是跳過；帳本不變、今天往後一天，狀態只會由預計到到期、由到期到跳過。
 * @param periods 要檢查的每一期的做法
 * @returns 第一個反例，都成立時是沒有
 */
function stateCounterexample(periods: Periods): string | undefined {
  for (let seed = 1; seed <= STATE_SEEDS; seed++) {
    const { horizon, ledger, rule, today, tz } = randomRuleCase(seed)
    let before: Map<number, PeriodState> | undefined
    for (let t = dayNumber(today); t < dayNumber(today) + 40; t++) {
      const ps = periods(ledger, tz, rule, dayText(t), dayText(Math.max(dayNumber(horizon), t)))
      const lastPast = ps.filter((p) => p.dayNumber <= t).at(-1)
      for (const p of ps) {
        const want = p.entries.length
          ? 'done'
          : p.dayNumber > t
            ? 'planned'
            : p === lastPast
              ? 'due'
              : 'skipped'
        if (p.state !== want)
          return `種子 ${seed}、今天 ${dayText(t)}：${dayText(p.dayNumber)} 是 ${p.state}，應該是 ${want}`
      }

      // 和前一天比
      const now = new Map(ps.map((p) => [p.dayNumber, p.state]))
      for (const [d, state] of now) {
        const was = before?.get(d)
        if (was && !NEXT_STATES[was].includes(state))
          return `種子 ${seed}：${dayText(d)} 在 ${dayText(t)} 由 ${was} 變成 ${state}`
      }
      before = now
    }
  }
  return undefined
}

/**
 * 預計的交易：到期與預計、沒有參數的每一期一筆，識別不重複，每一筆都通過寫入的檢查，at 在當地的那一天是那一期的日。
 * @param planned 要檢查的預計的交易的做法
 * @returns 第一個反例，都成立時是沒有
 */
function plannedCounterexample(planned: Planned): string | undefined {
  for (let seed = 1; seed <= RULE_SEEDS; seed++) {
    const { horizon, ledger, rule, today, tz } = randomRuleCase(seed)
    const entries = planned(ledger, tz, today, horizon)
    const want = realPeriods(ledger, tz, rule, today, horizon)
      .filter(
        (p) =>
          (p.state === 'due' || p.state === 'planned') &&
          p.dayNumber <= dayNumber(horizon) &&
          !p.phase.vars?.length,
      )
      .map((p) => `r@${dayText(p.dayNumber)}`)
    if (JSON.stringify(entries.map((e) => e.id)) !== JSON.stringify(want))
      return `種子 ${seed}：預計的交易和到期與預計的每一期不同`

    // 每一筆都通過寫入的檢查
    for (const e of entries) {
      const body = { at: e.at, id: e.id, lines: e.lines, note: e.note, rule: e.rule }
      const [first] = problemsOf(ledger, 'entry', body)
      if (first) return `種子 ${seed}：${e.id} 寫入不收，${say(first)}`
      if (dayOf(e.at, tz) !== e.id.split('@')[1]) return `種子 ${seed}：${e.id} 的 at 是 ${e.at}`
    }
  }
  return undefined
}

describe('rule.ts', () => {
  describe('templateLines', () => {
    it('交易範本填了參數 → 算式照參數算出數字', () => {
      const rule = X.rules.find((r) => r.id === X.template.rule)
      const phase = rule?.phases[0]
      if (!phase) throw new Error('missing template')
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const lines = templateLines(book, phase, {
        dayNumber: TODAY,
        days: 1,
        known: linesFacts(book),
        params: X.template.params,
      })
      expect(lines.map((l) => l.amount)).toEqual(X.template.drawn)
    })

    it('算式讀了沒有填的參數 → 拋出錯誤，寫出那一個名稱', () => {
      const phase = X.params.rule.phases[0]
      if (!phase) throw new Error('missing phase')
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      expect(() => templateLines(book, phase, { dayNumber: TODAY, days: 1, known: [] })).toThrow(
        expect.objectContaining({
          detail: expect.objectContaining({ params: expect.objectContaining({ name: 'kwh' }) }),
        }),
      )
    })

    it('電費的範本沒有填度數 → 拋出的字寫出沒有值的名稱與位置', () => {
      const phase = X.params.rule.phases[0]
      if (!phase) throw new Error('missing phase')
      const book = bookOf(ruleLedgerOf(X.entries, [...X.rules, X.params.rule]), X.tz)
      const thrown = (): string => {
        try {
          templateLines(book, phase, { dayNumber: TODAY, days: 0, known: [] })
          return '沒有拋出'
        } catch (e) {
          return e instanceof MessageError ? say(e.detail) : String(e)
        }
      }
      expect(thrown()).toBe(X.params.thrown.replace(/（位置 (\d+)）/, '，位置 $1'))
    })

    it('信貸的開始日寫撥款的隔天 → 第一期的天數兩端都算，利息照天數算', () => {
      const phase = lensLedger().rules[2]?.phases[0]
      if (!phase) throw new Error('missing loan')
      const first = (since: string): { days: number; interest: number | undefined } => {
        const day = dayNumber('2026-11-10')
        const days = day - (dayNumber(since) - 1)
        const known = linesFacts(SMALL_BOOK).filter((f) => f.dayNumber < day)
        const lines = templateLines(
          SMALL_BOOK,
          { ...phase, since },
          { dayNumber: day, days, known },
        )
        return { days, interest: lines[0]?.amount }
      }
      expect(first('2026-10-11')).toEqual({ days: 31, interest: 255 })
    })

    it('範本的算式用 pmt → 本息平均攤還的每一期，四捨五入到單位的小數位數', () => {
      const phase = {
        lines: [{ amount: 'pmt(100000, 0.03 / 12, 24)', from: 'bankA', to: 'loanA', unit: 'TWD' }],
        since: '2026-10-11',
      }
      const lines = templateLines(SMALL_BOOK, phase, { dayNumber: SMALL_TODAY, days: 1, known: [] })
      expect(lines.map((l) => l.amount)).toEqual([PMT])
    })

    it('小帳本的兩杯咖啡填 price 65、qty 2 → 130', () => {
      const phase = lensLedger().rules[3]?.phases[0]
      if (!phase) throw new Error('missing coffee')
      const context = { dayNumber: SMALL_TODAY, days: 0, known: [], params: { price: 65, qty: 2 } }
      expect(templateLines(SMALL_BOOK, phase, context).map((l) => l.amount)).toEqual([130])
    })
  })

  describe('periodsOf', () => {
    it('每一條規則 → 每一期的日、階段、狀態、對到的交易與數字和例子相同', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const periods: Record<string, { rows: unknown[] }> = X.periods
      for (const rule of X.rules)
        expect([rule.id, periodRowsOf(book, rule)]).toEqual([rule.id, periods[rule.id]?.rows])
    })

    // 配對的每一種變化
    for (const v of X.variants)
      it(`${v.say} → 每一期的日、狀態與對到的交易和例子相同`, () => {
        const entries: Entry[] = [
          ...X.entries.map((e) => (v.unstamp?.includes(e.id) ? unstamped(e) : e)),
          ...(v.add ?? []),
        ]
        const book = bookOf(ruleLedgerOf(entries), X.tz)
        const rows = periodRowsOf(book, exampleRuleOf(v.rule), v.today ? dayNumber(v.today) : TODAY)
        expect(rows.map((r) => [r[0], r[2], r[3]])).toEqual(v.rows)
        for (const [day, want] of Object.entries(v.amounts ?? {}))
          expect([day, rows.find((r) => r[0] === day)?.[4]]).toEqual([day, want])
      })

    it('週期裡寫的工作日 → 薪資 5 日遇到週末提前，信貸 10 日遇到週末延後', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const days = (id: string): string[] =>
        periodRowsOf(book, exampleRuleOf(id)).map((r) => r[0].slice(5))
      expect([days('salary'), days('loanB')]).toEqual([
        ['06-05', '07-03', '08-05', '09-04', '10-05', '11-05', '12-04', '01-05'],
        ['10-12', '11-10', '12-10', '01-11'],
      ])
    })

    it('有週期又有參數的規則 → 每一期有日子與狀態', () => {
      const book = bookOf(ruleLedgerOf(X.entries, [...X.rules, X.params.rule]), X.tz)
      const rows = periodsOf(book, X.params.rule, TODAY, HORIZON)
        .filter((p) => p.dayNumber <= HORIZON)
        .map((p) => [dayText(p.dayNumber), STATES[p.state]])
      expect(rows).toEqual(X.params.rows)
    })

    it('隨機的規則與帶戳記的交易 → 每一期由早到晚落在它的階段裡，上一期是同一個階段的前一期', () => {
      expect(expandCounterexample(realPeriods)).toBeUndefined()
    })

    it('階段不在下一個階段開始時結束 → 找得到反例', () => {
      const leaky: Periods = (ledger, tz, rule, today, horizon) => {
        const real = realPeriods(ledger, tz, rule, today, horizon)
        const [first, second] = rule.phases
        if (!first?.rrule || !second) return real
        const alone = realPeriods(ledger, tz, { ...rule, phases: [first] }, today, horizon)
        const extra = alone.filter((p) => p.dayNumber >= dayNumber(second.since))
        return [...real, ...extra].sort((a, c) => a.dayNumber - c.dayNumber)
      }
      expect(expandCounterexample(leaky)).toBeDefined()
    })

    it('換一個更晚的看到哪一天、換一個今天 → 每一期對到的交易與狀態不變', () => {
      expect(horizonCounterexample(realPeriods)).toBeUndefined()
    })

    it('展開不看帶戳記的交易最晚到哪一天 → 找得到反例', () => {
      const short: Periods = (ledger, tz, rule, today, horizon) => {
        const limit = dayNumber(horizon) + 800
        const entries = ledger.entries.filter((e) => e.rule !== 'r' || entryDay(e, tz) <= limit)
        return realPeriods({ ...ledger, entries }, tz, rule, today, horizon)
      }
      expect(horizonCounterexample(short)).toBeDefined()
    })

    it('帶戳記的每一筆交易 → 最多對到一期，對到最近的那一期，一樣近時是較早的', () => {
      expect(matchCounterexample(realPeriods)).toBeUndefined()
    })

    it('一樣近時採用較晚的那一期 → 找得到反例', () => {
      const later: Periods = (ledger, tz, rule, today, horizon) => {
        const ps = realPeriods(ledger, tz, rule, today, horizon).map((p) => ({
          ...p,
          entries: [...p.entries],
        }))
        for (const e of ledger.entries.filter((x) => x.rule === 'r')) {
          const d = entryDay(e, tz)
          const k = ps.findIndex((p) => p.entries.includes(e.id))
          const here = ps[k]
          const next = ps[k + 1]
          if (here && next && next.dayNumber - d === d - here.dayNumber) {
            here.entries = here.entries.filter((x) => x !== e.id)
            next.entries.push(e.id)
          }
        }
        return ps
      }
      expect(matchCounterexample(later)).toBeDefined()
    })

    it('連續幾天的今天 → 每一期的狀態照對到的交易與日子，只會由預計到到期、由到期到跳過', () => {
      expect(stateCounterexample(realPeriods)).toBeUndefined()
    })

    it('日子到了、沒有對到的都算到期 → 找得到反例', () => {
      const allDue: Periods = (...args) =>
        realPeriods(...args).map((p) => (p.state === 'skipped' ? { ...p, state: 'due' } : p))
      expect(stateCounterexample(allDue)).toBeDefined()
    })
  })

  describe('plannedOf', () => {
    it('範本明細上的標籤 → 帶到預計的交易', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const rent = plannedOf(book, TODAY, HORIZON).entries.filter((e) => e.rule === 'rent')
      expect(rent.map((e) => e.lines.map((l) => l.tags ?? null))).toEqual([
        [null, ['生活開銷']],
        [null, ['生活開銷']],
      ])
    })

    it('到看到的那一天為止 → 到期與預計的每一期一筆，日、備註、狀態與明細和例子相同', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const rows = plannedOf(book, TODAY, HORIZON).entries.map((e) => [
        dayOf(e.at, X.tz),
        e.note,
        STATES[e.state],
        e.lines.map((l) => [l.from, l.to, l.amount]),
      ])
      expect(rows).toEqual(X.planned.rows)
    })

    it('每一筆預計的交易 → at 是那一期那一天在當地開始的那一刻，寫法是 toISOString 的', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const odd = plannedOf(book, TODAY, HORIZON).entries.filter(
        (e) =>
          e.at !== startOf(e.id.split('@')[1] ?? '', X.tz) || new Date(e.at).toISOString() !== e.at,
      )
      expect(odd.map((e) => e.id)).toEqual([])
    })

    // 每一個時區的一天的開始
    for (const [day = '', tz = '', at] of X.planned.ats)
      it(`${day} 在 ${tz} → 一天的開始是 ${at}，前一秒是前一天`, () => {
        const start = startOf(day, tz)
        const before = new Date(Date.parse(start) - 1000).toISOString()
        expect([start, dayOf(start, tz), dayOf(before, tz) < day]).toEqual([at, day, true])
      })

    it('預計的交易 → 形狀和交易相同，多一個狀態', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const keys = new Set(plannedOf(book, TODAY, HORIZON).entries.flatMap((e) => Object.keys(e)))
      expect([...keys].sort()).toEqual(['at', 'id', 'lines', 'note', 'rule', 'state'])
    })

    it('信貸最後一期之後 → 預計的餘額歸零，一共十期', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const far = plannedOf(book, TODAY, dayNumber('2027-12-31'))
      const owed = far.ends.filter((f) => f.node === 'loanB').reduce((a, f) => a + f.amount, 0)
      expect([owed - 100000, far.entries.filter((e) => e.rule === 'loanB').length]).toEqual([0, 10])
    })

    it('有週期又有參數的規則 → 不在預計的交易裡，其他規則預計的交易與一端都不變', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const withIt = plannedOf(
        bookOf(ruleLedgerOf(X.entries, [...X.rules, X.params.rule]), X.tz),
        TODAY,
        HORIZON,
      )
      const without = plannedOf(book, TODAY, HORIZON)
      expect([
        withIt.entries.filter((e) => e.rule === X.params.rule.id).length,
        JSON.stringify(withIt.entries) === JSON.stringify(without.entries),
        withIt.ends.length === without.ends.length,
      ]).toEqual([0, true, true])
    })

    it('隨機的規則 → 到期與預計、沒有參數的每一期一筆，都通過寫入的檢查，at 在當地是那一期的日', () => {
      expect(plannedCounterexample(realPlanned)).toBeUndefined()
    })

    it('算式算出來的數字不落在單位的小數位數上 → 找得到反例', () => {
      const off: Planned = (...args) =>
        realPlanned(...args).map((e) => ({
          ...e,
          lines: e.lines.map((l) => (l.unit === 'TWD' ? { ...l, amount: l.amount + 0.25 } : l)),
        }))
      expect(plannedCounterexample(off)).toBeDefined()
    })
  })

  describe('duesOf', () => {
    it('預計的交易 → 每一筆明細過帳成兩端，帶著那一期的狀態', () => {
      const book = bookOf(ruleLedgerOf(X.entries), X.tz)
      const planned = plannedOf(book, TODAY, HORIZON).entries
      const dues = duesOf(book, TODAY, HORIZON)
      expect(dues.length).toBe(planned.reduce((n, e) => n + e.lines.length * 2, 0))
      expect(
        dues.every(
          (f) => f.src === 'dues' && planned.some((e) => e.id === f.entry && e.state === f.state),
        ),
      ).toBe(true)
    })

    // 例子的每一個鏡頭
    for (const l of X.lenses)
      it(`${l.say} → 鏡頭讀預計的一端算出的值和例子相同`, () => {
        const book = bookOf(ruleLedgerOf(X.entries), X.tz)
        const evaluator = makeEvaluator(book, [], TODAY, (h) => duesOf(book, TODAY, h))
        expect(evaluator.resultOf(l.lens).value).toBe(l.drawn)
      })

    it('小帳本的信貸 12/10 那一期 → 利息照餘額與天數算，本金是本息減利息', () => {
      const dues = duesOf(SMALL_BOOK, SMALL_TODAY, dayNumber('2026-12-31'))
      const ends = dues.filter((f) => f.entry === 'loan@2026-12-10' && f.amount > 0)
      const interest = Math.round((95957 * 0.03 * 30) / 365)
      expect({
        interest: ends.find((f) => f.node === 'tax')?.amount,
        principal: ends.find((f) => f.node === 'loanA')?.amount,
      }).toEqual({ interest, principal: PMT - interest })
    })
  })
  describe('phaseOn', () => {
    it('每一個階段 → 開始日在那一天或之前的最後一個；比第一個階段早 → 第一個；沒有階段 → 沒有', () => {
      const rule = (since: string[]): Rule => ({
        id: 'r',
        name: '規則',
        phases: since.map((s) => ({ lines: [], since: s })),
      })
      const two = rule(['2026-01-01', '2026-06-01'])
      expect([
        phaseOn(two, '2026-03-01')?.since,
        phaseOn(two, '2026-06-01')?.since,
        phaseOn(two, '2025-12-31')?.since,
        phaseOn(rule([]), '2026-03-01'),
      ]).toEqual(['2026-01-01', '2026-06-01', '2026-01-01', undefined])
    })
  })
})
