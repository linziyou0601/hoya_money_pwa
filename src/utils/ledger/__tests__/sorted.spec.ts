/** sorted.ts 的測試：排好的清單上條件的分界 */

import { describe, expect, it } from 'vitest'

import { partitionPoint } from '../sorted'

describe('sorted.ts', () => {
  describe('partitionPoint', () => {
    it('前面成立、後面不成立 → 第一個不成立的位置', () => {
      const days = [1, 3, 5, 7]
      expect(
        [0, 1, 4, 5, 8].map((n) => partitionPoint(days.length, (i) => (days[i] ?? 0) < n)),
      ).toEqual([0, 0, 2, 2, 4])
    })

    it('清單是空的 → 0，每一個位置都成立 → 長度', () => {
      expect([partitionPoint(0, () => true), partitionPoint(3, () => true)]).toEqual([0, 3])
    })

    it('每一個位置都不成立 → 0', () => {
      expect(partitionPoint(3, () => false)).toBe(0)
    })
  })
})
