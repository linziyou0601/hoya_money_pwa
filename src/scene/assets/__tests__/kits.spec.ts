/** kits.ts 的測試：一份色票建出每一種素材，素材共用一組黏土工具，dispose 釋放共用的快取 */

import { Mesh } from 'three'
import { describe, expect, it } from 'vitest'

import { fakePalette } from '@/__fixtures__/scenePalette'

import { kitsOf } from '../kits'

describe('kits.ts', () => {
  describe('kitsOf', () => {
    it('一份色票 → 每一種素材都在，固定色取色票的 CLAY', () => {
      const palette = fakePalette()
      const kits = kitsOf(palette)
      expect(kits.palette).toBe(palette)
      expect(kits.tools.colors).toBe(palette.CLAY)
      expect(Object.keys(kits).sort()).toEqual(
        [
          'buildings',
          'characters',
          'dispose',
          'harbor',
          'illustrations',
          'palette',
          'scenery',
          'station',
          'tools',
          'wear',
        ].sort(),
      )
    })

    it('不同的素材用同一種顏色 → 共用同一個材質', () => {
      const kits = kitsOf(fakePalette())
      const crown = kits.scenery.tree({ leaf: '#ff0000' }).children[1]
      const cloth = kits.harbor.flag({ cloth: '#ff0000' }).children[4]
      expect(
        crown instanceof Mesh && cloth instanceof Mesh && crown.material === cloth.material,
      ).toBe(true)
    })

    it('dispose → 釋放共用的快取，之後同一種顏色是新的材質', () => {
      const kits = kitsOf(fakePalette())
      const before = kits.tools.clay('#010203')
      kits.dispose()
      expect(kits.tools.clay('#010203')).not.toBe(before)
    })
  })
})
