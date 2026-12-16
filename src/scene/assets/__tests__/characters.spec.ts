/** characters.ts 的測試：島主的樣子換成角色收的資料，每一個物種與表情建得出角色，毛色與部件的顏色照色票的 FIGURE，機器人的臉畫在螢幕上，表情帶動耳朵、頭與手，穿戴與道具加在角色上，道具拿在身體的殼外面 */

import { Box3, CapsuleGeometry, Group, Mesh, type Object3D, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import type { CharacterKit, CharacterRig, HeldProp, ScenePalette, WearKit } from '@/types/scene'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { KEEPERS } from '@/constants/screen'
import { clayOf } from '@/scene/render/clay'

import { charactersOf, EXPRESSIONS, keeperInput, SPECIES } from '../characters'
import { stationOf } from '../station'
import { PROPS, wearOf } from '../wear'

/** 衣服的殼比身體大的倍數，和 wear.ts 的殼相同，道具要在它外面 */
const SHELL = [1.07, 1.04, 1.18] as const

/**
 * 一組角色的建模函式。
 * @param palette 色票
 * @returns 角色的建模函式
 */
function kitOf(palette: ScenePalette): CharacterKit {
  const tools = clayOf(palette)
  return charactersOf(tools, palette.FIGURE, wearOf(tools, stationOf(tools)))
}

/**
 * 一個物件裡每一個頂點在世界的位置。
 * @param object 物件
 * @returns 每一個頂點
 */
function pointsOf(object: Object3D): Vector3[] {
  const out: Vector3[] = []
  object.updateWorldMatrix(true, true)
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const position = child.geometry.getAttribute('position')
    for (let i = 0; i < position.count; i += 1)
      out.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld))
  })
  return out
}

/**
 * 角色的手臂：半徑是那一種手的粗的膠囊，交出每一支的中心離中線多遠。
 * @param object 角色
 * @param radius 手臂的粗
 * @returns 每一支手臂的中心的 x 的絕對值
 */
function armsOf(object: Object3D, radius: number): number[] {
  const out: number[] = []
  object.traverse((child) => {
    if (
      child instanceof Mesh &&
      child.geometry instanceof CapsuleGeometry &&
      child.geometry.parameters.radius === radius
    )
      out.push(Math.abs(child.position.x))
  })
  return out
}

