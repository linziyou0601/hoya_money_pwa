/** 任何值的判斷：讀進來的資料與算式的值在用之前先確認它的形狀，存之前去掉沒有值的鍵 */

/**
 * 一個值是一筆資料：鍵對值的物件，清單與 null 以外。
 * @param value 任何值
 * @returns 是一筆資料時是 true
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 一個值是有字的字串。
 * @param value 任何值
 * @returns 是有字的字串時是 true，空字串是 false
 */
export function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== ''
}

/**
 * 一個值是有限的數字。
 * @param value 任何值
 * @returns 是有限的數字時是 true，NaN 與無限大是 false
 */
export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * 去掉沒有填寫的鍵：寫成 JSON 再讀回來，值是 undefined 的鍵不見。
 * @param body 內容
 * @returns 一樣的內容，沒有值的鍵不見
 */
export function cleaned<T>(body: T): T {
  return JSON.parse(JSON.stringify(body))
}
