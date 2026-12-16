/** 十進位的四則、加總、次方、開根號與對數：兩邊讀成寫出來的那個十進位的數，算完交出最接近的數字，每一台裝置算出來的每一位都相同 */

import Decimal from 'decimal.js'

/** 有效位數：四則、次方、開根號與對數算到這麼多位，四捨五入 */
const PRECISION = 34

/** 加總的有效位數：高到一路加完都是精確的 */
const EXACT_PRECISION = 2000

/** 算到有效位數的十進位 */
const PreciseDecimal = Decimal.clone({ precision: PRECISION, rounding: Decimal.ROUND_HALF_UP })

/** 加總用的十進位 */
const ExactDecimal = Decimal.clone({ precision: EXACT_PRECISION, rounding: Decimal.ROUND_HALF_UP })

/**
 * 幾個數字都是安全的整數，浮點數直接算出精確的結果。
 * @param xs 數字
 * @returns 每一個都是安全的整數時是 true
 */
function safeIntegers(...xs: number[]): boolean {
  return xs.every(Number.isSafeInteger)
}

/**
 * 幾個數字都是有限的數。
 * @param xs 數字
 * @returns 每一個都有限時是 true
 */
function finiteNumbers(...xs: number[]): boolean {
  return xs.every(Number.isFinite)
}

/**
 * 十進位的數換回最接近的數字。
 * @param d 十進位的數
 * @returns 最接近的數字，算不出來的是 NaN
 */
function nearestNumber(d: Decimal): number {
  return d.isFinite() ? d.toNumber() : NaN
}

/**
 * 相加。
 * @param a 數字
 * @param b 數字
 * @returns 十進位的和
 */
export function plus(a: number, b: number): number {
  const sum = a + b
  return safeIntegers(a, b, sum) || !finiteNumbers(a, b)
    ? sum
    : nearestNumber(new PreciseDecimal(a).plus(b))
}

/**
 * 相減。
 * @param a 被減數
 * @param b 減數
 * @returns 十進位的差
 */
export function minus(a: number, b: number): number {
  return plus(a, -b)
}

/**
 * 相乘。
 * @param a 數字
 * @param b 數字
 * @returns 十進位的積
 */
export function times(a: number, b: number): number {
  const product = a * b
  return safeIntegers(a, b, product) || !finiteNumbers(a, b)
    ? product
    : nearestNumber(new PreciseDecimal(a).times(b))
}

/**
 * 相除。
 * @param a 被除數
 * @param b 除數
 * @returns 十進位的商，除數是 0 時是浮點數相除的結果
 */
export function over(a: number, b: number): number {
  if (b === 0 || !finiteNumbers(a, b)) return a / b
  return safeIntegers(a, b) && a % b === 0 ? a / b : nearestNumber(new PreciseDecimal(a).div(b))
}

/**
 * 加總：在裡面一路加完才交出。
 * @param xs 數字
 * @returns 十進位的合計，有無限大或 NaN 時是浮點數相加的結果
 */
export function sumOf(xs: number[]): number {
  if (!xs.every(Number.isFinite)) return xs.reduce((sum, x) => sum + x, 0)

  // 整數的合計在安全的範圍裡時直接加
  let fast = 0
  for (const x of xs) {
    fast += x
    if (!safeIntegers(x, fast))
      return nearestNumber(xs.reduce((sum, y) => sum.plus(y), new ExactDecimal(0)))
  }
  return fast
}

/**
 * 一路加總：每一個位置是由第一個數字加到那裡的合計，和 sumOf 加前面那幾個數字的結果相同，整串只走一次。
 * @param xs 數字
 * @returns 每一個位置的合計，長度和數字的相同
 */
export function sumsOf(xs: number[]): number[] {
  const sums: number[] = []
  let float = 0
  let finite = true
  let fast = 0
  let exact: Decimal | undefined
  for (const x of xs) {
    // 有無限大或 NaN 之後是浮點數相加的結果
    float += x
    finite &&= Number.isFinite(x)
    if (!finite) {
      sums.push(float)
      continue
    }

    // 整數的合計在安全的範圍裡時直接加，出了範圍之後在十進位裡一路加
    const next = fast + x
    if (!exact && safeIntegers(x, next)) {
      fast = next
      sums.push(fast)
      continue
    }
    exact = (exact ?? new ExactDecimal(fast)).plus(x)
    sums.push(nearestNumber(exact))
  }
  return sums
}

/**
 * 四捨五入到小數位數。
 * @param x 數字
 * @param places 小數位數
 * @returns 落在那個小數位數上的數字，無限大與 NaN 原樣交回
 */
export function rounded(x: number, places: number): number {
  return finiteNumbers(x)
    ? nearestNumber(new PreciseDecimal(x).toDecimalPlaces(places, Decimal.ROUND_HALF_UP))
    : x
}

/**
 * 次方。
 * @param x 底
 * @param y 指數
 * @returns 算到有效位數的次方，算不出來的是 NaN
 */
export function power(x: number, y: number): number {
  return finiteNumbers(x, y) ? nearestNumber(new PreciseDecimal(x).pow(y)) : NaN
}

/**
 * 開根號。
 * @param x 數字
 * @returns 算到有效位數的平方根，算不出來的是 NaN
 */
export function root(x: number): number {
  return finiteNumbers(x) ? nearestNumber(new PreciseDecimal(x).sqrt()) : NaN
}

/**
 * 自然對數。
 * @param x 數字
 * @returns 算到有效位數的對數，算不出來的是 NaN
 */
export function log(x: number): number {
  return finiteNumbers(x) ? nearestNumber(new PreciseDecimal(x).ln()) : NaN
}
