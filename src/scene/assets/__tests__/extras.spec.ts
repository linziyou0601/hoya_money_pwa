/** extras.ts 的測試：3D 的徽章的底形、主體、名稱、圖示的實心與洞、細的地方的圓角與裝飾，每一種風格的燈塔與光，施工中的地建到幾成，迷霧的種子與奇蹟的台座 */

import { ExtrudeGeometry, Mesh, MeshBasicMaterial, type Object3D } from 'three'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { IconId } from '@/types/parts'
import type { IconShapeOf, TowerInput } from '@/types/scene'

import { fakePalette } from '@/__fixtures__/scenePalette'
import { BADGE_BASES, LAUREL_REACH } from '@/constants/badges'
import { STYLES } from '@/constants/screen'
import { kitsOf } from '@/scene/assets/kits'

import { badge3d, fog3d, lighthouse3d, site3d, wonder3d } from '../extras'

/** 換掉畫布的 2D 繪圖之前的那一個，每一個測試之後換回來 */
const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')

/** 燈塔的資料：一層、第一個時代的燈室、沒有光、新古典 */
const TOWER: TowerInput = { floors: 1, room: 1, light: 0, style: 'neoclassical' }

/** 每一個圖示都是一個方塊 */
const SQUARE: IconShapeOf = () => ({ box: 10, paths: [{ d: 'M1 1H9V9H1Z' }] })

/**
 * 一個物件裡的每一個網格。
 * @param object 物件
 * @returns 每一個網格
 */
function meshesIn(object: Object3D): Mesh[] {
  const out: Mesh[] = []
  object.traverse((node) => {
    if (node instanceof Mesh) out.push(node)
  })
  return out
}

/**
 * 一個物件裡擠出的網格。
 * @param object 物件
 * @returns 擠出的網格的數目
 */