describe('characters.ts', () => {
  describe('keeperInput', () => {
    it('島主的樣子與表情 → 物種是畫面的選擇的島主，穿戴照原樣', () => {
      expect(
        keeperInput(
          { headwear: 'wreath', keeper: 'rabbit', outfit: 'festive', prop: 'abacus' },
          'wink',
        ),
      ).toEqual({
        expression: 'wink',
        headwear: 'wreath',
        outfit: 'festive',
        prop: 'abacus',
        species: 'rabbit',
      })
    })
  })

  describe('charactersOf', () => {
    it('可以選的物種 → 和島主的物種相同，表情的第一個是微笑', () => {
      expect([...SPECIES]).toEqual(KEEPERS)
      expect(EXPRESSIONS[0]).toBe('smile')
    })

    it('每一個物種與表情 → 建得出角色，userData.head 記下頭的中心與半徑', () => {
      const kit = kitOf(fakePalette())
      for (const species of SPECIES) {
        for (const expression of EXPRESSIONS) {
          const made = kit.character({ species, expression })
          expect(made).toBeInstanceOf(Group)
          expect(made.userData.head).toMatchObject({ at: expect.any(Array), r: expect.any(Number) })
        }
      }
    })

    it('毛色 → 身體與頭用色票的 FIGURE 裡那一個物種的顏色', () => {
      const palette = fakePalette()
      const kit = kitOf({ ...palette, FIGURE: { ...palette.FIGURE, bear: '#884422' } })
      expect(colorsIn(kit.character({ species: 'bear' }))).toContain('#884422')
    })

    it('部件的顏色 → 虹膜、眼圈與手腳、龜殼、鼻頭照色票的 FIGURE', () => {
      const palette = fakePalette()
      const kit = kitOf({
        ...palette,
        FIGURE: {
          ...palette.FIGURE,
          iris: '#11aa11',
          pandaDark: '#111111',
          rabbitLight: '#ff99aa',
          turtleShell: '#aa5500',
        },
      })
      expect([
        colorsIn(kit.character({ species: 'cat' })).includes('#11aa11'),
        colorsIn(kit.character({ species: 'panda' })).filter((c) => c === '#111111').length > 8,
        colorsIn(kit.character({ species: 'rabbit' })).includes('#ff99aa'),
        colorsIn(kit.character({ species: 'turtle' })).includes('#aa5500'),
      ]).toEqual([true, true, true, true])
    })

    it('機器人 → 臉畫在螢幕上，用不受光的螢幕的光', () => {
      const palette = fakePalette()
      const kit = kitOf({ ...palette, FIGURE: { ...palette.FIGURE, glow: '#33ffcc' } })
      expect(colorsIn(kit.character({ species: 'robot' }))).toContain('flat:#33ffcc')
    })

    it('穿戴與道具 → 加在角色上', () => {
      const kit = kitOf(fakePalette())
      const plain = kit.character({ species: 'owl' }).children.length
      const dressed = kit.character({
        species: 'owl',
        outfit: 'rain',
        headwear: 'hood',
        prop: 'umbrella',
      }).children.length
      expect(dressed).toBe(plain + 3)
    })

    it('表情帶動的部件 → 兔子睡著時耳朵垂下、海龜睡著時頭往下縮，頭飾隨著頭', () => {
      const kit = kitOf(fakePalette())
      const top = (made: Object3D): number => new Box3().setFromObject(made).max.y
      const head = (made: Group): number => made.userData.head.at[1]
      const awake = kit.character({ species: 'turtle', headwear: 'crown' })
      const asleep = kit.character({ species: 'turtle', expression: 'sleep', headwear: 'crown' })
      expect([
        top(kit.character({ species: 'rabbit', expression: 'sleep' })) <
          top(kit.character({ species: 'rabbit' })),
        head(asleep) < head(awake),
        top(awake) - top(asleep),
      ]).toEqual([true, true, expect.closeTo(head(awake) - head(asleep), 5)])
    })

    it('手腳縮短 → 空著的手往肩膀收，拿著道具時手照道具的姿勢', () => {
      const kit = kitOf(fakePalette())
      const flipper = 0.042
      const calm = armsOf(kit.character({ species: 'turtle' }), flipper)
      const panic = armsOf(kit.character({ species: 'turtle', expression: 'panic' }), flipper)
      const holding = armsOf(
        kit.character({ species: 'turtle', expression: 'panic', prop: 'book' }),
        flipper,
      )
      const book = armsOf(kit.character({ species: 'turtle', prop: 'book' }), flipper)
      expect([Math.max(...panic) < Math.max(...calm), holding]).toEqual([true, book])
    })

    it('每一個物種拿每一種道具 → 道具在身體的殼外面，不穿進身體與衣服', () => {
      const palette = fakePalette()
      const tools = clayOf(palette)
      const wear = wearOf(tools, stationOf(tools))
      const inside: string[] = []
      for (const species of SPECIES) {
        for (const prop of PROPS.slice(1)) {
          const seen: { held?: HeldProp; body?: CharacterRig['body'] } = {}
          const watched: WearKit = {
            ...wear,
            prop: (kind, context) => {
              seen.held = wear.prop(kind, context)
              seen.body = context.rig.body
              return seen.held
            },
          }
          charactersOf(tools, palette.FIGURE, watched).character({ species, prop })
          const [bx, by, bz, rx, ry, rz] = seen.body ?? [0, 0, 0, 1, 1, 1]
          const hits = pointsOf(seen.held?.object ?? new Group()).filter(
            (p) =>
              ((p.x - bx) / (rx * SHELL[0])) ** 2 +
                ((p.y - by) / (ry * SHELL[1])) ** 2 +
                ((p.z - bz) / (rz * SHELL[2])) ** 2 <
              0.99,
          )
          if (hits.length) inside.push(`${species}:${prop}`)
        }
      }
      expect(inside).toEqual([])
    })
  })
})
