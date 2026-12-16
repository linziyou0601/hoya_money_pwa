/** harbor.ts 的測試：每一種風格與規模建得出船，規模愈大船愈大，船身色與風格的顏色照收到的；吊車、燈塔、旗與浮標的組成 */

import { describe, expect, it } from 'vitest'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { STYLES } from '@/constants/screen'
import { clayOf } from '@/scene/render/clay'
import { shade } from '@/scene/render/colors'

import { harborOf } from '../harbor'

describe('harbor.ts', () => {
  describe('harborOf', () => {
    it('每一種風格與規模 → 建得出船，船身與船尾的白浪，規模愈大放得愈大', () => {
      const kit = harborOf(clayOf(fakePalette()))
      for (const style of STYLES) {
        const scales = [0, 1, 2].map((tier) => {
          const boat = kit.boat({ tier, hull: '#335577', style })
          expect(boat.children).toHaveLength(2)
          return boat.children[0]?.scale.x ?? 0
        })
        expect(scales).toEqual([0.7, 0.9, 1.15])
      }
    })

    it('船身色 → 船殼用它，吃水線以下深一階；風格的顏色 → 帆與飾用它', () => {
      const kit = harborOf(clayOf(fakePalette()))
      const boat = kit.boat({ tier: 0, hull: '#335577', style: 'tang', tones: { wall: '#eeddcc' } })
      expect(colorsIn(boat)).toEqual(
        expect.arrayContaining(['#335577', shade('#335577', 0.62), '#eeddcc']),
      )
    })

    it('沒有指定風格 → 新古典的三桅帆船', () => {
      const kit = harborOf(clayOf(fakePalette()))
      const plain = kit.boat({ tier: 1, hull: '#335577' })
      const neoclassical = kit.boat({ tier: 1, hull: '#335577', style: 'neoclassical' })
      expect(plain.children[0]?.children.length).toBe(neoclassical.children[0]?.children.length)
    })

    it('吊車卸完 → 貨放在地上，比吊著時少了吊繩與鉤', () => {
      const kit = harborOf(clayOf(fakePalette()))
      expect(kit.crane({ cargo: '#aa5500', cleared: true }).children).toHaveLength(5)
      expect(kit.crane({ cargo: '#aa5500' }).children).toHaveLength(7)
      expect(colorsIn(kit.crane({ cargo: '#aa5500' }))).toContain('#aa5500')
    })

    it('燈塔亮著 → 燈室外多一圈光暈', () => {
      const kit = harborOf(clayOf(fakePalette()))
      const dark = kit.lighthouse({ glow: 0 }).children.length
      expect(kit.lighthouse({ glow: 1 }).children.length).toBe(dark + 1)
    })

    it('旗的顏色 → 旗面用它', () => {
      const kit = harborOf(clayOf(fakePalette()))
      expect(colorsIn(kit.flag({ cloth: '#ff0000' }))).toContain('#ff0000')
    })
  })
})
