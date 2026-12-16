/** land.ts 的測試：階的高與階數、每一階的板與它的輪廓、每格一個像素的貼圖的排法、屬性與顏色，與陸地的材質 */

import { Path, ShaderMaterial, Vector2 } from 'three'
import { describe, expect, it } from 'vitest'

import type { SceneCell } from '@/types/scene'

import { LAYOUT, SCENE } from '@/scene/settings'

import { cellKeyOf, centreOf, INNER, NEIGHBORS } from '../hex'
import { boardOf, heightOf, landMaterial, levelsOf, markBoard, paintBoard, slabAt } from '../land'

/**
 * 版面上的一格，位置照軸座標算。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @param level 階，海是 -1
 * @param extra 其餘的欄位
 * @returns 一格
 */
function cellOf(q: number, r: number, level: number, extra: Partial<SceneCell> = {}): SceneCell {
  const [x, y] = centreOf(q, r)
  return { q, r, x, y, level, color: '#808080', region: 'a', plot: 0, picked: false, ...extra }
}

/**
 * 依軸座標查一格的階。
 * @param cells 每一格
 * @returns 收到 q 與 r，交出那一格的階，沒有這一格時是 -1
 */
function levelsAt(cells: readonly SceneCell[]): (q: number, r: number) => number {
  const at = new Map(cells.map((cell): [string, number] => [cellKeyOf(cell.q, cell.r), cell.level]))
  return (q, r) => at.get(cellKeyOf(q, r)) ?? -1
}

