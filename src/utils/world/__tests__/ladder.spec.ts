/** ladder.ts 的測試：手算的格數、到過的門檻、時代與級距，與格數、時代的性質 */

import { describe, expect, it } from 'vitest'

import { below, randomOf } from '@/__fixtures__/random'
import { CONFIG, LADDER } from '@/constants/world'

import { cellsOf, eraOf, passed, rungs, thresholdAt } from '../ladder'

/** 要檢查的實作：格數與時代 */
interface LadderImpl {
  /** 格數 */
  cellsOf: typeof cellsOf
  /** 時代 */
  eraOf: typeof eraOf
}

/** 真的實作 */
const REAL: LadderImpl = { cellsOf, eraOf }

/**
 * 第幾個門檻，用整數算：起點乘上倍數，再乘上 10 的次方。
 * @param i 第幾個，由 0 起
 * @returns 門檻的值
 */
function threshold(i: number): number {
  const steps = LADDER.steps
  return LADDER.base * (steps[i % steps.length] ?? 1) * 10 ** Math.floor(i / steps.length)
}

/**
 * 一個金額寫成分，對照的做法都用整數算。
 * @param v 金額，到小數兩位
 * @returns 分
 */
function cents(v: number): bigint {
  return BigInt(Math.round(v * 100))
}

/**
 * 格數是一格一格加上去、合計不超過資產的最多格數，進度是這一格走了幾成。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一個金額都成立時是沒有
 */
function cellsCounterexample(impl: LadderImpl): string | undefined {
  const random = randomOf(3)
  for (let k = 0; k < 20_000; k++) {
    // 一半是恰好在某一格的邊上與差一分的，一半是任意的金額
    const lo = threshold(below(random, 20))
    const cost = lo / LADDER.per
    const edge = lo + (1 + below(random, 40)) * cost
    const pickEdge = [edge, edge - 0.01, edge + 0.01][below(random, 3)] ?? edge
    const value =
      k % 2 ? pickEdge : Math.round(random() * 10 ** (2 + below(random, 12)) * 100) / 100

    // 對照的做法：以分一格一格數
    let n = 0n
    let sum = 0n
    let step = 0n
    const v = cents(value)
    for (let i = -1; ; i++) {
      const from = i < 0 ? 0n : cents(threshold(i))
      const to = cents(threshold(i + 1))
      step = (i < 0 ? cents(threshold(0)) : from) / BigInt(LADDER.per)
      while (sum + step <= v && sum + step <= to) {
        sum += step
        n++
      }
      if (v < to) break
    }
    const got = impl.cellsOf(value, LADDER)
    const progress = Number(v - sum) / Number(step)
    if (
      BigInt(got.cells) !== n ||
      !(got.progress >= 0 && got.progress < 1) ||
      Math.abs(got.progress - progress) > 1e-9
    ) {
      return `${value}: ${got.cells}/${n}`
    }
  }
  return undefined
}

/**
 * 時代：升級是淨值到了那一級的起點，退級是淨值比那一級的起點乘上緩衝少，恰好相等時不退。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一串淨值都成立時是沒有
 */
function eraCounterexample(impl: LadderImpl): string | undefined {
  const random = randomOf(5)
  for (let k = 0; k < 4000; k++) {
    const pct = 50 + below(random, 50)
    const series: number[] = []
    for (let m = 0, n = 2 + below(random, 8); m < n; m++) {
      const t = threshold(below(random, 15))
      const base = below(random, 2) ? t : (t * pct) / 100
      series.push(Math.round((base + ([0, 0, -0.01, 0.01][below(random, 4)] ?? 0)) * 100) / 100)
    }

    // 對照的做法：用整數比，到了幾級、守得住幾級
    let previous = 0
    const want = series.map((w) => {
      let up = 0
      while (cents(threshold(up)) <= cents(w)) up++
      let keep = 0
      while (cents(threshold(keep)) * BigInt(pct) <= cents(w) * 100n) keep++
      previous = Math.max(up, Math.min(previous, keep))
      return previous
    })
    const got = impl.eraOf(series, LADDER, pct / 100)
    if (JSON.stringify(got) !== JSON.stringify(want)) return `${pct}% ${JSON.stringify(series)}`
  }
  return undefined
}

describe('ladder.ts', () => {
  describe('thresholdAt', () => {
    it('第幾個門檻 → 起點乘上一輪的倍數，每一輪再乘十', () => {
      expect([0, 1, 2, 3, 4].map((i) => thresholdAt(LADDER, i))).toEqual([
        100000, 200000, 500000, 1000000, 2000000,
      ])
    })
  })

  describe('rungs', () => {
    it('天數與期數 → 不超過它的每一個 1、2、5 乘上 10 的次方', () => {
      expect([rungs(27), rungs(7), rungs(0)]).toEqual([[1, 2, 5, 10, 20], [1, 2, 5], []])
    })
  })

  describe('passed', () => {
    it('淨值在相鄰的門檻之間 → 不超過它的每一個門檻', () => {
      expect(passed(204998.25, LADDER)).toEqual([100000, 200000])
    })
  })

  describe('cellsOf', () => {
    it('手算的資產 → 格數與下一格要多少', () => {
      const got = [50000, 100000, 300000, 1000000, 3000000, 10000000].map((v) => {
        const c = cellsOf(v, LADDER)
        return [v, c.cells, c.cost]
      })
      expect(got).toEqual([
        [50000, 25, 2000],
        [100000, 50, 2000],
        [300000, 125, 4000],
        [1000000, 225, 20000],
        [3000000, 300, 40000],
        [10000000, 400, 200000],
      ])
    })

    it('隨機的金額 → 格數是一格一格加上去的最多格數，進度在 0 到 1 之間', () => {
      expect(cellsCounterexample(REAL)).toBeUndefined()
    })

    it('格數算出來之後加一點點再取整數 → 找得到反例', () => {
      const nudged: typeof cellsOf = (v, ladder) => {
        const r = cellsOf(v, ladder)
        const x = r.cells + r.progress
        const whole = Math.floor(x + 1e-9)
        return { ...r, cells: whole, progress: Math.max(0, x - whole) }
      }
      expect(cellsCounterexample({ ...REAL, cellsOf: nudged })).toBeDefined()
    })
  })

  describe('eraOf', () => {
    it('淨值跌了又漲 → 時代有黏性，跌破起點乘上緩衝才退', () => {
      const series = [190000, 210000, 195000, 205000, 198000, 210000, 150000, 90000, 120000, 210000]
      expect(eraOf(series, LADDER, CONFIG.buffer)).toEqual([1, 2, 2, 2, 2, 2, 1, 1, 1, 2])
    })

    it('隨機的緩衝與淨值 → 升級看起點，退級看起點乘上緩衝，恰好相等時不退', () => {
      expect(eraCounterexample(REAL)).toBeUndefined()
    })

    it('退級比的是淨值除以緩衝 → 找得到反例', () => {
      const divided: typeof eraOf = (series, ladder, buffer) => {
        let previous = 0
        return series.map((w) => {
          previous = Math.max(
            passed(w, ladder).length,
            Math.min(previous, passed(w / buffer, ladder).length),
          )
          return previous
        })
      }
      expect(eraCounterexample({ ...REAL, eraOf: divided })).toBeDefined()
    })
  })
})
