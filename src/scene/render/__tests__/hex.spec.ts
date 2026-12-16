/** hex.ts 的測試：格子的鍵、中心與落點互為反向，貼圖的排法，修圓的路徑 */

import { Shape } from 'three'
import { describe, expect, it } from 'vitest'

import { LAYOUT } from '@/scene/settings'

import { axialOf, cellKeyOf, centreOf, CORNERS, gridOf, NEIGHBORS, roundedPath } from '../hex'

/**
 * 軸座標裡的 -0 寫成 0，和原本的換算一樣會交出 -0。
 * @param cell q 與 r
 * @returns 沒有 -0 的 q 與 r
 */
function plain(cell: [number, number]): number[] {
  return cell.map((value) => value + 0)
}

describe('hex.ts', () => {
  describe('cellKeyOf', () => {
    it('軸座標 → q,r', () => {
      expect(cellKeyOf(-2, 5)).toBe('-2,5')
    })
  })

  describe('centreOf', () => {
    it('原點 → 平面的原點；r 每多一 → y 多外接圓半徑的一倍半', () => {
      expect(centreOf(0, 0)).toEqual([0, 0])
      expect(centreOf(0, 1)[1]).toBeCloseTo(1.5 * LAYOUT.radius)
    })
  })

  describe('axialOf', () => {
    it('每一格的中心與中心旁邊一點 → 落回那一格', () => {
      for (let q = -6; q <= 6; q++)
        for (let r = -6; r <= 6; r++) {
          const [x, y] = centreOf(q, r)
          expect(plain(axialOf(x, y))).toEqual([q, r])
          expect(plain(axialOf(x + LAYOUT.radius * 0.3, y - LAYOUT.radius * 0.2))).toEqual([q, r])
        }
    })

    it('往鄰格的方向走一格 → 落在那一個鄰格', () => {
      for (const [dq, dr] of NEIGHBORS) {
        const [x, y] = centreOf(dq, dr)
        expect(plain(axialOf(x, y))).toEqual([dq, dr])
      }
    })
  })

  describe('gridOf', () => {
    it('幾格 → 包住 q 與 r 的範圍，每一格的起點是它在資料裡的位置', () => {
      const grid = gridOf([
        { q: -1, r: 2 },
        { q: 3, r: 4 },
      ])
      expect([grid.origin, grid.wide, grid.tall]).toEqual([[-1, 2], 5, 3])
      expect(grid.texel({ q: -1, r: 2 })).toBe(0)
      expect(grid.texel({ q: 3, r: 4 })).toBe((2 * 5 + 4) * 4)
    })
  })

  describe('roundedPath', () => {
    it('一圈角 → 由第一個角的切點開始，每一個角一段直線與一段曲線，y 寫成 -y', () => {
      const path = roundedPath(new Shape(), CORNERS, 0.2)
      expect(path.curves.length).toBe(CORNERS.length * 2 - 1)
      const [first] = CORNERS
      const start = path.getPoint(0)
      expect(start.y).toBeLessThan(0)
      expect(first?.[1]).toBeGreaterThan(0)
    })
  })
})
