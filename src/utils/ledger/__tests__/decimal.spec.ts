/** decimal.ts 的測試：四則和大整數算的相同、整數的次方是連乘、開根號與對數交出最接近的數字、加總是精確的，一路加總的每一個位置和加總相同 */

import Decimal from 'decimal.js'
import { describe, expect, it } from 'vitest'

import { below, type Random, randomOf } from '@/__fixtures__/random'

import { log, minus, over, plus, power, root, rounded, sumOf, sumsOf, times } from '../decimal'

/** 要檢查的四則 */
interface Arithmetic {
  /** 相加 */
  plus: typeof plus
  /** 相減 */
  minus: typeof minus
  /** 相乘 */
  times: typeof times
  /** 相除 */
  over: typeof over
}

/** 亂數的種子 */
const SEED = 20261219

/** 每一條檢查的基本次數 */
const RUNS = 400

/** 對照用的十進位：位數比要檢查的多很多，交出的數字是最接近真值的那一個 */
const PRECISE = Decimal.clone({ precision: 80 })

/**
 * 整數除以 10 的幾次方寫成的數字。
 * @param k 整數
 * @param d 小數位數
 * @returns 最接近那個十進位的數的數字
 */
function decimalOf(k: bigint | number, d: number): number {
  return Number(`${k}e-${d}`)
}

/**
 * 正負都有的整數：三成是負的。
 * @param random 亂數的來源
 * @param n 絕對值的上限，不含
 * @returns 整數
 */
function signedBelow(random: Random, n: number): number {
  return (random() < 0.3 ? -1 : 1) * below(random, n)
}

/**
 * 加、減、乘和大整數算出來的相同，乘出來在 15 位以內時再除回去是原來的數。
 * @param impl 要檢查的四則
 * @returns 第一個反例，每一組都成立時是沒有
 */
function arithmeticCounterexample(impl: Arithmetic): string | undefined {
  const random = randomOf(SEED)
  for (let run = 0; run < RUNS * 50; run++) {
    const da = below(random, 7)
    const db = below(random, 7)
    const ka = signedBelow(random, 1e8)
    const kb = signedBelow(random, 1e8)
    const a = decimalOf(ka, da)
    const b = decimalOf(kb, db)
    const d = Math.max(da, db)
    const sa = BigInt(ka) * 10n ** BigInt(d - da)
    const sb = BigInt(kb) * 10n ** BigInt(d - db)
    const product = BigInt(ka) * BigInt(kb)
    if (impl.plus(a, b) !== decimalOf(sa + sb, d)) return `${a} + ${b} = ${impl.plus(a, b)}`
    if (impl.minus(a, b) !== decimalOf(sa - sb, d)) return `${a} - ${b} = ${impl.minus(a, b)}`
    if (impl.times(a, b) !== decimalOf(product, da + db)) return `${a} × ${b} = ${impl.times(a, b)}`
    const fits = String(product).replace('-', '').length <= 15
    if (kb !== 0 && fits && impl.over(impl.times(a, b), b) !== a) return `${a} × ${b} ÷ ${b}`
  }
  return undefined
}

/**
 * 整數的次方和大整數連乘出來的相同。
 * @param impl 要檢查的次方
 * @returns 第一個反例，每一組都成立時是沒有
 */
function powerCounterexample(impl: typeof power): string | undefined {
  const random = randomOf(SEED)
  for (let run = 0; run < RUNS * 5; run++) {
    const d = below(random, 4)
    const k = signedBelow(random, 1e4)
    const n = below(random, 6)
    const x = decimalOf(k, d)
    const want = decimalOf(BigInt(k) ** BigInt(n), d * n)
    if (impl(x, n) !== want) return `${x} 的 ${n} 次方交出 ${impl(x, n)}，應該是 ${want}`
  }
  return undefined
}

/**
 * 開根號交出最接近平方根的數字。
 * @param impl 要檢查的開根號
 * @returns 第一個反例，每一組都成立時是沒有
 */
