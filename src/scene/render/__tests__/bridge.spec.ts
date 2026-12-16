/** bridge.ts 的測試：每一種造型在長短不同的橋都建得出來，轉到兩端的方向、移到起點 */

import { Box3, Mesh } from 'three'
import { describe, expect, it } from 'vitest'

import type { BridgeColors } from '@/types/scene'

import { fakePalette } from '@/__fixtures__/scenePalette'

import { bridgeOf, PACK_KEYS } from '../bridge'
import { clayOf } from '../clay'

/** 橋各部分的顏色 */
const COLORS: BridgeColors = {
  deck: '#eeeeee',
  post: '#884422',
  rope: '#aa8855',
  wall: '#ffffff',
  roof: '#cc5533',
  ornament: '#ffcc00',
}

describe('bridge.ts', () => {
  describe('bridgeOf', () => {
    it('每一種造型、短橋與長橋 → 建得出網格，每一個頂點都是有限的數', () => {
      const tools = clayOf(fakePalette())
      for (const pack of PACK_KEYS) {
        for (const length of [16, 40, 96]) {
          const bridge = bridgeOf(pack, [0, 0], [length, 0], tools, COLORS)
          bridge.updateMatrixWorld(true)
          const meshes: Mesh[] = []
          bridge.traverse((node) => {
            if (node instanceof Mesh) meshes.push(node)
          })
          expect(meshes.length, `${pack} ${length}`).toBeGreaterThan(0)
          const bounds = new Box3().setFromObject(bridge)
          expect(
            [bounds.min.x, bounds.max.x, bounds.min.y, bounds.max.y].every(Number.isFinite),
            `${pack} ${length}`,
          ).toBe(true)
        }
      }
    })

    it('沿 x 的兩端 → 橋身由起點到終點，不轉', () => {
      const bridge = bridgeOf('balustrade', [0, 0], [40, 0], clayOf(fakePalette()), COLORS)
      bridge.updateMatrixWorld(true)
      const bounds = new Box3().setFromObject(bridge)
      expect(bridge.rotation.y).toBeCloseTo(0)
      expect(bounds.min.x).toBeCloseTo(0, 0)
      expect(bounds.max.x).toBeCloseTo(40, 0)
    })

    it('沿 y 的兩端 → 轉負的方位角，移到起點，橋身落在世界的 z', () => {
      const bridge = bridgeOf('slab', [5, 5], [5, 45], clayOf(fakePalette()), COLORS)
      bridge.updateMatrixWorld(true)
      const bounds = new Box3().setFromObject(bridge)
      expect(bridge.rotation.y).toBeCloseTo(-Math.PI / 2)
      expect(bridge.position.toArray()).toEqual([5, 0, 5])
      expect(bounds.min.z).toBeCloseTo(5, 0)
      expect(bounds.max.z).toBeCloseTo(45, 0)
    })

    it('經幡的小旗 → 依顏色烘成網格，一面一個的網格不留', () => {
      const tools = clayOf(fakePalette())
      const bridge = bridgeOf('chain', [0, 0], [60, 0], tools, COLORS)
      const baked = bridge.children.at(-1)
      const flags = baked?.children ?? []
      expect(flags.length).toBeGreaterThan(0)
      expect(flags.length).toBeLessThanOrEqual(5)
      expect(flags.every((one) => one instanceof Mesh && one.geometry.index === null)).toBe(true)
    })
  })
})
