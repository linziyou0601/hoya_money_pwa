/** badges.ts 的測試：每一種底形的形狀與參考畫出來的相同，裝飾的每一塊，月桂照底形的最外緣縮 */

import { describe, expect, it } from 'vitest'

import { BADGE_BASES, BADGE_OUTLINE, BADGE_SEAM, BADGE_TRIMS, LAUREL_REACH } from '../badges'

/** 參考畫出來的每一種底形：標籤與形狀的屬性 */
const DRAWN: Record<string, string> = {
  banner: 'path d=M12.68 5 H87.32 V95 L50 77.44 L12.68 95 Z',
  burst:
    'polygon points=50,5 59.63,14.07 72.5,11.03 76.3,23.7 88.97,27.5 85.93,40.37 95,50 85.93,59.63 88.97,72.5 76.3,76.3 72.5,88.97 59.63,85.93 50,95 40.37,85.93 27.5,88.97 23.7,76.3 11.03,72.5 14.07,59.63 5,50 14.07,40.37 11.03,27.5 23.7,23.7 27.5,11.03 40.37,14.07',
  circle: 'circle cx=50 cy=50 r=45',
  diamond: 'polygon points=50,5 95,50 50,95 5,50',
  gear: 'polygon points=44.31,5 55.69,5 59.63,14.79 68.08,18.29 77.8,14.16 85.84,22.2 81.71,31.92 85.21,40.37 95,44.31 95,55.69 85.21,59.63 81.71,68.08 85.84,77.8 77.8,85.84 68.08,81.71 59.63,85.21 55.69,95 44.31,95 40.37,85.21 31.92,81.71 22.2,85.84 14.16,77.8 18.29,68.08 14.79,59.63 5,55.69 5,44.31 14.79,40.37 18.29,31.92 14.16,22.2 22.2,14.16 31.92,18.29 40.37,14.79',
  hex: 'polygon points=50,5 88.97,27.5 88.97,72.5 50,95 11.03,72.5 11.03,27.5',
  leaf: 'path d=M8 50 C8 24.8 24.8 8 50 8 H92 V50 C92 75.2 75.2 92 50 92 H8 Z',
  octagon:
    'polygon points=68.64,5.01 94.99,31.36 94.99,68.64 68.64,94.99 31.36,94.99 5.01,68.64 5.01,31.36 31.36,5.01',
  pentagon: 'polygon points=50,5 97.32,39.38 79.24,95 20.76,95 2.68,39.38',
  scallop:
    'path d=M50 12.26 A9.77 9.77 0 0 1 68.87 17.32 A9.77 9.77 0 0 1 82.68 31.13 A9.77 9.77 0 0 1 87.74 50 A9.77 9.77 0 0 1 82.68 68.87 A9.77 9.77 0 0 1 68.87 82.68 A9.77 9.77 0 0 1 50 87.74 A9.77 9.77 0 0 1 31.13 82.68 A9.77 9.77 0 0 1 17.32 68.87 A9.77 9.77 0 0 1 12.26 50 A9.77 9.77 0 0 1 17.32 31.13 A9.77 9.77 0 0 1 31.13 17.32 A9.77 9.77 0 0 1 50 12.26 Z',
  shield:
    'path d=M50 5 L88.86 17.27 V52.05 C88.86 74.55 70.45 87.84 50 95 C29.55 87.84 11.14 74.55 11.14 52.05 V17.27 Z',
  square: 'rect x=8 y=8 width=84 height=84 rx=18',
}

/** 參考量到的月桂裡底形縮成幾成 */
const LAUREL_SCALE: Record<string, number> = {
  banner: 0.5939,
  burst: 0.7604,
  circle: 0.7604,
  diamond: 0.7604,
  gear: 0.7548,
  hex: 0.7604,
  leaf: 0.5856,
  none: 0.9605,
  octagon: 0.706,
  pentagon: 0.6442,
  scallop: 0.7443,
  shield: 0.6796,
  square: 0.6643,
}

describe('badges.ts', () => {
  it('每一種有形狀的底形 → 標籤與屬性和參考畫出來的相同', () => {
    const drawn = Object.entries(BADGE_BASES).flatMap(([base, { shape }]) =>
      shape
        ? [
            [
              base,
              `${shape.tag} ${Object.entries(shape.attrs)
                .map(([k, v]) => `${k}=${v}`)
                .join(' ')}`,
            ],
          ]
        : [],
    )
    expect(Object.fromEntries(drawn)).toEqual(DRAWN)
  })

  it('無 → 沒有形狀，主體大一些', () => {
    expect(BADGE_BASES.none.shape).toBeUndefined()
    expect(BADGE_BASES.none.room).toBeGreaterThan(BADGE_BASES.circle.room)
  })

  it('圓角方與葉 → 方形的基準線，其餘是圓的', () => {
    const square = Object.entries(BADGE_BASES).filter(([, b]) => b.fit === 'square')
    expect(square.map(([k]) => k)).toEqual(['square', 'leaf'])
  })

  it('框、雙框、虛線框 → 畫在底形前面的是同一個底形的框', () => {
    for (const trim of ['ring', 'double', 'dashed'] as const) {
      const front = BADGE_TRIMS[trim].front
      expect(front.length).toBeGreaterThan(0)
      expect(front.every((p) => p.kind === 'base' && p.role === 'ring')).toBe(true)
    }
  })

  it('星、勾、鎖 → 角落的記號是一個圓與裡面的小圖示', () => {
    for (const trim of ['star', 'check', 'lock'] as const)
      expect(BADGE_TRIMS[trim].front.map((p) => p.role)).toEqual(['pip', 'pipMain'])
  })

  it('緞帶與月桂 → 襯在底形後面，月桂是兩邊各五片葉子', () => {
    expect(BADGE_TRIMS.ribbon.back.map((p) => p.role)).toEqual(['deco', 'deco'])
    expect(BADGE_TRIMS.laurel.back.filter((p) => p.role === 'deco').length).toBe(10)
    expect(BADGE_TRIMS.laurel.scale).toBe('laurel')
  })

  it('每一種底形 → 縮成的比例和參考量到的相同', () => {
    const scales = Object.entries(BADGE_BASES).map(([base, { reach }]) => [
      base,
      +(LAUREL_REACH / reach).toFixed(4),
    ])
    expect(Object.fromEntries(scales)).toEqual(LAUREL_SCALE)
  })

  it('角落的記號的縫與裝飾的框 → 都是正的粗細，縫比框細', () => {
    expect(BADGE_SEAM).toBeGreaterThan(0)
    expect(BADGE_SEAM).toBeLessThan(BADGE_OUTLINE)
  })
})
