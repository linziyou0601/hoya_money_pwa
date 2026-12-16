/** buildings.ts 的測試：每一種風格、建築類型與規模建得出建築，裝飾色出現在部件上；建築以外的物件與橋的顏色照風格 */

import { describe, expect, it } from 'vitest'

import type { BuildingFamily } from '@/types/scene'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { STYLES } from '@/constants/screen'
import { clayOf } from '@/scene/render/clay'

import { buildingsOf, STYLE_KEYS } from '../buildings'

/** 每一種建築類型 */
const FAMILIES: BuildingFamily[] = ['bank', 'hall', 'fab', 'tower', 'dome', 'hq', 'mine']

describe('buildings.ts', () => {
  describe('buildingsOf', () => {
    it('可以選的風格 → 和畫面的選擇的建築風格相同', () => {
      expect([...STYLE_KEYS]).toEqual(STYLES)
    })

    it('每一種風格、建築類型與規模 → 建得出建築，外層的縮放是 1', () => {
      const kit = buildingsOf(clayOf(fakePalette()))
      for (const style of STYLE_KEYS) {
        for (const family of FAMILIES) {
          for (const tier of [0, 1, 2]) {
            const made = kit.building({ style, family, tier, accent: '#c04020' })
            expect(made.scale.x).toBe(1)
            expect(colorsIn(made).length).toBeGreaterThan(0)
          }
        }
      }
    })

    it('規模超過最大的一種 → 和最大的一種相同', () => {
      const kit = buildingsOf(clayOf(fakePalette()))
      const [large, over] = [2, 5].map(
        (tier) =>
          kit.building({ style: 'gothic', family: 'bank', tier, accent: '#c04020' }).children,
      )
      expect(over?.length).toBe(large?.length)
    })

    it('裝飾色 → 每一種風格都出現在某個受光或不受光的部件上', () => {
      const kit = buildingsOf(clayOf(fakePalette()))
      for (const style of STYLE_KEYS) {
        const colors = FAMILIES.flatMap((family) =>
          colorsIn(kit.building({ style, family, tier: 2, accent: '#c04020' })),
        )
        expect(colors.map((color) => color.replace(/^flat:/u, ''))).toContain('#c04020')
      }
    })

    it('建築以外的物件 → 每一個部件都有顏色，橋的造型與顏色照風格', () => {
      const palette = fakePalette()
      const kit = buildingsOf(clayOf(palette))
      for (const style of STYLE_KEYS) {
        const tones = kit.otherTonesOf(style)
        expect(Object.values(tones).every((hex) => /^#[0-9a-f]{6}$/u.test(hex ?? ''))).toBe(true)
        expect(kit.bridgeStyleOf(style)).toMatchObject({
          deck: tones.deck,
          post: tones.post,
          rope: tones.rope,
        })
      }
      expect(kit.bridgeStyleOf('neoclassical').pack).toBe('balustrade')
    })

    it('每一種風格的橋 → 造型各不相同', () => {
      const kit = buildingsOf(clayOf(fakePalette()))
      const packs = STYLE_KEYS.map((style) => kit.bridgeStyleOf(style).pack)
      expect(new Set(packs).size).toBe(STYLE_KEYS.length)
    })
  })
})