function extrudedIn(object: Object3D): number {
  return meshesIn(object).filter((m) => m.geometry instanceof ExtrudeGeometry).length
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

describe('extras.ts', () => {
  describe('badge3d', () => {
    it('底形與主體的圖示 → 底形擠出一片，主體浮在正面再一片，主體是白色的琺瑯', () => {
      const kits = kitsOf(fakePalette())
      const badge = badge3d(kits, { base: 'circle', hue: 'sky', main: 'ph:bank' }, SQUARE)
      expect(extrudedIn(badge)).toBe(2)
    })

    it('沒有底形 → 只有主體，主體和底形一樣厚', () => {
      const kits = kitsOf(fakePalette())
      const plain = badge3d(kits, { base: 'none', hue: 'sky', main: 'ph:bank' }, SQUARE)
      const [only] = meshesIn(plain)
      expect(meshesIn(plain)).toHaveLength(1)
      expect(only?.position.z).toBe(0)
    })

    it('沒有主體 → 名稱的第一個字畫在一片透明的貼圖上', () => {
      const kits = kitsOf(fakePalette())
      const named = badge3d(kits, { base: 'shield', name: '帳' }, SQUARE)
      const face = meshesIn(named).find((m) => m.material instanceof MeshBasicMaterial)
      expect(face?.material instanceof MeshBasicMaterial && face.material.transparent).toBe(true)
    })

    it('圖示的幾段路徑 → 照 SVG 填色的規則：並排的繞的方向相反也各是實心，裡面反方向的是洞、同方向的不挖，空的一段不畫', () => {
      const kits = kitsOf(fakePalette())
      // 主體擠出的每一個輪廓有幾個洞：每一種路徑一個名稱，形狀照名稱只建一次
      const holesOf = (name: IconId, d: string): number[] => {
        const badge = badge3d(kits, { base: 'none', main: name }, () => ({
          box: 10,
          paths: [{ d }],
        }))
        return meshesIn(badge).flatMap(({ geometry }) =>
          geometry instanceof ExtrudeGeometry
            ? [geometry.parameters.shapes].flat().map((shape) => shape.holes.length)
            : [],
        )
      }
      const big = 'M1 1H9V9H1Z'
      expect([
        holesOf('ph:bank', 'M1 1H4V9H1ZM6 1V9H9V1Z'),
        holesOf('ph:coin', `${big}M3 3V7H7V3Z`),
        holesOf('ph:coins', `${big}M3 3H7V7H3Z`),
        holesOf('ph:target', `${big}M2 2V8H8V2ZM4 4H6V6H4Z`),
        holesOf('ph:axe', `${big}M5 5Z`),
      ]).toEqual([[0, 0], [1], [0], [1, 0], [0]])
    })

    it('細的框 → 圓角縮小到兩邊不交叉；洞和洞碰在角上 → 不修圓；粗的框 → 圓角和其他的主體相同', () => {
      const kits = kitsOf(fakePalette())
      // 主體修圓的大小，照給的路徑的字
      const roundOf = (name: IconId, d: string): number | undefined => {
        const shape: IconShapeOf = () => ({ box: 100, paths: [{ d: `M0 0H100V100H0Z${d}` }] })
        const [only] = meshesIn(badge3d(kits, { base: 'none', main: name }, shape))
        const form = only?.geometry
        return form instanceof ExtrudeGeometry ? form.parameters.options.bevelSize : undefined
      }
      const thin = roundOf('ph:square', 'M3 3V97H97V3Z') ?? 0
      const touching = roundOf('ph:checkerboard', 'M20 20V50H50V20ZM50 50V80H80V50Z')
      const thick = roundOf('ph:frame-corners', 'M20 20V80H80V20Z') ?? 0
      expect([thin > 0, thin < thick, touching, thick]).toEqual([true, true, 0, 0.018])
    })

    it('每一種裝飾 → 建得出來，沒有裝飾的零件最少', () => {
      const kits = kitsOf(fakePalette())
      const count = (trim: 'none' | 'ring' | 'laurel' | 'dashed' | 'star'): number =>
        meshesIn(badge3d(kits, { base: 'hex', main: 'ph:bank', trim }, SQUARE)).length
      const plain = count('none')
      for (const trim of ['ring', 'laurel', 'dashed', 'star'] as const)
        expect(count(trim)).toBeGreaterThan(plain)
    })

    it('月桂 → 底形與主體照底形的最外緣縮小；皇冠 → 縮小並往下移', () => {
      const kits = kitsOf(fakePalette())
      const laurel = badge3d(kits, { base: 'square', main: 'ph:bank', trim: 'laurel' }, SQUARE)
      expect(laurel.children[0]?.scale.x).toBeCloseTo(LAUREL_REACH / BADGE_BASES.square.reach, 10)
      const crown = badge3d(kits, { base: 'circle', main: 'ph:bank', trim: 'crown' }, SQUARE)
      expect([crown.children[0]?.scale.x, crown.children[0]?.position.y]).toEqual([0.75, -0.12])
    })
  })

  describe('lighthouse3d', () => {
    it('每一種風格 → 建得出燈塔', () => {
      const kits = kitsOf(fakePalette())
      for (const style of STYLES)
        expect(meshesIn(lighthouse3d(kits, { ...TOWER, style })).length).toBeGreaterThan(0)
    })

    it('層數超過上限 → 和上限相同；層數愈多 → 零件愈多', () => {
      const kits = kitsOf(fakePalette())
      const of = (floors: number): number =>
        meshesIn(lighthouse3d(kits, { ...TOWER, floors, style: 'gothic' })).length
      expect(of(9)).toBe(of(8))
      expect(of(4)).toBeGreaterThan(of(2))
    })

    it('沒有光 → 沒有光暈；有光 → 一圈透明的光暈，愈亮愈不透明', () => {
      const kits = kitsOf(fakePalette())
      const halo = (light: number): number | undefined => {
        const glow = meshesIn(lighthouse3d(kits, { ...TOWER, light })).find(
          (m) => m.material instanceof MeshBasicMaterial && m.material.transparent,
        )
        return glow?.material instanceof MeshBasicMaterial ? glow.material.opacity : undefined
      }
      expect(halo(0)).toBeUndefined()
      expect(halo(1) ?? 0).toBeGreaterThan(halo(0.25) ?? 1)
    })
  })

  describe('site3d', () => {
    it('建到幾成 → 鋪好幾片，每一片是沙的底與地的頂；建了一半時最新的那一片上一堆沙', () => {
      const kits = kitsOf(fakePalette())
      const slabs = (progress: number): number => extrudedIn(site3d(kits, progress))
      expect([slabs(0), slabs(0.5), slabs(1)]).toEqual([0, 6, 12])
      const mounds = (progress: number): number =>
        meshesIn(site3d(kits, progress)).filter((m) => m.scale.y === 0.55).length
      expect([mounds(0), mounds(0.5), mounds(1)]).toEqual([0, 1, 0])
    })
  })

  describe('fog3d', () => {
    it('同一個種子 → 同一團；不同的種子 → 位置不同，每一團幾顆球共用一個材質', () => {
      const kits = kitsOf(fakePalette())
      const where = (seed: number): number[] => meshesIn(fog3d(kits, seed)).map((m) => m.position.x)
      expect(where(7)).toEqual(where(7))
      expect(where(7)).not.toEqual(where(14))
      expect(new Set(meshesIn(fog3d(kits, 7)).map((m) => m.material)).size).toBe(1)
    })
  })

  describe('wonder3d', () => {
    it('第幾種台座超過 → 輪流，徽章縮成台座給的大小', () => {
      const kits = kitsOf(fakePalette())
      const first = wonder3d(kits, { form: 0, name: '存' }, SQUARE)
      const again = wonder3d(kits, { form: 5, name: '存' }, SQUARE)
      expect(meshesIn(again).length).toBe(meshesIn(first).length)
      expect(first.children.at(-1)?.scale.x).toBe(0.3)
    })
  })
})
