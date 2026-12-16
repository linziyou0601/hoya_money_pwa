/** batch.ts 的測試：由世界排出要畫的一批，一個類別一座島、科目的名稱寫在標籤、島上只有類別自己的科目時島名不寫、燈塔照層數重建、迷霧、施工中的地、取景與奇蹟 */

import { Mesh, type Object3D } from 'three'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { SceneWorld } from '@/types/scene'

import { fakePalette } from '@/__fixtures__/scenePalette'
import { kitsOf } from '@/scene/assets/kits'
import { centreOf } from '@/scene/render/hex'
import { LAYOUT, OBJECTS } from '@/scene/settings'

import { batchOf } from '../batch'

/** 換掉畫布的 2D 繪圖之前的那一個，每一個測試之後換回來 */
const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

/** 科目的名稱 */
const NAMES: Record<string, string> = {
  bank: '銀行',
  cash: '現金',
  checking: '活存',
  wallet: '錢包',
}

/**
 * 一個世界：銀行與現金兩座島，沒有負債、船、旗與奇蹟，下一格建了一半，其餘照給的。
 * @param more 其餘的
 * @returns 世界
 */
function worldOf(more: Partial<SceneWorld> = {}): SceneWorld {
  return {
    land: {
      islands: [
        {
          group: 'bank',
          name: '銀行',
          lands: [{ node: 'checking', unit: 'TWD', cells: 30, cloud: 0, fog: false }],
        },
        {
          group: 'cash',
          name: '現金',
          lands: [{ node: 'wallet', unit: 'TWD', cells: 8, cloud: 0, fog: false }],
        },
      ],
      debts: [],
      sunk: 0,
      next: { cost: 1, progress: 0.5 },
    },
    boats: [],
    flags: [],
    lighthouse: { floors: 3, room: 2, light: 0.5 },
    wonders: [],
    ...more,
  }
}

/**
 * 一個物件裡網格的數目。
 * @param object 物件
 * @returns 網格的數目
 */
function meshCount(object: Object3D): number {
  let count = 0
  object.traverse((node) => {
    if (node instanceof Mesh) count += 1
  })
  return count
}

// 畫布的 2D 繪圖換成假的：漸層、塗色與寫字都不做事
beforeEach(() => {
  const context = {
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
    fillText: () => undefined,
    fillStyle: '',
    font: '',
    getImageData: () => ({ data: new Uint8ClampedArray([1, 2, 3, 255]) }),
    textAlign: '',
    textBaseline: '',
  }
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => context,
  })
})

// 換回原本的 2D 繪圖
afterEach(() => {
  if (original) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', original)
})

