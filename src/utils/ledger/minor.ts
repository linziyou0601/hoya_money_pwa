/** 最小單位：一個單位的數字是最小單位的整數除以 10 的小數位數次方，同一個單位的數字以整數相加 */

import { MAX_DECIMALS, MINOR_LIMIT } from '@/constants/ledger'

/**
 * 一個數字是幾個最小單位。
 * @param x 數字
 * @param decimals 小數位數，0 到 MAX_DECIMALS 的整數
 * @returns 最小單位的整數，數字的小數位數超過、整數超過上限、小數位數不合格時是沒有
 */
export function minorOf(x: number, decimals: number): number | undefined {
  if (!(Number.isInteger(decimals) && decimals >= 0 && decimals <= MAX_DECIMALS)) return undefined
  const scale = 10 ** decimals
  const minor = Math.round(x * scale)
  return Math.abs(minor) <= MINOR_LIMIT && minor / scale === x ? minor : undefined
}

/**
 * 幾個最小單位是多少。
 * @param minor 最小單位的整數
 * @param decimals 小數位數
 * @returns 數字
 */
export function majorOf(minor: number, decimals: number): number {
  return minor / 10 ** decimals
}

/**
 * 加總：以最小單位的整數相加。
 * @param xs 數字
 * @param decimals 小數位數
 * @returns 合計，有一個數字不在最小單位上，或合計超過上限時是沒有
 */
export function total(xs: number[], decimals: number): number | undefined {
  let sum = 0
  for (const x of xs) {
    const minor = minorOf(x, decimals)
    if (minor === undefined) return undefined
    sum += minor
    if (Math.abs(sum) > MINOR_LIMIT) return undefined
  }
  return majorOf(sum, decimals)
}

/**
 * 平分：前面每一份相同、往 0 的方向捨去，差額在最後一份。
 * @param x 數字
 * @param n 幾份，1 以上的整數
 * @param decimals 小數位數
 * @returns 每一份，數字不在最小單位上或份數不合格時是沒有
 */
export function shares(x: number, n: number, decimals: number): number[] | undefined {
  const minor = minorOf(x, decimals)
  if (minor === undefined || !(Number.isInteger(n) && n >= 1)) return undefined
  const each = (minor - (minor % n)) / n
  return Array.from({ length: n }, (_, i) =>
    majorOf(i === n - 1 ? minor - each * (n - 1) : each, decimals),
  )
}
