/** wear.ts 的測試：可以選的鍵和畫面的選擇相同、第一個是不穿戴，每一種衣服、頭飾與道具建得出來，衣服照骨架長出來、顏色照色票的 FIGURE */

import { Box3, Group } from 'three'
import { describe, expect, it } from 'vitest'

import type { CharacterRig, ScenePalette, WearContext } from '@/types/scene'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { KEEPER_HEADWEAR, KEEPER_OUTFITS, KEEPER_PROPS } from '@/constants/screen'
import { clayOf } from '@/scene/render/clay'

import { stationOf } from '../station'
import { HEADWEAR, NO_WEAR, OUTFITS, PROPS, wearOf } from '../wear'

/** 測試用的骨架：一隻水獺 */
const RIG: CharacterRig = {
  fur: 'otter',
  light: 'otterLight',
  foot: 'nose',
  body: [0, 0.21, 0, 0.165, 0.19, 0.15],
  head: [0, 0.5, 0.01, 0.19],
  shoulder: [0.13, 0.31, 0.02],
  arm: 'paw',
  face: 'eyes',
}

/**
 * 角色的固定色各自不同的色票。
 * @returns 色票，日常的衣服、雨衣與水手服各是一種顏色
 */
function paletteWithFigure(): ScenePalette {
  const palette = fakePalette()
  return {
    ...palette,
    FIGURE: { ...palette.FIGURE, daily: '#aa0000', rain: '#00aa00', sailor: '#0000aa' },
  }
}

describe('wear.ts', () => {
  describe('wearOf', () => {
    it('可以選的衣服、頭飾與道具 → 和畫面的選擇相同，第一個都是不穿戴的 NO_WEAR', () => {
      expect([[...OUTFITS], [...HEADWEAR], [...PROPS]]).toEqual([
        KEEPER_OUTFITS,
        KEEPER_HEADWEAR,
        KEEPER_PROPS,
      ])
      expect([OUTFITS[0], HEADWEAR[0], PROPS[0]]).toEqual([NO_WEAR, NO_WEAR, NO_WEAR])
    })

    it('每一種衣服與頭飾 → 建得出一組，不穿戴時沒有', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      const wear = wearOf(tools, stationOf(tools))
      const context: WearContext = { rig: RIG, figure: palette.FIGURE }
      for (const kind of OUTFITS.slice(1)) expect(wear.outfit(kind, context)).toBeInstanceOf(Group)
      for (const kind of HEADWEAR.slice(1))
        expect(wear.headwear(kind, context)).toBeInstanceOf(Group)
      expect(wear.outfit(NO_WEAR, context)).toBeUndefined()
      expect(wear.headwear(NO_WEAR, context)).toBeUndefined()
    })

    it('每一種道具 → 交出物件、握點、姿勢與用幾隻手，不拿時沒有', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      const wear = wearOf(tools, stationOf(tools))
      const context: WearContext = { rig: RIG, figure: palette.FIGURE }
      for (const kind of PROPS.slice(1)) {
        const held = wear.prop(kind, context)
        expect(held?.object).toBeInstanceOf(Group)
        expect(held?.grip).toHaveLength(3)
        expect([1, 2]).toContain(held?.hands)
      }
      expect(wear.prop('book', context)).toMatchObject({ pose: 'hold', hands: 2 })
      expect(wear.prop(NO_WEAR, context)).toBeUndefined()
    })

    it('衣服的顏色 → 照色票的 FIGURE', () => {
      const palette = paletteWithFigure()
      const tools = clayOf(palette)
      const wear = wearOf(tools, stationOf(tools))
      const context: WearContext = { rig: RIG, figure: palette.FIGURE }
      expect(colorsIn(wear.outfit('daily', context) ?? new Group())).toContain('#aa0000')
      expect(colorsIn(wear.outfit('rain', context) ?? new Group())).toContain('#00aa00')
      expect(colorsIn(wear.headwear('sailor', context) ?? new Group())).toContain('#0000aa')
    })

    it('衣服、頭飾與道具的固定色 → 冬裝與圍巾、節慶、西裝、太空裝、貝雷帽、存錢筒、錢袋與澆水壺照色票的 FIGURE', () => {
      const palette = fakePalette()
      const tones = {
        beret: '#100001',
        can: '#100002',
        festive: '#100003',
        piggy: '#100004',
        pouch: '#100005',
        scarf: '#100006',
        space: '#100007',
        suit: '#100008',
        winter: '#100009',
      }
      const figure = { ...palette.FIGURE, ...tones }
      const tools = clayOf({ ...palette, FIGURE: figure })
      const wear = wearOf(tools, stationOf(tools))
      const context: WearContext = { rig: RIG, figure }
      const colors = [
        ...(['winter', 'festive', 'suit', 'space'] as const).flatMap((kind) =>
          colorsIn(wear.outfit(kind, context) ?? new Group()),
        ),
        ...colorsIn(wear.headwear('beret', context) ?? new Group()),
        ...(['piggy', 'pouch', 'can'] as const).flatMap((kind) =>
          colorsIn(wear.prop(kind, context)?.object ?? new Group()),
        ),
      ]
      expect(Object.values(tones).filter((hex) => !colors.includes(hex))).toEqual([])
    })

    it('衣服 → 照骨架的身體長出來，比身體大一點', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      const wear = wearOf(tools, stationOf(tools))
      for (const kind of OUTFITS.slice(1)) {
        const outfit = wear.outfit(kind, { rig: RIG, figure: palette.FIGURE }) ?? new Group()
        outfit.updateMatrixWorld(true)
        const bounds = new Box3().setFromObject(outfit)
        expect(bounds.max.x).toBeGreaterThan(RIG.body[3])
        expect(bounds.max.x).toBeLessThan(RIG.body[3] * 1.25)
      }
    })
  })
})
