/** line.ts 的測試：分攤的每一期與差額、合併的合計，例子的手算與隨機的明細 */

import { describe, expect, it } from 'vitest'

import type { Ledger, Line } from '@/types/ledger'

import examples from '@/__fixtures__/examples.json'
import { intBetween, randomOf } from '@/__fixtures__/random'
import { randomAt, randomLedger, randomLine, randomMinor } from '@/__fixtures__/randomLedger'
import { MINOR_LIMIT } from '@/constants/ledger'

import { merge, spread } from '../line'
import { majorOf, minorOf } from '../minor'

/** 隨機的明細跑幾組 */
const RUNS = 20_000

/** 例子的單位的小數位數 */
const UNITS = new Map(examples.examples.units.map((u) => [u.code, u.decimals]))

/**
 * 例子的單位的小數位數。
 * @param code 單位的代號
 * @returns 小數位數，例子以外的單位是沒有
 */
function decimalsOf(code: string): number | undefined {
  return UNITS.get(code)
}

/**
 * 活存付給居住的明細。
 * @param amount 數字
 * @param extra 其餘的欄位
 * @returns 明細
 */
function baseLine(amount: number, extra: Partial<Line> = {}): Line {
  return { amount, from: 'bank', to: 'housing', unit: 'TWD', ...extra }
}

/**
 * 帳本的單位的小數位數。
 * @param ledger 帳本
 * @returns 單位的代號 → 小數位數，帳本裡沒有的單位是沒有
 */
function decimalsIn(ledger: Ledger): (code: string) => number | undefined {
  return (code) => ledger.units.find((u) => u.code === code)?.decimals
}

/**
 * 明細的數字加上負號。
 * @param line 明細
 * @returns 負的明細
 */
function negated(line: Line): Line {
  return {
    ...line,
    amount: -line.amount,
    ...(line.toAmount === undefined ? {} : { toAmount: -line.toAmount }),
  }
}

/**
 * 由一個月起連續幾個月的 1 號。
 * @param first 第一個月，寫成 YYYY-MM
 * @param n 幾個月
 * @returns 每一個月的 1 號
 */
