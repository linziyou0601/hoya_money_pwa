/** 港口：水邊的素材，船、吊車、燈塔與旗。船照世界的建築風格換成那一種風格的船型，每一種風格一種船，各有小、中、大的規模，規模愈大船愈大，桅、帆、甲板與船上的東西也愈多；船頭朝 +x，底面中心在吃水線上的原點，船身長約為規模的大小，船尾拖一道白浪，看得出方向。船身是呼叫端給的船身色，吃水線以下深一階，帆、艙房與飾取風格的顏色與黏土的固定色；船型集中在 VESSELS：船身的線形、甲板與船舷的線，以及每一種規模的配備，沒有對應的風格用新古典的船。船以船長為 1 建模，整艘再乘上規模的大小，船身照線形逐站算出曲面，帆照帆的角內插出鼓起的帆面。全部用呼叫端交進來的黏土工具建模，單位是格子的外接圓半徑為 1，底面中心在原點，每一種素材收一個物件 */

import type { Group } from 'three'

import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, Shape } from 'three'

import type {
  BoatTones,
  ClayTools,
  HarborKit,
  HullEnd,
  HullLine,
  HullPaint,
  HullPart,
  HullShape,
  HullStation,
  HullSurface,
  Point2,
  Point3,
  Rank,
  SailCloth,
  SailCorners,
  SailPattern,
  VesselSpec,
  VesselTools,
} from '@/types/scene'
import type { StyleKey } from '@/types/screen'

import { cacheKeyOf, rankOf } from '@/scene/render/clay'
import { blend, shade } from '@/scene/render/colors'
import { CLAY } from '@/scene/settings'

/** 船每一種規模的大小，依序是小、中、大，規模超過時用最大的一種 */
const BOAT_SIZES = [0.7, 0.9, 1.15] as const

/** 旗面的寬，旗桿在 -FLAG_WIDE / 2，起伏依離旗桿的距離 */
const FLAG_WIDE = 0.24

/** 船尾的白浪：依序是船尾的翻浪與左右往後張開的白浪的三角形，每一個點的 x、y、z 依序排開，船尾在 -0.5 */
const WAKE = [
  -0.45, 0.01, -0.1, -0.45, 0.01, 0.1, -0.95, 0.01, 0, -0.42, 0.01, -0.15, -1.15, 0.01, -0.36,
  -0.95, 0.01, -0.2, -0.42, 0.01, 0.15, -0.95, 0.01, 0.2, -1.15, 0.01, 0.36,
]

/** 吃水線的高，以船長為 1，船身在它以下是深一階的船身色 */
const WATERLINE = 0.035

/** 甲板色往船身色調的比例，從上往下看時船身色仍是整艘的主色 */
const DECK_TINT = 0.4

/** 船身的曲面沿船長分幾站，吃水線以上的船舷分幾層 */
const HULL_GRID = { stations: 28, rows: 5 } as const

/** 帆面沿寬與高各分幾格，花紋以格為單位 */
const SAIL_GRID = [10, 8] as const

/** 帆的厚，以船長為 1 */
const SAIL_THICK = 0.008

/** 沒有對應的風格時用的船型 */
const FALLBACK: StyleKey = 'neoclassical'

/** 帆的花紋：收到一格中心的 (u, v)，u 沿帆的寬、v 由下往上，交出 true 的格是第二色 */
const PATTERNS: Record<SailPattern, (u: number, v: number) => boolean> = {
  // 直條紋：帆寬等分成五道，序號是單數的那幾道是第二色
  stripes: (u) => Math.floor(u * 5) % 2 === 1,
  // 十字：中間一直一橫
  cross: (u, v) => Math.abs(u - 0.5) < 0.1 || Math.abs(v - 0.5625) < 0.0625,
  // 橫帶：下半的一條
  band: (u, v) => v > 0.25 && v < 0.5,
  // 斜十字：對角線交叉成 X
  saltire: (u, v) => Math.abs(u - v) < 0.08 || Math.abs(u + v - 1) < 0.08,
}

/**
 * 船身線形的預設，每一種船覆寫其中幾個，長度以船長為 1：
 * - length：船長；beam：最寬處的半寬；depth：船舯從船底到船舷的高
 * - bilge：船底的半寬佔船舷半寬的幾成，愈大船底愈平；bulwark：甲板比船舷低多少；thick：舷牆的厚
 * - stern、bow：船尾與船頭。taper 是收窄段佔船長的幾成，curve 是收窄的曲線 `[a, b]`，半寬依 (1 - u^a)^b 收，tip 是最末端剩下的半寬比例，0 是尖、大於 0 是方尾
 * - stern、bow 的 rise 是船舷往這一端翹高多少，lift 是船底往這一端離水多高，power 愈大翹起愈集中在最末端
 */
const LINE: HullLine = {
  length: 1,
  beam: 0.14,
  depth: 0.11,
  bilge: 0.5,
  bulwark: 0.026,
  thick: 0.012,
  stern: {
    taper: 0.2,
    curve: [2, 0.5],
    tip: 0.55,
    rise: 0.03,
    lift: 0.01,
    power: 4,
  },
  bow: { taper: 0.42, curve: [2, 1], tip: 0, rise: 0.04, lift: 0.03, power: 4 },
}

/**
 * 每一種風格的船型，以船長為 1：
 * - line：覆寫 LINE 的船身線形
 * - paint：收到風格的顏色、黏土的固定色與船身色，交出甲板色 deck 與船舷的線 stripes，每一條線是 `[離船舷頂的上緣, 下緣, 顏色]`
 * - fit：收到 kitOf 交出的工具與規模，交出船身以外的配備
 */
