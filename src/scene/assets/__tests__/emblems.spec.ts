/** emblems.ts 的測試：每一種底座、主體與裝飾建得出插圖，主體站在底座的頂上，裝飾放大放在主體的右上，顏色照收到的或黏土的固定色 */

import { Group } from 'three'
import { describe, expect, it } from 'vitest'

import type { IllustrationKit } from '@/types/scene'

import { colorsIn } from '@/__fixtures__/sceneObjects'
import { fakePalette } from '@/__fixtures__/scenePalette'
import { clayOf } from '@/scene/render/clay'

import { ACCENT_KEYS, BASE_KEYS, BODY_KEYS, illustrationsOf, NO_FRAME } from '../emblems'
import { sceneryOf } from '../scenery'

/**
 * 一組插圖的建模函式。
 * @returns 插圖的建模函式
 */
function kitOf(): IllustrationKit {
  const tools = clayOf(fakePalette())
  return illustrationsOf(tools, sceneryOf(tools))
}

describe('emblems.ts', () => {
  describe('illustrationsOf', () => {
    it('每一種底座、主體與裝飾 → 建得出插圖', () => {
      const kit = kitOf()
      for (const base of Object.values(BASE_KEYS).flat()) {
        const stand = kit.illustration({ base, body: 'coins' }).children[0]
        expect(stand?.children.length ? base : NO_FRAME).toBe(base)
      }
      for (const body of Object.values(BODY_KEYS).flat())
        expect(colorsIn(kit.illustration({ body })).length).toBeGreaterThan(0)
      for (const accent of ACCENT_KEYS)
        expect(kit.illustration({ body: 'medal', accent })).toBeInstanceOf(Group)
    })

    it('底座 → 主體站在底座的頂上，沒有底座時站在原點', () => {
      const kit = kitOf()
      expect(kit.illustration({ base: 'plinth', body: 'trophy' }).children[1]?.position.y).toBe(
        0.11,
      )
      expect(kit.illustration({ base: NO_FRAME, body: 'trophy' }).children[1]?.position.y).toBe(0)
    })

    it('裝飾 → 放大兩倍放在主體的右上，沒有裝飾時沒有這一塊', () => {
      const kit = kitOf()
      const extra = kit.illustration({ body: 'safe', accent: 'gem' }).children[2]
      expect(extra?.scale.x).toBe(2)
      expect(extra?.position.y).toBeGreaterThan(0.3)
      expect(kit.illustration({ body: 'safe' }).children).toHaveLength(2)
    })

    it('主色、副色與底座、裝飾的顏色 → 照收到的', () => {
      const kit = kitOf()
      const made = kit.illustration({
        base: 'cushion',
        body: 'candles',
        accent: 'chip',
        tone: '#aa0000',
        alt: '#00aa00',
        baseTone: '#0000aa',
        accentTone: '#aaaa00',
      })
      expect(colorsIn(made)).toEqual(
        expect.arrayContaining(['#aa0000', '#00aa00', '#0000aa', '#aaaa00']),
      )
    })
  })
})
