/** posting.ts 的測試：例子的每一筆明細的兩端、守恆與日期的規定、代換外幣的情境、隨機的帳本 */

import { describe, expect, it } from 'vitest'

import type { LineFact } from '@/types/fact'
import type { Entry, Ledger, LedgerNode, Line } from '@/types/ledger'

import examples from '@/__fixtures__/examples.json'
import { pick, type Random, randomOf } from '@/__fixtures__/random'
import { randomEntry, randomLedger } from '@/__fixtures__/randomLedger'

import { bookOf } from '../book'
import { dayOf } from '../date'
import { minorOf } from '../minor'
import { endsOf, linesFacts } from '../posting'

/** 過帳整本帳本的做法：帳本與時區 → 每一端 */
type Ends = (ledger: Ledger, tz: string) => LineFact[]

/** 交易的例子 */
const EX = examples.examples

/** 例子的每一筆交易 */
const ENTRIES: Entry[] = EX.cases.map((c) => c.entry)

/** 執行環境的每一個時區 */
const ZONES = Intl.supportedValuesOf('timeZone')

/** 隨機的帳本跑幾本 */
const BOOKS = 1500

/**
 * 只有例子的帳本。
 * @param entries 交易
 * @returns 帳本，設定是歸帳的單位新台幣、一週由週一開始、類別預設取的層是 2
 */
function exampleLedgerOf(entries: Entry[]): Ledger {
  return {
    entries,
    lenses: [],
    level: 2,
    nodes: EX.nodes,
    rules: [],
    sources: [],
    unit: 'TWD',
    units: EX.units,
    week: 'MO',
  }
}

/**
 * 一端的科目、數字、單位與日。
 * @param fact 一端
 * @returns 科目、數字、單位與日排成一列，沒有一端時每一個都是沒有
 */
function factRowOf(fact: LineFact | undefined): Array<number | string | undefined> {
  return [fact?.node, fact?.amount, fact?.unit, fact?.day]
}

/**
 * 真的過帳。
 * @param ledger 帳本
 * @param tz 時區
 * @returns 每一端
 */
function realEnds(ledger: Ledger, tz: string): LineFact[] {
  return linesFacts(bookOf(ledger, tz))
}

/**
 * 隨機的帳本、時區與交易。
 * @param seed 種子
 * @param size 幾筆交易
 * @returns 帳本、時區與接著用的亂數
 */
function randomBook(seed: number, size: number): { ledger: Ledger; tz: string; random: Random } {
  const random = randomOf(seed)
  const ledger = randomLedger(random)
  const tz = pick(random, ZONES)
  const entries = Array.from({ length: size }, (_, i) => randomEntry(random, ledger, `e${i}`))
  return { ledger: { ...ledger, entries }, random, tz }
}

/**
 * 守恆：一筆明細恰好兩端，單位相同時相加是 0，單位不同時各是自己的數字，另一端的欄位是對面那一端的，每一個單位的合計等於兌換的淨額。
 * @param impl 要檢查的過帳
 * @returns 第一個反例，每一本帳都成立時是沒有
 */
function balanceCounterexample(impl: Ends): string | undefined {
  for (let seed = 1; seed <= BOOKS; seed++) {
    const { ledger, tz } = randomBook(seed, 8)
    const dec = (code: string): number => ledger.units.find((u) => u.code === code)?.decimals ?? 0
    const ends = impl(ledger, tz)
    const all = ledger.entries.flatMap((e) => e.lines)
    if (ends.length !== all.length * 2) return `${all.length} 筆明細交出 ${ends.length} 個一端`

    // 每一筆明細的兩端
    const sum = new Map<string, bigint>()
    const want = new Map<string, bigint>()
    const add = (m: Map<string, bigint>, unit: string, x: number): void => {
      m.set(unit, (m.get(unit) ?? 0n) + BigInt(minorOf(x, dec(unit)) ?? NaN))
    }
    for (const [i, l] of all.entries()) {
      const to = ends[2 * i]
      const from = ends[2 * i + 1]
      if (!to || !from) return `少了明細 ${JSON.stringify(l)} 的一端`
      const exact =
        to.node === l.to &&
        to.amount === (l.toAmount ?? l.amount) &&
        to.unit === (l.toUnit ?? l.unit) &&
        from.node === l.from &&
        from.amount === -l.amount &&
        from.unit === l.unit
      const mirror =
        to.other === from.node &&
        from.other === to.node &&
        to.otherAmount === -from.amount &&
        from.otherAmount === -to.amount &&
        to.otherUnit === from.unit &&
        from.otherUnit === to.unit
      if (!exact || !mirror) return `明細 ${JSON.stringify(l)} 的兩端不對`
      const zero =
        (minorOf(to.amount, dec(to.unit)) ?? NaN) + (minorOf(from.amount, dec(from.unit)) ?? NaN)
      if (!l.toUnit && zero !== 0) return `單位相同的明細 ${JSON.stringify(l)} 兩端相加不是 0`
      add(sum, to.unit, to.amount)
      add(sum, from.unit, from.amount)
      if (l.toUnit) {
        add(want, l.toUnit, l.toAmount ?? l.amount)
        add(want, l.unit, -l.amount)
      }
    }

    // 每一個單位的合計
    const off = ledger.units.find((u) => (sum.get(u.code) ?? 0n) !== (want.get(u.code) ?? 0n))
    if (off) return `種子 ${seed} 的帳本：${off.code} 全部一端的合計和兌換的淨額不同`
  }
  return undefined
}

