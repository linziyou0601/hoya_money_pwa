/** 測試用的一格的字與數：表上的一格寫成字、是與否與四位小數，測試把結果排成表來比對時用它 */

/**
 * 表上的一格：幾個值以頓號相接，沒有時是 -。
 * @param xs 每一個值
 * @returns 一格的字
 */
export function list(xs: ReadonlyArray<number | string>): string {
  return xs.length ? xs.join('、') : '-'
}

/**
 * 表上的是與否：是寫「是」，否寫 -。
 * @param v 值
 * @returns 一格的字
 */
export function yes(v: unknown): string {
  return v ? '是' : '-'
}

/**
 * 取到小數第四位。
 * @param x 數
 * @returns 四捨五入的數
 */
export function r4(x: number): number {
  return Math.round(x * 1e4) / 1e4
}

/**
 * 取到小數第四位，沒有值寫成 null。
 * @param x 值
 * @returns 四捨五入的數字，沒有值、無限大與 NaN 時是 null
 */
export function r4OrNull(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? r4(x) : null
}
