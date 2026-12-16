/** 徽章的畫法：每一種底形與裝飾畫在 100 見方裡的形狀，與縫、框的粗細 */

import type { BadgeBase, BadgeTrim } from '@/types/ledger'
import type { BadgeBaseShape, BadgePiece, BadgeShape, BadgeTrimShape, IconId } from '@/types/parts'

/** 底形的鍵，照挑選時的順序 */
export const BADGE_BASE_KEYS: BadgeBase[] = [
  'none',
  'circle',
  'square',
  'diamond',
  'pentagon',
  'hex',
  'octagon',
  'shield',
  'scallop',
  'burst',
  'gear',
  'banner',
  'leaf',
]

/** 裝飾的鍵，照挑選時的順序 */
export const BADGE_TRIM_KEYS: BadgeTrim[] = [
  'none',
  'ring',
  'double',
  'dashed',
  'pip',
  'star',
  'check',
  'lock',
  'crown',
  'ribbon',
  'laurel',
  'sparkle',
]

/** 每一種底形：照挑選時的順序。room 是主體的邊長，lift 是主體往上移多少；reach 是最外緣離中心多遠，由畫出來的形狀量到 */
export const BADGE_BASES: Record<BadgeBase, BadgeBaseShape> = {
  none: { room: 70, lift: 0, fit: 'round', reach: 38 },
  circle: shaped({ tag: 'circle', attrs: { cx: 50, cy: 50, r: 45 } }, 58, 0, 48),
  square: {
    ...shaped({ tag: 'rect', attrs: { x: 8, y: 8, width: 84, height: 84, rx: 18 } }, 58, 0, 54.941),
    fit: 'square',
  },
  diamond: shaped({ tag: 'polygon', attrs: { points: '50,5 95,50 50,95 5,50' } }, 46, 0, 48),
  pentagon: shaped(
    { tag: 'polygon', attrs: { points: points(ring(5, 49.75, -90, 54.75)) } },
    55,
    -5,
    56.663,
  ),
  hex: shaped({ tag: 'polygon', attrs: { points: points(ring(6, 45)) } }, 54, 0, 48),
  octagon: shaped(
    { tag: 'polygon', attrs: { points: points(ring(8, 48.7, -67.5)) } },
    61,
    0,
    51.699,
  ),
  shield: shaped(
    {
      tag: 'path',
      attrs: {
        d: 'M50 5 L88.86 17.27 V52.05 C88.86 74.55 70.45 87.84 50 95 C29.55 87.84 11.14 74.55 11.14 52.05 V17.27 Z',
      },
    },
    55,
    4,
    53.711,
  ),
  scallop: shaped({ tag: 'path', attrs: { d: scallop(12, 37.74) } }, 49, 0, 49.041),
  burst: shaped({ tag: 'polygon', attrs: { points: burst(12, 45, 37.2) } }, 49, 0, 48),
  gear: shaped({ tag: 'polygon', attrs: { points: gear(8, 45.36, 36.5) } }, 47, 0, 48.358),
  banner: shaped(
    { tag: 'path', attrs: { d: 'M12.68 5 H87.32 V95 L50 77.44 L12.68 95 Z' } },
    57,
    8,
    61.462,
  ),
  leaf: {
    ...shaped(
      {
        tag: 'path',
        attrs: { d: 'M8 50 C8 24.8 24.8 8 50 8 H92 V50 C92 75.2 75.2 92 50 92 H8 Z' },
      },
      57,
      0,
      62.333,
    ),
    fit: 'square',
  },
}

