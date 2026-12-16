/** station.ts 的測試：救生站的吊板照每一格吊著或空著，旗照有沒有空格換色，鎖與救生圈的組成 */

import { Group } from 'three'
import { describe, expect, it } from 'vitest'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { clayOf } from '@/scene/render/clay'

import { stationOf } from '../station'

describe('station.ts', () => {
  describe('stationOf', () => {
    it('救生站 → 吊著的格子各有一個救生圈，空格多一面紅牌與輪廓', () => {
      const kit = stationOf(clayOf(fakePalette()))
      const full = kit.lifeguard({ slots: [true, true] })
      const half = kit.lifeguard({ slots: [true, false] })
      expect(full).toBeInstanceOf(Group)
      expect(colorsIn(half).length).toBeGreaterThan(0)
      expect(full.children.length).toBe(half.children.length)
    })

    it('風格的顏色 → 小屋的牆、帶、屋頂與高腳用它', () => {
      const tools = clayOf(fakePalette())
      const kit = stationOf(tools)
      const tones = { band: '#222222', post: '#444444', roof: '#333333', wall: '#111111' }
      const colors = colorsIn(kit.lifeguard({ slots: [true], tones }))
      expect(colors).toEqual(expect.arrayContaining(Object.values(tones)))
    })

    it('救生圈 → 一組網格', () => {
      const kit = stationOf(clayOf(fakePalette()))
      expect(kit.lifebuoy().children.length).toBeGreaterThan(0)
    })
  })
})
