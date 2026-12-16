/** build.ts 的測試：排出群島的格子、沉下去的格子與負債、建築、吊車、船、橋、雨雲、選取與標籤 */

import { Group } from 'three'
import { describe, expect, it } from 'vitest'

import type { WorldHolding, WorldLook, WorldMapping, WorldScene } from '@/types/scene'

import { fakePalette } from '@/__fixtures__/scenePalette'
import { kitsOf } from '@/scene/assets/kits'
import { centreOf } from '@/scene/render/hex'
import { LAYOUT, PICKS } from '@/scene/settings'

import { buildWorld } from '../build'

/** 一份色票建出的素材 */
const KITS = kitsOf(fakePalette())

/** 排法的對照：一格的金額是 1，類別 a、b 各一種陸地色與建築 */
const WORLD: WorldMapping = {
  unit: 1,
  classes: {
    a: { color: 0, family: 'bank' },
    b: { color: 1, family: 'hall' },
    other: { color: 7, family: 'hall' },
  },
  islands: { around: {}, gap: 2.6, seed: 1.7, seedStep: 1.3 },
  roles: { order: ['cash', 'core', 'satellite'], cap: { cash: 2, core: 3, satellite: 1 } },
  tiers: { buildings: [6, 20], boats: [10000, 50000] },
  colors: {
    classes: [],
    up: '--color-delta-up',
    down: '--color-delta-down',
    inbound: '--color-inbound',
    outbound: '--color-outbound',
    loans: ['--color-loan-1', '--color-loan-2', '--color-loan-3'],
    flags: { reached: '--color-clay-gold', next: '--color-accent', later: '--color-clay-wall' },
    status: { critical: '', serious: '', warning: '', good: '', neutral: '' },
    cards: '',
    prizes: '',
    signal: '',
    price: '',
  },
  style: 'neoclassical',
  keeper: { species: 'otter' },
  scenery: ['tree', 'conifer', 'palm', 'bush'],
}

/** 預設的檢視：沉下去的格子染負債的顏色、有雨雲 */
const LOOK: WorldLook = { fade: 0, sunk: true, clouds: true }

/** 燈塔：呼叫端給的物件 */
const TOWER = new Group()

/**
 * 建燈塔的函式。
 * @returns 同一個空的群組
 */
function tower(): Group {
  return TOWER
}

/**
 * 一檔持倉。
 * @param id 識別
 * @param custody 在哪一個存放地
 * @param value 格數
 * @param ret 報酬
 * @returns 持倉
 */
function holding(id: string, custody: string, value: number, ret = 0): WorldHolding {
  return { id, label: id, custody, class: custody, role: 'core', value, ret, tag: '' }
}

/**
 * 世界的描述：沒有負債、船、旗與保障，其餘照給的。
 * @param more 其餘的
 * @returns 世界的描述
 */
function sceneOf(more: Partial<WorldScene>): WorldScene {
  return {
    custodies: [
      { id: 'a', label: '甲' },
      { id: 'b', label: '乙' },
    ],
    holdings: [holding('a1', 'a', 30)],
    debt: 0,
    loans: [],
    flows: [],
    milestones: [],
    cover: [],
    station: { text: '', sub: '' },
    ...more,
  }
}

