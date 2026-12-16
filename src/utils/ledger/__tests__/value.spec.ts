/** value.ts 的測試：一筆資料、有字的字串與有限的數字的判斷 */

import { describe, expect, it } from 'vitest'

import { cleaned, isFiniteNumber, isRecord, isText } from '../value'

describe('value.ts', () => {
  describe('isRecord', () => {
    it('鍵對值的物件 → true，清單、null 與其他的值 → false', () => {
      expect([{}, { a: 1 }].map(isRecord)).toEqual([true, true])
      expect([[], null, undefined, 'a', 1].map(isRecord)).toEqual([
        false,
        false,
        false,
        false,
        false,
      ])
    })
  })

  describe('isText', () => {
    it('有字的字串 → true，空字串與字串以外的值 → false', () => {
      expect(['a', ' '].map(isText)).toEqual([true, true])
      expect(['', 1, undefined, {}].map(isText)).toEqual([false, false, false, false])
    })
  })

  describe('isFiniteNumber', () => {
    it('有限的數字 → true，NaN、無限大與數字以外的值 → false', () => {
      expect([0, -1.5, 2e9].map(isFiniteNumber)).toEqual([true, true, true])
      expect([NaN, Infinity, '1', undefined].map(isFiniteNumber)).toEqual([
        false,
        false,
        false,
        false,
      ])
    })
  })

  describe('cleaned', () => {
    it('值是 undefined 的鍵 → 不見；其餘的鍵與巢狀的內容 → 照舊，且是一份新的', () => {
      const body = { a: 1, b: undefined, c: { d: undefined, e: [1, 2] } }
      const out = cleaned(body)
      expect([out, out === body]).toEqual([{ a: 1, c: { e: [1, 2] } }, false])
    })
  })
})