/**
 * 日期：持有的那一端是交易的時間在當地的那一天，來去的理由那一端是歸帳的日期，沒有歸帳的日期時是當地的那一天，換一個時區時日以外的欄位不變。
 * @param impl 要檢查的過帳
 * @returns 第一個反例，每一本帳都成立時是沒有
 */
function endDayCounterexample(impl: Ends): string | undefined {
  for (let seed = 1; seed <= BOOKS; seed++) {
    const { ledger, random, tz } = randomBook(seed, 8)
    const other = pick(random, ZONES)
    const held = bookOf(ledger, tz).isHeld
    const here = impl(ledger, tz)
    const there = impl(ledger, other)
    const all = ledger.entries.flatMap((e) => e.lines.map((l): [Entry, Line] => [e, l]))
    const strip = (x: LineFact | undefined): string =>
      JSON.stringify({ ...x, day: '', dayNumber: 0 })
    for (const [i, x] of here.entries()) {
      const [e, l] = all[Math.floor(i / 2)] ?? []
      if (!e || !l) return `${tz}：多出一端`
      const want = !held(x.node) && l.on ? l.on : dayOf(e.at, tz)
      if (x.day !== want)
        return `${tz}：at ${e.at}、on ${l.on ?? '沒有'}，那一端是 ${x.day}，應該是 ${want}`
      if (strip(x) !== strip(there[i])) return `${tz} 換成 ${other}，日以外的欄位變了`
    }
  }
  return undefined
}