describe('build.ts', () => {
  describe('buildWorld', () => {
    it('沒有任何價值 → 空的一批，舞台畫一片海', () => {
      const batch = buildWorld(sceneOf({ holdings: [] }), WORLD, KITS.palette, KITS, LOOK, tower)
      expect(batch).toEqual({ cells: [], objects: [], bridges: [], labels: [] })
    })

    it('一座島 → 格數照價值，每一格在平面上的位置照軸座標，一棟建築，島名一定要留', () => {
      const batch = buildWorld(sceneOf({}), WORLD, KITS.palette, KITS, LOOK, tower)
      expect(batch.cells).toHaveLength(30)
      for (const cell of batch.cells) {
        const [x, y] = centreOf(cell.q, cell.r)
        expect([cell.x, cell.y]).toEqual([x, y])
        expect(cell.region).toBe('0:a')
      }
      expect(batch.objects.filter((o) => o.holding?.id === 'a1')).toHaveLength(1)
      expect(batch.labels.find((l) => l.kind === 'island')).toMatchObject({
        text: '甲',
        keep: true,
      })
      expect(batch.seabed).toBe('strong')
    })

    it('負債 → 沉下去的格數照負債，沉下去的是 -1 階、染上負債的顏色，岸邊一座吊車', () => {
      const scene = sceneOf({
        debt: 10,
        loans: [{ balance: 10, cleared: false }],
      })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      const sunk = batch.cells.filter((c) => c.level === -1)
      expect(sunk).toHaveLength(10)
      expect(new Set(sunk.map((c) => c.color))).toEqual(
        new Set([KITS.palette.tone('--color-loan-1')]),
      )
      expect(batch.objects.filter((o) => o.pick?.[0] === PICKS.loan)).toHaveLength(1)
    })

    it('兩座島 → 外島接一座橋到中心島，各有一個島名', () => {
      const scene = sceneOf({ holdings: [holding('a1', 'a', 20), holding('b1', 'b', 12)] })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      expect(batch.bridges).toHaveLength(1)
      expect(batch.labels.filter((l) => l.kind === 'island').map((l) => l.text)).toEqual([
        '甲',
        '乙',
      ])
      expect(new Set(batch.cells.map((c) => c.region))).toEqual(new Set(['0:a', '1:b']))
    })

    it('收付 → 一筆一艘船，停在陸地之外，進港與出港的船頭相反', () => {
      const scene = sceneOf({
        flows: [
          { kind: 'in', value: 100 },
          { kind: 'out', value: 100 },
        ],
      })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      const boats = batch.objects.filter((o) => o.at)
      expect(boats).toHaveLength(2)
      for (const boat of boats) {
        const [x = 0, y = 0] = boat.at ?? []
        for (const cell of batch.cells)
          expect(
            Math.hypot(cell.x - x * LAYOUT.radius, cell.y - y * LAYOUT.radius),
          ).toBeGreaterThan(LAYOUT.radius)
      }
    })

    it('賠錢的地 → 建築上空一朵雲；檢視沒有開雨雲 → 沒有雲', () => {
      const scene = sceneOf({ holdings: [holding('a1', 'a', 30, -0.3)] })
      const clouds = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower).objects.filter(
        (o) => o.lift,
      )
      expect(clouds).toHaveLength(1)
      const none = buildWorld(scene, WORLD, KITS.palette, KITS, { ...LOOK, clouds: false }, tower)
      expect(none.objects.filter((o) => o.lift)).toHaveLength(0)
    })

    it('選取的一檔 → 那一檔露出水面的格子帶 picked', () => {
      const scene = sceneOf({
        holdings: [holding('a1', 'a', 20), holding('a2', 'a', 10)],
        picked: 'a2',
      })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      expect(batch.cells.filter((c) => c.picked)).toHaveLength(10)
    })

    it('燈塔 → 站在中心島的海岸，建出的是呼叫端給的物件，旗各一面照順序點選', () => {
      const scene = sceneOf({ milestones: [{ state: 'reached' }, { state: 'next' }] })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      const lamp = batch.objects.find((o) => o.object === TOWER)
      const cell = batch.cells.find((c) => c.q === lamp?.cell?.[0] && c.r === lamp?.cell?.[1])
      expect(cell?.level).toBe(0)
      expect(
        batch.objects.filter((o) => o.pick?.[0] === PICKS.flag).map((o) => o.pick?.[1]),
      ).toEqual([0, 1])
    })

    it('標籤 → 建築寫那一檔的名稱、第二行與價值，救生站寫它的字而且一定要留下，燈塔與旗沒有標籤', () => {
      const scene = sceneOf({
        holdings: [{ ...holding('a1', 'a', 30), label: '銀行', tag: '活存' }],
        milestones: [{ state: 'next' }],
        cover: [true],
        station: { text: '保障', sub: '全' },
      })
      const batch = buildWorld(scene, WORLD, KITS.palette, KITS, LOOK, tower)
      const items = batch.labels.filter((l) => l.kind === 'item')
      expect(items.map((l) => [l.text, l.sub, l.weight, l.pick])).toEqual(
        expect.arrayContaining([
          ['銀行', '活存', 30, [PICKS.holding, 'a1']],
          ['保障', '全', Infinity, [PICKS.station, 0]],
        ]),
      )
      expect(items).toHaveLength(2)
    })
  })
})
