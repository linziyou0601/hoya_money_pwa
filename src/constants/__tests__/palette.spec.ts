/** palette.ts 的測試：色系的名稱與色相、階的明度與彩度 */

import { describe, expect, it } from 'vitest'

import type { Hue } from '@/types/ledger'

import { FIT, HUES, STEPS } from '../palette'

/** 帳本的色系的名稱 */
const HUE_NAMES: Hue[] = [
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'teal',
  'sky',
  'blue',
  'violet',
  'pink',
  'ink',
]

describe('palette.ts', () => {
  it('色系 → 和帳本的色系的名稱相同，不重複', () => {
    expect(HUES.map((h) => h.name)).toEqual(HUE_NAMES)
  })

  it('色相 → 在 0 到 360 度之間，彼此不同', () => {
    const angles = HUES.map((h) => h.hue)
    expect(new Set(angles).size).toBe(angles.length)
    for (const angle of angles) {
      expect(angle).toBeGreaterThanOrEqual(0)
      expect(angle).toBeLessThan(360)
    }
  })

  it('彩度的倍數 → 只有中性色有，比 1 小', () => {
    const scaled = HUES.filter((h) => h.scale !== undefined)
    expect(scaled.map((h) => h.name)).toEqual(['ink'])
    for (const h of scaled) {
      expect(h.scale).toBeGreaterThan(0)
      expect(h.scale).toBeLessThan(1)
    }
  })

  it('階 → 由 50 到 950，數字由小到大，不重複', () => {
    const numbers = STEPS.map((s) => Number(s.step))
    expect(numbers[0]).toBe(50)
    expect(numbers.at(-1)).toBe(950)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    expect(new Set(numbers).size).toBe(numbers.length)
  })

  it('階的明度 → 由淺到深，愈來愈小，在 0 到 1 之間', () => {
    const lightness = STEPS.map((s) => s.l)
    for (const l of lightness) {
      expect(l).toBeGreaterThan(0)
      expect(l).toBeLessThan(1)
    }
    expect(lightness).toEqual([...lightness].sort((x, y) => y - x))
    expect(new Set(lightness).size).toBe(lightness.length)
  })

  it('階的彩度 → 是正的，不超過 sRGB 常見的上限', () => {
    for (const s of STEPS) {
      expect(s.c).toBeGreaterThan(0)
      expect(s.c).toBeLessThanOrEqual(0.4)
    }
  })

  it('色相放不下彩度時取的比例 → 在 0 到 1 之間，含 1', () => {
    expect(FIT).toBeGreaterThan(0)
    expect(FIT).toBeLessThanOrEqual(1)
  })
})
