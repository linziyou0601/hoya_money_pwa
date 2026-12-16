/** scenery.ts 的測試：每一種造景建得出來，葉色、屋頂色與雲的顏色照收到的或色票的，大小照倍數，雨雲垂著雨絲 */

import { Box3, Group } from 'three'
import { describe, expect, it } from 'vitest'

import type { SceneryKind } from '@/types/scene'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { clayOf } from '@/scene/render/clay'
import { shade } from '@/scene/render/colors'

import { sceneryOf } from '../scenery'

/** 每一種造景 */
const KINDS: SceneryKind[] = ['tree', 'conifer', 'palm', 'bush', 'house', 'cloud']

describe('scenery.ts', () => {
  describe('sceneryOf', () => {
    it('每一種造景 → 建得出一組網格，顏色都由色票調出', () => {
      const palette = fakePalette()
      const kit = sceneryOf(clayOf(palette))
      for (const kind of KINDS) {
        const made = kit[kind]()
        expect(made).toBeInstanceOf(Group)
        expect(colorsIn(made).length).toBeGreaterThan(0)
      }
      expect(colorsIn(kit.tree())).toEqual(
        expect.arrayContaining([palette.CLAY.trunk, palette.CLAY.leaf1]),
      )
    })

    it('收到葉色 → 樹冠用它，上層照倍數調亮', () => {
      const kit = sceneryOf(clayOf(fakePalette()))
      expect(colorsIn(kit.tree({ leaf: '#336699' }))).toEqual(
        expect.arrayContaining(['#336699', shade('#336699', 1.08)]),
      )
      expect(colorsIn(kit.conifer({ leaf: '#336699' }))).toEqual(
        expect.arrayContaining(['#336699', shade('#336699', 1.07)]),
      )
    })

    it('收到屋頂色 → 民宅的屋頂用它', () => {
      const kit = sceneryOf(clayOf(fakePalette()))
      expect(colorsIn(kit.house({ roof: '#aa2200' }))).toContain('#aa2200')
    })

    it('大小的倍數 → 整棵照倍數放大', () => {
      const kit = sceneryOf(clayOf(fakePalette()))
      const small = new Box3().setFromObject(kit.tree()).max.y
      const large = new Box3().setFromObject(kit.tree({ size: 2 })).max.y
      expect(large).toBeCloseTo(small * 2, 6)
    })

    it('雨雲 → 底下多垂著雨絲，指定的顏色照用', () => {
      const kit = sceneryOf(clayOf(fakePalette()))
      expect(kit.cloud({ rain: true }).children.length).toBeGreaterThan(kit.cloud().children.length)
      expect(colorsIn(kit.cloud({ color: '#778899' }))).toEqual(expect.arrayContaining(['#778899']))
    })
  })
})
