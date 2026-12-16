/** islands.ts 的測試：雜湊、島的半徑、長出格子、離海的步數、分區與台地 */

import { describe, expect, it } from 'vitest'

import type { IslandCell } from '@/types/scene'

import { cellKeyOf } from '@/scene/render/hex'
import { LAYOUT } from '@/scene/settings'

import { grow, hash, radiusOf, sectorsOf, stepsOf, terracesOf } from '../islands'

/**
 * 長一座島，交出格子與查格子的函式。
 * @param n 格數
 * @returns 格子與查格子的函式，查不到的格子是沒有
 */
function island(n: number): {
  at: (q: number, r: number) => IslandCell | undefined
  cells: IslandCell[]
} {
  const used = new Map<string, IslandCell>()
  const cells = grow({ centre: [0, 0], n, seed: 1, used })
  return { at: (q, r) => used.get(cellKeyOf(q, r)), cells }
}

describe('islands.ts', () => {
  describe('hash', () => {
    it('同一格 → 每次相同，在 0 到 1 之間', () => {
      expect(hash(3, -2)).toBe(hash(3, -2))
      for (let q = -5; q <= 5; q++) {
        const h = hash(q, q * 2)
        expect(h >= 0 && h < 1).toBe(true)
      }
    })
  })

  describe('radiusOf', () => {
    it('格數愈多 → 半徑愈大', () => {
      expect(radiusOf(100)).toBeGreaterThan(radiusOf(10))
    })
  })

  describe('grow', () => {
    it('n 格 → 長出 n 格不重複的格子，記進已經用掉的格子', () => {
      const used = new Map<string, IslandCell>()
      const cells = grow({ centre: [0, 0], n: 40, seed: 2, used })
      expect(cells.length).toBe(40)
      expect(new Set(cells.map((c) => cellKeyOf(c.q, c.r))).size).toBe(40)
      expect(used.size).toBe(40)
    })

    it('第二座島 → 略過第一座用掉的格子', () => {
      const used = new Map<string, IslandCell>()
      grow({ centre: [0, 0], n: 30, seed: 1, used })
      const second = grow({ centre: [2, 0], n: 30, seed: 2, used })
      expect(used.size).toBe(60)
      expect(second.length).toBe(30)
    })
  })

  describe('stepsOf', () => {
    it('一座島 → 外圈是 0，往內遞增，每一格都有步數', () => {
      const { at, cells } = island(60)
      const steps = stepsOf(cells, at, (cell) => cell === undefined)
      expect(steps.size).toBe(cells.length)
      expect(Math.min(...steps.values())).toBe(0)
      expect(Math.max(...steps.values())).toBeGreaterThan(0)
    })
  })

  describe('sectorsOf', () => {
    it('每一區的格數 → 照角度分到那麼多格，剩下的歸第一區', () => {
      const { cells } = island(20)
      const zones = sectorsOf(cells, [5, 5, 5])
      expect([1, 2].map((z) => zones.filter((x) => x === z).length)).toEqual([5, 5])
      expect(zones.filter((x) => x === 0).length).toBe(10)
    })
  })

  describe('terracesOf', () => {
    it('離海的步數 → 乘上每一階的步長取整數，不超過上限', () => {
      const cells = ['a', 'b', 'c']
      const steps = new Map([
        ['a', 0],
        ['b', 2],
        ['c', 10],
      ])
      expect(terracesOf(cells, steps, () => 3)).toEqual([
        0,
        Math.min(3, Math.floor(2 * LAYOUT.step)),
        3,
      ])
    })
  })
})