const VESSELS: Record<StyleKey, VesselSpec> = {
  // 新古典：三桅帆船。船身長而低、方尾，船舷頂一道黑色的舷緣，下面一條寬的白色砲門帶與一排黑色的砲門，每一根桅疊起往上收窄的白色橫帆，桅頂之間與斜桅拉著支索，斜桅張三角帆
  // 小規模兩桅，中規模三桅、砲門更多，大規模帆疊得更高、後桅加縱帆、桅頂繫長旗、船尾插旗
  neoclassical: {
    line: {
      beam: 0.12,
      depth: 0.11,
      stern: { taper: 0.16, tip: 0.62, rise: 0.035, lift: 0, power: 5 },
      bow: { taper: 0.42, rise: 0.05, lift: 0.035, power: 4 },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.wall, 0.45),
      stripes: [
        [0.004, 0.02, colors.ink],
        [0.024, 0.058, colors.wall],
      ],
    }),
    fit: ({ colors, tone, squareRig, jib, foreAft, ports, ensign, strut, rope, put }, rank) => {
      // 每一根桅：位置、最下一張帆的寬與疊幾張
      const masts = (
        [
          [
            [0.13, 0.26, 3],
            [-0.14, 0.28, 3],
          ],
          [
            [0.2, 0.25, 3],
            [-0.03, 0.29, 3],
            [-0.25, 0.22, 2],
          ],
          [
            [0.2, 0.25, 3],
            [-0.03, 0.29, 4],
            [-0.25, 0.22, 3],
          ],
        ] as const
      )[rank]
      // 桅頂的高：和 squareRig 疊帆的算法相同，每一張帆的高是下一張的八成，最上一張之上再多一點
      const topOf = (count: number): number =>
        Array.from({ length: count }, (_, index) => 0.13 * 0.8 ** index + 0.012).reduce(
          (sum, tall) => sum + tall,
          0.14,
        ) + 0.04
      const heads = masts.map(([x, , count]): Point3 => [x, topOf(count), 0])
      return [
        // 橫帆，大規模的桅頂繫長旗
        masts.map(([x, wide, count]) =>
          squareRig(x, {
            foot: 0.14,
            tall: 0.13,
            wide,
            count,
            hex: colors.wall,
            flag: rank === 2 ? tone.sign : undefined,
          }),
        ),
        // 船頭的斜桅與三角帆，三角帆的頂接到前桅
        strut([0.4, 0.12, 0], [0.7, 0.21, 0], 0.012, colors.woodDark),
        jib([0.68, 0.205], [masts[0][0] + 0.015, 0.42], [0.43, 0.15], colors.wall),
        // 支索：斜桅的尖拉到前桅頂，每一根桅頂拉到後一根桅頂，最後一根拉到船尾
        rope([[0.7, 0.21, 0], heads[0] ?? [0, 0, 0]], 0.003, colors.ink),
        heads.slice(1).map((head, index) => rope([heads[index] ?? head, head], 0.003, colors.ink)),
        rope([heads[heads.length - 1] ?? [0, 0, 0], [-0.48, 0.15, 0]], 0.003, colors.ink),
        // 舷側一排砲門，規模愈大愈多
        ports([-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].slice(2 - rank), 0.062, colors.ink),
        // 大規模：後桅的縱帆與船尾的旗
        rank === 2 &&
          put(
            foreAft(
              [
                [-0.012, 0.15],
                [-0.22, 0.16],
                [-0.19, 0.38],
                [-0.012, 0.33],
              ],
              colors.wall,
              {
                spars: [
                  [0, 1],
                  [3, 2],
                ],
              },
            ),
            -0.25,
            0,
            0,
          ),
        rank === 2 && ensign(-0.49, 0.14, tone.sign),
      ]
    },
  },
  // 巴洛克：西班牙大帆船。高聳的船尾樓一層層往上疊、每一層一圈金邊與一排窗，船尾一面金色的尾板，船尾樓頂的金燈籠，前桅與主桅是淡金色、畫紅色斜十字的橫帆，後桅是三角帆，斜桅下吊一張小橫帆
  // 小規模的船尾樓就疊了起來，規模愈大船尾樓愈高、桅與帆愈多、燈籠愈多
  baroque: {
    line: {
      beam: 0.145,
      depth: 0.12,
      bilge: 0.45,
      stern: { taper: 0.2, tip: 0.62, rise: 0.1, lift: 0, power: 5 },
      bow: { taper: 0.4, rise: 0.06, lift: 0.04, power: 3 },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.wall, 0.35),
      stripes: [
        [0.008, 0.02, tone.ornament],
        [0.042, 0.052, tone.ornament],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        castle,
        squareRig,
        rig,
        foreAft,
        square,
        strut,
        box,
        cylinder,
        ball,
        put,
        deckAt,
      },
      rank,
    ) => {
      // 帆與金飾的顏色
      const sail = blend(colors.wall, colors.gold, 0.22)
      const gilt = tone.ornament
      // 船尾樓的每一層：前緣與高，一層比一層往後退
      const levels = (
        [
          [-0.22, 0.1],
          [-0.31, 0.065],
          [-0.38, 0.055],
          [-0.43, 0.05],
        ] as const
      ).slice(0, rank + 2)
      let floor = 0.1
      const stern = levels.map(([front, tall], index) => {
        const base = floor
        floor += tall
        // 一層：船身色的牆、近頂的一圈金邊與一排窗
        return [
          castle(-0.49, front, base, tall, hull, 0.006 + index * 0.012),
          castle(-0.49, front, base + tall - 0.02, 0.012, gilt, 0.002 + index * 0.012),
          castle(
            -0.49,
            front - 0.02,
            base + tall * 0.3,
            0.02,
            colors.window,
            0.003 + index * 0.012,
          ),
        ]
      })
      // 燈籠：船尾樓頂的金色燈籠，大規模左右再各一盞
      const lanterns = (rank === 2 ? [-0.05, 0, 0.05] : [0]).map((z) => [
        cylinder(0.005, 0.005, 0.05, colors.ink, -0.45, floor, z, 6),
        ball(0.022, gilt, -0.45, floor + 0.06, z),
      ])
      // 每一根橫帆桅：位置、帆的寬與疊幾張
      const masts = (
        [
          [[0.02, 0.3, 2]],
          [
            [0.22, 0.25, 2],
            [0.0, 0.3, 2],
          ],
          [
            [0.22, 0.25, 3],
            [0.0, 0.3, 3],
          ],
        ] as const
      )[rank]
      // 後桅的三角帆：小規模一張，大規模在船尾樓頂再加一張
      const lateens = ([[-0.28], [-0.26], [-0.26, -0.42]] as const)[rank]
      // 金色的尾板：船尾樓的後緣一整面，從船舷頂到船尾樓頂
      const transom = box(0.014, floor - 0.06, 0.2 + rank * 0.02, gilt, -0.495, 0.06, 0)
      return [
        stern,
        transom,
        lanterns,
        // 畫紅色斜十字的橫帆桅與三角帆桅，大規模的橫帆桅頂繫長旗
        masts.map(([x, wide, count]) =>
          squareRig(x, {
            foot: 0.15,
            tall: 0.14,
            wide,
            count,
            hex: sail,
            pattern: 'saltire',
            ink: colors.brick,
            flag: rank === 2 ? colors.brick : undefined,
          }),
        ),
        lateens.map((x, index) =>
          rig(
            x,
            0.46 - index * 0.04,
            foreAft(
              [
                [0.08, 0.27 + index * 0.06],
                [-0.12, 0.28 + index * 0.06],
                [-0.15, 0.48],
                [-0.15, 0.48],
              ],
              sail,
              { spars: [[0, 2]] },
            ),
          ),
        ),
        // 船頭：斜桅與斜桅下的小橫帆，中規模起有前甲板的樓與金邊
        strut([0.38, 0.13, 0], [0.68, 0.26, 0], 0.013, colors.woodDark),
        put(square(0.11, 0.2, 0.17, sail), 0.57, 0, 0),
        rank >= 1 && [
          castle(0.18, 0.38, deckAt(0.28) - 0.01, 0.06, hull, 0.008),
          castle(0.18, 0.38, deckAt(0.28) + 0.03, 0.012, gilt, 0.004),
        ],
      ]
    },
  },
  // 哥德：柯克船。短而深的船身、直的船艏柱，一根桅上一張灰白條紋的大橫帆與一面紅旗，船尾的城樓近頂一圈灰石與城垛；中規模起船頭也有城樓、桅上有瞭望台，大規模城樓更高、加斜桅、旗更長
  gothic: {
    line: {
      length: 0.92,
      beam: 0.165,
      depth: 0.14,
      bilge: 0.4,
      stern: {
        taper: 0.2,
        curve: [1.4, 1],
        tip: 0.3,
        rise: 0.04,
        lift: 0.02,
        power: 3,
      },
      bow: {
        taper: 0.28,
        curve: [1.4, 1],
        tip: 0,
        rise: 0.05,
        lift: 0.075,
        power: 2,
      },
    },
    paint: (tone, colors, hull) => ({
      deck: blend(colors.wood, colors.wall, 0.3),
      stripes: [
        [0.035, 0.042, shade(hull, 0.84)],
        [0.07, 0.077, shade(hull, 0.84)],
      ],
    }),
    fit: (
      { colors, tone, hull, castle, squareRig, strut, box, cylinder, deckAt, topAt, sideAt },
      rank,
    ) => {
      // 城樓的灰石、城樓的高與桅高
      const stone = tone.wall
      const tall = ([0.08, 0.09, 0.13] as const)[rank]
      // 一排城垛：沿著兩側的船舷排開的小方塊
      const merlons = (xs: readonly number[], y: number, inset: number): Mesh[] =>
        [-1, 1].flatMap((side) =>
          xs.map((x) =>
            box(0.028, 0.03, 0.024, stone, x, y, side * (sideAt(x, topAt(x)) - inset - 0.012)),
          ),
        )
      const aft = deckAt(-0.34) - 0.02
      const fore = deckAt(0.32) - 0.02
      const mastTop = 0.62
      return [
        // 船尾的城樓：船身色的牆、近頂一圈灰石與城垛
        castle(-0.455, -0.2, aft, tall, hull, 0.006),
        castle(-0.455, -0.2, aft + tall - 0.03, 0.03, stone, 0.002),
        merlons([-0.41, -0.33, -0.25], aft + tall, 0.004),
        // 一張條紋的大橫帆
        squareRig(0.0, {
          foot: 0.2,
          tall: 0.3,
          wide: 0.42,
          count: 1,
          hex: colors.wall,
          pattern: 'stripes',
          ink: tone.roof,
          height: mastTop,
          flag: colors.brick,
          flagLong: rank === 2 ? 0.22 : 0.1,
        }),
        // 船尾舵
        box(0.035, 0.13, 0.014, colors.woodDark, -0.47, 0.0, 0),
        // 中規模起：船頭的城樓與城垛、桅上的瞭望台
        rank >= 1 && [
          castle(0.22, 0.44, fore, tall * 0.8, hull, 0.006),
          castle(0.22, 0.44, fore + tall * 0.8 - 0.03, 0.03, stone, 0.002),
          merlons([0.26, 0.34], fore + tall * 0.8, 0.004),
        ],
        rank >= 1 && cylinder(0.04, 0.03, 0.045, stone, 0, mastTop - 0.075, 0, 12),
        // 大規模：斜桅
        rank === 2 && strut([0.4, 0.17, 0], [0.6, 0.26, 0], 0.012, colors.woodDark),
      ]
    },
  },
  // 都鐸：卡拉克帆船。圓的船尾、高而往前懸出的三角形前樓，樓的上緣一圈米白的牆帶與深色的橡木，兩樓之間的船舷一排綠白相間的方盾，主桅張紅十字的橫帆，後桅是三角帆
  // 每一根桅頂都繫一條綠色或白色的長旗；規模愈大前樓與尾樓愈高、桅愈多，大規模的橫帆桅頂改繫紅色的長旗、旗更長
  tudor: {
    line: {
      beam: 0.155,
      depth: 0.12,
      bilge: 0.45,
      stern: {
        taper: 0.26,
        curve: [2, 0.5],
        tip: 0,
        rise: 0.07,
        lift: 0.01,
        power: 4,
      },
      bow: { taper: 0.35, curve: [2, 0.9], rise: 0.07, lift: 0.04, power: 3 },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.wall, 0.4),
      stripes: [[0.012, 0.026, tone.timber]],
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        castle,
        extrude,
        squareRig,
        rig,
        foreAft,
        pennant,
        box,
        group,
        put,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 橡木的顏色與都鐸的綠
      const oak = tone.timber
      const green = colors.leaf3
      // 一層前樓：俯看是往前懸出船頭的三角形，船身色的牆、米白的牆帶與橡木的頂
      const forecastle = (
        back: number,
        half: number,
        nose: number,
        y: number,
        tall: number,
      ): Group => {
        // 三角形的輪廓往外多出 grow，每一層依它擠出，牆帶與橡木比牆多出一點
        const outline = (grow: number): Point2[] => [
          [back, -half - grow],
          [nose + grow, 0],
          [back, half + grow],
        ]
        const layer = (grow: number, height: number, hex: string, base: number): Mesh =>
          put(
            extrude(
              `fore${cacheKeyOf([back, half, nose, grow, height])}`,
              outline(grow),
              height,
              hex,
            ),
            0,
            base,
            0,
          )
        return group(
          layer(0, tall, hull, y),
          layer(0.004, 0.026, tone.wall, y + tall - 0.044),
          layer(0.006, 0.012, oak, y + tall - 0.018),
        )
      }
      const sail = colors.wall
      // 船尾樓：每一層的前緣與高
      const aft = (
        [
          [-0.22, 0.09],
          [-0.32, 0.06],
        ] as const
      ).slice(0, rank === 0 ? 1 : 2)
      let floor = deckAt(-0.3) - 0.02
      const stern = aft.map(([front, tall], index) => {
        const base = floor
        floor += tall
        // 一層：船身色的牆、米白的牆帶與橡木的線
        return [
          castle(-0.48, front, base, tall, hull, 0.006 + index * 0.014),
          castle(-0.48, front, base + tall - 0.044, 0.026, tone.wall, 0.002 + index * 0.014),
          castle(-0.48, front, base + tall - 0.018, 0.012, oak, index * 0.014),
        ]
      })
      // 前樓：中規模起多疊一層
      const bow = deckAt(0.3) - 0.02
      const fore = [
        forecastle(0.16, 0.13, 0.6, bow, 0.09),
        rank >= 1 && forecastle(0.24, 0.09, 0.56, bow + 0.09, 0.06),
      ]
      // 每一根橫帆桅：位置、最下一張帆的高、寬與疊幾張
      const masts = (
        [
          [[0.02, 0.16, 0.3, 2]],
          [
            [0.3, 0.26, 0.2, 1],
            [0.0, 0.16, 0.3, 2],
          ],
          [
            [0.3, 0.26, 0.2, 2],
            [0.0, 0.16, 0.3, 3],
          ],
        ] as const
      )[rank]
      // 三角帆的桅：主桅之後一根，大規模在船尾樓頂再一根
      const lateens = ([[-0.27], [-0.26], [-0.26, -0.42]] as const)[rank]
      return [
        stern,
        fore,
        // 紅十字的橫帆桅與三角帆桅，每一根桅頂繫長旗，大規模的橫帆桅頂是紅色的
        masts.map(([x, foot, wide, count]) =>
          squareRig(x, {
            foot,
            tall: 0.15,
            wide,
            count,
            hex: sail,
            pattern: 'cross',
            ink: colors.brick,
            flag: rank === 2 ? colors.brick : green,
            flagLong: rank === 2 ? 0.28 : 0.22,
          }),
        ),
        lateens.map((x, index) =>
          rig(x, 0.48 - index * 0.06, [
            foreAft(
              [
                [0.09, 0.26 + index * 0.05],
                [-0.12, 0.27 + index * 0.05],
                [-0.16, 0.5 - index * 0.04],
                [-0.16, 0.5 - index * 0.04],
              ],
              sail,
              { spars: [[0, 2]] },
            ),
            pennant(0.48 - index * 0.06, colors.wall, 0.2),
          ]),
        ),
        // 兩樓之間的船舷：一排綠白相間的方盾
        [-1, 1].flatMap((side) =>
          [-0.16, -0.1, -0.04, 0.02, 0.08, 0.14].map((x, index) =>
            box(
              0.05,
              0.04,
              0.008,
              index % 2 ? colors.wall : green,
              x,
              topAt(x) - 0.026,
              side * (sideAt(x, topAt(x) - 0.01) + 0.004),
            ),
          ),
        ),
      ]
    },
  },
  // 北歐：長船。細長低矮的船身，兩端高高翹起，船頭是金色的龍頭、船尾捲成一圈，船舷一排圓盾，一張紅白直條紋的橫帆，兩側伸出槳；規模愈大盾與槳愈多、帆愈大，中規模起船尾有舵槳，大規模船尾搭一頂帳篷、桅頂加金色的風向旗
  nordic: {
    line: {
      beam: 0.095,
      depth: 0.075,
      bilge: 0.3,
      bulwark: 0.014,
      thick: 0.009,
      stern: {
        taper: 0.4,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.2,
        lift: 0.14,
        power: 8,
      },
      bow: {
        taper: 0.42,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.25,
        lift: 0.17,
        power: 8,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [[0.006, 0.014, tone.trim]],
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        squareRig,
        shields,
        oars,
        rope,
        ball,
        box,
        ring,
        cylinder,
        gable,
        put,
        group,
        deckAt,
      },
      rank,
    ) => {
      // 圓盾的數量與位置、槳在盾之間，以及金飾的顏色
      const count = ([4, 6, 8] as const)[rank]
      const spots = Array.from(
        { length: count },
        (_, index) => -0.26 + (0.52 * index) / (count - 1),
      )
      const gaps = spots.slice(1).map((x, index) => (x + (spots[index] ?? x)) / 2)
      const gilt = tone.ornament
      // 船尾的捲：接在尾柱頂上往前捲
      const curl = put(ring(0.026, 0.009, hull, Math.PI * 1.5), -0.474, 0.276, 0)
      curl.rotation.z = -Math.PI / 2
      return [
        // 圓盾與槳：盾排在船舷，槳從盾之間伸出
        shields(spots, [tone.wall, colors.wall, gilt]),
        oars(gaps, { reach: 0.17 }),
        // 一張直條紋的橫帆
        squareRig(0.0, {
          foot: 0.13,
          tall: ([0.22, 0.25, 0.28] as const)[rank],
          wide: ([0.3, 0.34, 0.38] as const)[rank],
          count: 1,
          hex: colors.wall,
          pattern: 'stripes',
          ink: tone.wall,
          flag: rank === 2 ? gilt : undefined,
          flagLong: 0.07,
        }),
        // 龍頭：從船艏柱頂伸出的頸、頭與往前的嘴
        rope(
          [
            [0.49, 0.29, 0],
            [0.505, 0.33, 0],
            [0.53, 0.355, 0],
          ],
          0.012,
          gilt,
        ),
        ball(0.022, gilt, 0.54, 0.36, 0),
        box(0.04, 0.016, 0.022, gilt, 0.565, 0.348, 0),
        curl,
        // 中規模起：船尾右舷的舵槳
        rank >= 1 &&
          group(
            cylinder(0.008, 0.008, 0.2, colors.woodDark, -0.38, 0.0, 0.06, 6),
            box(0.05, 0.07, 0.012, colors.woodDark, -0.39, 0.0, 0.064),
          ),
        // 大規模：船尾甲板上紅白的帳篷
        rank === 2 &&
          put(gable(0.13, 0.14, 0.08, tone.wall), -0.2, deckAt(-0.2) - 0.004, 0).rotateY(
            Math.PI / 2,
          ),
      ]
    },
  },
  // 美式：明輪蒸汽船。平底寬扁的船身，粉白的艙一層層疊起，前方高高的黑煙囪、頂上金色的冠，船尾一座紅色的明輪；規模愈大艙愈多層、煙囪愈高，中規模起煙囪並排兩根、有駕駛台，大規模船頭插旗
  american: {
    line: {
      beam: 0.16,
      depth: 0.08,
      bilge: 0.85,
      bulwark: 0.008,
      thick: 0.008,
      stern: { taper: 0.1, tip: 0.8, rise: 0, lift: 0, power: 4 },
      bow: { taper: 0.34, rise: 0.025, lift: 0.015, power: 3 },
    },
    paint: (tone, colors) => ({
      deck: colors.wallShade,
      stripes: [[0, 0.01, tone.trim]],
    }),
    fit: ({ colors, tone, hull, frustum, box, bar, cylinder, ring, put, group, ensign }, rank) => {
      // 每一層艙：後緣、前緣、寬與高
      const tiers = (
        [
          [-0.4, 0.2, 0.26, 0.065],
          [-0.32, 0.1, 0.22, 0.055],
          [-0.16, 0.06, 0.13, 0.045],
        ] as const
      ).slice(0, rank + 1)
      let floor = 0.072
      const plate = blend(colors.wall, hull, DECK_TINT)
      const decks = tiers.map(([from, to, wide, tall]) => {
        const [middle, base] = [(from + to) / 2, floor]
        floor += tall + 0.01
        // 一層：粉色的牆、一排窗與往外伸的樓板，樓板和甲板一樣往船身色調
        return [
          box(to - from, tall, wide, tone.wall, middle, base, 0),
          bar(to - from - 0.03, 0.018, wide + 0.004, colors.window, middle, base + tall * 0.35, 0),
          box(to - from + 0.04, 0.01, wide + 0.03, plate, middle, base + tall, 0),
        ]
      })
      // 煙囪：小規模一根，中規模起並排兩根，頂上一圈往外張的金冠
      const rise = ([0.32, 0.4, 0.48] as const)[rank]
      const stacks = (rank === 0 ? [0] : [-0.045, 0.045]).map((z) => [
        cylinder(0.016, 0.018, rise, colors.ink, 0.13, 0.07, z, 10),
        cylinder(0.028, 0.017, 0.035, tone.ornament, 0.13, 0.07 + rise - 0.01, z, 10),
      ])
      // 船尾的明輪：兩圈輪框、六片槳板、輪軸，兩根橫樑接到船尾
      const radius = ([0.065, 0.075, 0.085] as const)[rank]
      const hub = [-0.5 - radius * 0.9, radius + 0.004] as const
      const paddles = Array.from({ length: 6 }, (_, index) => {
        const turn = (index * Math.PI) / 3
        const board = bar(radius * 0.5, 0.012, 0.2, tone.door)
        board.position.set(
          hub[0] + Math.cos(turn) * radius * 0.7,
          hub[1] + Math.sin(turn) * radius * 0.7,
          0,
        )
        board.rotation.z = turn
        return board
      })
      const axle = cylinder(0.012, 0.012, 0.25, colors.ink, 0, 0, 0, 8)
      axle.rotation.x = Math.PI / 2
      axle.position.set(hub[0], hub[1], 0)
      const wheel = [
        [-0.1, 0.1].map((z) => put(ring(radius, 0.006, tone.door), hub[0], hub[1], z)),
        paddles,
        axle,
        [-0.11, 0.11].map((z) =>
          bar(
            -hub[0] - 0.42,
            0.014,
            0.014,
            colors.woodDark,
            (hub[0] - 0.42) / 2,
            hub[1] - 0.007,
            z,
          ),
        ),
      ]
      // 駕駛台：中規模起在最上層的前端，白牆與四坡頂
      const top = tiers[tiers.length - 1] ?? [0, 0, 0, 0]
      const pilot =
        rank >= 1 &&
        group(
          box(0.06, 0.045, 0.06, colors.wall, top[1] - 0.04, floor, 0),
          bar(0.062, 0.014, 0.062, colors.window, top[1] - 0.04, floor + 0.024, 0),
          frustum(0.09, 0.09, 0.035, 0.85, tone.roof, top[1] - 0.04, floor + 0.045, 0),
        )
      return [decks, stacks, wheel, pilot, rank === 2 && ensign(0.44, 0.06, colors.coral)]
    },
  },
  // 地中海：三角帆漁船。兩頭尖的小船，船頭與船尾各豎一根藍色的柱，黃線與藍帶的船舷，一張白色的三角帆，船尾堆著漁網、豎一盞漁燈；中規模起加船頭的小三角帆與魚箱，大規模再加一根後桅與船頭的漁燈
  mediterranean: {
    line: {
      length: 0.9,
      beam: 0.15,
      depth: 0.1,
      bilge: 0.45,
      stern: {
        taper: 0.38,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.05,
        lift: 0.02,
        power: 4,
      },
      bow: {
        taper: 0.4,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.06,
        lift: 0.03,
        power: 4,
      },
    },
    paint: (tone, colors) => ({
      deck: tone.deck,
      stripes: [
        [0, 0.012, colors.gold],
        [0.026, 0.046, tone.band],
      ],
    }),
    fit: (
      { colors, tone, rig, foreAft, jib, ball, box, cylinder, strut, group, topAt, deckAt },
      rank,
    ) => {
      // 漁燈：一根桿、金色的燈罩與頂罩，豎在中線旁，避開帆
      const lamp = (x: number): Group =>
        group(
          cylinder(0.005, 0.006, 0.2, colors.ink, x, deckAt(x), -0.05, 6),
          cylinder(0.024, 0.016, 0.035, colors.gold, x, deckAt(x) + 0.2, -0.05, 10),
          cylinder(0.006, 0.028, 0.014, colors.ink, x, deckAt(x) + 0.235, -0.05, 10),
        )
      const net = ball(0.06, colors.teal, -0.26, deckAt(-0.26) + 0.01, 0)
      net.scale.set(1.3, 0.5, 1.1)
      return [
        // 船頭與船尾的柱
        [0.442, -0.442].map((x) =>
          cylinder(0.008, 0.011, 0.08, tone.band, x, topAt(x) - 0.012, 0, 8),
        ),
        // 主桅的三角帆
        rig(
          0.06,
          0.3,
          foreAft(
            [
              [0.3, 0.14],
              [-0.24, 0.15],
              [-0.3, 0.48],
              [-0.3, 0.48],
            ],
            colors.wall,
            { spars: [[0, 2]] },
          ),
          { lean: 0.06 },
        ),
        net,
        lamp(-0.36),
        // 中規模起：斜桅與船頭的小三角帆、魚箱
        rank >= 1 && [
          strut([0.38, 0.13, 0], [0.56, 0.17, 0], 0.01, colors.woodDark),
          jib([0.55, 0.17], [0.08, 0.3], [0.35, 0.15], colors.wall),
        ],
        rank >= 1 && [
          box(0.06, 0.04, 0.07, colors.wood, -0.12, deckAt(-0.12), 0.04),
          box(0.06, 0.04, 0.07, colors.amber, -0.14, deckAt(-0.12), -0.04),
        ],
        // 大規模：後桅的小三角帆與船頭的漁燈
        rank === 2 && [
          rig(
            -0.24,
            0.26,
            foreAft(
              [
                [0.12, 0.14],
                [-0.1, 0.15],
                [-0.14, 0.38],
                [-0.14, 0.38],
              ],
              colors.wall,
              { spars: [[0, 2]] },
            ),
            { lean: 0.04 },
          ),
          lamp(0.3),
        ],
      ]
    },
  },
  // 摩爾：阿拉伯三角帆船。長而往前斜伸的船頭、高的方尾與後甲板，青綠的船舷帶，往前傾的桅繫前緣短、後角高聳的米黃三角帆；中規模起加後桅與旗，大規模後甲板上加一間青綠窗帶的艙、燈籠與貨袋
  moorish: {
    line: {
      beam: 0.14,
      depth: 0.115,
      bilge: 0.4,
      stern: {
        taper: 0.2,
        curve: [2, 0.6],
        tip: 0.5,
        rise: 0.11,
        lift: 0,
        power: 4,
      },
      bow: {
        taper: 0.45,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.07,
        lift: 0.1,
        power: 2.2,
      },
    },
    paint: (tone) => ({
      deck: tone.deck,
      stripes: [[0.012, 0.03, tone.band]],
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        castle,
        rig,
        foreAft,
        pennant,
        box,
        bar,
        ball,
        cylinder,
        group,
        deckAt,
      },
      rank,
    ) => {
      // 帆的顏色與後甲板的高
      const sail = blend(tone.wall, colors.amber, 0.18)
      const poop = deckAt(-0.4) - 0.01
      return [
        // 後甲板：船身色的台與近頂一圈青綠的飾帶
        castle(-0.49, -0.24, poop - 0.03, 0.06, hull, 0.004),
        castle(-0.49, -0.24, poop + 0.008, 0.014, tone.band, 0),
        // 主桅：往前傾，長長的帆桁撐起前緣短、後角高聳的帆
        rig(
          0.1,
          0.46,
          [
            foreAft(
              [
                [0.42, 0.17],
                [-0.24, 0.19],
                [-0.38, 0.72],
                [0.4, 0.27],
              ],
              sail,
              { spars: [[3, 2]] },
            ),
            rank >= 1 && pennant(0.46, tone.band, 0.1),
          ],
          { lean: 0.16 },
        ),
        // 中規模起：後桅的小三角帆
        rank >= 1 &&
          rig(
            -0.3,
            0.34,
            foreAft(
              [
                [0.14, poop + 0.06],
                [-0.12, poop + 0.07],
                [-0.19, 0.46],
                [-0.19, 0.46],
              ],
              sail,
              { spars: [[0, 2]] },
            ),
            { lean: 0.12 },
          ),
        // 大規模：後甲板上青綠窗帶的艙、燈籠與甲板上的貨袋
        rank === 2 &&
          group(
            box(0.1, 0.06, 0.16, colors.wall, -0.42, poop + 0.034, 0),
            bar(0.07, 0.03, 0.164, tone.band, -0.42, poop + 0.05, 0),
            cylinder(0.005, 0.005, 0.06, colors.ink, -0.47, poop + 0.094, 0, 6),
            ball(0.018, colors.gold, -0.47, poop + 0.16, 0),
          ),
        rank === 2 &&
          [-0.05, 0.05].map((z, index) =>
            ball(0.035, colors.wallShade, 0.22 - index * 0.05, deckAt(0.2) + 0.02, z),
          ),
      ]
    },
  },
  // 熱帶：舷外浮桿獨木舟。細長的獨木舟，一側用兩根橫桿接一根浮木，一張往上張開的蟹爪帆；中規模起橫桿上鋪平台、多一籃貨，大規模平台上搭一間茅草小屋、再加一張蟹爪帆
  tropical: {
    line: {
      beam: 0.055,
      depth: 0.075,
      bilge: 0.35,
      bulwark: 0.014,
      thick: 0.008,
      stern: {
        taper: 0.45,
        curve: [1.5, 1],
        tip: 0,
        rise: 0.05,
        lift: 0.025,
        power: 5,
      },
      bow: {
        taper: 0.45,
        curve: [1.5, 1],
        tip: 0,
        rise: 0.07,
        lift: 0.035,
        power: 5,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.woodDark,
      stripes: [[0, 0.012, tone.trim]],
    }),
    fit: ({ colors, tone, hullOf, claw, strut, box, cylinder, gable, put, group, topAt }, rank) => {
      // 舷外的浮木與帆的顏色
      const float = put(
        hullOf(
          'float',
          {
            length: 0.62,
            beam: 0.026,
            depth: 0.045,
            bilge: 0.4,
            bulwark: 0.004,
            thick: 0.004,
            stern: {
              taper: 0.4,
              curve: [1.6, 1],
              tip: 0,
              rise: 0.015,
              lift: 0.01,
              power: 4,
            },
            bow: {
              taper: 0.4,
              curve: [1.6, 1],
              tip: 0,
              rise: 0.02,
              lift: 0.012,
              power: 4,
            },
          },
          undefined,
        ),
        0,
        0,
        0.25,
      )
      const sail = blend(tone.roof, colors.wall, 0.25)
      return [
        // 浮木與兩根橫桿，橫桿兩端各一根短柱接到浮木
        float,
        [-0.14, 0.14].map((x) => [
          strut([x, topAt(x) + 0.004, -0.02], [x, 0.07, 0.25], 0.012, colors.woodDark),
          cylinder(0.006, 0.006, 0.035, colors.woodDark, x, 0.04, 0.25, 6),
        ]),
        // 蟹爪帆
        claw(0.18, topAt(0.18) - 0.01, 0.54, sail, colors.woodDark),
        // 船尾的舵槳
        strut([-0.38, topAt(-0.38) + 0.05, 0.02], [-0.5, 0.0, 0.05], 0.01, colors.woodDark),
        // 中規模起：橫桿上的平台與一籃貨
        rank >= 1 && box(0.34, 0.012, 0.17, tone.beam, 0, topAt(0) + 0.012, 0.1),
        rank === 1 && cylinder(0.035, 0.028, 0.045, tone.roof, -0.04, topAt(0) + 0.024, 0.12, 10),
        // 大規模：平台上的茅草小屋與第二張蟹爪帆
        rank === 2 &&
          group(
            box(0.12, 0.05, 0.1, tone.wall, -0.04, topAt(0) + 0.024, 0.11),
            put(gable(0.15, 0.14, 0.07, tone.roof), -0.04, topAt(0) + 0.074, 0.11),
          ),
        rank === 2 && claw(-0.24, topAt(-0.24) - 0.01, 0.38, sail, colors.woodDark),
      ]
    },
  },
  // 唐：樓船。寬平的方頭船身，甲板上疊起一層層白牆紅柱的樓閣，每一層一個灰瓦的四坡頂與金色的脊飾，兩側伸出槳；規模愈大樓愈多層、槳愈多，船頭豎一面紅旗，中規模起船尾也豎，大規模甲板圍一圈女牆
  tang: {
    line: {
      beam: 0.16,
      depth: 0.1,
      bilge: 0.75,
      stern: { taper: 0.15, tip: 0.62, rise: 0.06, lift: 0.01, power: 4 },
      bow: {
        taper: 0.2,
        curve: [2, 0.6],
        tip: 0.5,
        rise: 0.06,
        lift: 0.03,
        power: 4,
      },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.wall, 0.4),
      stripes: [[0.008, 0.026, tone.trim]],
    }),
    fit: ({ colors, tone, frustum, oars, box, bar, ball, cylinder, group, deckAt }, rank) => {
      // 每一層樓：長、寬與牆高
      const storeys = (
        [
          [0.48, 0.21, 0.085],
          [0.32, 0.15, 0.075],
          [0.18, 0.1, 0.065],
        ] as const
      ).slice(0, rank + 1)
      let floor = deckAt(0) - 0.005
      const tower = storeys.map(([long, wide, tall]) => {
        const base = floor
        const eave = base + tall
        floor = eave + 0.03
        // 一層：白牆、四角的紅柱、四坡頂、屋脊與脊兩端的金飾
        return [
          box(long, tall, wide, tone.wall, -0.04, base, 0),
          [-1, 1].flatMap((sx) =>
            [-1, 1].map((sz) =>
              box(
                0.02,
                tall,
                0.02,
                tone.post,
                -0.04 + sx * (long / 2 - 0.006),
                base,
                sz * (wide / 2 - 0.006),
              ),
            ),
          ),
          frustum(long + 0.06, wide + 0.06, 0.06, 0.7, tone.roof, -0.04, eave, 0),
          bar((long + 0.06) * 0.32, 0.012, 0.014, tone.ridge, -0.04, eave + 0.058, 0),
          [-1, 1].map((sx) =>
            ball(0.013, tone.ornament, -0.04 + sx * (long + 0.06) * 0.16, eave + 0.076, 0),
          ),
        ]
      })
      const count = ([3, 4, 5] as const)[rank]
      // 一面旗：一根桿繫一面長條的紅旗
      const banner = (x: number): Group =>
        group(
          cylinder(0.005, 0.006, 0.26, colors.woodDark, x, deckAt(x), 0, 6),
          box(0.045, 0.11, 0.006, tone.trim, x - 0.026, deckAt(x) + 0.14, 0),
        )
      return [
        // 樓閣、兩側的槳與船頭的旗，中規模起船尾也豎旗
        tower,
        oars(
          Array.from({ length: count }, (_, index) => -0.24 + (0.48 * index) / (count - 1)),
          { reach: 0.15 },
        ),
        banner(0.4),
        rank >= 1 && banner(-0.42),
        // 大規模：沿兩側船舷的女牆與紅色的壓頂
        rank === 2 &&
          [-1, 1].map((side) =>
            group(
              box(0.62, 0.03, 0.012, tone.wall, -0.02, deckAt(0), side * 0.145),
              box(0.62, 0.008, 0.016, tone.trim, -0.02, deckAt(0) + 0.03, side * 0.145),
            ),
          ),
      ]
    },
  },
  // 閩南：福船。方頭高尾的深船身，船頭兩側畫一對眼睛，船舷一道白帶，赭紅的硬帆上一條條橫的帆骨，船尾一間小屋；中規模起加前桅與長旗，大規模再加船尾的後桅
  minnan: {
    line: {
      beam: 0.155,
      depth: 0.12,
      bilge: 0.5,
      stern: { taper: 0.18, tip: 0.66, rise: 0.12, lift: 0, power: 4 },
      bow: {
        taper: 0.25,
        curve: [2, 0.75],
        tip: 0.35,
        rise: 0.08,
        lift: 0.05,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.wall, 0.4),
      stripes: [[0.01, 0.032, colors.wall]],
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        castle,
        rig,
        junk,
        eyes,
        pennant,
        box,
        gable,
        put,
        group,
        deckAt,
        topAt,
      },
      rank,
    ) => {
      // 帆與帆骨的顏色、船尾小屋的底與高
      const sail = blend(tone.wall, colors.woodDark, 0.3)
      const ribs = colors.woodDark
      const house = deckAt(-0.38) - 0.02
      const tall = rank === 0 ? 0.05 : 0.07
      return [
        // 船頭的一對眼睛
        eyes(0.4, topAt(0.4) - 0.052, 0.024),
        // 主桅的硬帆
        rig(0.0, 0.64, [
          junk(
            [
              [0.1, 0.17],
              [-0.2, 0.16],
              [-0.24, 0.6],
              [0.08, 0.54],
            ],
            sail,
            ribs,
            5,
          ),
          rank >= 1 && pennant(0.64, colors.brick, 0.12),
        ]),
        // 船尾的小屋：船身色的牆與屋頂
        castle(-0.49, -0.27, house, tall, hull, 0.012),
        put(gable(0.24, 0.24, 0.05, tone.roof), -0.38, house + tall, 0),
        // 船尾舵
        box(0.04, 0.14, 0.014, colors.woodDark, -0.5, 0.0, 0),
        // 中規模起：往前傾的前桅
        rank >= 1 &&
          rig(
            0.3,
            0.46,
            [
              junk(
                [
                  [0.08, 0.16],
                  [-0.14, 0.15],
                  [-0.17, 0.43],
                  [0.06, 0.39],
                ],
                sail,
                ribs,
                4,
              ),
              pennant(0.46, colors.brick, 0.08),
            ],
            { lean: 0.1 },
          ),
        // 大規模：船尾樓頂的後桅
        rank === 2 &&
          group(
            rig(
              -0.4,
              0.56,
              junk(
                [
                  [0.04, 0.32],
                  [-0.12, 0.31],
                  [-0.14, 0.52],
                  [0.03, 0.49],
                ],
                sail,
                ribs,
                3,
              ),
            ),
          ),
      ]
    },
  },
  // 日式：屋形船。低長的平底船，甲板上一間障子牆的長艙，深色的格條與灰瓦的屋頂，屋簷下繫紅燈籠，船尾一根撐篙；規模愈大艙愈長、燈籠愈多，中規模起艙前繫暖簾、屋頂前端立招牌、船頭繫燈，大規模屋頂上加欄杆圍起的露台與幟
  japanese: {
    line: {
      beam: 0.12,
      depth: 0.08,
      bilge: 0.75,
      bulwark: 0.012,
      thick: 0.01,
      stern: { taper: 0.14, tip: 0.62, rise: 0.012, lift: 0, power: 4 },
      bow: {
        taper: 0.35,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.07,
        lift: 0.04,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [[0, 0.01, tone.trim]],
    }),
    fit: ({ colors, tone, frustum, box, bar, ball, cylinder, strut, group, deckAt }, rank) => {
      // 長艙的前後緣、地板與屋簷的高，以及一側繫幾盞燈籠
      const [from, to] = (
        [
          [-0.3, 0.1],
          [-0.4, 0.2],
          [-0.4, 0.2],
        ] as const
      )[rank]
      const [middle, long] = [(from + to) / 2, to - from]
      const floor = deckAt(0) - 0.004
      const eave = floor + 0.085
      const lanterns = ([2, 3, 4] as const)[rank]
      // 一盞燈籠：略長的紅球
      const lamp = (x: number, y: number, z: number): Mesh => {
        const one = ball(0.019, tone.post, x, y, z)
        one.scale.y = 1.25
        return one
      }
      return [
        // 長艙：障子的牆、一排深色的格條與簷下的橫條
        box(long, 0.085, 0.18, tone.paper, middle, floor, 0),
        Array.from({ length: rank === 0 ? 4 : 6 }, (_, index) =>
          bar(
            0.008,
            0.085,
            0.184,
            tone.trim,
            from + (long * (index + 0.5)) / (rank === 0 ? 4 : 6),
            floor,
            0,
          ),
        ),
        bar(long + 0.004, 0.014, 0.186, tone.trim, middle, eave - 0.014, 0),
        // 屋頂：低的四坡頂與屋脊
        frustum(long + 0.06, 0.22, 0.04, 0.5, tone.roof, middle, eave, 0),
        bar((long + 0.06) * 0.5, 0.01, 0.012, tone.trim, middle, eave + 0.038, 0),
        // 簷下兩側的燈籠
        [-1, 1].flatMap((side) =>
          Array.from({ length: lanterns }, (_, index) =>
            lamp(from + 0.04 + ((long - 0.08) * index) / (lanterns - 1), eave - 0.02, side * 0.114),
          ),
        ),
        // 船尾的撐篙
        strut([-0.44, 0.02, 0.07], [-0.32, 0.36, 0.09], 0.008, colors.wood),
        // 中規模起：艙前的暖簾與船頭的燈
        rank >= 1 &&
          box(0.006, 0.035, 0.12, blend(colors.blue, colors.ink, 0.4), to + 0.003, eave - 0.05, 0),
        rank >= 1 &&
          group(
            box(0.014, 0.05, 0.13, colors.wall, to - 0.01, eave + 0.02, 0),
            box(0.016, 0.012, 0.134, tone.post, to - 0.01, eave + 0.064, 0),
          ),
        rank >= 1 &&
          group(
            cylinder(0.004, 0.005, 0.12, colors.woodDark, 0.4, deckAt(0.4), 0, 6),
            lamp(0.4, deckAt(0.4) + 0.105, 0.0),
          ),
        // 大規模：屋頂的露台欄杆與船尾的幟
        rank === 2 &&
          [-1, 1].map((side) =>
            group(
              box(long - 0.04, 0.008, 0.008, tone.post, middle, eave + 0.07, side * 0.08),
              [from + 0.04, middle, to - 0.04].map((x) =>
                box(0.008, 0.04, 0.008, tone.post, x, eave + 0.034, side * 0.08),
              ),
            ),
          ),
        rank === 2 &&
          group(
            cylinder(0.004, 0.005, 0.3, colors.woodDark, -0.44, deckAt(-0.44), -0.05, 6),
            box(0.04, 0.14, 0.005, colors.wall, -0.418, deckAt(-0.44) + 0.15, -0.05),
            box(0.04, 0.03, 0.006, tone.post, -0.418, deckAt(-0.44) + 0.25, -0.05),
          ),
      ]
    },
  },
  // 埃及：紙莎草船。蘆葦束成的船身兩端高高翹起，頂上是金色的紙莎草花，一張高窄的帆，船尾一支舵槳；中規模起改成兩腳的人字桅繫寬帆、左右的舵槳、船中一座小亭，大規模兩側再加划槳
  egyptian: {
    line: {
      beam: 0.1,
      depth: 0.065,
      bilge: 0.3,
      bulwark: 0.01,
      thick: 0.01,
      stern: {
        taper: 0.42,
        curve: [1.4, 1],
        tip: 0,
        rise: 0.27,
        lift: 0.21,
        power: 6,
      },
      bow: {
        taper: 0.42,
        curve: [1.4, 1],
        tip: 0,
        rise: 0.18,
        lift: 0.13,
        power: 6,
      },
    },
    paint: (tone, colors, hull) => ({
      deck: blend(colors.wood, colors.gold, 0.35),
      stripes: [
        [0.018, 0.024, shade(hull, 0.84)],
        [0.036, 0.042, shade(hull, 0.84)],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        rig,
        square,
        oars,
        strut,
        box,
        bar,
        cylinder,
        plate,
        put,
        group,
        topAt,
        deckAt,
      },
      rank,
    ) => {
      // 金飾的顏色與舵槳繫在哪幾側
      const gilt = tone.ridge
      const sides = rank === 0 ? [1] : [-1, 1]
      return [
        // 兩端的紙莎草花
        cylinder(0.032, 0.008, 0.045, gilt, 0.5, topAt(0.5) - 0.012, 0, 12),
        cylinder(0.036, 0.008, 0.05, gilt, -0.5, topAt(-0.5) - 0.012, 0, 12),
        // 帆：小規模是一根桅繫高窄的帆，中規模起是人字桅繫寬帆，帆的上下各一根桁
        rank === 0 && rig(0.04, 0.52, square(0.14, 0.46, 0.17, colors.wall, { taper: 1 })),
        rank >= 1 &&
          group(
            [-1, 1].map((side) =>
              strut(
                [0.04, deckAt(0.04) - 0.01, side * 0.05],
                [0.04, 0.56, 0],
                0.011,
                colors.woodDark,
              ),
            ),
            put(
              group(
                square(0.22, 0.5, 0.36, colors.wall, { taper: 1.05 }),
                bar(0.013, 0.013, 0.36, colors.woodDark, 0.014, 0.214, 0),
              ),
              0.04,
              0,
              0,
            ),
          ),
        // 船尾的舵槳
        sides.map((side) => [
          strut(
            [-0.33, topAt(-0.33) + 0.04, side * 0.04],
            [-0.5, 0.0, side * 0.11],
            0.01,
            colors.woodDark,
          ),
          strut([-0.45, 0.04, side * 0.096], [-0.5, 0.0, side * 0.11], 0.026, colors.woodDark),
        ]),
        // 中規模起：船中的小亭，白牆與金色的頂
        rank >= 1 &&
          group(
            box(0.12, 0.06, 0.09, colors.wall, -0.18, deckAt(-0.18) - 0.004, 0),
            bar(0.12, 0.012, 0.092, tone.band, -0.18, deckAt(-0.18) + 0.03, 0),
            plate(0.15, 0.012, 0.12, gilt, -0.18, deckAt(-0.18) + 0.056, 0),
          ),
        // 大規模：兩側的划槳
        rank === 2 && oars([0.12, 0.2, 0.28], { reach: 0.15 }),
      ]
    },
  },
  // 拜占庭：槳帆船。細長低矮的船身，船頭水線上一支銅色的撞角，船尾往上翹，兩側一整排槳，米色帶赭紅橫帶的三角帆；規模愈大槳愈多、帆愈多，中規模起船尾有赭紅的篷，大規模船頭加木樓與長旗
  byzantine: {
    line: {
      beam: 0.095,
      depth: 0.085,
      bilge: 0.4,
      bulwark: 0.015,
      stern: {
        taper: 0.3,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.15,
        lift: 0.08,
        power: 6,
      },
      bow: {
        taper: 0.35,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.04,
        lift: 0.02,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0.006, 0.016, tone.ridge],
        [0.03, 0.04, tone.alt],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        rig,
        foreAft,
        pennant,
        oars,
        cylinder,
        box,
        gable,
        put,
        group,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 帆的顏色與一側幾支槳
      const sail = tone.wall
      const count = ([5, 7, 9] as const)[rank]
      // 撞角：水線上往前尖的銅錐
      const ram = cylinder(0, 0.022, 0.12, blend(colors.gold, colors.woodDark, 0.35), 0, 0, 0, 10)
      ram.rotation.z = -Math.PI / 2
      ram.position.set(0.54, 0.04, 0)
      // 三角帆的桅：位置、桅高與帆的大小
      const masts = (
        [
          [[0.06, 1]],
          [
            [0.18, 1],
            [-0.12, 0.78],
          ],
          [
            [0.18, 1],
            [-0.12, 0.78],
          ],
        ] as const
      )[rank]
      const tower = deckAt(0.33) - 0.01
      return [
        // 撞角、兩側的槳與三角帆，大規模的桅頂繫長旗
        ram,
        oars(
          Array.from({ length: count }, (_, index) => -0.28 + (0.56 * index) / (count - 1)),
          { reach: 0.17 },
        ),
        masts.map(([x, size]) =>
          rig(
            x,
            0.44 * size,
            [
              foreAft(
                [
                  [0.24 * size, 0.14],
                  [-0.2 * size, 0.15],
                  [-0.26 * size, 0.56 * size],
                  [-0.26 * size, 0.56 * size],
                ],
                sail,
                { spars: [[0, 2]], pattern: 'band', ink: tone.alt },
              ),
              rank === 2 && pennant(0.44 * size, tone.alt, 0.1),
            ],
            { lean: 0.06 },
          ),
        ),
        // 中規模起：船尾的篷，兩根柱撐起赭紅的雙坡篷
        rank >= 1 &&
          group(
            [-1, 1].map((side) =>
              cylinder(
                0.005,
                0.005,
                0.07,
                colors.woodDark,
                -0.36,
                deckAt(-0.36),
                side * (sideAt(-0.36, topAt(-0.36)) - 0.01),
                6,
              ),
            ),
            put(gable(0.12, 0.1, 0.04, tone.alt), -0.36, deckAt(-0.36) + 0.07, 0),
          ),
        // 大規模：船頭的木樓與城垛
        rank === 2 &&
          group(
            box(0.09, 0.08, 0.12, tone.wall, 0.33, tower, 0),
            [-1, 1].flatMap((side) =>
              [0.305, 0.355].map((x) =>
                box(0.02, 0.022, 0.02, tone.wall, x, tower + 0.08, side * 0.05),
              ),
            ),
          ),
      ]
    },
  },
  // 俄式：柯赫船。圓胖如蛋的船身，船舷一道紅帶，船艏柱頂一個金色的馬頭，一根桅上一張淺褐、下半一道紅帶的橫帆，船尾大舵，船尾一間原木小屋，綠色的雙坡頂，山牆一對白色的雕花博風板，屋脊上金色的洋蔥頂
  // 小規模的小屋小、甲板上多一個艙口，中規模起小屋加大、有兩道木紋，船頭有木桶，大規模加前桅與小橫帆、洋蔥頂下多一段頸與船尾的旗
  russian: {
    line: {
      length: 0.9,
      beam: 0.19,
      depth: 0.125,
      bilge: 0.25,
      stern: {
        taper: 0.34,
        curve: [2, 0.65],
        tip: 0,
        rise: 0.04,
        lift: 0.01,
        power: 3,
      },
      bow: {
        taper: 0.4,
        curve: [2, 0.7],
        tip: 0,
        rise: 0.06,
        lift: 0.035,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0, 0.014, tone.alt],
        [0.026, 0.042, tone.band],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        squareRig,
        gable,
        box,
        bar,
        cylinder,
        ball,
        rope,
        strut,
        put,
        group,
        ensign,
        deckAt,
        topAt,
      },
      rank,
    ) => {
      // 帆的顏色與小屋的底
      const sail = blend(colors.wall, tone.wall, 0.4)
      const hut = deckAt(-0.22) - 0.005
      // 一個木桶：桶身與一圈深色的箍
      const barrel = (x: number, z: number): Group =>
        group(
          cylinder(0.026, 0.026, 0.05, colors.wood, x, deckAt(x) - 0.004, z, 12),
          cylinder(0.028, 0.028, 0.008, colors.woodDark, x, deckAt(x) + 0.017, z, 12),
        )
      // 小屋：中心、沿船的長、橫過船的寬與牆高，小規模小一號
      const [centre, long, deep, wall] =
        rank === 0 ? [-0.27, 0.12, 0.13, 0.055] : [-0.24, 0.18, 0.17, 0.07]
      const ridge = hut + wall + 0.06
      // 馬頭：船艏柱頂往前彎的頸與頭
      const stem = [0.44, topAt(0.44)] as const
      return [
        // 主桅的橫帆，下半一道紅帶
        squareRig(0.06, {
          foot: 0.16,
          tall: 0.26,
          wide: 0.34,
          count: 1,
          hex: sail,
          pattern: 'band',
          ink: tone.band,
        }),
        // 船尾大舵
        box(0.05, 0.14, 0.016, colors.woodDark, -0.46, 0.0, 0),
        // 船艏柱頂的金色馬頭
        rope(
          [
            [stem[0] - 0.01, stem[1] - 0.02, 0],
            [stem[0] + 0.01, stem[1] + 0.04, 0],
            [stem[0] + 0.04, stem[1] + 0.07, 0],
          ],
          0.014,
          tone.ornament,
        ),
        box(0.05, 0.026, 0.024, tone.ornament, stem[0] + 0.06, stem[1] + 0.06, 0),
        cylinder(0, 0.008, 0.025, tone.ornament, stem[0] + 0.035, stem[1] + 0.085, 0, 6),
        // 小規模：甲板上的艙口
        rank === 0 && box(0.1, 0.02, 0.09, colors.woodDark, -0.1, deckAt(-0.1) - 0.005, 0),
        // 原木小屋、綠色的雙坡頂與山牆上白色的雕花博風板，中規模起加兩道木紋
        group(
          box(long, wall, deep, tone.wall, centre, hut, 0),
          put(gable(deep + 0.04, long + 0.04, 0.06, tone.roof), centre, hut + wall, 0).rotateY(
            Math.PI / 2,
          ),
        ),
        [-1, 1].map((side) =>
          strut(
            [centre + long / 2 + 0.022, hut + wall - 0.004, side * (deep / 2 + 0.02)],
            [centre + long / 2 + 0.022, ridge + 0.006, 0],
            0.012,
            tone.trim,
          ),
        ),
        rank >= 1 &&
          [0.02, 0.045].map((y) =>
            bar(long + 0.002, 0.006, deep + 0.004, tone.alt, centre, hut + y, 0),
          ),
        rank >= 1 && [barrel(0.24, 0.05), barrel(0.27, -0.04)],
        // 屋脊上金色的洋蔥頂：小規模起就有，大規模多一段頸
        group(
          rank === 2 && cylinder(0.008, 0.008, 0.02, tone.ornament, centre, ridge - 0.005, 0, 8),
          ball(0.022, tone.ornament, centre, ridge + (rank === 2 ? 0.035 : 0.014), 0),
          cylinder(
            0,
            0.008,
            0.03,
            tone.ornament,
            centre,
            ridge + (rank === 2 ? 0.047 : 0.026),
            0,
            8,
          ),
        ),
        // 大規模：前桅的小橫帆與船尾的旗
        rank === 2 &&
          squareRig(0.3, {
            foot: 0.17,
            tall: 0.15,
            wide: 0.2,
            count: 1,
            hex: sail,
            lean: 0.1,
          }),
        rank === 2 && ensign(-0.42, deckAt(-0.42), colors.wall),
      ]
    },
  },
  // 蒙兀兒：遊湖船。船頭高高翹起成孔雀的頸與頭，船尾往上捲，船舷金與青綠的線，船中一座白色的亭；小規模是平頂的篷，中規模起是白色圓頂的亭與划槳，大規模船頭再一座小亭、船尾開屏的孔雀尾
  mughal: {
    line: {
      beam: 0.13,
      depth: 0.07,
      bilge: 0.65,
      bulwark: 0.012,
      stern: {
        taper: 0.32,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.12,
        lift: 0.07,
        power: 5,
      },
      bow: {
        taper: 0.36,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.2,
        lift: 0.13,
        power: 6,
      },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wall, colors.gold, 0.2),
      stripes: [
        [0.004, 0.014, tone.ornament],
        [0.024, 0.034, tone.band],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        hemisphere,
        profile,
        oars,
        rope,
        ball,
        cylinder,
        plate,
        put,
        group,
        deckAt,
        topAt,
      },
      rank,
    ) => {
      // 孔雀與金飾的顏色
      const [peacock, gilt] = [tone.band, tone.ornament]
      // 一座亭：四根柱、平的頂板，圓頂的亭頂板上再一個圓頂與金色的尖
      const pavilion = (x: number, size: number, domed: boolean): Group => {
        const [floor, tall] = [deckAt(x) - 0.004, size * 0.75]
        const roof = floor + tall
        return group(
          [-1, 1].flatMap((sx) =>
            [-1, 1].map((sz) =>
              cylinder(
                0.007,
                0.007,
                tall,
                colors.wall,
                x + sx * size * 0.42,
                floor,
                sz * size * 0.36,
                8,
              ),
            ),
          ),
          plate(size * 1.1, 0.014, size * 0.95, colors.wall, x, roof, 0),
          plate(size * 1.14, 0.008, size * 0.99, gilt, x, roof - 0.008, 0),
          domed ? hemisphere(size * 0.36, tone.dome, x, roof + 0.014, 0) : undefined,
          cylinder(0.004, 0.006, domed ? size * 0.55 : 0.04, gilt, x, roof + 0.014, 0, 6),
        )
      }
      const tip = [0.5, topAt(0.5)] as const
      // 孔雀尾：船尾往上開屏的扇，邊緣一排金色的眼
      const fan = new Shape()
        .moveTo(0, 0)
        .absarc(0, 0, 0.13, Math.PI * 0.42, Math.PI * 0.95, false)
        .lineTo(0, 0)
      const tail = put(
        profile('peacockTail', fan, 0.014, 0.014, peacock),
        -0.44,
        topAt(-0.44) - 0.03,
        0,
      )
      const eyes = [0.5, 0.62, 0.74, 0.86].map((turn) =>
        ball(
          0.012,
          gilt,
          -0.44 + Math.cos(Math.PI * turn) * 0.115,
          topAt(-0.44) - 0.03 + Math.sin(Math.PI * turn) * 0.115,
          0,
        ),
      )
      return [
        // 孔雀的頸、頭、冠與嘴
        rope(
          [
            [tip[0] - 0.012, tip[1] - 0.03, 0],
            [tip[0] + 0.004, tip[1] + 0.03, 0],
            [tip[0] + 0.03, tip[1] + 0.06, 0],
          ],
          0.017,
          peacock,
        ),
        ball(0.026, peacock, tip[0] + 0.036, tip[1] + 0.07, 0),
        ball(0.012, gilt, tip[0] + 0.03, tip[1] + 0.104, 0),
        put(cylinder(0, 0.01, 0.032, gilt, 0, 0, 0, 8), tip[0] + 0.074, tip[1] + 0.07, 0).rotateZ(
          -Math.PI / 2,
        ),
        // 船中的亭：小規模是平頂的篷，中規模起是圓頂的亭
        pavilion(-0.04, ([0.18, 0.2, 0.22] as const)[rank], rank >= 1),
        // 中規模起：兩側的划槳
        rank >= 1 &&
          oars(rank === 1 ? [0.14, 0.22, 0.3] : [0.16, 0.22, 0.28, -0.24], {
            reach: 0.15,
          }),
        // 大規模：船頭的小亭與船尾的孔雀尾
        rank === 2 && [pavilion(0.24, 0.11, true), tail, eyes],
      ]
    },
  },
  // 泰式：長尾船。長而低的船身，船舷一道金帶與一道紅帶，船頭高高翹起、繫花環與彩帶，船尾的引擎接一根長長斜進水裡的軸與螺旋槳，彩帶隨規模變多
  // 船中一片橘色的篷，小規模的篷短，中規模起篷加長，大規模篷再加長、兩端有金色的捲飾，船頭再繫一面旗
  thai: {
    line: {
      length: 0.94,
      beam: 0.115,
      depth: 0.085,
      bilge: 0.45,
      bulwark: 0.012,
      thick: 0.009,
      stern: { taper: 0.12, tip: 0.62, rise: 0.012, lift: 0, power: 4 },
      bow: {
        taper: 0.5,
        curve: [1.4, 1],
        tip: 0,
        rise: 0.25,
        lift: 0.15,
        power: 4,
      },
    },
    paint: (tone) => ({
      deck: tone.deck,
      stripes: [
        [0, 0.016, tone.trim],
        [0.024, 0.04, tone.alt],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        plate,
        rope,
        ring,
        ball,
        box,
        bar,
        cylinder,
        strut,
        put,
        group,
        deckAt,
        topAt,
      },
      rank,
    ) => {
      // 船頭的尖、引擎的位置、篷的前後緣與高
      const bow = [0.47, topAt(0.47)] as const
      const stern = -0.45
      // 篷：後緣、前緣
      const [from, to] = (
        [
          [-0.16, 0.04],
          [-0.24, 0.08],
          [-0.36, 0.2],
        ] as const
      )[rank]
      const roof = deckAt(0) + 0.13
      return [
        // 船頭的花環：繞著船頭的一圈金環、三朵花與垂下的彩帶
        put(ring(0.024, 0.008, colors.gold), bow[0] - 0.008, bow[1] - 0.035, 0).rotateX(
          Math.PI / 2,
        ),
        [colors.coral, tone.flower, colors.wall].map((hex, index) =>
          ball(
            0.02,
            hex,
            bow[0] - 0.008 + (index - 1) * 0.018,
            bow[1] - 0.045,
            (index - 1) * 0.024,
          ),
        ),
        ([colors.coral, colors.teal, colors.gold] as const).slice(0, rank + 1).map((hex, index) =>
          rope(
            [
              [bow[0] - 0.012, bow[1] - 0.035, 0.006 * index],
              [bow[0] - 0.05 - 0.014 * index, bow[1] - 0.1, 0.02],
              [bow[0] - 0.08 - 0.02 * index, bow[1] - 0.15, 0.04],
            ],
            0.011,
            hex,
          ),
        ),
        // 船尾的引擎、斜進水裡的長軸、螺旋槳與往前的舵把
        box(0.09, 0.065, 0.065, colors.metal, stern + 0.01, deckAt(stern) + 0.01, 0),
        strut([stern, deckAt(stern) + 0.03, 0], [stern - 0.3, 0.006, 0], 0.022, colors.ink),
        box(0.022, 0.07, 0.022, colors.metal, stern - 0.3, -0.03, 0),
        strut(
          [stern + 0.03, deckAt(stern) + 0.05, 0],
          [stern + 0.14, deckAt(stern) + 0.1, 0],
          0.008,
          colors.ink,
        ),
        // 橫過船身的長凳
        [-0.2, -0.05, 0.1].map((x) => bar(0.035, 0.012, 0.17, colors.wood, x, deckAt(x) + 0.02, 0)),
        // 四根柱撐起的篷
        group(
          [from + 0.02, to - 0.02].flatMap((x) =>
            [-1, 1].map((side) =>
              cylinder(0.005, 0.005, roof - deckAt(x), colors.wall, x, deckAt(x), side * 0.08, 6),
            ),
          ),
          plate(to - from, 0.014, 0.2, tone.roof, (from + to) / 2, roof, 0),
          bar(to - from + 0.004, 0.01, 0.204, tone.trim, (from + to) / 2, roof - 0.004, 0),
        ),
        // 大規模：篷兩端的金色捲飾與船頭的旗
        rank === 2 &&
          [from, to].map((x, index) =>
            rope(
              [
                [x, roof + 0.012, 0],
                [x + (index ? 0.03 : -0.03), roof + 0.03, 0],
                [x + (index ? 0.035 : -0.035), roof + 0.06, 0],
              ],
              0.006,
              tone.ornament,
            ),
          ),
        rank === 2 &&
          group(
            cylinder(0.003, 0.004, 0.12, colors.woodDark, 0.34, deckAt(0.34), 0, 6),
            box(0.05, 0.032, 0.005, tone.ornament, 0.314, deckAt(0.34) + 0.085, 0),
          ),
      ]
    },
  },
  // 藏式：牛皮船。橢圓如碗的船身，碗裡是牛皮的船身色，船舷一圈深色的木框，一個穿紅褐僧袍的划槳人伸手把槳越過船頭划進水裡；中規模起船上堆羊毛包、豎一根竿，經幡從竿頂拉到船頭，大規模加一個人、多一包貨與更多面經幡
  tibetan: {
    line: {
      length: 0.7,
      beam: 0.3,
      depth: 0.13,
      bilge: 0.25,
      bulwark: 0.08,
      thick: 0.014,
      stern: {
        taper: 0.5,
        curve: [2, 0.5],
        tip: 0,
        rise: 0,
        lift: 0,
        power: 2,
      },
      bow: { taper: 0.5, curve: [2, 0.5], tip: 0, rise: 0, lift: 0, power: 2 },
    },
    paint: (tone, colors, hull) => ({
      deck: shade(hull, 0.72),
      stripes: [[0, 0.018, colors.woodDark]],
    }),
    fit: ({ colors, tone, crew, strut, box, bar, rope, cylinder, group, deckAt }, rank) => {
      // 船底的高與經幡的顏色
      const floor = deckAt(0)
      const prayers = [colors.blue, colors.wall, colors.brick, colors.leaf3, colors.gold]
      // 一包羊毛：白色的包與一道繩
      const bale = (x: number, z: number): Group =>
        group(
          box(0.1, 0.06, 0.08, colors.wall, x, floor - 0.004, z),
          bar(0.012, 0.062, 0.082, tone.rope, x, floor - 0.004, z),
        )
      // 經幡：竿頂拉到船頭的一條繩與五面依序的小旗
      const pole: Point3 = [-0.18, floor + 0.34, -0.1]
      const end: Point3 = [0.33, 0.13, -0.04]
      // 經幡的繩上一點，ratio 是從竿頂往船頭走了幾成，繩的中點往下垂一點
      const along = (ratio: number): Point3 => [
        pole[0] + (end[0] - pole[0]) * ratio,
        pole[1] + (end[1] - pole[1]) * ratio,
        pole[2] + (end[2] - pole[2]) * ratio,
      ]
      const middle = along(0.5)
      return [
        // 划槳人、往前伸的手臂與越過船頭伸進水裡的槳
        crew(0.1, 0, floor, tone.alt),
        strut([0.12, floor + 0.075, 0.02], [0.27, 0.25, 0.052], 0.022, tone.alt),
        strut([0.24, 0.32, 0.045], [0.42, 0.0, 0.09], 0.01, colors.wood),
        strut([0.38, 0.07, 0.08], [0.43, -0.02, 0.092], 0.03, colors.wood),
        // 中規模起：羊毛包與經幡
        rank >= 1 && [
          bale(-0.14, 0.07),
          cylinder(0.006, 0.007, 0.36, colors.woodDark, pole[0], floor - 0.02, pole[2], 6),
        ],
        rank >= 1 &&
          rope([pole, [middle[0], middle[1] - 0.03, middle[2]], end], 0.003, colors.wall),
        rank >= 1 &&
          prayers.slice(0, rank === 1 ? 3 : 5).map((hex, index) => {
            const [x, y, z] = along((index + 1) / (rank === 1 ? 4 : 6))
            return box(0.03, 0.036, 0.004, hex, x, y - 0.04 - (index === 2 ? 0.006 : 0), z)
          }),
        // 大規模：船尾的第二個人與第二包貨
        rank === 2 && [crew(-0.2, -0.05, floor, tone.wall), bale(-0.1, -0.06)],
      ]
    },
  },
  // 荷蘭：平底帆船。船頭船尾都圓的平底船身，兩側繫綠色的扇形披水板，一根高桅繫磚紅的斜桁帆，船尾大舵；中規模起加船頭的三角帆、船尾的小艙與長旗，大規模再加船尾的小後桅與甲板上的貨艙罩
  dutch: {
    line: {
      beam: 0.17,
      depth: 0.12,
      bilge: 0.85,
      stern: {
        taper: 0.22,
        curve: [2, 0.55],
        tip: 0,
        rise: 0.04,
        lift: 0.01,
        power: 4,
      },
      bow: {
        taper: 0.28,
        curve: [2, 0.5],
        tip: 0,
        rise: 0.07,
        lift: 0.035,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [[0, 0.018, tone.door]],
    }),
    fit: (
      {
        colors,
        tone,
        castle,
        rig,
        foreAft,
        jib,
        pennant,
        profile,
        box,
        bar,
        plate,
        put,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 帆的顏色
      const sail = tone.wall
      // 披水板：上窄下寬的扇形，繫在兩側的船舷外
      const board = new Shape()
        .moveTo(-0.028, 0)
        .lineTo(0.028, 0)
        .lineTo(0.06, -0.1)
        .quadraticCurveTo(0, -0.15, -0.07, -0.105)
        .lineTo(-0.028, 0)
      const lee = [-1, 1].map((side) =>
        put(
          profile('leeboard', board, 0.01, 0.01, tone.door),
          0.06,
          topAt(0.06) - 0.004,
          side * (sideAt(0.06, topAt(0.06)) + 0.008),
        ),
      )
      const cabin = deckAt(-0.36) - 0.01
      return [
        // 兩側的披水板
        lee,
        // 主桅的斜桁帆：下桁與上斜桁夾著帆
        rig(0.12, 0.66, [
          foreAft(
            [
              [-0.012, 0.17],
              [-0.42, 0.18],
              [-0.34, 0.6],
              [-0.012, 0.48],
            ],
            sail,
            {
              spars: [
                [0, 1],
                [3, 2],
              ],
            },
          ),
          rank >= 1 && pennant(0.66, tone.trim, 0.16),
        ]),
        // 船尾大舵
        box(0.05, 0.15, 0.016, tone.door, -0.48, 0.0, 0),
        // 中規模起：船頭的三角帆與船尾的小艙
        rank >= 1 && jib([0.5, topAt(0.5) + 0.01], [0.135, 0.56], [0.3, 0.18], sail),
        rank >= 1 && [
          castle(-0.47, -0.27, cabin, 0.06, tone.door, 0.03),
          bar(
            0.12,
            0.018,
            2 * (sideAt(-0.37, topAt(-0.37)) - 0.03) + 0.004,
            colors.window,
            -0.37,
            cabin + 0.028,
            0,
          ),
          plate(0.2, 0.01, 0.2, tone.roof, -0.37, cabin + 0.06, 0),
        ],
        // 大規模：船尾的小後桅與甲板上的貨艙罩
        rank === 2 &&
          rig(
            -0.42,
            0.34,
            foreAft(
              [
                [-0.01, 0.2],
                [-0.14, 0.21],
                [-0.12, 0.33],
                [-0.01, 0.31],
              ],
              sail,
              {
                spars: [
                  [0, 1],
                  [3, 2],
                ],
              },
            ),
          ),
        rank === 2 &&
          [0.22, 0.34].map((x) => box(0.08, 0.025, 0.14, colors.woodDark, x, deckAt(x) - 0.004, 0)),
      ]
    },
  },
  // 裝飾藝術：流線的郵輪。細長的船身與往前斜的船艏，白色流線形的上層一層層疊起、前端圓，每一層一排窗，深色帶金環、往後傾的煙囪；規模愈大上層愈多層、煙囪愈多，中規模起有前後桅與救生艇，大規模加桅間的索與船尾的旗
  artdeco: {
    line: {
      beam: 0.105,
      depth: 0.12,
      bilge: 0.45,
      stern: {
        taper: 0.18,
        curve: [2, 0.6],
        tip: 0,
        rise: 0,
        lift: 0,
        power: 4,
      },
      bow: {
        taper: 0.38,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.03,
        lift: 0.045,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wallShade,
      stripes: [[0.008, 0.016, tone.band]],
    }),
    fit: (
      { colors, tone, extrude, bar, box, cylinder, rope, put, group, ensign, deckAt },
      rank,
    ) => {
      // 上層的每一層：後緣、前緣、半寬與高
      const tiers = (
        [
          [-0.3, 0.14, 0.085, 0.05],
          [-0.26, 0.1, 0.074, 0.045],
          [-0.2, 0.05, 0.06, 0.04],
        ] as const
      ).slice(0, rank + 1)
      let floor = deckAt(0) - 0.006
      const decks = tiers.map(([from, to, half, tall]) => {
        const base = floor
        floor += tall
        // 俯看的輪廓：後端方、前端半圓
        const outline = new Shape()
          .moveTo(from, -half)
          .lineTo(to - half, -half)
          .absarc(to - half, 0, half, -Math.PI / 2, Math.PI / 2, false)
          .lineTo(from, half)
          .lineTo(from, -half)
        return [
          put(
            extrude(`liner${cacheKeyOf([from, to, half, tall])}`, outline, tall, colors.wall),
            0,
            base,
            0,
          ),
          bar(
            to - from - half,
            0.012,
            half * 2 + 0.004,
            colors.window,
            (from + to - half) / 2,
            base + tall * 0.42,
            0,
          ),
        ]
      })
      // 煙囪：深色的橢圓筒、近頂一圈金環，整根往後傾
      const funnels = ([[-0.08], [-0.02, -0.16], [0.0, -0.1, -0.2]] as const)[rank].map((x) => {
        const funnel = group(
          cylinder(0.026, 0.03, 0.13, tone.trim, 0, 0, 0, 16),
          cylinder(0.0275, 0.0285, 0.016, tone.band, 0, 0.09, 0, 16),
        )
        funnel.position.set(x, floor - 0.01, 0)
        funnel.scale.x = 1.35
        funnel.rotation.z = 0.16
        return funnel
      })
      // 救生艇：最上層兩側各兩艘
      const highest = tiers[tiers.length - 1] ?? [0, 0, 0, 0]
      const boats =
        rank >= 1 &&
        [-1, 1].flatMap((side) =>
          [-0.18, -0.06].map((x) =>
            box(
              0.06,
              0.022,
              0.026,
              colors.amber,
              x,
              floor - highest[3],
              side * (highest[2] + 0.012),
            ),
          ),
        )
      // 前後桅
      const masts =
        rank >= 1 &&
        [0.3, -0.4].map((x) => cylinder(0.005, 0.007, 0.26, colors.ink, x, deckAt(x) - 0.004, 0, 6))
      return [
        // 上層、煙囪，中規模起加救生艇與前後桅
        decks,
        funnels,
        boats,
        masts,
        // 大規模：前桅頂拉到船頭與兩桅之間的索、船尾的旗
        rank === 2 &&
          rope(
            [
              [0.3, deckAt(0.3) + 0.25, 0],
              [0.4, deckAt(0.4) + 0.12, 0],
              [0.5, deckAt(0.5), 0],
            ],
            0.003,
            colors.ink,
          ),
        rank === 2 &&
          rope(
            [
              [0.3, deckAt(0.3) + 0.25, 0],
              [-0.05, floor + 0.12, 0],
              [-0.4, deckAt(-0.4) + 0.25, 0],
            ],
            0.0025,
            colors.ink,
          ),
        rank === 2 && ensign(-0.49, deckAt(-0.49), colors.brick),
      ]
    },
  },
  // 巨石：獸皮艇。柳條骨架蒙獸皮的長形小艇，船頭翹起，艙裡一道道柳條的肋與坐板，獸皮外透出一道道肋的稜，船舷一道深色的木緣與一道白堊的線，兩側一對木槳
  // 中規模起多一根短桅，張一張下半一道赭土帶的獸皮方帆，大規模多一對槳與坐板，船頭一籃漁獲、籃邊堆著魚
  megalithic: {
    line: {
      beam: 0.105,
      depth: 0.075,
      bilge: 0.55,
      bulwark: 0.018,
      thick: 0.008,
      stern: {
        taper: 0.22,
        curve: [2, 0.6],
        tip: 0.35,
        rise: 0.02,
        lift: 0.01,
        power: 4,
      },
      bow: {
        taper: 0.4,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.12,
        lift: 0.07,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: blend(colors.wood, colors.amber, 0.25),
      stripes: [
        [0, 0.01, colors.woodDark],
        [0.028, 0.034, tone.band],
      ],
    }),
    fit: (
      { colors, tone, hull, oars, squareRig, rope, bar, ball, cylinder, deckAt, topAt, sideAt },
      rank,
    ) => {
      // 柳條與獸皮的顏色、每一對槳與坐板的位置，大規模多一對
      const wicker = blend(colors.wood, colors.amber, 0.4)
      const hide = blend(colors.wood, colors.wall, 0.45)
      const pairs = rank === 2 ? [0.12, -0.1] : [0.02]
      // 一根肋：從一側的船舷彎過艙底接到另一側，船殼外兩側各一道貼著獸皮的稜，從吃水線到船舷
      const rib = (x: number): Mesh[] => {
        const [top, floor] = [topAt(x), deckAt(x)]
        const half = sideAt(x, top) - 0.008
        const ridge = (side: number): Mesh =>
          rope(
            [0.036, (0.036 + top) / 2, top - 0.012].map((y): Point3 => [
              x,
              y,
              side * (sideAt(x, y) + 0.0012),
            ]),
            0.003,
            shade(hull, 0.7),
          )
        return [
          rope(
            [
              [x, top, -half],
              [x, floor + 0.003, 0],
              [x, top, half],
            ],
            0.0035,
            wicker,
          ),
          ridge(-1),
          ridge(1),
        ]
      }
      // 一條魚：拉長的銀色球，turn 是俯看轉的角度
      const fish = (x: number, y: number, z: number, turn: number): Mesh => {
        const one = ball(0.014, colors.metal, x, y, z)
        one.scale.set(2.4, 0.7, 0.9)
        one.rotation.y = turn
        return one
      }
      const bow = deckAt(0.3)
      return [
        // 艙裡的肋、船殼外的稜與橫過船的坐板
        Array.from({ length: 9 }, (_, index) => rib(-0.36 + index * 0.085)),
        pairs.map((x) =>
          bar(
            0.035,
            0.008,
            2 * (sideAt(x, topAt(x)) - 0.008),
            colors.woodDark,
            x,
            deckAt(x) + 0.006,
            0,
          ),
        ),
        // 兩側的木槳
        oars(pairs, { reach: 0.17 }),
        // 中規模起：短桅與獸皮的方帆
        rank >= 1 &&
          squareRig(0.2, {
            foot: 0.12,
            tall: 0.17,
            wide: 0.22,
            count: 1,
            hex: hide,
            pattern: 'band',
            ink: tone.ornament,
          }),
        // 大規模：船頭一籃漁獲與堆在籃邊的魚
        rank === 2 && [
          cylinder(0.04, 0.032, 0.04, wicker, 0.3, bow - 0.004, 0, 12),
          fish(0.3, bow + 0.045, 0, 0.3),
          fish(0.29, bow + 0.052, 0.014, -0.8),
          fish(0.31, bow + 0.058, -0.01, 1.6),
          fish(0.36, bow + 0.008, 0.022, 0.4),
          fish(0.245, bow + 0.008, -0.034, -0.3),
          fish(0.35, bow + 0.008, -0.03, 1.1),
        ],
      ]
    },
  },
  // 達羅毗荼：米船。長而寬的木船，船舷金、粉紅與青綠的線，船中一座拱形的竹編篷，一道道深色的竹肋彎過篷頂，篷腳一圈茅草的簷，簷下一根根細柱，篷頂一個金罐
  // 中規模起篷加長、船頭多一排粉紅的座位，大規模篷上多一層小篷、船尾一個白衣的人撐篙
  dravidian: {
    line: {
      beam: 0.15,
      depth: 0.085,
      bilge: 0.7,
      bulwark: 0.014,
      stern: {
        taper: 0.3,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.05,
        lift: 0.03,
        power: 5,
      },
      bow: {
        taper: 0.34,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.07,
        lift: 0.04,
        power: 5,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0, 0.01, tone.ornament],
        [0.018, 0.028, tone.roof],
        [0.034, 0.042, tone.dome],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        crew,
        sheet,
        frustum,
        rope,
        box,
        bar,
        ball,
        cylinder,
        strut,
        put,
        group,
        deckAt,
      },
      rank,
    ) => {
      // 竹編與茅草的顏色、篷的前後緣、半寬與拱高，與簷下的柱高
      const bamboo = blend(colors.amber, colors.wall, 0.35)
      const thatch = blend(colors.woodDark, colors.amber, 0.25)
      const [from, to] = (
        [
          [-0.2, 0.14],
          [-0.3, 0.22],
          [-0.3, 0.22],
        ] as const
      )[rank]
      const [middle, long] = [(from + to) / 2, to - from]
      const [half, rise, stand] = [0.115, 0.09, 0.05]
      const floor = deckAt(middle) - 0.004
      const upper = floor + stand + rise
      // 一座篷：簷下的細柱、茅草的簷、拱形的竹編篷與一道道竹肋，x 是中心，y 是柱腳的高
      const vault = (x: number, y: number, size: number, wide: number, high: number): Group => {
        const base = y + stand + 0.02
        const ribs = Math.round(size / 0.06)
        return group(
          [-1, 1].flatMap((side) =>
            [x - size / 2 + 0.02, x, x + size / 2 - 0.02].map((at) =>
              cylinder(
                0.004,
                0.004,
                stand + 0.004,
                colors.woodDark,
                at,
                y,
                side * (wide - 0.01),
                6,
              ),
            ),
          ),
          frustum(size + 0.05, wide * 2 + 0.05, 0.022, 0.14, thatch, x, y + stand, 0),
          put(
            sheet(
              `kettuvallam${cacheKeyOf([size, wide, high])}`,
              size,
              wide * 2,
              0.006,
              (_, z) => high * Math.sqrt(Math.max(0, 1 - (z / wide) ** 2)),
              bamboo,
              [4, 14],
            ),
            x,
            base,
            0,
          ),
          Array.from({ length: ribs + 1 }, (_, index) =>
            rope(
              Array.from({ length: 7 }, (_, step): Point3 => {
                const turn = (Math.PI * step) / 6
                return [
                  x - size / 2 + 0.02 + ((size - 0.04) * index) / ribs,
                  base + high * 1.03 * Math.sin(turn),
                  wide * 1.03 * Math.cos(turn),
                ]
              }),
              0.003,
              colors.woodDark,
            ),
          ),
        )
      }
      // 篷頂的金罐：小規模與中規模在篷頂，大規模在上一層的篷頂
      const peak = rank === 2 ? upper + stand + 0.02 + 0.05 : floor + stand + 0.02 + rise
      const seats = deckAt(0.3) - 0.004
      return [
        // 竹編的篷與篷頂的金罐
        vault(middle, floor, long, half, rise),
        ball(0.016, tone.ornament, middle, peak + 0.012, 0),
        cylinder(0.006, 0.01, 0.02, tone.ornament, middle, peak + 0.022, 0, 8),
        // 中規模起：船頭一排座位，粉紅的座墊與深色的椅背
        rank >= 1 &&
          [-0.06, 0, 0.06].map((z) =>
            group(
              box(0.04, 0.026, 0.04, tone.roof, 0.3, seats, z),
              bar(0.008, 0.05, 0.04, colors.woodDark, 0.278, seats, z),
            ),
          ),
        // 大規模：篷上的小篷與船尾撐篙的人
        rank === 2 && vault(middle, upper, long * 0.45, 0.06, 0.05),
        rank === 2 && [
          crew(-0.38, 0, deckAt(-0.38), colors.wall),
          strut([-0.5, -0.03, 0.1], [-0.33, deckAt(-0.38) + 0.3, 0.03], 0.008, colors.wood),
        ],
      ]
    },
  },
  // 薩赫勒：皮納斯船。細長的木船，兩端尖而高翹，船舷一排彩色的正三角與倒三角紋，船中四根細柱撐起一片微垂的靛藍布篷，篷邊一道珊瑚紅的穗，篷下放著白色的穀袋
  // 中規模起篷加長、船尾一根撐篙，大規模船頭多一根桅與下半一道靛藍帶的方帆
  sahel: {
    line: {
      beam: 0.085,
      depth: 0.07,
      bilge: 0.45,
      bulwark: 0.014,
      thick: 0.009,
      stern: {
        taper: 0.42,
        curve: [1.5, 1],
        tip: 0,
        rise: 0.13,
        lift: 0.08,
        power: 4,
      },
      bow: {
        taper: 0.42,
        curve: [1.5, 1],
        tip: 0,
        rise: 0.15,
        lift: 0.09,
        power: 4,
      },
    },
    paint: (tone) => ({
      deck: tone.beam,
      stripes: [
        [0, 0.008, tone.timber],
        [0.046, 0.052, tone.ornament],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        profile,
        sheet,
        squareRig,
        bar,
        ball,
        cylinder,
        strut,
        put,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 靛藍的布、三角紋輪替的顏色、篷的前後緣、寬與高
      const indigo = blend(colors.blue, colors.ink, 0.35)
      const hues = [tone.sign, colors.wall, colors.gold, colors.teal]
      const [from, to] = (
        [
          [-0.1, 0.1],
          [-0.18, 0.14],
          [-0.18, 0.14],
        ] as const
      )[rank]
      const [middle, long, wide] = [(from + to) / 2, to - from, 0.15]
      const roof = deckAt(0) + 0.1
      // 一個三角紋：貼在船舷外的薄三角，照船殼往上張開的斜與往兩端收的彎轉正，序號是雙數的尖朝上，正三角與倒三角相嵌成一條帶
      const mark = (x: number, side: number, index: number): Mesh => {
        const [y, tall, up] = [topAt(x) - 0.042, 0.03, index % 2 === 0]
        const one = put(
          profile(
            `pinasse${up}`,
            up
              ? [
                  [-0.03, 0],
                  [0.03, 0],
                  [0, tall],
                ]
              : [
                  [-0.03, tall],
                  [0, 0],
                  [0.03, tall],
                ],
            0.003,
            0.003,
            hues[index % hues.length] ?? colors.wall,
          ),
          x,
          y,
          side * (sideAt(x, y) + 0.0025),
        )
        one.rotation.set(
          side * Math.atan((sideAt(x, y + tall) - sideAt(x, y)) / tall),
          -side * Math.atan((sideAt(x + 0.01, y) - sideAt(x - 0.01, y)) / 0.02),
          0,
        )
        return one
      }
      // 一個穀袋：壓扁的白色球
      const sack = (x: number, z: number): Mesh => {
        const one = ball(0.03, colors.wall, x, deckAt(x) + 0.016, z)
        one.scale.y = 0.65
        return one
      }
      return [
        // 船舷兩側的三角紋
        [-1, 1].flatMap((side) =>
          Array.from({ length: 17 }, (_, index) => mark(-0.24 + index * 0.03, side, index)),
        ),
        // 四根細柱撐起微垂的布篷、篷邊的穗與篷下的穀袋
        [from + 0.015, to - 0.015].flatMap((x) =>
          [-1, 1].map((side) =>
            cylinder(0.004, 0.004, roof - deckAt(x), tone.timber, x, deckAt(x), side * 0.062, 6),
          ),
        ),
        put(
          sheet(
            `pinasse${cacheKeyOf([long, wide])}`,
            long,
            wide,
            0.005,
            (x, z) => -0.008 * Math.cos((Math.PI * x) / long) * Math.cos((Math.PI * z) / wide),
            indigo,
            [8, 6],
          ),
          middle,
          roof + 0.004,
          0,
        ),
        [-1, 1].map((side) =>
          bar(long, 0.012, 0.004, tone.sign, middle, roof - 0.01, (side * wide) / 2),
        ),
        sack(middle - 0.03, 0.026),
        sack(middle + 0.035, -0.022),
        // 中規模起：船尾的撐篙
        rank >= 1 &&
          strut([-0.52, -0.03, 0.06], [-0.3, deckAt(-0.3) + 0.3, 0.02], 0.007, tone.timber),
        // 大規模：船頭的桅與方帆
        rank === 2 &&
          squareRig(0.24, {
            foot: 0.13,
            tall: 0.22,
            wide: 0.24,
            count: 1,
            hex: blend(colors.wall, colors.adobe, 0.25),
            pattern: 'band',
            ink: indigo,
          }),
      ]
    },
  },
  // 阿茲特克：獨木舟。平底的長獨木舟，兩端方而鈍，船舷一道青綠的線，船中堆著玉米與朱紅、金黃的花，船尾一個白衣的人撐篙
  // 中規模起船中多一頂四根柱撐起的草蓆篷，大規模兩艘並排，用橫桿綁成一艘，兩艘都堆滿玉米、花與陶罐
  aztec: {
    line: {
      beam: 0.085,
      depth: 0.06,
      bilge: 0.85,
      bulwark: 0.02,
      thick: 0.014,
      stern: {
        taper: 0.14,
        curve: [2, 0.6],
        tip: 0.55,
        rise: 0.008,
        lift: 0.004,
        power: 4,
      },
      bow: {
        taper: 0.2,
        curve: [2, 0.7],
        tip: 0.4,
        rise: 0.012,
        lift: 0.008,
        power: 4,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [[0, 0.008, tone.band]],
    }),
    fit: (
      {
        colors,
        tone,
        line,
        hullOf,
        crew,
        gable,
        ball,
        bar,
        cylinder,
        strut,
        put,
        group,
        deckAt,
        topAt,
      },
      rank,
    ) => {
      // 草蓆的顏色與並排的另一艘離多遠
      const mat = tone.rope
      const apart = 0.2
      // 一根玉米：拉長的金色球，turn 是俯看轉的角度
      const cob = (x: number, y: number, z: number, turn: number): Mesh => {
        const one = ball(0.018, colors.gold, x, y, z)
        one.scale.set(2.2, 0.8, 0.8)
        one.rotation.y = turn
        return one
      }
      // 一堆貨：玉米鋪一層、上面再疊幾根，朱紅、金黃與青綠的花放在頂上，x、z 是堆的中心
      const heap = (x: number, z: number): Mesh[] => {
        const floor = deckAt(x)
        return [
          cob(x - 0.04, floor + 0.012, z - 0.025, 0.1),
          cob(x, floor + 0.012, z - 0.028, -0.2),
          cob(x + 0.04, floor + 0.012, z - 0.022, 0.15),
          cob(x - 0.035, floor + 0.012, z + 0.02, -0.1),
          cob(x + 0.01, floor + 0.012, z + 0.024, 0.25),
          cob(x + 0.045, floor + 0.012, z + 0.02, -0.3),
          cob(x - 0.015, floor + 0.034, z - 0.005, 1.2),
          cob(x + 0.02, floor + 0.034, z + 0.004, 0.4),
          ball(0.016, tone.alt, x - 0.02, floor + 0.055, z + 0.01),
          ball(0.015, colors.amber, x + 0.018, floor + 0.055, z - 0.012),
          ball(0.013, tone.band, x + 0.004, floor + 0.06, z + 0.018),
          ball(0.012, tone.alt, x + 0.034, floor + 0.05, z + 0.012),
          ball(0.012, colors.amber, x - 0.034, floor + 0.05, z - 0.014),
        ]
      }
      // 一個陶罐：赭紅的罐身與罐口
      const jar = (x: number, z: number): Group =>
        group(
          ball(0.024, colors.terracotta, x, deckAt(x) + 0.018, z),
          cylinder(0.01, 0.012, 0.016, colors.terracotta, x, deckAt(x) + 0.034, z, 10),
        )
      return [
        // 船中與船頭的貨、船尾撐篙的人
        heap(0.04, 0),
        heap(0.26, 0),
        crew(-0.36, 0, deckAt(-0.36), colors.wall),
        strut([-0.52, -0.03, 0.08], [-0.3, deckAt(-0.36) + 0.32, 0.02], 0.008, colors.wood),
        // 中規模起：四根柱撐起的草蓆篷
        rank >= 1 &&
          group(
            [-0.08, 0.16].flatMap((x) =>
              [-1, 1].map((side) =>
                cylinder(0.004, 0.004, 0.09, colors.woodDark, x, deckAt(x), side * 0.05, 6),
              ),
            ),
            put(gable(0.15, 0.3, 0.035, mat), 0.04, deckAt(0.04) + 0.09, 0).rotateY(Math.PI / 2),
          ),
        // 大規模：並排的另一艘、綁住兩艘的橫桿，兩艘堆滿貨
        rank === 2 && [
          put(hullOf('twin', line, colors.wood), 0, 0, -apart),
          [-0.26, 0.3].map((x) =>
            bar(0.018, 0.014, apart + 0.12, colors.woodDark, x, topAt(x) - 0.002, -apart / 2),
          ),
          heap(-0.16, -apart),
          heap(0.04, -apart),
          heap(0.24, -apart),
          jar(-0.18, 0),
          jar(-0.34, -apart),
          jar(0.38, -apart),
        ],
      ]
    },
  },
  // 徽派：烏篷船。窄長的小船，船舷一道黑線與一道白線，船中幾片黑色的竹篷一片接一片拱起，船尾一個人坐著用腳蹬一支長槳、手握一支短槳
  // 中規模起多兩片篷、船頭放一罈封口的酒，大規模船尾多一片小篷，篷後一根彎竿吊一盞紅燈籠
  huizhou: {
    line: {
      beam: 0.075,
      depth: 0.06,
      bilge: 0.6,
      bulwark: 0.012,
      thick: 0.008,
      stern: {
        taper: 0.22,
        curve: [2, 0.7],
        tip: 0.35,
        rise: 0.025,
        lift: 0.012,
        power: 4,
      },
      bow: {
        taper: 0.28,
        curve: [2, 0.8],
        tip: 0.3,
        rise: 0.035,
        lift: 0.02,
        power: 4,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0, 0.008, tone.roof],
        [0.016, 0.022, colors.wall],
      ],
    }),
    fit: (
      { colors, tone, crew, sheet, rope, ball, cylinder, strut, put, group, deckAt, topAt, sideAt },
      rank,
    ) => {
      // 每一片篷的中心、長與拱高，由船尾往船頭排，相鄰的一片高低錯開
      const awnings = (
        [
          [
            [-0.06, 0.125, 0.07],
            [0.06, 0.125, 0.062],
          ],
          [
            [-0.18, 0.125, 0.062],
            [-0.06, 0.125, 0.07],
            [0.06, 0.125, 0.066],
            [0.18, 0.125, 0.058],
          ],
          [
            [-0.29, 0.085, 0.048],
            [-0.18, 0.125, 0.062],
            [-0.06, 0.125, 0.07],
            [0.06, 0.125, 0.066],
            [0.18, 0.125, 0.058],
          ],
        ] as const
      )[rank]
      // 一片篷：船舷之間拱起的黑色竹篷，篷腳落在船舷上
      const awning = (x: number, long: number, rise: number): Mesh => {
        const half = sideAt(x, topAt(x)) + 0.004
        return put(
          sheet(
            `wupeng${cacheKeyOf([long, half, rise])}`,
            long,
            half * 2,
            0.005,
            (_, z) => rise * Math.sqrt(Math.max(0, 1 - (z / half) ** 2)),
            tone.roof,
            [2, 12],
          ),
          x,
          topAt(x) - 0.004,
          0,
        )
      }
      // 一罈酒：略高的褐釉罈身、罈口與頂上的泥封
      const jar = (x: number): Group => {
        const floor = deckAt(x)
        const body = ball(0.028, blend(colors.woodDark, colors.terracotta, 0.4), x, floor + 0.03, 0)
        body.scale.y = 1.1
        return group(
          body,
          cylinder(
            0.013,
            0.016,
            0.014,
            blend(colors.woodDark, colors.terracotta, 0.4),
            x,
            floor + 0.056,
            0,
            10,
          ),
          ball(0.016, colors.wallShade, x, floor + 0.07, 0),
        )
      }
      // 划船的人坐的高、燈籠竿的位置與竿頂
      const seat = deckAt(-0.4)
      const pole: Point3 = [-0.345, deckAt(-0.345), -0.05]
      const tip: Point3 = [-0.4, pole[1] + 0.2, -0.05]
      return [
        // 黑色的竹篷
        awnings.map(([x, long, rise]) => awning(x, long, rise)),
        // 船尾的人、腳蹬的長槳與手握的短槳
        crew(-0.4, 0, seat, blend(colors.blue, colors.ink, 0.5)),
        strut([-0.33, seat + 0.02, 0.03], [-0.62, -0.01, 0.1], 0.008, colors.wood),
        strut([-0.56, 0.012, 0.085], [-0.63, -0.014, 0.102], 0.024, colors.wood),
        strut([-0.38, seat + 0.07, -0.045], [-0.34, -0.01, -0.11], 0.006, colors.wood),
        // 中規模起：船頭一罈酒
        rank >= 1 && jar(0.32),
        // 大規模：船尾的彎竿與吊著的紅燈籠
        rank === 2 && [
          rope([pole, [pole[0], pole[1] + 0.16, pole[2]], tip], 0.004, colors.woodDark),
          rope([tip, [tip[0], tip[1] - 0.03, tip[2]]], 0.0015, colors.ink),
          cylinder(0.008, 0.008, 0.006, colors.ink, tip[0], tip[1] - 0.034, tip[2], 8),
          ball(0.017, tone.sign, tip[0], tip[1] - 0.05, tip[2]),
          cylinder(0.008, 0.008, 0.006, colors.ink, tip[0], tip[1] - 0.074, tip[2], 8),
        ],
      ]
    },
  },
  // 韓屋：龜船。寬平的方頭船身，船舷朱紅與青綠的線、一排砲門，甲板上一片灰瓦色的龜殼頂罩住，殼面淺灰的稜縱橫分成一塊塊殼板，殼頂與兩側一排排鐵的尖刺，船頭一個長角的青綠龍頭張著朱紅的嘴吐煙，兩側一排槳
  // 規模愈大槳愈多，中規模起殼上多兩根桅腳帶鉸座、可以放倒的桅與方帆，大規模殼尾插一面朱紅鑲金邊的帥旗
  hanok: {
    line: {
      beam: 0.15,
      depth: 0.1,
      bilge: 0.7,
      stern: {
        taper: 0.2,
        curve: [2, 0.6],
        tip: 0.5,
        rise: 0.05,
        lift: 0.01,
        power: 4,
      },
      bow: {
        taper: 0.22,
        curve: [2, 0.6],
        tip: 0.45,
        rise: 0.035,
        lift: 0.03,
        power: 3,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0.004, 0.016, tone.trim],
        [0.022, 0.03, tone.band],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        oars,
        ports,
        squareRig,
        hemisphere,
        rope,
        ball,
        box,
        bar,
        cylinder,
        strut,
        group,
        topAt,
      },
      rank,
    ) => {
      // 龜殼：中心、殼腳的高，沿船長與橫過船的半徑與殼高
      const [centre, along, across, tall] = [-0.05, 0.43, 0.15, 0.12]
      const floor = topAt(centre) - 0.006
      const shell = hemisphere(0.1, tone.roof, centre, floor, 0)
      shell.scale.set(along / 0.1, tall / 0.1, across / 0.1)
      // 殼面在 x、z 的高
      const crest = (x: number, z: number): number =>
        floor + tall * Math.sqrt(Math.max(0, 1 - ((x - centre) / along) ** 2 - (z / across) ** 2))
      // 一根尖刺：立在殼面上的鐵錐
      const spike = (x: number, z: number): Mesh =>
        cylinder(0, 0.01, 0.032, colors.metal, x, crest(x, z) - 0.008, z, 6)
      // 殼面上的一道稜：沿船長時 z 固定，橫過船時 x 固定，貼著殼面彎過去
      const seam = (points: readonly Point2[]): Mesh =>
        rope(
          points.map(([x, z]): Point3 => [x, crest(x, z) + 0.0015, z]),
          0.0025,
          blend(tone.roof, tone.ridge, 0.6),
        )
      const spanOf = (x: number): number =>
        across * 0.97 * Math.sqrt(Math.max(0, 1 - ((x - centre) / along) ** 2))
      // 一側幾支槳，砲門排在槳之間
      const count = ([4, 5, 6] as const)[rank]
      const spots = Array.from(
        { length: count },
        (_, index) => -0.26 + (0.48 * index) / (count - 1),
      )
      const gaps = spots.slice(1).map((x, index) => (x + (spots[index] ?? x)) / 2)
      // 龍頭的高與往前拉長的頭
      const head = topAt(0.44) + 0.04
      const skull = ball(0.036, tone.band, 0.47, head, 0)
      skull.scale.x = 1.25
      // 一根可以放倒的桅：桅腳的鉸座與方帆
      const mast = (x: number, wide: number): Group =>
        group(
          box(0.034, 0.03, 0.03, colors.woodDark, x, crest(x, 0) - 0.008, 0),
          bar(0.006, 0.006, 0.04, colors.metal, x, crest(x, 0) + 0.012, 0),
          squareRig(x, {
            foot: crest(x, 0) + 0.03,
            tall: 0.17,
            wide,
            count: 1,
            hex: blend(tone.paper, colors.wood, 0.25),
          }),
        )
      return [
        // 龜殼、縱橫的稜、殼頂的一排尖刺與兩側的兩排尖刺
        shell,
        [-0.08, 0, 0.08].map((z) =>
          seam(
            Array.from({ length: 11 }, (_, index): Point2 => {
              const x = centre - along * 0.8 + (along * 1.6 * index) / 10
              return [x, Math.max(-spanOf(x), Math.min(spanOf(x), z))]
            }),
          ),
        ),
        [-0.3, -0.18, -0.06, 0.06, 0.18].map((x) =>
          seam(
            Array.from({ length: 9 }, (_, index): Point2 => [
              x,
              -spanOf(x) + (spanOf(x) * 2 * index) / 8,
            ]),
          ),
        ),
        Array.from({ length: 11 }, (_, index) => spike(-0.36 + index * 0.062, 0)),
        [-1, 1].flatMap((side) =>
          Array.from({ length: 7 }, (_, index) => spike(-0.3 + index * 0.08, side * 0.085)),
        ),
        // 兩側的槳與槳之間的砲門
        oars(spots, { reach: 0.14 }),
        ports(gaps, topAt(0) - 0.055, colors.ink),
        // 船頭的龍頭：從殼前伸出的粗頸、頭、往後的一對角、一對白眼、朱紅的嘴與從嘴裡吐出的煙
        rope(
          [
            [0.33, crest(0.33, 0) - 0.02, 0],
            [0.4, head - 0.016, 0],
            [0.45, head, 0],
          ],
          0.026,
          tone.band,
        ),
        skull,
        [-1, 1].map((side) =>
          strut(
            [0.46, head + 0.024, side * 0.014],
            [0.43, head + 0.06, side * 0.024],
            0.008,
            tone.ornament,
          ),
        ),
        [-1, 1].map((side) => ball(0.008, colors.wall, 0.49, head + 0.016, side * 0.022)),
        box(0.036, 0.016, 0.032, tone.trim, 0.505, head - 0.032, 0),
        ball(0.018, colors.wall, 0.535, head - 0.012, 0),
        ball(0.024, blend(colors.rock, colors.wall, 0.5), 0.568, head + 0.01, 0),
        ball(0.03, colors.rock, 0.61, head + 0.042, 0),
        // 中規模起：殼上兩根可以放倒的桅與方帆
        rank >= 1 && [mast(0.1, 0.26), mast(-0.18, 0.22)],
        // 大規模：殼尾朱紅鑲金邊的帥旗
        rank === 2 &&
          group(
            cylinder(0.004, 0.005, 0.3, colors.woodDark, -0.32, crest(-0.32, 0) - 0.01, 0, 6),
            box(0.1, 0.075, 0.005, tone.trim, -0.373, crest(-0.32, 0) + 0.2, 0),
            box(0.108, 0.083, 0.004, colors.gold, -0.373, crest(-0.32, 0) + 0.196, 0),
          ),
      ]
    },
  },
  // 印加：巴爾沙木筏。一排粗的船身色輕木並排綁成的筏，中間的最長、往兩側漸短，上面橫著深色的橫木與竹的平台，平台上一座伊丘草頂的小棚，兩腳的人字桅張一張畫著金色太陽的方帆，筏縫裡插著穩向的木板
  // 中規模起筏加寬、草棚加大，大規模船頭多一座人字桅與小方帆，筏縫裡的木板更多
  inca: {
    line: {
      beam: 0.037,
      depth: 0.07,
      bilge: 0.45,
      bulwark: 0.004,
      thick: 0.004,
      stern: {
        taper: 0.05,
        curve: [2, 0.5],
        tip: 0.7,
        rise: 0,
        lift: 0,
        power: 4,
      },
      bow: {
        taper: 0.1,
        curve: [2, 0.6],
        tip: 0.55,
        rise: 0.006,
        lift: 0.006,
        power: 4,
      },
    },
    paint: (tone, colors, hull) => ({
      deck: hull,
    }),
    fit: (
      {
        colors,
        tone,
        hull,
        line,
        hullOf,
        square,
        gable,
        box,
        bar,
        plate,
        cylinder,
        strut,
        put,
        group,
      },
      rank,
    ) => {
      // 竹與帆的顏色，兩側每一根輕木離中線多遠與它的長，中規模起多一對
      const cane = blend(colors.wood, colors.amber, 0.45)
      const sail = blend(colors.wall, colors.amber, 0.12)
      const logs = (
        [
          [0.074, 0.88],
          [0.148, 0.76],
          [0.222, 0.64],
        ] as const
      ).slice(0, rank === 0 ? 2 : 3)
      const reach = (logs[logs.length - 1]?.[0] ?? 0) + 0.037
      // 草棚的中心、沿船的長、橫過船的寬與牆高
      const [hut, long, deep, wall] =
        rank === 0 ? [-0.22, 0.16, 0.16, 0.06] : [-0.22, 0.22, 0.24, 0.07]
      const floor = 0.088
      // 一座人字桅：兩腳立在輕木上，頂上交在一起，上下兩根桁之間張一張方帆，帆前一個金色的太陽，x 是桅的位置
      const bipod = (x: number, tall: number, wide: number): Group => {
        const sun = cylinder(wide * 0.17, wide * 0.17, 0.006, tone.ornament, 0, 0, 0, 20)
        sun.rotation.z = Math.PI / 2
        sun.position.set(x + 0.044, (0.16 + tall - 0.04) / 2, 0)
        return group(
          [-1, 1].map((side) =>
            strut([x, 0.066, side * 0.074], [x, tall, 0], 0.012, colors.woodDark),
          ),
          put(
            group(
              square(0.16, tall - 0.04, wide, sail, { taper: 1 }),
              bar(0.013, 0.013, wide + 0.04, colors.woodDark, 0.014, 0.153, 0),
            ),
            x,
            0,
            0,
          ),
          sun,
        )
      }
      // 一片穩向的木板：從筏底下穿過筏縫伸到平台之上
      const board = (x: number, z: number): Mesh =>
        box(0.05, 0.17, 0.008, colors.woodDark, x, -0.08, z)
      return [
        // 兩側的輕木，船尾齊平，往兩側一根比一根短
        logs.flatMap(([z, size]) =>
          [-1, 1].map((side) =>
            put(
              hullOf(`log${cacheKeyOf([size])}`, { ...line, length: size }, hull),
              -0.49 + size / 2,
              0,
              side * z,
            ),
          ),
        ),
        // 橫木、竹的平台與穩向的木板
        [-0.38, -0.06, 0.26].map((x) => bar(0.022, 0.018, reach * 2, colors.woodDark, x, 0.064, 0)),
        plate(long + 0.1, 0.008, reach * 2 - 0.06, cane, hut, 0.08, 0),
        [-1, 1].flatMap((side) => [board(0.36, side * 0.037), board(-0.43, side * 0.037)]),
        // 伊丘草頂的小棚
        box(long, wall, deep, blend(colors.wood, colors.wallShade, 0.3), hut, floor, 0),
        put(gable(deep + 0.04, long + 0.04, 0.06, tone.roof), hut, floor + wall, 0).rotateY(
          Math.PI / 2,
        ),
        // 人字桅與畫著太陽的方帆
        bipod(0.08, 0.58, 0.32),
        // 大規模：船頭的人字桅與小方帆、更多穩向的木板
        rank === 2 && bipod(0.33, 0.42, 0.2),
        rank === 2 &&
          [-1, 1].flatMap((side) => [board(0.3, side * 0.111), board(-0.43, side * 0.111)]),
      ]
    },
  },
  // 維多利亞：窄船。細長的運河船，綠色的長艙房與朱紅的頂，艙壁一格格朱紅的板，板上輪流畫著玫瑰與奶黃的城堡，板之間黃銅圈的圓窗，船尾一支黃銅的舵柄、艙頂一根小煙囪，船頭一個木的護舷
  // 中規模起艙頂放著彩繪的水桶與花盆，大規模船尾用纜繩拖一艘罩著篷布的駁船，駁船尾一間小艙
  victorian: {
    line: {
      beam: 0.055,
      depth: 0.07,
      bilge: 0.85,
      bulwark: 0.008,
      thick: 0.006,
      stern: {
        taper: 0.1,
        curve: [2, 0.5],
        tip: 0.35,
        rise: 0.012,
        lift: 0.004,
        power: 4,
      },
      bow: {
        taper: 0.16,
        curve: [1.8, 0.8],
        tip: 0,
        rise: 0.025,
        lift: 0.015,
        power: 4,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wood,
      stripes: [
        [0, 0.008, tone.trim],
        [0.014, 0.02, tone.post],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        hullOf,
        disc,
        profile,
        gable,
        rope,
        ring,
        ball,
        box,
        bar,
        plate,
        cylinder,
        put,
        group,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 艙房的綠與朱紅、玫瑰的粉紅、艙房的前後緣、地板、艙頂的高與半寬
      const [green, red, rose] = [tone.door, tone.post, blend(colors.coral, colors.wall, 0.35)]
      const [from, to] = [-0.4, 0.3]
      const [middle, long] = [(from + to) / 2, to - from]
      const floor = deckAt(0) - 0.004
      const roof = floor + 0.065
      const half = sideAt(0, topAt(0)) - 0.005
      // 艙壁的一格板：朱紅的板，fort 為 true 時畫奶黃的城堡，否則畫一束玫瑰與葉
      const panel = (x: number, side: number, fort: boolean): Group => {
        const z = side * (half + 0.005)
        return group(
          box(0.11, 0.034, 0.004, red, x, floor + 0.016, side * (half + 0.002)),
          fort
            ? put(
                profile(
                  'narrowboatCastle',
                  [
                    [-0.03, 0],
                    [0.03, 0],
                    [0.03, 0.018],
                    [0.022, 0.018],
                    [0.022, 0.024],
                    [0.014, 0.024],
                    [0.014, 0.018],
                    [0.006, 0.018],
                    [0.006, 0.03],
                    [-0.006, 0.03],
                    [-0.006, 0.018],
                    [-0.014, 0.018],
                    [-0.014, 0.024],
                    [-0.022, 0.024],
                    [-0.022, 0.018],
                    [-0.03, 0.018],
                  ],
                  0.004,
                  0.004,
                  tone.trim,
                ),
                x,
                floor + 0.018,
                z,
              )
            : [
                disc(0.009, rose, x - 0.022, floor + 0.033, z),
                disc(0.009, colors.amber, x, floor + 0.037, z),
                disc(0.009, rose, x + 0.022, floor + 0.033, z),
                disc(0.006, colors.leaf3, x - 0.011, floor + 0.024, z),
                disc(0.006, colors.leaf3, x + 0.011, floor + 0.024, z),
              ],
        )
      }
      // 一個圓窗：深色的玻璃與黃銅的圈
      const porthole = (x: number, side: number): Mesh[] => [
        disc(0.011, colors.window, x, floor + 0.034, side * (half + 0.002)),
        put(ring(0.011, 0.002, tone.ornament), x, floor + 0.034, side * (half + 0.006)),
      ]
      // 一個水桶：綠的桶身、朱紅的腰帶與頂上的提把
      const can = (x: number): Group =>
        group(
          cylinder(0.011, 0.012, 0.034, green, x, roof + 0.008, 0, 12),
          cylinder(0.0125, 0.0125, 0.008, red, x, roof + 0.02, 0, 12),
          put(ring(0.007, 0.0018, colors.ink, Math.PI), x, roof + 0.042, 0),
        )
      // 一個花盆：赭紅的盆、綠葉與花
      const pot = (x: number): Group =>
        group(
          cylinder(0.014, 0.01, 0.022, colors.terracotta, x, roof + 0.008, 0, 10),
          ball(0.016, colors.leaf3, x, roof + 0.036, 0),
          ball(0.007, colors.coral, x + 0.008, roof + 0.046, 0.006),
          ball(0.007, colors.amber, x - 0.007, roof + 0.044, -0.006),
        )
      // 駁船的中心與甲板的高、窄船船尾的高
      const barge = -0.8
      const hold = 0.046
      const stern = topAt(-0.49)
      return [
        // 綠色的艙房、奶黃的線與朱紅的頂
        box(long, 0.065, half * 2, green, middle, floor, 0),
        bar(long + 0.002, 0.006, half * 2 + 0.004, tone.trim, middle, roof - 0.008, 0),
        plate(long + 0.01, 0.008, half * 2 + 0.012, red, middle, roof, 0),
        // 艙壁兩側的板與圓窗
        [-1, 1].map((side) => [
          [-0.3, -0.06, 0.18].map((x, index) => panel(x, side, index % 2 === 1)),
          [-0.18, 0.06].flatMap((x) => porthole(x, side)),
        ]),
        // 艙頂的小煙囪與黃銅的圈
        cylinder(0.008, 0.009, 0.05, colors.ink, -0.34, roof + 0.008, 0.02, 10),
        cylinder(0.0095, 0.0095, 0.006, tone.ornament, -0.34, roof + 0.034, 0.02, 10),
        // 船尾的舵與黃銅的舵柄、船頭的護舷
        box(0.05, 0.07, 0.008, colors.ink, -0.52, -0.02, 0),
        rope(
          [
            [-0.5, stern, 0],
            [-0.49, stern + 0.05, 0],
            [-0.44, stern + 0.07, 0],
          ],
          0.0045,
          tone.ornament,
        ),
        ball(0.016, colors.woodDark, 0.505, 0.042, 0),
        // 中規模起：艙頂的水桶與花盆
        rank >= 1 && [can(-0.24), can(-0.2), pot(0.02), pot(0.14)],
        // 大規模：纜繩拖著的駁船、篷布罩住的貨艙、頂上的木板與船尾的小艙
        rank === 2 && [
          put(
            hullOf(
              'butty',
              {
                length: 0.5,
                beam: 0.055,
                depth: 0.06,
                bilge: 0.85,
                bulwark: 0.012,
                thick: 0.006,
                stern: { taper: 0.12, tip: 0.35, rise: 0.012, lift: 0.004 },
                bow: { taper: 0.2, rise: 0.02, lift: 0.012 },
              },
              colors.wood,
            ),
            barge,
            0,
            0,
          ),
          put(gable(0.1, 0.3, 0.06, colors.slate), barge + 0.04, hold, 0).rotateY(Math.PI / 2),
          bar(0.3, 0.006, 0.02, colors.wood, barge + 0.04, hold + 0.057, 0),
          box(0.09, 0.05, 0.1, green, barge - 0.17, hold, 0),
          plate(0.1, 0.008, 0.11, red, barge - 0.17, hold + 0.05, 0),
          rope(
            [
              [-0.49, stern + 0.004, 0],
              [-0.52, 0.07, 0],
              [-0.553, 0.082, 0],
            ],
            0.0025,
            colors.ink,
          ),
        ],
      ]
    },
  },
  // 新藝術：玻璃頂的遊船。低長的船身，船舷金與孔雀藍的線，象牙白的矮牆順著船舷圍起，牆上一排粉紅、孔雀藍、金與青綠的碎瓷，上面整片兩端圓起的弧形玻璃頂，一道道綠色鑄鐵的肋彎過玻璃頂、肋腳捲起，船頭一支彎莖的花苞燈
  // 中規模起船尾多一片露天甲板與順著船舷的鑄鐵欄杆，大規模玻璃頂加長，頂上再疊一層玻璃頂
  artnouveau: {
    line: {
      beam: 0.1,
      depth: 0.07,
      bilge: 0.7,
      bulwark: 0.012,
      stern: {
        taper: 0.16,
        curve: [2, 0.55],
        tip: 0.25,
        rise: 0.008,
        lift: 0.002,
        power: 4,
      },
      bow: {
        taper: 0.32,
        curve: [1.8, 1],
        tip: 0,
        rise: 0.02,
        lift: 0.02,
        power: 3,
      },
    },
    paint: (tone) => ({
      deck: tone.beam,
      stripes: [
        [0, 0.008, tone.ornament],
        [0.016, 0.03, tone.alt],
      ],
    }),
    fit: (
      {
        colors,
        tone,
        castle,
        sheet,
        rope,
        ring,
        box,
        ball,
        cylinder,
        put,
        group,
        deckAt,
        topAt,
        sideAt,
      },
      rank,
    ) => {
      // 鑄鐵的綠、碎瓷輪替的顏色、玻璃頂的前後緣、半寬與拱高，矮牆往內縮多少與牆頂的高
      const iron = tone.door
      const tiles = [tone.band, tone.alt, tone.ornament, tone.roof]
      const [from, to] = (
        [
          [-0.3, 0.2],
          [-0.3, 0.2],
          [-0.36, 0.26],
        ] as const
      )[rank]
      const [middle, long] = [(from + to) / 2, to - from]
      const [half, rise, inset] = [0.08, 0.06, 0.018]
      const floor = deckAt(0) - 0.004
      const sill = floor + 0.03
      // 一片弧形的玻璃頂：橫過船是半橢圓，兩端在 round 之內圓起收到底
      const glass = (x: number, y: number, size: number, wide: number, high: number): Mesh => {
        const round = Math.min(0.07, size / 2)
        const endOf = (at: number): number => {
          const over = Math.max(0, Math.abs(at) - (size / 2 - round)) / round
          return Math.sqrt(Math.max(0, 1 - over * over))
        }
        return put(
          sheet(
            `bateau${cacheKeyOf([size, wide, high])}`,
            size,
            wide * 2,
            0.005,
            (at, z) => high * endOf(at) * Math.sqrt(Math.max(0, 1 - (z / wide) ** 2)),
            colors.glass,
            [16, 12],
          ),
          x,
          y,
          0,
        )
      }
      // 一道鐵肋：沿著玻璃頂彎過去，兩端的肋腳捲成小圈
      const rib = (x: number, y: number, wide: number, high: number): Group =>
        group(
          rope(
            Array.from({ length: 9 }, (_, step): Point3 => {
              const turn = (Math.PI * step) / 8
              return [x, y + (high + 0.003) * Math.sin(turn), (wide + 0.003) * Math.cos(turn)]
            }),
            0.0028,
            iron,
          ),
          [-1, 1].map((side) =>
            put(ring(0.01, 0.0025, iron, Math.PI * 1.5), x, y - 0.012, side * (wide + 0.004)),
          ),
        )
      // 一道一道鐵肋的位置：玻璃頂兩端圓起之內等距排開
      const ribsOf = (x: number, size: number): number[] => {
        const count = Math.max(2, Math.round((size - 0.14) / 0.06) + 1)
        return Array.from(
          { length: count },
          (_, index) => x - size / 2 + 0.07 + ((size - 0.14) * index) / (count - 1),
        )
      }
      // 欄杆順著船舷的一點，side 是 0 時在船尾的中線
      const rail = (x: number, side: number): Point3 => [
        x,
        topAt(x) + 0.035,
        side * (sideAt(x, topAt(x)) - 0.006),
      ]
      const posts: Point3[] = [
        rail(-0.33, 1),
        rail(-0.4, 1),
        rail(-0.47, 1),
        [-0.494, topAt(-0.494) + 0.035, 0],
        rail(-0.47, -1),
        rail(-0.4, -1),
        rail(-0.33, -1),
      ]
      // 花苞燈的燈座高與略長的花苞
      const lamp = deckAt(0.36)
      const bud = ball(0.014, colors.amber, 0.4, lamp + 0.122, 0)
      bud.scale.y = 1.4
      return [
        // 象牙白的矮牆、牆上的碎瓷與弧形的玻璃頂
        castle(from, to, floor, sill - floor, tone.wall, inset),
        [-1, 1].map((side) =>
          Array.from({ length: Math.round((long - 0.03) / 0.024) }, (_, index) => {
            const x = from + 0.02 + index * 0.024
            return box(
              0.012,
              0.01,
              0.004,
              tiles[index % tiles.length] ?? tone.band,
              x,
              floor + 0.01,
              side * (sideAt(x, topAt(x)) - inset + 0.002),
            )
          }),
        ),
        glass(middle, sill, long, half, rise),
        ribsOf(middle, long).map((x) => rib(x, sill, half, rise)),
        // 船頭彎莖的花苞燈
        rope(
          [
            [0.36, lamp, 0],
            [0.37, lamp + 0.07, 0],
            [0.395, lamp + 0.11, 0],
          ],
          0.004,
          iron,
        ),
        bud,
        // 中規模起：船尾的露天甲板與鑄鐵的欄杆
        rank >= 1 && [
          rope(posts, 0.0025, iron),
          posts.map(([x, y, z]) => cylinder(0.0028, 0.0028, 0.037, iron, x, y - 0.037, z, 6)),
        ],
        // 大規模：疊在上面的一層玻璃頂與鐵肋
        rank === 2 && [
          glass(middle, sill + rise * 0.82 - 0.004, long * 0.6, half * 0.55, 0.04),
          ribsOf(middle, long * 0.6).map((x) =>
            rib(x, sill + rise * 0.82 - 0.004, half * 0.55, 0.04),
          ),
        ],
      ]
    },
  },
  // 包浩斯：雙體渡輪。一對船身色的浮筒，上面橫跨一片灰色的甲板與一個白色的方盒艙，艙壁一道黑框的帶狀玻璃窗，艙尾一塊高出艙頂的藍色樓梯間，艙前一扇紅門，平頂的露台圍著鋼管的欄杆，欄杆上一個黃色的救生圈
  // 中規模起艙加長、露台前端多一間玻璃的駕駛台，大規模露台上多一層帶狀窗的小艙，頂上也圍著欄杆
  bauhaus: {
    line: {
      beam: 0.05,
      depth: 0.07,
      bilge: 0.55,
      bulwark: 0.006,
      thick: 0.006,
      stern: {
        taper: 0.12,
        curve: [2, 0.5],
        tip: 0.5,
        rise: 0,
        lift: 0,
        power: 4,
      },
      bow: {
        taper: 0.36,
        curve: [1.6, 1],
        tip: 0,
        rise: 0.02,
        lift: 0.03,
        power: 2.5,
      },
    },
    paint: (tone) => ({
      deck: tone.alt,
      stripes: [[0, 0.01, tone.band]],
    }),
    fit: (
      { colors, tone, line, hullOf, rope, ring, box, bar, plate, cylinder, put, group, deckAt },
      rank,
    ) => {
      // 另一個浮筒離多遠、艙在兩浮筒的正中，艙的前後緣、寬、底與露台的高，以及窗玻璃的顏色
      const apart = 0.24
      const mid = -apart / 2
      const [from, to] = rank === 0 ? [-0.2, 0.16] : [-0.3, 0.24]
      const [middle, across] = [(from + to) / 2, apart + 0.08]
      const floor = deckAt(0) + 0.016
      const roof = floor + 0.075
      const pane = blend(colors.window, colors.glass, 0.25)
      // 一道黑框的帶狀窗：沿艙的兩側從 a 到 b，y 是窗的底，wide 是艙的寬，窗框上下各一道、窗櫺等距排開
      const ribbon = (a: number, b: number, y: number, wide: number): Mesh[] => {
        const count = Math.round((b - a) / 0.05)
        return [
          bar(b - a, 0.024, wide + 0.004, pane, (a + b) / 2, y, mid),
          bar(b - a + 0.002, 0.005, wide + 0.006, tone.band, (a + b) / 2, y - 0.004, mid),
          bar(b - a + 0.002, 0.005, wide + 0.006, tone.band, (a + b) / 2, y + 0.023, mid),
          ...Array.from({ length: count + 1 }, (_, index) =>
            bar(0.004, 0.024, wide + 0.006, tone.band, a + ((b - a) * index) / count, y, mid),
          ),
        ]
      }
      // 一圈鋼管欄杆：x 從 a 到 b、橫過船 half 的矩形，柱立在 y 上，上下兩道管
      const railing = (a: number, b: number, half: number, y: number): Group => {
        const corners: Point3[] = [
          [a, 0, mid - half],
          [b, 0, mid - half],
          [b, 0, mid + half],
          [a, 0, mid + half],
        ]
        const count = Math.round((b - a) / 0.06)
        return group(
          [0.018, 0.035].flatMap((lift) =>
            corners.map((corner, index) => {
              const next = corners[(index + 1) % corners.length] ?? corner
              return rope(
                [
                  [corner[0], y + lift, corner[2]],
                  [next[0], y + lift, next[2]],
                ],
                0.0022,
                tone.rope,
              )
            }),
          ),
          [-1, 1].flatMap((side) =>
            Array.from({ length: count + 1 }, (_, index) =>
              cylinder(
                0.0022,
                0.0022,
                0.035,
                tone.rope,
                a + ((b - a) * index) / count,
                y,
                mid + side * half,
                6,
              ),
            ),
          ),
        )
      }
      // 上一層的小艙：前後緣
      const [upFrom, upTo] = [from + 0.08, middle + 0.05]
      const rail = across / 2 - 0.006
      return [
        // 另一個浮筒與橫跨兩浮筒的灰色甲板
        put(hullOf('twin', line, tone.alt), 0, 0, -apart),
        box(0.66, 0.02, apart + 0.1, tone.alt, -0.03, deckAt(0) - 0.004, mid),
        // 白色的方盒艙、帶狀窗、艙尾藍色的樓梯間與艙前的紅門
        box(to - from, roof - floor, across, tone.wall, middle, floor, mid),
        ribbon(from + 0.06, to - 0.01, floor + 0.03, across),
        box(0.05, roof - floor + 0.03, across + 0.004, colors.blue, from + 0.025, floor, mid),
        box(0.004, 0.05, 0.04, tone.door, to + 0.002, floor, mid + across * 0.25),
        // 平頂的露台、鋼管的欄杆與欄杆上的救生圈
        plate(to - from + 0.01, 0.008, across + 0.01, tone.trim, middle, roof, mid),
        railing(from + 0.055, to - 0.005, rail, roof + 0.008),
        put(ring(0.014, 0.0045, tone.ornament), middle + 0.05, roof + 0.03, mid + rail + 0.006),
        // 中規模起：露台前端的駕駛台，白牆、一圈玻璃與黑色的平頂
        rank >= 1 &&
          group(
            box(0.07, 0.05, 0.12, tone.wall, to - 0.05, roof + 0.008, mid),
            bar(0.074, 0.022, 0.124, pane, to - 0.05, roof + 0.03, mid),
            plate(0.084, 0.006, 0.134, tone.band, to - 0.05, roof + 0.058, mid),
          ),
        // 大規模：露台上的小艙、帶狀窗、平頂與頂上的欄杆
        rank === 2 && [
          box(upTo - upFrom, 0.06, across - 0.1, tone.wall, (upFrom + upTo) / 2, roof + 0.008, mid),
          ribbon(upFrom + 0.01, upTo - 0.01, roof + 0.03, across - 0.1),
          plate(
            upTo - upFrom + 0.01,
            0.008,
            across - 0.09,
            tone.trim,
            (upFrom + upTo) / 2,
            roof + 0.068,
            mid,
          ),
          railing(upFrom + 0.005, upTo - 0.005, (across - 0.1) / 2 - 0.006, roof + 0.076),
        ],
      ]
    },
  },
  // 粗獷主義：拖船。短胖的船身前高後低、船尾圓，船舷一道鏽紅與一道灰的線，一圈黑色的輪胎護舷，船頭與船尾各一道粗的黑色護舷，灰色方塊的駕駛艙上下疊起、一圈深色的窗帶，頂上一盆苔綠的植栽與一根桅燈，艙後一根粗的煙囪，近頂一道鏽紅的帶
  // 中規模起船尾多一座鏽紅的拖纜機，纜繩越過船尾伸進水裡，大規模船頭多一座台與一門朱紅的消防水砲
  brutalist: {
    line: {
      length: 0.78,
      beam: 0.17,
      depth: 0.11,
      bilge: 0.55,
      bulwark: 0.022,
      thick: 0.012,
      stern: {
        taper: 0.26,
        curve: [2, 0.45],
        tip: 0,
        rise: 0,
        lift: 0.012,
        power: 3,
      },
      bow: {
        taper: 0.34,
        curve: [2, 0.75],
        tip: 0,
        rise: 0.08,
        lift: 0.045,
        power: 2.2,
      },
    },
    paint: (tone) => ({
      deck: tone.deck,
      stripes: [
        [0, 0.012, tone.ornament],
        [0.03, 0.036, tone.alt],
      ],
    }),
    fit: (
      { colors, tone, ring, rope, box, bar, ball, cylinder, put, deckAt, topAt, sideAt },
      rank,
    ) => {
      // 混凝土的灰、窗帶的深色、輪胎的黑與駕駛艙的底
      const grey = tone.wall
      const pane = blend(colors.window, colors.ink, 0.3)
      const black = colors.ink
      const floor = deckAt(0) - 0.006
      // 一個輪胎：側面朝外的黑色圓環，貼在船舷外，照船殼往兩端收的彎轉正
      const tyre = (x: number, side: number): Mesh => {
        const y = topAt(x) - 0.03
        const one = put(ring(0.02, 0.008, black), x, y, side * (sideAt(x, y) + 0.008))
        one.rotation.y = -side * Math.atan((sideAt(x + 0.01, y) - sideAt(x - 0.01, y)) / 0.02)
        return one
      }
      // 駕駛艙的每一層：中心、沿船的長、寬與高，由下往上
      const tiers = (
        [
          [0.02, 0.26, 0.2, 0.07],
          [0.06, 0.17, 0.16, 0.065],
        ] as const
      ).map(([x, long, wide, tall], index, all) => {
        const base = floor + all.slice(0, index).reduce((sum, one) => sum + one[3], 0)
        // 一層：灰色的方塊與一圈深色的窗帶
        return [
          box(long, tall, wide, grey, x, base, 0),
          bar(long + 0.004, 0.018, wide + 0.004, pane, x, base + tall * 0.45, 0),
        ]
      })
      const top = floor + 0.135 + 0.012
      // 船尾的護舷：繞過圓的船尾，在船殼外一點
      const aft = topAt(-0.36) - 0.022
      const bumper = [-0.26, -0.32, -0.36, -0.383].map((x): Point3 => [
        x,
        aft,
        sideAt(x, aft) + 0.012,
      ])
      // 拖纜機的捲筒：軸橫過船
      const drum = cylinder(0.03, 0.03, 0.1, tone.sign, 0, 0, 0, 16)
      drum.rotation.x = Math.PI / 2
      drum.position.set(-0.25, deckAt(-0.25) + 0.04, 0)
      // 消防水砲的砲管：往前上方仰起
      const nozzle = cylinder(0.007, 0.012, 0.09, colors.brick, 0, 0, 0, 10)
      nozzle.rotation.z = -1
      nozzle.position.set(0.25 + 0.045 * Math.sin(1), deckAt(0.25) + 0.082 + 0.045 * Math.cos(1), 0)
      return [
        // 上下疊起的駕駛艙、外伸的頂板、頂上的植栽與桅燈
        tiers,
        box(0.19, 0.012, 0.18, tone.alt, 0.06, floor + 0.135, 0),
        box(0.05, 0.02, 0.05, tone.alt, 0.01, top, 0),
        ball(0.026, tone.flower, 0.01, top + 0.026, 0),
        cylinder(0.004, 0.005, 0.1, black, 0.11, top, 0, 6),
        ball(0.008, colors.amber, 0.11, top + 0.104, 0),
        // 艙後粗的煙囪、鏽紅的帶與黑色的頂
        cylinder(0.04, 0.044, 0.2, grey, -0.13, floor, 0, 16),
        cylinder(0.0415, 0.0415, 0.024, tone.ornament, -0.13, floor + 0.15, 0, 16),
        cylinder(0.036, 0.04, 0.012, black, -0.13, floor + 0.196, 0, 16),
        // 船舷的輪胎、船頭與船尾的粗護舷
        [-1, 1].flatMap((side) =>
          [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map((x) => tyre(x, side)),
        ),
        rope(
          [
            [0.384, 0.03, 0],
            [0.396, 0.1, 0],
            [0.39, topAt(0.39) - 0.006, 0],
          ],
          0.018,
          black,
        ),
        rope(
          [
            ...bumper,
            [-0.402, aft, 0],
            ...[...bumper].reverse().map(([x, y, z]): Point3 => [x, y, -z]),
          ],
          0.014,
          black,
        ),
        // 中規模起：船尾的拖纜機、兩側的座與越過船尾伸進水裡的纜繩
        rank >= 1 && [
          drum,
          [-1, 1].map((side) =>
            box(0.07, 0.07, 0.012, grey, -0.25, deckAt(-0.25) - 0.004, side * 0.056),
          ),
          rope(
            [
              [-0.25, deckAt(-0.25) + 0.07, 0],
              [-0.36, topAt(-0.36) + 0.025, 0],
              [-0.56, -0.005, 0],
            ],
            0.004,
            black,
          ),
        ],
        // 大規模：船頭的台、水砲的座與砲管
        rank === 2 && [
          cylinder(0.014, 0.022, 0.082, grey, 0.25, deckAt(0.25) - 0.004, 0, 10),
          ball(0.018, colors.brick, 0.25, deckAt(0.25) + 0.082, 0),
          nozzle,
        ],
      ]
    },
  },
  // 未來城：水翼船。一對船身色的流線船身，由前後兩片水翼托離水面，水翼的支柱從船身往下接到貼著水面的翼板，上面橫跨一座白色流線的艙，艙腰一圈青藍的玻璃帶與一道發光的青線，頂上一整片深藍的太陽能板
  // 中規模起艙上多一層小艙，艙前一排綠色的植栽，太陽能板移到最上層，大規模船尾多一片白色的硬翼帆，前緣一道發光的青線
  futurist: {
    line: {
      beam: 0.05,
      depth: 0.065,
      bilge: 0.35,
      bulwark: 0.006,
      thick: 0.005,
      stern: {
        taper: 0.18,
        curve: [2, 0.6],
        tip: 0.35,
        rise: 0.07,
        lift: 0.07,
        power: 1,
      },
      bow: {
        taper: 0.45,
        curve: [1.4, 1],
        tip: 0,
        rise: 0.09,
        lift: 0.105,
        power: 1,
      },
    },
    paint: (tone, colors) => ({
      deck: colors.wall,
      stripes: [[0.012, 0.018, tone.ornament]],
    }),
    fit: (
      {
        colors,
        tone,
        line,
        hullOf,
        extrude,
        plate,
        bar,
        box,
        ball,
        cylinder,
        strut,
        put,
        group,
        topAt,
      },
      rank,
    ) => {
      // 另一個船身離多遠、艙在兩船身的正中與艙底的高
      const apart = 0.22
      const mid = -apart / 2
      const floor = topAt(0) - 0.006
      // 艙的俯看輪廓：前端尖圓、後端圓，from、to 是後緣與前緣，half 是半寬
      const outlineOf = (from: number, to: number, half: number): Shape =>
        new Shape()
          .moveTo(from + 0.03, -half)
          .lineTo(to - half * 1.6, -half)
          .quadraticCurveTo(to, -half, to, 0)
          .quadraticCurveTo(to, half, to - half * 1.6, half)
          .lineTo(from + 0.03, half)
          .quadraticCurveTo(from - 0.01, half, from - 0.01, 0)
          .quadraticCurveTo(from - 0.01, -half, from + 0.03, -half)
      // 一層艙：白色的艙身、往內縮一點的青藍玻璃帶、白色的頂與玻璃帶上緣一道發光的青線，y 是底
      const pod = (from: number, to: number, half: number, y: number, tall: number): Group => {
        const layer = (inset: number, base: number, height: number, hex: string): Mesh =>
          put(
            extrude(
              `hydrofoil${cacheKeyOf([from, to, half, inset, height])}`,
              outlineOf(from + inset, to - inset, half - inset),
              height,
              hex,
            ),
            0,
            base,
            mid,
          )
        return group(
          layer(0, y, tall * 0.45, colors.wall),
          layer(0.004, y + tall * 0.45, tall * 0.35, tone.alt),
          layer(0, y + tall * 0.8, tall * 0.2, colors.wall),
          layer(-0.002, y + tall * 0.8 - 0.002, 0.004, tone.ornament),
        )
      }
      // 艙的每一層：後緣、前緣、半寬與高，中規模起多一層
      const levels = [
        [-0.34, 0.26, apart / 2 + 0.05, 0.07],
        [-0.2, 0.14, 0.1, 0.055],
      ] as const
      const pods = levels
        .slice(0, rank === 0 ? 1 : 2)
        .map(([from, to, half, tall], index) =>
          pod(from, to, half, floor + (index === 0 ? 0 : levels[0][3]), tall),
        )
      // 最上層的頂與鋪在上面的太陽能板：板的中心、長與寬
      const [upFrom, upTo, upHalf, upTall] = levels[rank === 0 ? 0 : 1]
      const roof = floor + (rank === 0 ? 0 : levels[0][3]) + upTall
      const [panel, panelLong, panelWide] = [
        (upFrom + upTo) / 2 - 0.02,
        (upTo - upFrom) * 0.72,
        upHalf * 1.5,
      ]
      // 硬翼帆的俯看輪廓：前緣圓、後緣尖
      const wing = new Shape()
        .moveTo(0.05, 0)
        .quadraticCurveTo(0.05, 0.016, 0.01, 0.016)
        .lineTo(-0.07, 0.003)
        .lineTo(-0.07, -0.003)
        .lineTo(0.01, -0.016)
        .quadraticCurveTo(0.05, -0.016, 0.05, 0)
      return [
        // 另一個船身與流線的艙
        put(hullOf('twin', line, colors.wall), 0, 0, -apart),
        pods,
        // 最上層頂上的太陽能板與一格格的框
        plate(panelLong, 0.006, panelWide, tone.roof, panel, roof, mid),
        Array.from({ length: 6 }, (_, index) =>
          bar(
            0.003,
            0.002,
            panelWide - 0.01,
            tone.ridge,
            panel - panelLong / 2 + (panelLong * (index + 0.5)) / 6,
            roof + 0.006,
            mid,
          ),
        ),
        bar(panelLong - 0.01, 0.002, 0.003, tone.ridge, panel, roof + 0.006, mid),
        // 前後兩片水翼：每一個船身往下一根支柱，支柱腳接一片橫過兩船身、貼著水面的翼板
        [0.24, -0.3].map((x) =>
          group(
            [0, -apart].map((z) =>
              strut([x, topAt(x) - 0.03, z], [x - 0.012, -0.004, z], 0.012, colors.wall),
            ),
            box(0.06, 0.008, apart + 0.1, colors.metal, x - 0.012, -0.008, mid),
          ),
        ),
        // 中規模起：小艙前的一排植栽
        rank >= 1 &&
          [-0.05, 0, 0.05].map((z) =>
            ball(0.016, tone.flower, upTo + 0.02, floor + 0.07 + 0.01, mid + z),
          ),
        // 大規模：船尾的硬翼帆與前緣發光的青線
        rank === 2 && [
          put(extrude('wingSail', wing, 0.3, colors.wall), -0.28, floor + 0.07, mid),
          cylinder(0.004, 0.004, 0.3, tone.ornament, -0.232, floor + 0.07, mid, 6),
        ],
      ]
    },
  },
}

/**
 * 一點減去另一點。
 * @param a 一點
 * @param b 另一點
 * @returns a - b
 */
const minus = (a: Point3, b: Point3): Point3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]

/**
 * 向量的外積。
 * @param a 一個向量
 * @param b 另一個向量
 * @returns a × b
 */
const cross = (a: Point3, b: Point3): Point3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/**
 * 向量的內積。
 * @param a 一個向量
 * @param b 另一個向量
 * @returns a · b
 */
const dot = (a: Point3, b: Point3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/**
 * 一格一格的點裡的一點。
 * @param grid 依序的點，grid[i][k] 是第 i 列的第 k 個點
 * @param i 第幾列
 * @param k 第幾個點
 * @returns 那一點，超出格子時是原點
 */
const pointOf = (grid: ReadonlyArray<readonly Point3[]>, i: number, k: number): Point3 =>
  grid[i]?.[k] ?? [0, 0, 0]

/**
 * 把一格一格的點縫成面：相鄰的點圍成的四邊形沿對角線切成三角形，每一格各自翻成法向朝 toward 那一側。點另外寫入，和別的面不共用，接縫是硬的邊。
 * @param surface 收點與三角形的面
 * @param grid 依序的點，grid[i][k] 是第 i 列的第 k 個點
 * @param toward 法向大致朝的方向
 * @param keep 收到格的 i 與 k，交出 false 的格不縫
 */
function stitch(
  surface: HullSurface,
  grid: ReadonlyArray<readonly Point3[]>,
  toward: Point3,
  keep: (i: number, k: number) => boolean = () => true,
): void {
  // 每一個點依序寫入，記下這一批點從第幾個起
  const base = surface.position.length / 3
  const across = grid[0]?.length ?? 0
  grid.forEach((row) => row.forEach((point) => surface.position.push(...point)))

  // 每一格用對角線的外積判斷朝向，朝錯的一格反過來縫
  for (let i = 0; i < grid.length - 1; i += 1) {
    for (let k = 0; k < across - 1; k += 1) {
      if (!keep(i, k)) {
        continue
      }
      const facing =
        dot(
          cross(
            minus(pointOf(grid, i + 1, k + 1), pointOf(grid, i, k)),
            minus(pointOf(grid, i, k + 1), pointOf(grid, i + 1, k)),
          ),
          toward,
        ) >= 0
      const [a, b, c, d] = [
        base + i * across + k,
        base + (i + 1) * across + k,
        base + (i + 1) * across + k + 1,
        base + i * across + k + 1,
      ]
      surface.index.push(...(facing ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
    }
  }
}

/**
 * 把一圈點從中心扇形封起來，法向朝 toward 那一側。
 * @param surface 收點與三角形的面
 * @param loop 依序繞一圈的點
 * @param toward 法向大致朝的方向
 */
function fan(surface: HullSurface, loop: readonly Point3[], toward: Point3): void {
  // 中心取一圈點的平均，連同一圈點寫入
  const base = surface.position.length / 3
  const mean = (axis: 0 | 1 | 2): number =>
    loop.reduce((sum, point) => sum + point[axis], 0) / loop.length
  const centre: Point3 = [mean(0), mean(1), mean(2)]
  for (const point of [centre, ...loop]) surface.position.push(...point)

  // 中心與相鄰兩點圍成一個三角形
  loop.forEach((point, index) => {
    const next = (index + 1) % loop.length
    const facing = dot(cross(minus(point, centre), minus(loop[next] ?? point, centre)), toward) >= 0
    surface.index.push(
      ...(facing
        ? [base, base + 1 + index, base + 1 + next]
        : [base, base + 1 + next, base + 1 + index]),
    )
  })
}

/**
 * 縫好的點與三角形收成幾何，法向照三角形重算。
 * @param surface 面
 * @returns 幾何
 */
function formOf(surface: HullSurface): BufferGeometry {
  const form = new BufferGeometry()
  form.setAttribute('position', new Float32BufferAttribute(surface.position, 3))
  form.setIndex(surface.index)
  form.computeVertexNormals()
  return form
}

/**
 * 一種船的完整線形：LINE 疊上船型覆寫的線形，船尾與船頭各自合併。
 * @param own 船型覆寫的線形
 * @returns 完整的線形
 */
const lineOf = (own: HullShape): HullLine => ({
  ...LINE,
  ...own,
  stern: { ...LINE.stern, ...own.stern },
  bow: { ...LINE.bow, ...own.bow },
})

/**
 * 船身在一站的量：位置、半寬、船舷的高、船底的高與甲板的高。
 * @param line 船身的線形
 * @param t 從船尾的 0 到船頭的 1
 * @returns 這一站的量
 */
function hullStationOf(line: HullLine, t: number): HullStation {
  // 一端收窄之後剩下的半寬比例，into 是進入收窄段多深，0 是收窄的起點，1 是最末端
  const { beam, bow, bulwark, depth, length, stern } = line
  const narrow = (end: HullEnd, into: number): number =>
    end.tip +
    (1 - end.tip) *
      Math.pow(1 - Math.pow(Math.min(1, Math.max(0, into)), end.curve[0]), end.curve[1])

  // 兩端的收窄段各自收窄，中段是最寬處
  let wide = beam
  if (t < stern.taper) {
    wide = beam * narrow(stern, 1 - t / stern.taper)
  } else if (t > 1 - bow.taper) {
    wide = beam * narrow(bow, (t - 1 + bow.taper) / bow.taper)
  }

  // 船舷與船底往兩端翹起，翹起的量照離兩端多近
  const [aft, fore] = [Math.pow(1 - t, stern.power), Math.pow(t, bow.power)]
  const top = depth + stern.rise * aft + bow.rise * fore
  return {
    x: (t - 0.5) * length,
    wide,
    top,
    bottom: stern.lift * aft + bow.lift * fore,
    deck: top - bulwark,
  }
}

/**
 * 一站的船殼在高 y 處的半寬：船底窄、往上圓順地張開到船舷的半寬。
 * @param station hullStationOf 交出的一站
 * @param y 高
 * @param bilge 船底的半寬佔船舷半寬的幾成
 * @returns 半寬
 */
function halfWidthOf(station: HullStation, y: number, bilge: number): number {
  const rise = Math.min(
    1,
    Math.max(0, (y - station.bottom) / Math.max(1e-6, station.top - station.bottom)),
  )
  return station.wide * (1 - (1 - bilge) * (1 - rise) ** 2)
}

/**
 * 船身的一部分的幾何：band 是吃水線以下的兩側與船底，shell 是吃水線以上的兩側、船舷頂與舷牆內側，deck 是甲板，stripe 是船舷頂往下 from 到 to 的一圈線。兩端是方尾時，band 與 shell 各自封口，裡外各一面。
 * @param line 船身的線形
 * @param part 哪一部分
 * @param range stripe 的 from 與 to
 * @returns 幾何
 */
function hullFormOf(
  line: HullLine,
  part: HullPart,
  range: readonly [number, number] = [0, 0],
): BufferGeometry {
  // 沿船長取站，兩端排得密，翹起與收窄的地方才圓順
  const { rows, stations } = HULL_GRID
  const ring = Array.from({ length: stations + 1 }, (_, index) =>
    hullStationOf(line, 0.5 - 0.5 * Math.cos((Math.PI * index) / stations)),
  )
  const surface: HullSurface = { position: [], index: [] }

  // 一站的吃水線高、舷牆內側的半寬、上下的高之間等分的高，與船殼外側在高 y 的點
  const waterOf = (one: HullStation): number => Math.min(one.top, Math.max(one.bottom, WATERLINE))
  const innerOf = (one: HullStation): number => Math.max(0, one.wide - line.thick)
  const levels = (from: number, to: number, count: number): number[] =>
    Array.from({ length: count + 1 }, (_, k) => from + ((to - from) * k) / count)
  const outer = (one: HullStation, y: number, side: number, grow = 0): Point3 => [
    one.x,
    y,
    side * (halfWidthOf(one, y, line.bilge) + grow),
  ]

  // 兩端的封口：方尾或方頭時，一站從 low 到 high 的一圈，裡外各一面
  const caps = (low: (one: HullStation) => number, high: (one: HullStation) => number): void => {
    for (const [one, toward] of [
      [ring[0], -1],
      [ring[stations], 1],
    ] as const) {
      if (one && one.wide > 0.002) {
        const heights = levels(low(one), high(one), rows)
        const loop = [
          ...heights.map((y) => outer(one, y, 1)),
          ...[...heights].reverse().map((y) => outer(one, y, -1)),
        ]
        fan(surface, loop, [toward, 0, 0])
        fan(surface, loop, [-toward, 0, 0])
      }
    }
  }

  // 吃水線以下：兩側、船底與兩端的封口
  if (part === 'band') {
    for (const side of [-1, 1]) {
      stitch(
        surface,
        ring.map((one) => levels(one.bottom, waterOf(one), 2).map((y) => outer(one, y, side))),
        [0, 0, side],
      )
    }
    stitch(
      surface,
      ring.map((one) => [-1, 1].map((side) => outer(one, one.bottom, side))),
      [0, -1, 0],
    )
    caps((one) => one.bottom, waterOf)
  }

  // 吃水線以上：兩側、船舷頂、舷牆內側與兩端的封口
  if (part === 'shell') {
    for (const side of [-1, 1]) {
      stitch(
        surface,
        ring.map((one) => levels(waterOf(one), one.top, rows).map((y) => outer(one, y, side))),
        [0, 0, side],
      )
      stitch(
        surface,
        ring.map((one) => [
          [one.x, one.top, side * one.wide],
          [one.x, one.top, side * innerOf(one)],
        ]),
        [0, 1, 0],
      )
      stitch(
        surface,
        ring.map((one) => [
          [one.x, one.top, side * innerOf(one)],
          [one.x, one.deck, side * innerOf(one)],
        ]),
        [0, 0, -side],
      )
    }
    caps(waterOf, (one) => one.top)
  }

  // 甲板：舷牆內側之間
  if (part === 'deck') {
    stitch(
      surface,
      ring.map((one) => [-1, 1].map((side): Point3 => [one.x, one.deck, side * innerOf(one)])),
      [0, 1, 0],
    )
  }

  // 船舷的線：往外多出一點，貼在船殼外
  if (part === 'stripe') {
    const [from, to] = range
    for (const side of [-1, 1]) {
      stitch(
        surface,
        ring.map((one) => {
          const low = Math.max(waterOf(one), one.top - to)
          return levels(low, Math.max(low, one.top - from), 1).map((y) =>
            outer(one, y, side, 0.0025),
          )
        }),
        [0, 0, side],
      )
    }
  }
  return formOf(surface)
}

/**
 * 帆面的幾何：帆的角照雙線性內插成一片有厚的板，中間往 +z 鼓起 belly，邊上不鼓。花紋把格分成兩色，一色一個幾何，第一色連帶帆的側邊，三角帆的後角與上角是同一點。
 * @param corners 帆面上依序的角：左下、右下、右上、左上
 * @param belly 中間鼓起多少
 * @param pattern 花紋，沒有時整片一色
 * @param second 要第二色的格
 * @returns 幾何
 */
function canvasFormOf(
  corners: SailCorners,
  belly: number,
  pattern: SailPattern | undefined,
  second: boolean,
): BufferGeometry {
  // 帆面上 (u, v) 的點：帆的角雙線性內插，中間鼓起，lift 是往正面或背面的半個厚；整片的格點與這一色的格
  const [columns, rows] = SAIL_GRID
  const surface: HullSurface = { position: [], index: [] }
  const [c0, c1, c2, c3] = corners
  const pointAt = (u: number, v: number, lift: number): Point3 => [
    (1 - u) * (1 - v) * c0[0] + u * (1 - v) * c1[0] + u * v * c2[0] + (1 - u) * v * c3[0],
    (1 - u) * (1 - v) * c0[1] + u * (1 - v) * c1[1] + u * v * c2[1] + (1 - u) * v * c3[1],
    belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + lift,
  ]
  const gridOf = (lift: number): Point3[][] =>
    Array.from({ length: columns + 1 }, (_, i) =>
      Array.from({ length: rows + 1 }, (_, k) => pointAt(i / columns, k / rows, lift)),
    )
  const mine = (i: number, k: number): boolean =>
    Boolean(pattern && PATTERNS[pattern]((i + 0.5) / columns, (k + 0.5) / rows)) === second
  const [front, back] = [gridOf(SAIL_THICK / 2), gridOf(-SAIL_THICK / 2)]

  // 正面與背面
  stitch(surface, front, [0, 0, 1], mine)
  stitch(surface, back, [0, 0, -1], mine)

  // 第一色連帶帆的側邊：沿著外緣走一圈，每一段接起正面與背面
  if (!second) {
    const loop = [
      ...Array.from({ length: columns }, (_, i): Point2 => [i, 0]),
      ...Array.from({ length: rows }, (_, k): Point2 => [columns, k]),
      ...Array.from({ length: columns }, (_, i): Point2 => [columns - i, rows]),
      ...Array.from({ length: rows }, (_, k): Point2 => [0, rows - k]),
    ]
    const centre = pointAt(0.5, 0.5, 0)
    loop.forEach(([i, k], index) => {
      const [j, l] = loop[(index + 1) % loop.length] ?? [i, k]
      const outward: Point3 = [
        (pointOf(front, i, k)[0] + pointOf(front, j, l)[0]) / 2 - centre[0],
        (pointOf(front, i, k)[1] + pointOf(front, j, l)[1]) / 2 - centre[1],
        0,
      ]
      stitch(
        surface,
        [
          [pointOf(front, i, k), pointOf(back, i, k)],
          [pointOf(front, j, l), pointOf(back, j, l)],
        ],
        outward,
      )
    })
  }
  return formOf(surface)
}

/**
 * 港口的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @returns 每一種港口素材的建模函式
 */
export function harborOf(tools: ClayTools): HarborKit {
  const {
    ball,
    bar,
    box,
    clay,
    colors,
    cylinder,
    extrude,
    flat,
    geometry,
    group,
    halo,
    lamp,
    profile,
    put,
    ring,
    sheet,
    strut,
    tube,
  } = tools

  // 風格的顏色沒給時的預設：牆與飾邊是白色，其餘取黏土的固定色
  const plainTones = (): BoatTones => ({
    wall: colors.wall,
    trim: colors.wall,
    alt: colors.wallShade,
    roof: colors.wallShade,
    ridge: colors.trim,
    band: colors.trim,
    timber: colors.woodDark,
    door: colors.woodDark,
    post: colors.woodDark,
    beam: colors.wood,
    sign: colors.coral,
    ornament: colors.gold,
    deck: colors.wall,
    dome: colors.wall,
    paper: colors.wall,
    flower: colors.coral,
    rope: colors.ink,
  })

  // 船身：吃水線以下深一階的船底、船身色的船殼、往船身色調的甲板與船舷的線，name 是快取的名稱，要分得出風格、規模與哪一個船身，甲板色沒有時不鋪甲板
  const hullOf = (
    name: string,
    line: HullLine,
    hex: string,
    { deck, stripes = [] }: HullPaint,
  ): Group => {
    const skin = (part: HullPart, color: string, range?: readonly [number, number]): Mesh =>
      new Mesh(
        geometry(`vessel${cacheKeyOf([name, part, ...(range ?? [])])}`, () =>
          hullFormOf(line, part, range),
        ),
        clay(color),
      )
    return group(
      skin('band', shade(hex, 0.62)),
      skin('shell', hex),
      deck ? skin('deck', blend(deck, hex, DECK_TINT)) : undefined,
      stripes.map(([from, to, color]) => skin('stripe', color, [from, to])),
    )
  }

  // 帆：canvasFormOf 的帆面，有花紋時兩色各一個網格，帆面在 xy 平面，往 +z 鼓起
  const canvasOf = (
    corners: SailCorners,
    hex: string,
    { belly = 0.02, pattern, ink = hex }: SailCloth = {},
  ): Group => {
    const key = cacheKeyOf([...corners.flat(), belly, pattern ?? 'plain'])
    return group(
      (pattern ? [false, true] : [false]).map(
        (second) =>
          new Mesh(
            geometry(`sail${key},${second}`, () => canvasFormOf(corners, belly, pattern, second)),
            clay(second ? ink : hex),
          ),
      ),
    )
  }

  // 一根桅與繫在它上面的東西：組的原點在桅腳，桅腳埋在船身裡，lean 往船頭傾，繫的東西以桅為 y 軸擺放
  const rig: VesselTools['rig'] = (
    x,
    height,
    parts,
    { lean = 0, radius = 0.009, hex = colors.woodDark } = {},
  ) => {
    const holder = group(cylinder(radius * 0.7, radius, height, hex, 0, 0, 0, 8), parts)
    holder.position.x = x
    holder.rotation.z = -lean
    return holder
  }

  // 橫帆：帆面轉成正對船頭、往前鼓起，貼在桅前，頂上一根橫桁，以桅為 y 軸，taper 是帆頂寬佔帆底寬的幾成
  const square: VesselTools['square'] = (
    bottom,
    top,
    wide,
    hex,
    { taper = 0.85, belly = 0.025, pattern, ink } = {},
  ) => {
    const [low, high] = [wide / 2, (wide * taper) / 2]
    const cloth = canvasOf(
      [
        [-low, bottom],
        [low, bottom],
        [high, top],
        [-high, top],
      ],
      hex,
      { belly, pattern, ink },
    )
    cloth.rotation.y = Math.PI / 2
    cloth.position.x = 0.014
    return group(
      cloth,
      bar(0.013, 0.013, wide * taper + 0.05, colors.woodDark, 0.014, top - 0.007, 0),
    )
  }

  // 一根繫橫帆的桅：帆由下往上疊，每一張比下一張矮一些、窄一些，桅頂可以繫長旗
  const squareRig: VesselTools['squareRig'] = (
    x,
    {
      foot = 0,
      tall = 0,
      wide = 0,
      count,
      hex,
      pattern,
      ink,
      lean = 0,
      height,
      flag,
      flagLong = 0.1,
    },
  ) => {
    // 由下往上疊帆，每一張的高與寬是下一張的八成
    const sails: Group[] = []
    let [bottom, high, width] = [foot, tall, wide]
    for (let index = 0; index < count; index += 1) {
      sails.push(square(bottom, bottom + high, width, hex, { pattern, ink }))
      bottom += high + 0.012
      high *= 0.8
      width *= 0.8
    }
    const mast = height ?? bottom + 0.04
    return rig(x, mast, [sails, flag !== undefined && pennant(mast, flag, flagLong)], { lean })
  }

  // 縱帆：帆面在船的中線上，往 +z 鼓起，帆邊上的桁從一個角接到另一個角，兩端各多伸出一點，以桅為 y 軸
  const foreAft: VesselTools['foreAft'] = (
    corners,
    hex,
    { spars = [], belly = 0.02, pattern, ink } = {},
  ) =>
    group(
      put(canvasOf(corners, hex, { belly, pattern, ink }), 0, 0, 0.012),
      spars.map(([from, to]) => {
        const [a, b] = [corners[from], corners[to]]
        const reach = [(b[0] - a[0]) * 0.06, (b[1] - a[1]) * 0.06] as const
        return strut(
          [a[0] - reach[0], a[1] - reach[1], 0.012],
          [b[0] + reach[0], b[1] + reach[1], 0.012],
          0.011,
          colors.woodDark,
        )
      }),
    )

  // 硬帆：平的四邊形帆面，由下往上等距的帆骨橫過帆面，以桅為 y 軸，帆骨是段與段之間與上下兩緣
  const junk: VesselTools['junk'] = (corners, hex, ribs, count) => {
    const [c0, c1, c2, c3] = corners
    const at = (from: Point2, to: Point2, ratio: number): Point3 => [
      from[0] + (to[0] - from[0]) * ratio,
      from[1] + (to[1] - from[1]) * ratio,
      0.012,
    ]
    return group(
      put(canvasOf(corners, hex, { belly: 0 }), 0, 0, 0.012),
      Array.from({ length: count + 1 }, (_, index) =>
        strut(at(c0, c3, index / count), at(c1, c2, index / count), 0.011, ribs),
      ),
    )
  }

  // 船頭的三角帆：帆面在船的中線上，帆角接在斜桅或船頭，帆頂接在桅上，座標是船的座標
  const jib: VesselTools['jib'] = (tack, head, clew, hex) =>
    canvasOf([tack, clew, head, head], hex, { belly: 0.015 })

  // 長旗：桅頂往後飄的三角旗，以桅為 y 軸
  const pennant: VesselTools['pennant'] = (y, hex, long) =>
    put(
      profile(
        `pennant${cacheKeyOf([long])}`,
        [
          [0, 0],
          [0, 0.032],
          [-long, 0.012],
        ],
        0.005,
        0.005,
        hex,
      ),
      0,
      y - 0.036,
      0,
    )

  // 船尾的旗：一根旗桿與一面方旗
  const ensign: VesselTools['ensign'] = (x, y, hex) =>
    group(
      cylinder(0.004, 0.005, 0.14, colors.woodDark, x, y - 0.01, 0, 6),
      box(0.06, 0.04, 0.005, hex, x - 0.033, y + 0.085, 0),
    )

  // 側面的圓片：正面朝 ±z 的薄圓柱，中心在 x、y、z，盾、眼睛與舷窗用它
  const disc: VesselTools['disc'] = (radius, hex, x, y, z) => {
    const one = cylinder(radius, radius, 0.008, hex, 0, 0, 0, 14)
    one.rotation.x = Math.PI / 2
    one.position.set(x, y, z)
    return one
  }

  // 蟹爪帆：兩根桁從帆腳往上張開，夾著上緣往內凹的帆面，帆腳接在船上
  const claw: VesselTools['claw'] = (x, y, size, hex, spar) => {
    const [front, back] = [
      [-0.16 * size, size],
      [-0.85 * size, 0.55 * size],
    ] as const
    const outline = new Shape()
      .moveTo(0, 0)
      .lineTo(...front)
      .quadraticCurveTo(-0.3 * size, 0.55 * size, ...back)
      .lineTo(0, 0)
    return put(
      group(
        profile(`claw${cacheKeyOf([size])}`, outline, 0.008, 0.008, hex),
        [front, back].map(([dx, dy]) => strut([0, 0, 0], [dx * 1.05, dy * 1.05, 0], 0.011, spar)),
      ),
      x,
      y,
      0,
    )
  }

  // 一條沿著點彎過去的細管，繩、索、頸與彩帶用它，快取的名稱取每一個點
  const rope: VesselTools['rope'] = (points, radius, hex) =>
    tube(`rope${cacheKeyOf([...points.flat(), radius])}`, points, radius, hex)

  // 一個坐著的人：袍子的身體、頭與帽，y 是坐的高
  const crew: VesselTools['crew'] = (x, z, y, robe) =>
    group(
      cylinder(0.034, 0.05, 0.085, robe, x, y - 0.01, z, 12),
      ball(0.03, blend(colors.wood, colors.wall, 0.45), x, y + 0.1, z),
      cylinder(0.026, 0.03, 0.018, colors.amber, x, y + 0.118, z, 12),
    )

  // 一艘船的建模工具：量船身的高與寬、建船身、桅與帆、槳與小零件，座標以船長為 1
  const kitOf = (
    style: StyleKey,
    rank: Rank,
    line: HullLine,
    tone: BoatTones,
    hull: string,
  ): VesselTools => {
    // 船身在 x 的一站、船舷的高、甲板的高與船殼的半寬
    const stationAt = (x: number): HullStation =>
      hullStationOf(line, Math.min(1, Math.max(0, x / line.length + 0.5)))
    const topAt = (x: number): number => stationAt(x).top
    const deckAt = (x: number): number => stationAt(x).deck
    const sideAt = (x: number, y: number): number => halfWidthOf(stationAt(x), y, line.bilge)

    // 沿著船身的艙樓：俯看的輪廓順著船舷從 from 到 to，往內縮 inset，往上擠出 tall
    const castle: VesselTools['castle'] = (from, to, y, tall, hex, inset) => {
      const xs = Array.from({ length: 9 }, (_, index) => from + ((to - from) * index) / 8)
      const halves = xs.map((x) => Math.max(0.004, stationAt(x).wide - inset))
      const outline = [
        ...xs.map((x, index): Point2 => [x, halves[index] ?? 0]),
        ...xs.map((x, index): Point2 => [x, -(halves[index] ?? 0)]).reverse(),
      ]
      return put(
        extrude(`castle${cacheKeyOf([...outline.flat(), tall])}`, outline, tall, hex),
        0,
        y,
        0,
      )
    }

    // 兩側的槳：從船舷往外、往後斜進水面，reach 是槳伸出船舷多遠，sweep 是槳往後斜多少
    const oars: VesselTools['oars'] = (
      xs,
      { reach = 0.16, sweep = 0.04, hex = colors.wood } = {},
    ) =>
      [-1, 1].flatMap((side) =>
        xs.map((x) => {
          const [top, edge] = [topAt(x), stationAt(x).wide]
          return strut(
            [x, top - 0.006, side * (edge - 0.004)],
            [x - sweep, 0.004, side * (edge + reach)],
            0.008,
            hex,
          )
        }),
      )

    // 兩側船舷的圓盾，顏色依序輪替
    const shields: VesselTools['shields'] = (xs, hexes) =>
      [-1, 1].flatMap((side) =>
        xs.map((x, index) => {
          const y = topAt(x) - 0.018
          return disc(
            0.026,
            hexes[index % hexes.length] ?? colors.wall,
            x,
            y,
            side * (sideAt(x, y) + 0.004),
          )
        }),
      )

    // 兩側船舷的一排砲門：貼在船殼外的深色小方塊
    const ports: VesselTools['ports'] = (xs, y, hex) =>
      [-1, 1].flatMap((side) =>
        xs.map((x) => box(0.02, 0.018, 0.008, hex, x, y, side * (sideAt(x, y + 0.009) + 0.002))),
      )

    // 船頭兩側的一對眼睛：白色的眼與深色的瞳
    const eyes: VesselTools['eyes'] = (x, y, radius) =>
      [-1, 1].flatMap((side) => [
        disc(radius, colors.wall, x, y, side * (sideAt(x, y) + 0.003)),
        disc(radius * 0.5, colors.ink, x + radius * 0.2, y, side * (sideAt(x, y) + 0.007)),
      ])

    // 交給 VESSELS 的 fit 的工具：黏土工具、tone、hull，以及量測與建模函式；另一個船身用在舷外的浮木，own 覆寫 LINE，deck 是甲板色
    return {
      ...tools,
      castle,
      claw,
      crew,
      deckAt,
      disc,
      ensign,
      eyes,
      foreAft,
      hull,
      hullOf: (name, own, deck) => hullOf(`${style},${rank},${name}`, lineOf(own), hull, { deck }),
      jib,
      junk,
      line,
      oars,
      pennant,
      ports,
      rig,
      rope,
      shields,
      sideAt,
      square,
      squareRig,
      tone,
      topAt,
    }
  }

  // 船尾的白浪：長度和船身差不多，半透明，不受光，幾何是一次性的，物件釋放時一併釋放
  const wakeOf = (scale: number): Mesh => {
    const trail = new BufferGeometry()
    trail.setAttribute(
      'position',
      new Float32BufferAttribute(
        WAKE.map((coordinate) => coordinate * scale),
        3,
      ),
    )
    return new Mesh(
      trail,
      flat(colors.wall, { transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false }),
    )
  }

  // 船：照風格取 VESSELS 的船型，船身、甲板與船舷的線，再加這一種規模的配備，整艘照規模放大，船尾的白浪接在船尾往後張開
  const boat: HarborKit['boat'] = ({ tier, hull, tones = {}, style }) => {
    // 規模、大小、船型與線形，風格的顏色補上預設
    const rank = rankOf(tier, BOAT_SIZES.length)
    const scale = BOAT_SIZES[rank]
    const key = style !== undefined && Object.hasOwn(VESSELS, style) ? style : FALLBACK
    const vessel = VESSELS[key]
    const line = lineOf(vessel.line)
    const tone = { ...plainTones(), ...tones }

    // 船身與配備以船長為 1 建模，整艘照規模放大
    const body = group(
      hullOf(`${key},${rank}`, line, hull, vessel.paint(tone, colors, hull)),
      vessel.fit(kitOf(key, rank, line, tone, hull), rank),
    )
    body.scale.setScalar(scale)

    // 白浪接在船尾
    const wake = wakeOf(scale)
    wake.position.x = (0.5 - line.length / 2) * scale
    return group(body, wake)
  }

  // 吊車：底座、桁架的塔身、駕駛室、帶斜撐的吊臂、配重、塔頂的拉索、吊繩、吊鉤與貨；沒卸完時吊臂仰起、貨吊在半空，卸完時吊臂收平靠在支架上，貨放在地上
  const crane: HarborKit['crane'] = ({ cargo, cleared = false }) => {
    // 底座與塔身：帶腳的底板，方管的塔身，每一段一圈箍與正面、側面的斜撐
    const steel = shade(colors.amber, 0.82)
    const levels = [0.08, 0.36, 0.64, 0.92]
    const mast = group(
      box(0.3, 0.05, 0.3, colors.rock),
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) =>
          box(0.07, 0.03, 0.07, shade(colors.rock, 0.85), sx * 0.12, 0, sz * 0.12),
        ),
      ),
      box(0.09, 1.15, 0.09, colors.amber),
      levels.slice(1).map((y) => box(0.11, 0.02, 0.11, steel, 0, y)),
      levels
        .slice(0, -1)
        .flatMap((y, index) => [
          strut([-0.045, y, 0.05], [0.045, levels[index + 1] ?? y, 0.05], 0.012, steel),
          strut([0.05, y, 0.045], [0.05, levels[index + 1] ?? y, -0.045], 0.012, steel),
        ]),
    )

    // 駕駛室：深色的箱子，正面一片玻璃
    const cab = group(
      box(0.2, 0.14, 0.14, colors.ink, -0.14, 1.06, 0),
      box(0.12, 0.06, 0.012, colors.glass, -0.12, 1.11, 0.072),
    )

    // 吊臂繞塔頂轉，卸完時收平，吊著貨時仰起。吊臂有上下的弦與一排斜撐、往後的配重臂與配重塊、塔頂的尖塔與拉索
    const angle = cleared ? 0 : 0.35
    const top = 1.14
    const chords = group(
      box(1.0, 0.05, 0.07, colors.amber, 0.45, -0.025, 0),
      box(0.86, 0.02, 0.05, steel, 0.47, -0.1, 0),
      // 斜撐上下交錯，連成之字形
      Array.from({ length: 6 }, (_, index) => {
        const [from, to] = index % 2 === 1 ? [-0.09, -0.02] : [-0.02, -0.09]
        return strut([0.08 + index * 0.14, from, 0], [0.15 + index * 0.14, to, 0], 0.012, steel)
      }),
    )
    const counter = group(
      box(0.32, 0.06, 0.08, colors.amber, -0.2, -0.03, 0),
      box(0.12, 0.12, 0.1, colors.rock, -0.3, -0.15, 0),
    )
    const peak = box(0.045, 0.2, 0.045, colors.amber, 0, 0, 0)
    const stays = (
      [
        [0.82, -0.005],
        [-0.34, -0.005],
      ] as const
    ).map(([x, y], index) =>
      tube(
        `stay${angle}${index}`,
        [
          [0, 0.19, 0],
          [x / 2, (0.19 + y) / 2, 0],
          [x, y, 0],
        ],
        0.006,
        colors.ink,
        5,
      ),
    )
    const jib = group(
      chords,
      counter,
      peak,
      stays,
      put(ring(0.02, 0.008, colors.ink), 0.85, -0.05, 0),
    )
    jib.position.y = top
    jib.rotation.z = angle
    const tip = [0.85 * Math.cos(angle), top + 0.85 * Math.sin(angle)] as const

    // 一箱貨：箱子與兩側深色的綁帶，x、y、z 是底面的中心
    const crate = (x: number, y: number, z: number): Group =>
      group(
        box(0.18, 0.14, 0.18, cargo, x, y, z),
        [-0.05, 0.05].map((dx) =>
          box(0.02, 0.145, 0.185, shade(cargo, 0.7), x + dx, y - 0.0025, z),
        ),
      )

    // 卸完：吊臂靠在一根支架上，貨放在地上
    if (cleared) {
      return group(
        mast,
        cab,
        jib,
        box(0.05, 1.08, 0.05, colors.woodDark, 0.85, 0, 0),
        crate(0.5, 0, 0.12),
      )
    }

    // 吊繩、吊鉤座、鉤與吊著的貨
    const drop = 0.4
    return group(
      mast,
      cab,
      jib,
      cylinder(0.005, 0.005, drop, colors.ink, tip[0], tip[1] - drop, 0, 4),
      box(0.05, 0.05, 0.04, colors.ink, tip[0], tip[1] - drop - 0.05, 0),
      put(ring(0.018, 0.006, colors.metal, Math.PI * 1.4), tip[0], tip[1] - drop - 0.07, 0),
      crate(tip[0], tip[1] - drop - 0.25, 0),
    )
  }

  // 燈塔：台座、紅白相間的塔身與一扇門、塔身的小窗、帶欄杆的看台、玻璃的燈室與屋頂；燈的亮度照 CLAY.glow 分階，材質與幾何的種類才有上限，0 是暗的，1 是全亮的金色
  const lighthouse: HarborKit['lighthouse'] = ({ glow }) => {
    // 燈：不受光的圓柱，顏色從暗灰往金色走
    const level = Math.round(Math.max(0, Math.min(1, glow)) * CLAY.glow) / CLAY.glow
    const bulb = cylinder(0.1, 0.1, 0.16, colors.gold, 0, 1.0)
    bulb.material = lamp(level)

    // 看台：一圈平台、欄杆的環與繞一圈平均排開的欄杆柱
    const posts = 8
    const gallery = group(
      cylinder(0.2, 0.2, 0.03, colors.ink, 0, 0.97),
      put(ring(0.19, 0.008, colors.ink), 0, 1.06, 0).rotateX(Math.PI / 2),
      Array.from({ length: posts }, (_, index) => {
        const turn = (index * 2 * Math.PI) / posts
        return cylinder(
          0.006,
          0.006,
          0.09,
          colors.ink,
          Math.cos(turn) * 0.19,
          0.97,
          Math.sin(turn) * 0.19,
          5,
        )
      }),
    )

    // 燈室的窗框：繞一圈平均排開
    const frames = 4
    const mullions = Array.from({ length: frames }, (_, index) => {
      const turn = (index * 2 * Math.PI) / frames + 0.4
      return cylinder(
        0.008,
        0.008,
        0.16,
        colors.ink,
        Math.cos(turn) * 0.105,
        1.0,
        Math.sin(turn) * 0.105,
        5,
      )
    })
    return group(
      halo(level, 1.08),
      cylinder(0.24, 0.28, 0.1, colors.trim),
      cylinder(0.13, 0.2, 0.9, colors.wall, 0, 0.08),
      [0.3, 0.62].map((y) =>
        cylinder(0.168 - y * 0.06, 0.175 - y * 0.06, 0.12, colors.coral, 0, y),
      ),
      box(0.07, 0.12, 0.03, colors.woodDark, 0, 0.1, 0.19),
      [0.46, 0.78].map((y) => box(0.04, 0.06, 0.02, colors.window, 0, y, 0.18 - y * 0.06)),
      gallery,
      bulb,
      mullions,
      cylinder(0.14, 0.14, 0.03, colors.ink, 0, 1.16),
      cylinder(0, 0.16, 0.16, colors.coral, 0, 1.19),
      ball(0.025, colors.ink, 0, 1.36, 0, 2),
    )
  }

  // 旗面的起伏，離旗桿愈遠擺得愈大，x 是旗面上的 x，旗桿在 -FLAG_WIDE / 2
  const waveAt = (x: number): number => {
    // 離旗桿的距離佔旗面寬的幾成
    const away = (x + FLAG_WIDE / 2) / FLAG_WIDE
    return 0.02 * Math.sin(away * Math.PI * 1.6) * away
  }

  // 旗：石座、旗桿、頂上的金球與一面飄動的旗
  const flag: HarborKit['flag'] = ({ cloth }) => {
    const banner = sheet('flag', FLAG_WIDE, 0.14, 0.012, waveAt, cloth, [12, 4])
    banner.rotation.x = Math.PI / 2
    banner.position.set(0.13, 0.42, 0)
    return group(
      cylinder(0.06, 0.07, 0.035, colors.rock),
      cylinder(0.045, 0.05, 0.02, shade(colors.rock, 0.9), 0, 0.035),
      cylinder(0.012, 0.012, 0.5, colors.metal, 0, 0.05, 0, 8),
      ball(0.022, colors.gold, 0, 0.56, 0, 2),
      banner,
    )
  }

  // 交出每一種港口素材的建模函式
  return { boat, crane, flag, lighthouse }
}
