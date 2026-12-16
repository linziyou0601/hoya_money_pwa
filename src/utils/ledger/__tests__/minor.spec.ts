/** minor.ts 的測試：最小單位與數字一對一、加總以整數相加、平分的差額在最後一份 */

import { describe, expect, it } from 'vitest'

import { intBetween, randomOf } from '@/__fixtures__/random'
import { randomMinor } from '@/__fixtures__/randomLedger'
import { MAX_DECIMALS, MINOR_LIMIT } from '@/constants/ledger'

import { majorOf, minorOf, shares, total } from '../minor'

/** 要檢查的實作：最小單位與加總 */
interface MinorImpl {
  /** 最小單位 */
  minorOf: typeof minorOf
  /** 加總 */
  total: typeof total
}

/** 隨機的輸入跑幾組 */
const RUNS = 200_000

/**
 * 數字與最小單位的整數一對一、多一位小數的不在格子上、加總和大整數算的相同。
 * @param impl 要檢查的實作
 * @returns 第一個反例，每一組都成立時是沒有
 */
function counterexample(impl: MinorImpl): string | undefined {
  const random = randomOf(11)
  for (let run = 0; run < RUNS; run++) {
    const decimals = intBetween(random, 0, MAX_DECIMALS)
    const minor = randomMinor(random, MINOR_LIMIT)
    if (impl.minorOf(majorOf(minor, decimals), decimals) !== minor) return `${minor} @ ${decimals}`

    // 多一位小數的數字不在格子上
    const fine = (Math.trunc(minor / 100) * 10 + intBetween(random, 1, 9)) / 10 ** (decimals + 1)
    if (decimals < MAX_DECIMALS && impl.minorOf(fine, decimals) !== undefined)
      return `${fine} @ ${decimals}`

    // 加總和大整數算出來的相同
    const minors = Array.from({ length: intBetween(random, 1, 20) }, () =>
      randomMinor(random, Math.floor(MINOR_LIMIT / 20)),
    )
    const want = minors.reduce((sum, x) => sum + BigInt(x), 0n)
    const got = impl.total(
      minors.map((x) => majorOf(x, decimals)),
      decimals,
    )
    const gotMinor = got === undefined ? undefined : minorOf(got, decimals)
    if (gotMinor === undefined || BigInt(gotMinor) !== want)
      return `${minors.join(',')} @ ${decimals}`
  }
  return undefined
}

describe('minor.ts', () => {
  describe('minorOf', () => {
    it('數字在最小單位上 → 交出最小單位的整數', () => {
      expect(minorOf(12.34, 2)).toBe(1234)
      expect(minorOf(100, 0)).toBe(100)
      expect(minorOf(-0.5, 1)).toBe(-5)
    })

    it('小數位數比單位多 → 沒有', () => {
      expect(minorOf(12.345, 2)).toBeUndefined()
    })

    it('整數超過上限 → 沒有', () => {
      expect(minorOf(MINOR_LIMIT + 1, 0)).toBeUndefined()
    })

    it('小數位數是負的、有小數或超過上限 → 沒有', () => {
      expect(minorOf(1, -1)).toBeUndefined()
      expect(minorOf(1, 1.5)).toBeUndefined()
      expect(minorOf(1, MAX_DECIMALS + 1)).toBeUndefined()
    })

    it('隨機的數字與小數位數 → 數字與最小單位的整數一對一，加總和大整數算的相同', () => {
      expect(counterexample({ minorOf, total })).toBeUndefined()
    })

    it('不檢查小數位數、直接四捨五入 → 找得到反例', () => {
      expect(counterexample({ minorOf: (x, d) => Math.round(x * 10 ** d), total })).toBeDefined()
    })
  })

  describe('majorOf', () => {
    it('最小單位的整數 → 除以 10 的小數位數次方', () => {
      expect(majorOf(1234, 2)).toBe(12.34)
      expect(majorOf(-5, 1)).toBe(-0.5)
    })
  })

  describe('total', () => {
    it('浮點數相加有誤差的數字 → 合計是十進位的結果', () => {
      expect(total([0.1, 0.2], 1)).toBe(0.3)
    })

    it('有一個數字不在最小單位上 → 沒有', () => {
      expect(total([0.1, 0.25], 1)).toBeUndefined()
    })

    it('合計超過上限 → 沒有', () => {
      expect(total([MINOR_LIMIT, 1], 0)).toBeUndefined()
    })

    it('用浮點數相加 → 找得到反例', () => {
      const floating: typeof total = (xs) => xs.reduce((sum, x) => sum + x, 0)
      expect(counterexample({ minorOf, total: floating })).toBeDefined()
    })
  })

  describe('shares', () => {
    it('分不完的數字 → 前面每一份相同，差額在最後一份', () => {
      expect(shares(100, 3, 0)).toEqual([33, 33, 34])
      expect(shares(10, 4, 2)).toEqual([2.5, 2.5, 2.5, 2.5])
    })

    it('負的數字 → 往 0 的方向捨去，差額在最後一份', () => {
      expect(shares(-100, 3, 0)).toEqual([-33, -33, -34])
    })

    it('份數小於 1 或有小數、數字不在最小單位上 → 沒有', () => {
      expect(shares(100, 0, 0)).toBeUndefined()
      expect(shares(100, 1.5, 0)).toBeUndefined()
      expect(shares(0.5, 2, 0)).toBeUndefined()
    })
  })
})