function monthsFrom(first: string, n: number): string[] {
  const [y = 0, m = 1] = first.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const k = y * 12 + m - 1 + i
    return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}-01`
  })
}

/**
 * 分攤：合計不變，前面每一期相同，差額在最後一期而且不到期數那麼多個最小單位，負的明細分出來是正的每一期加上負號，其餘欄位不變，歸帳的日期是連續幾個月的 1 號，數字多一位小數時是沒有。
 * @param impl 要檢查的分攤
 * @returns 第一個反例，每一組都成立時是沒有
 */
function spreadCounterexample(impl: typeof spread): string | undefined {
  for (let seed = 1; seed <= RUNS; seed++) {
    const random = randomOf(seed)
    const ledger = randomLedger(random)
    const dec = decimalsIn(ledger)
    const line = randomLine(random, ledger)
    const n = intBetween(random, 1, 120)
    const first = randomAt(random).slice(0, 10).slice(0, 7)
    const parts = impl(line, first, n, dec)
    const where = `${JSON.stringify(line)} 分 ${n} 期`
    if (!parts || parts.length !== n) return `${where}：交出 ${parts?.length ?? '沒有'}`

    // 兩邊的數字各自看
    for (const side of ['out', 'in'] as const) {
      const whole = side === 'out' ? line.amount : line.toAmount
      const each = parts.map((p) => (side === 'out' ? p.amount : p.toAmount))
      if (whole === undefined) {
        if (each.some((x) => x !== undefined)) return `${where}：多出流入的數字`
        continue
      }
      const d = dec(side === 'out' ? line.unit : (line.toUnit ?? line.unit)) ?? 0
      const ks = each.map((x) => (x === undefined ? undefined : minorOf(x, d)))
      const k = minorOf(whole, d) ?? 0
      const head = ks[0] ?? 0
      const tail = ks.at(-1) ?? 0
      if (ks.includes(undefined)) return `${where}：有一期不在最小單位上`
      if (ks.reduce((sum: bigint, x) => sum + BigInt(x ?? 0), 0n) !== BigInt(k))
        return `${where}：合計不同`
      if (ks.slice(0, -1).some((x) => x !== head)) return `${where}：前面幾期不相同`
      const signs = Math.sign(tail) * Math.sign(k) < 0 || Math.sign(head) * Math.sign(k) < 0
      if (n > 1 && (Math.abs(tail - head) >= n || signs || Math.abs(head) > Math.abs(tail)))
        return `${where}：每一期 ${head}、最後一期 ${tail}`
    }

    // 負的明細分出來是正的每一期加上負號
    const back = impl(negated(line), first, n, dec)
    const mirrored = (b: Line, i: number): boolean =>
      -b.amount === parts[i]?.amount &&
      (b.toAmount === undefined ? -0 : -b.toAmount) === (parts[i]?.toAmount ?? 0)
    if (back?.length !== n || !back.every(mirrored)) return `${where}：負的明細不對稱`

    // 其餘欄位不變、歸帳的日期是連續幾個月的 1 號
    const same = (p: Line): boolean =>
      p.from === line.from &&
      p.to === line.to &&
      p.unit === line.unit &&
      p.toUnit === line.toUnit &&
      String(p.tags) === String(line.tags)
    if (!parts.every(same)) return `${where}：其餘欄位變了`
    if (JSON.stringify(parts.map((p) => p.on)) !== JSON.stringify(monthsFrom(first, n)))
      return `${where}：歸帳的日期不對`

    // 多一位小數的數字不在最小單位上
    const d = dec(line.unit) ?? 0
    const fine = (Math.trunc((minorOf(line.amount, d) ?? 0) / 100) * 10 + 5) / 10 ** (d + 1)
    if (d < 15 && impl({ ...line, amount: fine }, first, n, dec) !== undefined)
      return `${where}：數字多一位小數時交出了明細`
  }
  return undefined
}

/**
 * 合併：合計不變、和順序無關，分兩次合併和一次合併相同，合併分攤的明細回到原來的數字，兩端、單位、標籤有一個不同或合計超過上限時是沒有。
 * @param impl 要檢查的合併
 * @returns 第一個反例，每一組都成立時是沒有
 */
function mergeLinesCounterexample(impl: typeof merge): string | undefined {
  for (let seed = 1; seed <= RUNS; seed++) {
    const random = randomOf(seed)
    const ledger = randomLedger(random)
    const dec = decimalsIn(ledger)
    const base = randomLine(random, ledger)
    const m = intBetween(random, 1, 12)
    const cap = Math.floor(MINOR_LIMIT / 12)
    const lines = Array.from({ length: m }, (): Line => {
      const amount = majorOf(randomMinor(random, cap), dec(base.unit) ?? 0)
      const into = base.toUnit
        ? { toAmount: majorOf(randomMinor(random, cap), dec(base.toUnit) ?? 0) }
        : {}
      return {
        ...base,
        amount,
        ...into,
        on: random() < 0.5 ? randomAt(random).slice(0, 10) : undefined,
      }
    })
    const one = impl(lines, dec)
    const where = `${m} 筆 ${JSON.stringify(lines.map((l) => l.amount))}`
    if (!one) return `${where}：交出沒有`

    // 兩邊的合計各自不變
    for (const side of ['out', 'in'] as const) {
      const unit = side === 'out' ? base.unit : base.toUnit
      if (unit === undefined) continue
      const d = dec(unit) ?? 0
      const want = lines.reduce(
        (sum, l) => sum + BigInt(minorOf(side === 'out' ? l.amount : (l.toAmount ?? 0), d) ?? 0),
        0n,
      )
      const got = minorOf(side === 'out' ? one.amount : (one.toAmount ?? NaN), d)
      if (got === undefined || BigInt(got) !== want) return `${where}：合計應該是 ${want}`
    }

    // 和順序無關，分兩次合併和一次合併相同，歸帳的日期是第一筆的
    const nums = (x: Line | undefined): string => JSON.stringify([x?.amount, x?.toAmount])
    const shuffled = [...lines].sort(() => random() - 0.5)
    const cut = intBetween(random, 1, m)
    const part = impl(lines.slice(0, cut), dec)
    if (nums(impl(shuffled, dec)) !== nums(one)) return `${where}：換了順序之後不同`
    if (!part || nums(impl([part, ...lines.slice(cut)], dec)) !== nums(one))
      return `${where}：先合併前 ${cut} 筆再合併其餘的，和一次合併不同`
    if (one.on !== lines[0]?.on) return `${where}：歸帳的日期不是第一筆的`

    // 合併分攤的明細回到原來的數字
    const n = intBetween(random, 1, 60)
    const again = impl(spread(base, '2026-01', n, dec) ?? [], dec)
    if (nums(again) !== nums(base))
      return `${JSON.stringify(base)} 分攤 ${n} 期再合併：${nums(again)}`

    // 兩端、單位、標籤有一個不同時是沒有
    const head = lines[0] ?? base
    const changes: Array<Partial<Line>> = [
      { from: `${head.from}x` },
      { to: `${head.to}x` },
      { unit: `${head.unit}x` },
      { tags: [...(head.tags ?? []), '丁'] },
    ]
    const other = { ...head, ...changes[intBetween(random, 0, 3)] }
    if (impl([head, other], dec) !== undefined) return `${JSON.stringify(other)} 合併交出了明細`
  }

  // 合計超過上限
  const big: Line = { amount: MINOR_LIMIT, from: 'a', to: 'b', unit: 'U' }
  return impl([big, big], () => 0) === undefined ? undefined : '兩筆上限那麼大的數字合併交出了明細'
}

describe('line.ts', () => {
  describe('spread', () => {
    for (const s of examples.examples.splits)
      it(`${s.total} ${s.unit} 的明細由 ${s.first} 起分 ${s.n} 期 → 每一期、合計與歸帳的日期和例子畫的相同`, () => {
        const both = s.toTotal !== undefined
        const line = baseLine(s.total, {
          tags: ['旅行'],
          unit: s.unit,
          ...(both ? { toAmount: s.toTotal, toUnit: s.toUnit } : {}),
        })
        const lines =
          spread(line, s.first, s.n, (u) => (u === s.toUnit ? s.toDecimals : s.decimals)) ?? []
        expect(lines.map((l) => l.amount)).toEqual(s.amounts)
        expect(
          majorOf(
            lines.reduce((sum, l) => sum + (minorOf(l.amount, s.decimals) ?? NaN), 0),
            s.decimals,
          ),
        ).toBe(s.total)
        expect(lines.map((l) => l.toAmount)).toEqual(s.toAmounts ?? lines.map(() => undefined))
        expect(lines.map((l) => l.on)).toEqual(s.on)
        expect(
          lines.every(
            (l) =>
              l.from === 'bank' && l.to === 'housing' && l.unit === s.unit && l.toUnit === s.toUnit,
          ),
        ).toBe(true)
        expect(lines.every((l) => JSON.stringify(l.tags) === '["旅行"]')).toBe(true)
      })

    it('一次付清一季的例子 → 和分攤 1000 由 2026-10 起分三期交出的相同', () => {
      const quarter = examples.examples.cases.find(
        (c) => c.entry.lines.length === 3 && c.entry.lines.every((l) => 'on' in l),
      )
      expect(quarter?.entry.lines).toEqual(spread(baseLine(1000), '2026-10', 3, () => 0))
    })

    it('十二期合併之後改分六期 → 和直接分六期相同', () => {
      const twelve = spread(baseLine(12000), '2026-10', 12, () => 0) ?? []
      const merged = merge(twelve, decimalsOf)
      expect(merged && spread(merged, '2026-10', 6, () => 0)).toEqual(
        spread(baseLine(12000), '2026-10', 6, () => 0),
      )
    })

    it('單位沒有小數位數或期數不合格 → 沒有', () => {
      expect(spread(baseLine(100), '2026-10', 3, () => undefined)).toBeUndefined()
      expect(spread(baseLine(100), '2026-10', 0, () => 0)).toBeUndefined()
    })

    it('隨機的明細與期數 → 合計不變，差額在最後一期，其餘欄位不變', () => {
      expect(spreadCounterexample(spread)).toBeUndefined()
    })

    it('用浮點數除、往下捨去 → 找得到反例', () => {
      const floating: typeof spread = (line, first, n, dec) => {
        const cut = (x: number, d: number): number[] => {
          const f = 10 ** d
          const each = Math.floor((x * f) / n) / f
          return Array.from({ length: n }, (_, i) =>
            i === n - 1 ? Math.round((x - each * (n - 1)) * f) / f : each,
          )
        }
        const a = cut(line.amount, dec(line.unit) ?? 0)
        const b =
          line.toAmount === undefined
            ? undefined
            : cut(line.toAmount, dec(line.toUnit ?? line.unit) ?? 0)
        return monthsFrom(first, n).map((on, i) => ({
          ...line,
          amount: a[i] ?? 0,
          ...(b ? { toAmount: b[i] ?? 0 } : {}),
          on,
        }))
      }
      expect(spreadCounterexample(floating)).toBeDefined()
    })

    it('差額放在第一期 → 找得到反例', () => {
      const swapped: typeof spread = (line, first, n, dec) => {
        const r = spread(line, first, n, dec)
        const head = r?.[0]
        const tail = r?.at(-1)
        if (!r || !head || !tail || n < 2) return r
        return r.map((p, i) =>
          i === 0
            ? {
                ...p,
                amount: tail.amount,
                ...(p.toAmount === undefined ? {} : { toAmount: tail.toAmount }),
              }
            : i === n - 1
              ? {
                  ...p,
                  amount: head.amount,
                  ...(p.toAmount === undefined ? {} : { toAmount: head.toAmount }),
                }
              : p,
        )
      }
      expect(spreadCounterexample(swapped)).toBeDefined()
    })
  })

  describe('merge', () => {
    for (const m of examples.examples.merges)
      it(`${m.say} → 和例子畫的相同`, () => {
        expect(merge(m.lines, decimalsOf)).toEqual(m.drawn ?? undefined)
      })

    it('標籤不同 → 沒有', () => {
      expect(merge([baseLine(100, { tags: ['旅行'] }), baseLine(100)], decimalsOf)).toBeUndefined()
    })

    it('分攤、合併再分攤同樣的期數 → 和原來的幾筆相同', () => {
      const twelve = spread(baseLine(12000), '2026-10', 12, () => 0) ?? []
      const odd = spread(baseLine(100, { unit: 'USD' }), '2026-12', 3, () => 2) ?? []
      const twelveMerged = merge(twelve, decimalsOf)
      const oddMerged = merge(odd, decimalsOf)
      expect(twelveMerged && spread(twelveMerged, '2026-10', 12, () => 0)).toEqual(twelve)
      expect(oddMerged && spread(oddMerged, '2026-12', 3, () => 2)).toEqual(odd)
    })

    it('兩邊都有數字的明細分攤之後合併 → 兩邊的數字都回到原來的', () => {
      const fx: Line = {
        amount: 1000,
        from: 'usd',
        to: 'broker',
        toAmount: 10,
        toUnit: 'ACME',
        unit: 'USD',
      }
      const dec = (u: string): number => (u === 'USD' ? 2 : 0)
      const back = merge(spread(fx, '2026-10', 3, dec) ?? [], dec)
      expect([back?.amount, back?.toAmount]).toEqual([1000, 10])
    })

    it('33.33、33.33、33.34 → 合計是 100', () => {
      expect(
        merge(spread(baseLine(100, { unit: 'USD' }), '2026-12', 3, () => 2) ?? [], decimalsOf)
          ?.amount,
      ).toBe(100)
    })

    it('沒有明細 → 沒有', () => {
      expect(merge([], decimalsOf)).toBeUndefined()
    })

    it('隨機的幾筆明細 → 合計不變，和順序無關，有一處不同時是沒有', () => {
      expect(mergeLinesCounterexample(merge)).toBeUndefined()
    })

    it('浮點數相加、四捨五入到 8 位 → 找得到反例', () => {
      const floating: typeof merge = (lines) => {
        const r = merge(
          lines.map((l) => ({
            ...l,
            amount: 0,
            ...(l.toAmount === undefined ? {} : { toAmount: 0 }),
          })),
          () => 0,
        )
        const sum = (xs: number[]): number => Math.round(xs.reduce((a, x) => a + x, 0) * 1e8) / 1e8
        return (
          r && {
            ...r,
            amount: sum(lines.map((l) => l.amount)),
            ...(r.toAmount === undefined
              ? {}
              : { toAmount: sum(lines.map((l) => l.toAmount ?? 0)) }),
          }
        )
      }
      expect(mergeLinesCounterexample(floating)).toBeDefined()
    })

    it('不看標籤 → 找得到反例', () => {
      const untagged: typeof merge = (lines, dec) =>
        merge(
          lines.map((l) => ({ ...l, tags: undefined })),
          dec,
        )
      expect(mergeLinesCounterexample(untagged)).toBeDefined()
    })
  })
})
