/** water.ts 的測試：距離貼圖的範圍與解析度、到最近一格的距離場、沉在水下的格子的顏色，與水面的材質 */

import { Color, LinearFilter, RedFormat, ShaderMaterial } from 'three'
import { describe, expect, it } from 'vitest'

import type { SceneCell } from '@/types/scene'

import { LAYOUT, SCENE } from '@/scene/settings'

import { SEA_TONES } from '../colors'
import { centreOf } from '../hex'
import { fieldBoxOf, fieldOf, seabedOf, waterMaterial } from '../water'

/** 距離場存到多遠，與 water.ts 的 REACH 同一個算法 */
const REACH = LAYOUT.radius * SCENE.water.reach

/**
 * 版面上的一格，位置照軸座標算。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @param level 階，海是 -1
 * @param color 資料色
 * @returns 一格
 */
function cellOf(q: number, r: number, level: number, color = '#808080'): SceneCell {
  const [x, y] = centreOf(q, r)
  return { q, r, x, y, level, color, region: 'a', plot: 0, picked: false }
}

describe('water.ts', () => {
  describe('fieldBoxOf', () => {
    it('原點的一格 → 四周多留距離場的距離再加兩格，一個像素是格子半徑的四分之一', () => {
      const margin = REACH + LAYOUT.radius * 2
      expect(fieldBoxOf([cellOf(0, 0, 0)])).toEqual({
        x0: -margin,
        z0: -margin,
        texel: LAYOUT.radius / 4,
        wide: Math.ceil((margin * 2) / (LAYOUT.radius / 4)),
        tall: Math.ceil((margin * 2) / (LAYOUT.radius / 4)),
      })
    })

    it('地圖大到超過上限 → 長邊是 768 像素，像素隨著變粗', () => {
      const box = fieldBoxOf([
        { ...cellOf(0, 0, 0), x: 0 },
        { ...cellOf(0, 0, 0), x: 3000 },
      ])
      expect(box.wide).toBe(768)
      expect(box.texel).toBeGreaterThan(LAYOUT.radius / 4)
    })
  })

  describe('fieldOf', () => {
    it('一格 → 那一格的中心是 0，離得比距離場遠的角落是 255，像素之間內插', () => {
      const cells = [cellOf(0, 0, 0)]
      const box = fieldBoxOf(cells)
      const texture = fieldOf(cells, box)
      const data = texture.image.data
      const centre = Math.floor(-box.z0 / box.texel) * box.wide + Math.floor(-box.x0 / box.texel)
      expect([texture.image.width, texture.image.height]).toEqual([box.wide, box.tall])
      expect(data?.[centre]).toBe(0)
      expect(data?.[0]).toBe(255)
      expect([
        texture.format,
        texture.magFilter,
        texture.minFilter,
        texture.unpackAlignment,
      ]).toEqual([RedFormat, LinearFilter, LinearFilter, 1])
    })

    it('沒有格子 → 整張都是最遠', () => {
      const box = fieldBoxOf([cellOf(0, 0, 0)])
      const data = fieldOf([], box).image.data
      expect(Array.from(data ?? []).every((value) => value === 255)).toBe(true)
    })

    it('離格子愈遠 → 距離愈大', () => {
      const cells = [cellOf(0, 0, 0)]
      const box = fieldBoxOf(cells)
      const data = fieldOf(cells, box).image.data
      const row = Math.floor(-box.z0 / box.texel) * box.wide
      const column = Math.floor(-box.x0 / box.texel)
      const along = [8, 12, 16, 20].map((step) => data?.[row + column + step] ?? -1)
      expect(along).toEqual([...along].sort((a, b) => a - b))
      expect(new Set(along).size).toBe(along.length)
    })
  })

  describe('seabedOf', () => {
    it('沉在水下的格子 → 包住它們的貼圖，顏色與第四個位元組的 255；陸地不寫', () => {
      const cells = [cellOf(0, 0, 0), cellOf(1, 0, -1, '#102030'), cellOf(3, 1, -1, '#ffffff')]
      const { origin, texture } = seabedOf(cells)
      const data = texture.image.data
      expect(origin).toEqual([1, 0])
      expect([texture.image.width, texture.image.height]).toEqual([3, 2])
      expect(Array.from(data?.slice(0, 4) ?? [])).toEqual([16, 32, 48, 255])
      expect(Array.from(data?.slice(20, 24) ?? [])).toEqual([255, 255, 255, 255])
      expect(texture.version).toBeGreaterThan(0)
    })

    it('沒有沉在水下的格子 → 原點的一個空像素', () => {
      const { origin, texture } = seabedOf([cellOf(2, 2, 0)])
      expect(origin).toEqual([0, 0])
      expect(Array.from(texture.image.data ?? [])).toEqual([0, 0, 0, 0])
    })
  })

  describe('waterMaterial', () => {
    it('建好 → 著色器材質，uniform 是預設值，每一種水面的顏色先放空的，著色器的字串沒有中文', () => {
      const material = waterMaterial()
      expect(material).toBeInstanceOf(ShaderMaterial)
      expect(material.uniforms.reach.value).toBe(REACH)
      expect(material.uniforms.radius.value).toBe(LAYOUT.radius)
      expect(material.uniforms.seabedTint.value).toBe(SCENE.water.seabed.tint.faint)
      expect(material.uniforms.seabedLine.value).toBe(SCENE.water.seabed.line)
      expect(SEA_TONES.every((name) => material.uniforms[name].value instanceof Color)).toBe(true)
      expect(/[一-鿿]/u.test(material.fragmentShader + material.vertexShader)).toBe(false)
    })
  })
})