function rootCounterexample(impl: typeof root): string | undefined {
  const random = randomOf(SEED)
  for (let run = 0; run < RUNS * 5; run++) {
    const x = decimalOf(1 + below(random, 1e9), below(random, 9))
    const want = new PRECISE(x).sqrt().toNumber()
    if (impl(x) !== want) return `根號 ${x} 交出 ${impl(x)}，應該是 ${want}`
  }
  return undefined
}

/**
 * 自然對數交出最接近對數的數字，和浮點數算的差在最後幾位。
 * @param impl 要檢查的對數
 * @returns 第一個反例，每一組都成立時是沒有
 */
function logCounterexample(impl: typeof log): string | undefined {
  const random = randomOf(SEED)
  for (let run = 0; run < RUNS * 2; run++) {
    const x = decimalOf(1 + below(random, 1e9), below(random, 12))
    const want = new PRECISE(x).ln().toNumber()
    if (impl(x) !== want) return `ln ${x} 交出 ${impl(x)}，應該是 ${want}`
    if (Math.abs(impl(x) - Math.log(x)) > 1e-12 * Math.max(1, Math.abs(Math.log(x))))
      return `ln ${x} 和浮點數算的差太多`
  }
  return undefined
}

describe('decimal.ts', () => {
  describe('plus', () => {
    it('浮點數相加有誤差的數字 → 和是十進位的結果', () => {
      expect(plus(0.1, 0.2)).toBe(0.3)
      expect(plus(1.1, 2.2)).toBe(3.3)
    })

    it('無限大或 NaN → 照浮點數的規則', () => {
      expect(plus(Infinity, 1)).toBe(Infinity)
      expect(plus(Number.NaN, 1)).toBeNaN()
    })

    it('隨機的十進位數 → 加、減、乘和大整數算的相同，乘了再除回到原來的數', () => {
      expect(arithmeticCounterexample({ minus, over, plus, times })).toBeUndefined()
    })

    it('用浮點數相加 → 找得到反例', () => {
      expect(arithmeticCounterexample({ minus, over, plus: (a, b) => a + b, times })).toBeDefined()
    })
  })

  describe('minus', () => {
    it('浮點數相減有誤差的數字 → 差是十進位的結果', () => {
      expect(minus(0.3, 0.1)).toBe(0.2)
    })

    it('用浮點數相減 → 找得到反例', () => {
      expect(arithmeticCounterexample({ minus: (a, b) => a - b, over, plus, times })).toBeDefined()
    })
  })

  describe('times', () => {
    it('浮點數相乘有誤差的數字 → 積是十進位的結果', () => {
      expect(times(0.1, 3)).toBe(0.3)
      expect(times(1.1, 1.1)).toBe(1.21)
    })

    it('用浮點數相乘 → 找得到反例', () => {
      expect(arithmeticCounterexample({ minus, over, plus, times: (a, b) => a * b })).toBeDefined()
    })
  })

  describe('over', () => {
    it('浮點數相除有誤差的數字 → 商是十進位的結果', () => {
      expect(over(0.3, 0.1)).toBe(3)
      expect(over(6, 3)).toBe(2)
      expect(over(1, 3)).toBe(1 / 3)
    })

    it('除數是 0 → 照浮點數的規則', () => {
      expect(over(1, 0)).toBe(Infinity)
      expect(over(0, 0)).toBeNaN()
    })

    it('用浮點數相除 → 找得到反例', () => {
      expect(arithmeticCounterexample({ minus, over: (a, b) => a / b, plus, times })).toBeDefined()
    })
  })

  describe('sumOf', () => {
    it('花 0.1、花 0.2、退回 0.3 → 合計是 0', () => {
      expect(sumOf([-0.1, -0.2, 0.3])).toBe(0)
    })

    it('隨機的分 → 合計和以分相加的相同', () => {
      const random = randomOf(SEED)
      for (let run = 0; run < RUNS / 4; run++) {
        const cents = Array.from({ length: 30 + below(random, 60) }, () => signedBelow(random, 1e6))
        const want = decimalOf(
          cents.reduce((sum, c) => sum + BigInt(c), 0n),
          2,
        )
        expect(sumOf(cents.map((c) => decimalOf(c, 2)))).toBe(want)
      }
    })

    it('整數 → 直接相加', () => {
      expect(sumOf([1, 2, 3])).toBe(6)
      expect(sumOf([])).toBe(0)
    })

    it('有無限大 → 照浮點數相加', () => {
      expect(sumOf([1, Infinity])).toBe(Infinity)
    })
  })

  describe('sumsOf', () => {
    it('隨機的整數、分與很大的數混著 → 每一個位置和 sumOf 加前面那幾個的相同', () => {
      const random = randomOf(SEED)
      for (let run = 0; run < RUNS / 4; run++) {
        const xs = Array.from({ length: 1 + below(random, 60) }, () => {
          const kind = below(random, 4)
          return kind === 0
            ? signedBelow(random, 1e6)
            : kind === 1
              ? Number.MAX_SAFE_INTEGER - below(random, 3)
              : decimalOf(signedBelow(random, 1e6), 2)
        })
        expect(sumsOf(xs)).toEqual(xs.map((_, i) => sumOf(xs.slice(0, i + 1))))
      }
    })

    it('中間有無限大 → 那一個位置之後照浮點數相加；沒有數字 → 空的', () => {
      const xs = [0.1, 0.2, Infinity, 1, -Infinity]
      expect([sumsOf(xs), sumsOf([])]).toEqual([xs.map((_, i) => sumOf(xs.slice(0, i + 1))), []])
    })
  })

  describe('rounded', () => {
    it('剛好在一半 → 讀成寫出來的十進位數，往遠離 0 的方向進位', () => {
      expect(rounded(1.005, 2)).toBe(1.01)
      expect(rounded(2.345, 2)).toBe(2.35)
      expect(rounded(-2.5, 0)).toBe(-3)
    })

    it('無限大 → 原樣交回', () => {
      expect(rounded(Infinity, 2)).toBe(Infinity)
    })
  })

  describe('power', () => {
    it('1.1 的平方與 2 的負二次方 → 十進位的結果', () => {
      expect(power(1.1, 2)).toBe(1.21)
      expect(power(2, -2)).toBe(0.25)
    })

    it('隨機的底與整數的指數 → 和大整數連乘的相同', () => {
      expect(powerCounterexample(power)).toBeUndefined()
    })

    it('用浮點數算次方 → 找得到反例', () => {
      expect(powerCounterexample((x, y) => x ** y)).toBeDefined()
    })

    it('無限大 → NaN', () => {
      expect(power(Infinity, 2)).toBeNaN()
    })
  })

  describe('root', () => {
    it('完全平方與根號 2 → 已知的值', () => {
      expect(root(4)).toBe(2)
      expect(root(0.25)).toBe(0.5)
      expect(root(1.21)).toBe(1.1)
      expect(root(2)).toBe(Math.SQRT2)
    })

    it('隨機的數 → 最接近平方根的數字', () => {
      expect(rootCounterexample(root)).toBeUndefined()
    })

    it('平方根少算幾位 → 找得到反例', () => {
      expect(
        rootCounterexample((x) => new Decimal(x).sqrt().toSignificantDigits(12).toNumber()),
      ).toBeDefined()
    })

    it('負數 → NaN', () => {
      expect(root(-1)).toBeNaN()
    })
  })

  describe('log', () => {
    it('ln 2 與 ln 10 → 已知的值', () => {
      expect(log(2)).toBe(Math.LN2)
      expect(log(10)).toBe(Math.LN10)
    })

    it('隨機的數 → 最接近對數的數字', () => {
      expect(logCounterexample(log)).toBeUndefined()
    })

    it('對數少算幾位 → 找得到反例', () => {
      expect(
        logCounterexample((x) => new Decimal(x).ln().toSignificantDigits(12).toNumber()),
      ).toBeDefined()
    })

    it('0 與負數 → NaN', () => {
      expect(log(0)).toBeNaN()
      expect(log(-1)).toBeNaN()
    })
  })
})