/** 每一種裝飾：照挑選時的順序。框畫在底形前面，緞帶與月桂襯在後面，角落的記號疊在底形上 */
export const BADGE_TRIMS: Record<BadgeTrim, BadgeTrimShape> = {
  none: trimmed(1, 0, [], []),
  ring: trimmed(0.8, 0, [ringOf({ 'stroke-width': 5, 'stroke-linejoin': 'round' })], []),
  double: trimmed(
    0.66,
    0,
    [
      ringOf({ 'stroke-width': 4, 'stroke-linejoin': 'round' }),
      ringOf(
        { 'stroke-width': 4 / 0.84, 'stroke-linejoin': 'round' },
        'translate(50 50) scale(0.84) translate(-50 -50)',
      ),
    ],
    [],
  ),
  dashed: trimmed(
    0.8,
    0,
    [ringOf({ 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-dasharray': '2 11' })],
    [],
  ),
  pip: trimmed(
    1,
    0,
    [{ kind: 'shape', role: 'pip', shape: { tag: 'circle', attrs: { cx: 82, cy: 18, r: 13 } } }],
    [],
  ),
  star: trimmed(1, 0, corner('ph:star', 80, 20), []),
  check: trimmed(1, 0, corner('ph:check-fat', 80, 80), []),
  lock: trimmed(1, 0, corner('ph:lock-simple', 80, 80), []),
  crown: trimmed(0.75, 12, [glyph('ph:crown-simple', 32, -1.25, 36)], []),
  ribbon: trimmed(
    0.8,
    -8,
    [],
    [
      {
        kind: 'shape',
        role: 'deco',
        shape: { tag: 'path', attrs: { d: 'M24 58 L46 66 L40 100 L32 88 L20 94 Z' } },
      },
      {
        kind: 'shape',
        role: 'deco',
        shape: { tag: 'path', attrs: { d: 'M76 58 L54 66 L60 100 L68 88 L80 94 Z' } },
      },
    ],
  ),
  laurel: trimmed('laurel', 0, [], [...leaves(1), ...leaves(-1)]),
  sparkle: trimmed(
    0.8,
    6,
    [glyph('ph:sparkle', 64.7, 7.3, 34), glyph('ph:sparkle', 11.2, 76.8, 18)],
    [],
  ),
}

/** 月桂的葉子的根部離中心多遠，扣掉和底形之間的間距 */
export const LAUREL_REACH = 39.5 - 3

/** 角落的記號和底形之間的縫有多寬 */
export const BADGE_SEAM = 3

/** 壓在底形前面的裝飾沿自己的外形描的框有多粗，框的一半在外面 */
export const BADGE_OUTLINE = 4

/**
 * 一種有形狀的底形。
 * @param shape 形狀
 * @param room 主體的邊長
 * @param lift 主體往上移多少
 * @param reach 最外緣離中心多遠
 * @returns 底形的畫法，大小的基準線是圓的
 */
function shaped(shape: BadgeShape, room: number, lift: number, reach: number): BadgeBaseShape {
  return { shape, room, lift, fit: 'round', reach }
}

/**
 * 一種裝飾。
 * @param scale 底形縮成幾成
 * @param drop 底形的中心往下移多少
 * @param front 畫在底形前面的
 * @param back 畫在底形後面的
 * @returns 裝飾的畫法
 */
function trimmed(
  scale: number | 'laurel',
  drop: number,
  front: BadgePiece[],
  back: BadgePiece[],
): BadgeTrimShape {
  return { scale, drop, front, back }
}

/**
 * 一圈點：中心在 (50, cy)，第一個點在 rot 度，照順時針平均分。
 * @param n 幾個點
 * @param r 半徑
 * @param rot 第一個點的角度
 * @param cy 中心的 y
 * @returns 每一個點
 */
function ring(n: number, r: number, rot = -90, cy = 50): Array<[number, number]> {
  return Array.from({ length: n }, (_, k) => {
    const a = ((rot + (360 * k) / n) * Math.PI) / 180
    return [50 + r * Math.cos(a), cy + r * Math.sin(a)]
  })
}

/**
 * 一個點的 x 與 y 寫成字，到小數兩位。
 * @param p 點
 * @param join x 與 y 之間的字
 * @returns 一段字
 */
function pointText(p: [number, number], join: string): string {
  return p.map((x) => +x.toFixed(2)).join(join)
}

/**
 * polygon 的 points。
 * @param ps 每一個點
 * @returns points 的字
 */
function points(ps: Array<[number, number]>): string {
  return ps.map((p) => pointText(p, ',')).join(' ')
}

/**
 * 花邊：一圈向外鼓的半圓。
 * @param n 幾個半圓
 * @param r 半圓的端點所在的半徑
 * @returns path 的 d
 */
function scallop(n: number, r: number): string {
  const ps = ring(n, r)
  const bump = +(r * Math.sin(Math.PI / n)).toFixed(2)
  const arcs = ps.map(
    (_, k) => `A${bump} ${bump} 0 0 1 ${pointText(ps[(k + 1) % n] ?? [50, 50], ' ')}`,
  )
  return `M${pointText(ps[0] ?? [50, 50], ' ')} ${arcs.join(' ')} Z`
}

/**
 * 星芒：一圈尖角，外圈與內圈的點交替。
 * @param n 幾個尖角
 * @param outer 尖角的半徑
 * @param inner 凹處的半徑
 * @returns points 的字
 */
function burst(n: number, outer: number, inner: number): string {
  return points(ring(n * 2, 1).map((_, k) => ring(n * 2, k % 2 ? inner : outer)[k] ?? [50, 50]))
}

/**
 * 齒輪：一圈方齒，每一齒由齒根、齒頂、齒頂、齒根的點圍成。
 * @param n 幾齒
 * @param outer 齒頂的半徑
 * @param inner 齒根的半徑
 * @returns points 的字
 */
function gear(n: number, outer: number, inner: number): string {
  const offsets = [-0.16, 0.16, 0.34, 0.66]
  return points(
    Array.from({ length: n * 4 }, (_, k) => {
      const a = ((-90 + (360 * (Math.floor(k / 4) + (offsets[k % 4] ?? 0))) / n) * Math.PI) / 180
      const r = k % 4 < 2 ? outer : inner
      return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]
    }),
  )
}

/**
 * 框：再畫一次同一個底形，只有外框。
 * @param attrs 加在底形上的屬性
 * @param transform 外面再包一層的 transform
 * @returns 一塊
 */
function ringOf(attrs: Record<string, number | string>, transform?: string): BadgePiece {
  return transform
    ? { kind: 'base', role: 'ring', attrs, transform }
    : { kind: 'base', role: 'ring', attrs }
}

/**
 * 貼著底形的實心圖示。
 * @param name 圖示
 * @param x 左上角的 x
 * @param y 左上角的 y
 * @param size 邊長
 * @returns 一塊
 */
function glyph(name: IconId, x: number, y: number, size: number): BadgePiece {
  return { kind: 'glyph', role: 'deco', name, x, y, size }
}

/**
 * 角落的記號：一個圓，裡面一個小圖示。
 * @param name 小圖示
 * @param cx 圓心的 x
 * @param cy 圓心的 y
 * @returns 圓與小圖示
 */
function corner(name: IconId, cx: number, cy: number): BadgePiece[] {
  return [
    { kind: 'shape', role: 'pip', shape: { tag: 'circle', attrs: { cx, cy, r: 16 } } },
    { kind: 'glyph', role: 'pipMain', name, x: cx - 11, y: cy - 11, size: 22 },
  ]
}

/**
 * 月桂的一邊：五片葉子，根部排在半徑 39.5 的一圈上，由上面的五十度排到下面的一百七十度，每一片沿著圓往上、再往外偏十五度。
 * @param side 右邊是 1，左邊是 -1
 * @returns 每一片葉子
 */
function leaves(side: 1 | -1): BadgePiece[] {
  return Array.from({ length: 5 }, (_, k) => {
    const a = ((50 + 30 * k) * Math.PI) / 180
    const r = 39.5
    const tilt = (15 * Math.PI) / 180

    // 根部、沿著圓的方向與往外的方向
    const px = 50 + side * r * Math.sin(a)
    const py = 50 - r * Math.cos(a)
    const alongX = -side * Math.cos(a)
    const alongY = -Math.sin(a)
    const outX = side * Math.sin(a)
    const outY = -Math.cos(a)

    // 葉子的中心在根部往偏過的方向半片葉子的地方
    const dx = Math.cos(tilt) * alongX + Math.sin(tilt) * outX
    const dy = Math.cos(tilt) * alongY + Math.sin(tilt) * outY
    const x = +(px + dx * 7.5).toFixed(1)
    const y = +(py + dy * 7.5).toFixed(1)
    const turn = +((Math.atan2(dx, -dy) * 180) / Math.PI).toFixed(1)
    return {
      kind: 'shape',
      role: 'deco',
      shape: {
        tag: 'ellipse',
        attrs: { cx: x, cy: y, rx: 3.6, ry: 7.5, transform: `rotate(${turn} ${x} ${y})` },
      },
    }
  })
}