describe('posting.ts', () => {
  describe('endsOf', () => {
    const book = bookOf(exampleLedgerOf(ENTRIES), EX.tz)
    const nameOf = (id: string): string => EX.nodes.find((n) => n.id === id)?.name ?? id
    for (const c of EX.cases)
      for (const [i, line] of c.entry.lines.entries())
        it(`${c.use}，${c.entry.note}的第 ${i + 1} 筆明細，${nameOf(line.from)} 到 ${nameOf(line.to)} → 種類與兩端和例子畫的相同`, () => {
          const [to, from] = endsOf(book, c.entry, line)
          const drawn = c.drawn[i]
          expect(to.kind).toBe(drawn?.kind)
          expect(factRowOf(to)).toEqual(drawn?.to)
          expect(factRowOf(from)).toEqual(drawn?.from)
          expect(to.tags).toEqual('tags' in line ? line.tags : [])
        })

    it('單位相同的明細 → 兩端相加是 0', () => {
      const same = ENTRIES.flatMap((e) =>
        e.lines.filter((l) => !l.toUnit || l.toUnit === l.unit).map((l) => endsOf(book, e, l)),
      )
      expect(
        same.filter(([to, from]) => to.amount + from.amount !== 0 || to.unit !== from.unit),
      ).toEqual([])
    })

    it('兌換的明細 → 到那一端是流入的數字與單位，從那一端是流出的數字與單位', () => {
      const pairs = ENTRIES.flatMap((e) =>
        e.lines
          .filter((l) => l.toUnit && l.toUnit !== l.unit)
          .map((l) => [l, ...endsOf(book, e, l)] as const),
      )
      expect(pairs.length).toBeGreaterThan(0)
      for (const [l, to, from] of pairs) {
        expect([to.amount, to.unit]).toEqual([l.toAmount, l.toUnit])
        expect([from.amount, from.unit]).toEqual([-l.amount, l.unit])
      }
    })

    it('每一端的日期 → 持有的那一端是交易的時間在當地的那一天，來去的理由那一端是歸帳的日期，沒有時是當地的那一天', () => {
      for (const e of ENTRIES)
        for (const l of e.lines) {
          const want = (node: string): string =>
            book.isHeld(node) ? book.dayOf(e.at) : (l.on ?? book.dayOf(e.at))
          const [to, from] = endsOf(book, e, l)
          expect([to.day, from.day]).toEqual([want(l.to), want(l.from)])
        }
    })

    it('換一個時區 → 兩端的日期照著換', () => {
      const o = EX.otherZone
      const entry = ENTRIES.find((e) => e.id === o.case)
      const line = entry?.lines[0]
      expect(entry && line).toBeTruthy()
      if (!entry || !line) return
      const [to, from] = endsOf(bookOf(exampleLedgerOf([entry]), o.tz), entry, line)
      expect({ from: factRowOf(from), to: factRowOf(to) }).toEqual(o.drawn)
    })
  })

  describe('linesFacts', () => {
    const facts = realEnds(exampleLedgerOf(ENTRIES), EX.tz)

    it('例子的每一筆明細 → 恰好兩端', () => {
      expect(facts.length).toBe(ENTRIES.flatMap((e) => e.lines).length * 2)
    })

    it('同一本書再過帳一次 → 交出同一份', () => {
      const book = bookOf(exampleLedgerOf(ENTRIES), EX.tz)
      expect(linesFacts(book)).toBe(linesFacts(book))
    })

    it('例子的每一筆交易 → 都有情境', () => {
      expect(EX.cases.filter((c) => !c.set).map((c) => c.entry.id)).toEqual([])
    })

    it('代換外幣的每一套情境走完 → 對方的科目與手上的日圓現鈔都歸零', () => {
      const sets = [...new Set(EX.cases.map((c) => c.set))].filter((k) => k.startsWith('代換外幣'))
      const book = bookOf(exampleLedgerOf(ENTRIES), EX.tz)
      const net = (set: string, node: string): number =>
        EX.cases
          .filter((c) => c.set === set)
          .flatMap((c) => c.entry.lines.flatMap((l) => endsOf(book, c.entry, l)))
          .filter((f) => f.node === node)
          .reduce((sum, f) => sum + f.amount, 0)
      expect(sets.length).toBeGreaterThan(0)
      for (const set of sets) expect([net(set, 'mei'), net(set, 'jpyCash')]).toEqual([0, 0])
    })

    it('例子的明細 → 每一種種類都出現', () => {
      expect([...new Set(facts.map((f) => f.kind))].sort()).toEqual(Object.keys(EX.kinds).sort())
    })

    it('科目只留識別、上層與計入比例 → 種類與兩端不變', () => {
      const bare = EX.nodes.map((n): LedgerNode => ({
        id: n.id,
        name: '',
        up: n.up,
        ...('worth' in n ? { worth: n.worth } : {}),
      }))
      const again = realEnds({ ...exampleLedgerOf(ENTRIES), nodes: bare }, EX.tz)
      expect(again.map((f) => [f.kind, ...factRowOf(f)])).toEqual(
        facts.map((f) => [f.kind, ...factRowOf(f)]),
      )
    })

    it('隨機的帳本 → 一筆明細恰好兩端，單位相同時相加是 0，每一個單位的合計等於兌換的淨額', () => {
      expect(balanceCounterexample(realEnds)).toBeUndefined()
    })

    it('從那一端用流入的數字 → 找得到反例', () => {
      expect(
        balanceCounterexample((l, tz) =>
          realEnds(l, tz).map((x, i) => (i % 2 ? { ...x, amount: x.otherAmount } : x)),
        ),
      ).toBeDefined()
    })

    it('少一端 → 找得到反例', () => {
      expect(balanceCounterexample((l, tz) => realEnds(l, tz).slice(1))).toBeDefined()
    })

    it('隨機的帳本與時區 → 持有的那一端是當地的那一天，來去的理由那一端是歸帳的日期，換時區時日以外的欄位不變', () => {
      expect(endDayCounterexample(realEnds)).toBeUndefined()
    })

    it('持有的那一端也看歸帳的日期 → 找得到反例', () => {
      const always: Ends = (ledger, tz) => {
        const lines = ledger.entries.flatMap((e) => e.lines)
        return realEnds(ledger, tz).map((x, i) => {
          const on = lines[Math.floor(i / 2)]?.on
          return on ? { ...x, day: on } : x
        })
      }
      expect(endDayCounterexample(always)).toBeDefined()
    })

    it('當地的日一律用世界時間 → 找得到反例', () => {
      const utc: Ends = (ledger, tz) => {
        const all = ledger.entries.flatMap((e) => e.lines.map((l): [Entry, Line] => [e, l]))
        const held = bookOf(ledger, tz).isHeld
        return realEnds(ledger, tz).map((x, i) => {
          const [e, l] = all[Math.floor(i / 2)] ?? []
          return { ...x, day: !held(x.node) && l?.on ? l.on : (e?.at.slice(0, 10) ?? '') }
        })
      }
      expect(endDayCounterexample(utc)).toBeDefined()
    })
  })
})