describe('land.ts', () => {
  describe('heightOf', () => {
    it('第 0 階 → 第 0 階的頂；每高一階 → 再高 rise', () => {
      expect(heightOf(0)).toBe(SCENE.land.floor)
      expect(heightOf(2)).toBeCloseTo(SCENE.land.floor + 2 * SCENE.land.rise)
    })
  })

  describe('levelsOf', () => {
    it('沒有陸地 → 0；最高的階是 2 → 3', () => {
      expect(levelsOf([])).toBe(0)
      expect(levelsOf([cellOf(0, 0, 0), cellOf(1, 0, 2)])).toBe(3)
    })
  })

  describe('slabAt', () => {
    it('一格在第 0 階 → 由水面下到第 0 階的頂，沒有貼圖座標', () => {
      const cells = [cellOf(0, 0, 0)]
      const slab = slabAt(cells, levelsAt(cells), 0)
      slab.computeBoundingBox()
      expect(slab.boundingBox?.min.y).toBeCloseTo(SCENE.land.bottom)
      expect(slab.boundingBox?.max.y).toBeCloseTo(heightOf(0))
      expect(slab.hasAttribute('uv')).toBe(false)
    })

    it('第 1 階 → 只包住階不低於 1 的格子，頂在第 1 階的高', () => {
      const cells = [cellOf(0, 0, 1), cellOf(1, 0, 0)]
      const slab = slabAt(cells, levelsAt(cells), 1)
      slab.computeBoundingBox()
      expect(slab.boundingBox?.max.y).toBeCloseTo(heightOf(1))
      expect(slab.boundingBox?.max.x).toBeCloseTo(INNER * LAYOUT.radius)
    })

    it('圍成一圈的格子 → 外圈是一個形狀，中間的空格是它的洞', () => {
      const cells = NEIGHBORS.map(([q, r]) => cellOf(q, r, 0))
      const slab = slabAt(cells, levelsAt(cells), 0)
      const shapes = [slab.parameters.shapes].flat()
      expect(shapes.length).toBe(1)
      expect(shapes[0]?.holes.length).toBe(1)
      expect(shapes[0]?.holes[0]).toBeInstanceOf(Path)
    })

    it('崖面與倒角 → 同一個位置的法向量相同；頂面 → 維持正上', () => {
      const cells = [cellOf(0, 0, 0), cellOf(1, 0, 0)]
      const slab = slabAt(cells, levelsAt(cells), 0)
      const position = slab.getAttribute('position')
      const normal = slab.getAttribute('normal')
      const seen = new Map<string, string>()
      let mismatched = 0
      for (let i = 0; i < position.count; i += 1) {
        const key = [position.getX(i), position.getY(i), position.getZ(i)]
          .map((value) => Math.round(value * 100))
          .join(',')
        const direction = [normal.getX(i), normal.getY(i), normal.getZ(i)]
          .map((value) => value.toFixed(4))
          .join(',')
        if (Math.abs(normal.getY(i)) > 0.999) continue
        if (seen.has(key) && seen.get(key) !== direction) mismatched += 1
        seen.set(key, direction)
      }
      expect(mismatched).toBe(0)
      const tops = Array.from({ length: normal.count }, (_, i) => i).filter(
        (i) => normal.getY(i) > 0.999,
      )
      expect(tops.length).toBeGreaterThan(0)
      expect(tops.every((i) => Math.hypot(normal.getX(i), normal.getZ(i)) < 1e-6)).toBe(true)
    })
  })

  describe('boardOf', () => {
    it('幾格 → 包住 q 與 r 的範圍的貼圖，每一個像素 RGBA，一格的起點照列與欄', () => {
      const board = boardOf([cellOf(0, 0, 0), cellOf(2, 1, 0)])
      expect(board.origin).toEqual([0, 0])
      expect([board.color.image.width, board.color.image.height]).toEqual([3, 2])
      expect(board.meta.image.data?.length).toBe(3 * 2 * 4)
      expect(board.texel({ q: 2, r: 1 })).toBe((1 * 3 + 2) * 4)
    })
  })

  describe('markBoard', () => {
    it('陸地 → 階、粗界線、細界線與選取的外框；海的格子 → 0', () => {
      const cells = [
        cellOf(0, 0, 1, { picked: true }),
        cellOf(1, 0, 0, { region: 'b' }),
        cellOf(0, 1, 0, { plot: 1 }),
        cellOf(-1, 0, -1),
      ]
      const at = new Map(
        cells.map((cell): [string, SceneCell] => [cellKeyOf(cell.q, cell.r), cell]),
      )
      const board = boardOf(cells)
      const version = board.meta.version
      markBoard(
        board,
        cells,
        (q, r) => at.get(cellKeyOf(q, r)),
        (cell) => cell.level,
      )
      const data = board.meta.image.data
      const [land, east, , sea] = cells.map((cell) => {
        const start = board.texel(cell)
        return Array.from(data?.slice(start, start + 4) ?? [])
      })
      expect(land).toEqual([1, (1 << 6) | 1, 1 << 1, 63])
      expect(east).toEqual([0, (1 << 6) | (1 << 2) | (1 << 3), 0, 0])
      expect(sea).toEqual([0, 0, 0, 0])
      expect(board.meta.version).toBeGreaterThan(version)
    })
  })

  describe('paintBoard', () => {
    it('陸地 → 像素是資料色加上 255；海 → 整個像素是 0；顏色改了 → 再寫入就換成新的顏色', () => {
      const cells = [cellOf(0, 0, 0, { color: '#102030' }), cellOf(1, 0, -1)]
      const board = boardOf(cells)
      const levelOf = (cell: SceneCell): number => cell.level
      const pixel = (cell: SceneCell): number[] => {
        const start = board.texel(cell)
        return Array.from({ length: 4 }, (_, i) => board.color.image.data?.[start + i] ?? -1)
      }
      const [land, sea] = cells
      if (!land || !sea) return
      const version = board.color.version
      paintBoard(board, cells, levelOf)
      expect(pixel(land)).toEqual([16, 32, 48, 255])
      expect(pixel(sea)).toEqual([0, 0, 0, 0])
      expect(board.color.version).toBeGreaterThan(version)
      land.color = '#ffffff'
      paintBoard(board, cells, levelOf)
      expect(pixel(land)).toEqual([255, 255, 255, 255])
    })
  })

  describe('landMaterial', () => {
    it('建好 → 著色器材質，uniform 是預設值，著色器的字串沒有中文', () => {
      const material = landMaterial()
      expect(material).toBeInstanceOf(ShaderMaterial)
      expect(material.uniforms.radius.value).toBe(LAYOUT.radius)
      expect(material.uniforms.floor0.value).toBe(SCENE.land.floor)
      expect(material.uniforms.sea.value).toBe(SCENE.water.level)
      expect(material.uniforms.color.value).toBeNull()
      expect(material.uniforms.origin.value).toEqual(new Vector2())
      expect(material.fragmentShader).toContain('ivec2(1, 0)')
      expect(/[一-鿿]/u.test(material.fragmentShader + material.vertexShader)).toBe(false)
    })
  })
})
