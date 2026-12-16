/** hash.ts 的測試：固定的寫法、SHA-256 和 Node 的相同、內容相同時雜湊相同 */

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'

import { intBetween, randomOf } from '@/__fixtures__/random'

import { hashOf, sha256, stable } from '../hash'

/** 一本最小的帳本 */
const LEDGER: Ledger = {
  entries: [],
  lenses: [],
  level: 2,
  nodes: [{ id: 'bank', name: '活存', up: null, worth: 1 }],
  rules: [],
  sources: [],
  unit: 'TWD',
  units: [{ code: 'TWD', decimals: 0, name: '新台幣' }],
  week: 'MO',
}

describe('hash.ts', () => {
  describe('stable', () => {
    it('鍵的順序不同、內容相同的物件 → 寫出相同的字串', () => {
      expect(stable({ a: 1, b: [2, { c: 3, d: 4 }] })).toBe(
        stable({ b: [2, { d: 4, c: 3 }], a: 1 }),
      )
    })

    it('值是 undefined 的鍵 → 略過', () => {
      expect(stable({ a: 1, b: undefined })).toBe('{"a":1}')
    })

    it('陣列裡的 undefined → 空的一格', () => {
      expect(stable([1, undefined, 2])).toBe('[1,,2]')
    })

    it('undefined 本身 → 沒有', () => {
      expect(stable(undefined)).toBeUndefined()
    })
  })

  describe('sha256', () => {
    it('標準的測試向量 → 和規格的值相同', () => {
      expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
      expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    })

    it('隨機長度的中英文字串 → 和 Node 的 SHA-256 相同', () => {
      const random = randomOf(7)
      for (let run = 0; run < 500; run++) {
        const text = Array.from({ length: intBetween(random, 0, 200) }, () =>
          String.fromCodePoint(
            random() < 0.5 ? intBetween(random, 32, 126) : intBetween(random, 0x4e00, 0x9fff),
          ),
        ).join('')
        expect(sha256(text)).toBe(createHash('sha256').update(text).digest('hex'))
      }
    })
  })

  describe('hashOf', () => {
    it('內容相同的帳本 → 雜湊相同', () => {
      expect(hashOf(LEDGER, {})).toBe(hashOf(structuredClone(LEDGER), {}))
    })

    it('改了一個欄位 → 雜湊不同', () => {
      expect(hashOf({ ...LEDGER, level: 3 }, {})).not.toBe(hashOf(LEDGER, {}))
    })

    it('狀態不同 → 雜湊不同', () => {
      expect(hashOf(LEDGER, { era: ['era@100000'] })).not.toBe(hashOf(LEDGER, {}))
    })

    it('雜湊 → 只有十六進位的字，長度固定', () => {
      expect(hashOf(LEDGER, {})).toMatch(/^[0-9a-f]{16}$/)
    })
  })
})