describe('batch.ts', () => {
  describe('batchOf', () => {
    it('世界 → 一個類別一座島，格數照每一片地，島名照類別、地的標籤照科目的名稱', () => {
      const kits = kitsOf(fakePalette())
      const batch = batchOf(worldOf(), kits, { nameOf: (id) => NAMES[id] ?? id })
      expect(batch.cells).toHaveLength(38)
      expect(new Set(batch.cells.map((c) => c.region))).toEqual(new Set(['0:bank', '1:cash']))
      expect(batch.labels.map((l) => l.text)).toEqual(
        expect.arrayContaining(['銀行', '現金', '活存', '錢包']),
      )
    })

    it('島上只有類別自己的科目 → 島名不寫，名稱只寫在地的標籤一次', () => {
      const kits = kitsOf(fakePalette())
      const self = worldOf()
      self.land.islands = [
        {
          group: 'wallet',
          name: '錢包',
          lands: [{ node: 'wallet', unit: 'TWD', cells: 8, cloud: 0, fog: false }],
        },
      ]
      const batch = batchOf(self, kits, { nameOf: (id) => NAMES[id] ?? id })
      expect(batch.labels.filter((l) => l.text === '錢包')).toHaveLength(1)
      expect(batch.labels.some((l) => l.kind === 'island')).toBe(false)
    })

    it('同一個科目放了不只一種單位 → 那幾片地的名稱連單位一起問；只放一種的只問科目', () => {
      const kits = kitsOf(fakePalette())
      const mixed = worldOf()
      mixed.land.islands = [
        {
          group: 'bank',
          name: '銀行',
          lands: [
            { node: 'checking', unit: 'TWD', cells: 12, cloud: 0, fog: false },
            { node: 'checking', unit: 'ACME', cells: 10, cloud: 0, fog: false },
            { node: 'wallet', unit: 'TWD', cells: 8, cloud: 0, fog: false },
          ],
        },
      ]
      const texts = batchOf(mixed, kits, {
        nameOf: (id, unit) => [NAMES[id] ?? id, unit].filter(Boolean).join('・'),
      }).labels.map((l) => l.text)
      expect(['活存・TWD', '活存・ACME', '錢包', '活存'].map((t) => texts.includes(t))).toEqual([
        true,
        true,
        true,
        false,
      ])
    })

    it('島主 → 照給的物種與穿戴建，沒有給時是畫面的選擇的預設', () => {
      const kits = kitsOf(fakePalette())
      const keeper = (batch: ReturnType<typeof batchOf>): number => {
        const one = batch.objects.find(
          (o) => o.scale === OBJECTS.keeper.scale && o.shadow === OBJECTS.keeper.shadow,
        )
        return one ? meshCount(one.object) : 0
      }
      const plain = keeper(batchOf(worldOf(), kits))
      const dressed = keeper(
        batchOf(worldOf(), kits, {
          keeper: { headwear: 'crown', keeper: 'panda', outfit: 'suit', prop: 'key' },
        }),
      )
      const otter = kits.characters.character({ species: 'otter', outfit: 'daily' })
      expect(plain).toBe(meshCount(otter))
      expect(dressed).toBeGreaterThan(plain)
    })

    it('燈塔 → 照層數與燈室重建，層數愈多零件愈多', () => {
      const kits = kitsOf(fakePalette())
      const tower = (floors: number): number => {
        const batch = batchOf(worldOf({ lighthouse: { floors, room: 2, light: 0.5 } }), kits)
        const lamp = batch.objects.find(
          (o) => o.scale === OBJECTS.lighthouse.scale && o.shadow === OBJECTS.lighthouse.shadow,
        )
        return lamp ? meshCount(lamp.object) : 0
      }
      expect(tower(5)).toBeGreaterThan(tower(2))
    })

    it('有迷霧的地 → 露出水面的每一格褪成灰白，每一格上面一團低雲', () => {
      const kits = kitsOf(fakePalette())
      const fogged = worldOf()
      const [bank] = fogged.land.islands
      if (bank) bank.lands = [{ node: 'checking', unit: 'TWD', cells: 30, cloud: 0, fog: true }]
      const clear = batchOf(worldOf(), kits)
      const batch = batchOf(fogged, kits)
      const fog = batch.objects.filter((o) => o.lift === 0.12)
      expect(fog).toHaveLength(30)
      const cell = batch.cells.find((c) => c.region === '0:bank')
      const plain = clear.cells.find((c) => c.q === cell?.q && c.r === cell.r)
      expect(cell?.color).not.toBe(plain?.color)
    })

    it('有下一格 → 施工中的地放在海上，不疊在任何一格陸地；沒有下一格 → 沒有施工中的地', () => {
      const kits = kitsOf(fakePalette())
      const site = batchOf(worldOf(), kits).objects.find(
        (o) => o.at && o.shadow === 0 && o.scale === 1,
      )
      const [x = 0, y = 0] = site?.at ?? []
      const cells = batchOf(worldOf(), kits).cells
      for (const cell of cells) {
        const [cx, cy] = centreOf(cell.q, cell.r)
        expect(Math.hypot(cx - x * LAYOUT.radius, cy - y * LAYOUT.radius)).toBeGreaterThan(1)
      }
      const none = worldOf()
      delete none.land.next
      expect(batchOf(none, kits).objects.some((o) => o.at && o.scale === 1)).toBe(false)
    })

    it('還沒有地 → 第一格建在正中間，取景照物件；全部沉下去 → 取景照全部的格子', () => {
      const kits = kitsOf(fakePalette())
      const empty = worldOf()
      empty.land.islands = []
      const batch = batchOf(empty, kits)
      expect(batch.objects.map((o) => o.at)).toEqual([[0, 0]])
      expect(batch.frame).toBeUndefined()
      const drowned = worldOf()
      drowned.land.sunk = 38
      expect(batchOf(drowned, kits).frame).toBe('all')
    })

    it('達成的目標 → 中心島上一座奇蹟，徽章與名稱照給的函式', () => {
      const kits = kitsOf(fakePalette())
      const asked: string[] = []
      const big = worldOf({ wonders: ['goal'] })
      const [bank] = big.land.islands
      if (bank) bank.lands = [{ node: 'checking', unit: 'TWD', cells: 90, cloud: 0, fog: false }]
      const batch = batchOf(big, kits, {
        badgeOf: (id) => {
          asked.push(id)
          return { hue: 'pink', main: 'ph:piggy-bank' }
        },
        nameOf: (id) => id,
      })
      const wonder = batch.objects.find((o) => o.wonder === 'goal')
      const cell = batch.cells.find((c) => c.q === wonder?.cell?.[0] && c.r === wonder.cell[1])
      expect(cell?.region).toBe('0:bank')
      expect(cell?.level).toBeGreaterThanOrEqual(1)
      expect(asked).toEqual(['goal'])
    })

    it('選取的一片地 → 那一片露出水面的格子帶 picked', () => {
      const kits = kitsOf(fakePalette())
      const batch = batchOf(worldOf(), kits, { picked: 'wallet|TWD' })
      expect(batch.cells.filter((c) => c.picked)).toHaveLength(8)
    })
  })
})
