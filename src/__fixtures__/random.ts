/** 測試用的亂數：固定的種子每一次產生同一串，性質的測試照它產生輸入 */

/** 一個亂數的來源：每呼叫一次交出 0 到 1 之間的下一個數 */
export type Random = () => number

/**
 * 由種子建一個亂數的來源，演算法是 mulberry32。
 * @param seed 種子
 * @returns 亂數的來源
 */
export function randomOf(seed: number): Random {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 0 到 n 之間的整數，不含 n。
 * @param random 亂數的來源
 * @param n 上限
 * @returns 整數
 */
export function below(random: Random, n: number): number {
  return Math.floor(random() * n)
}

/**
 * a 到 b 之間的整數，含兩端。
 * @param random 亂數的來源
 * @param a 下限
 * @param b 上限
 * @returns 整數
 */
export function intBetween(random: Random, a: number, b: number): number {
  return a + Math.floor(random() * (b - a + 1))
}

/**
 * 由清單裡任取一個。
 * @param random 亂數的來源
 * @param list 清單，至少一個
 * @returns 取到的那一個
 * @throws 清單是空的時
 */
export function pick<T>(random: Random, list: readonly T[]): T {
  const item = list[intBetween(random, 0, list.length - 1)]
  if (item === undefined) throw new Error('empty list')
  return item
}

/**
 * 由清單裡任取一個，清單裡可以有沒有填寫的。
 * @param random 亂數的來源
 * @param list 清單
 * @returns 取到的那一個，清單是空的或取到沒有填寫的時是沒有
 */
export function choose<T>(random: Random, list: ReadonlyArray<T | undefined>): T | undefined {
  return list[below(random, list.length)]
}
