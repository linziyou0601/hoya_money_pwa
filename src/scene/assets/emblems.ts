/** 插圖的零件：卡面上的一張插圖由底座、主體與裝飾組成，零件依類別分組。底座交出它的頂高，主體站在頂上，裝飾放在主體的右上，顏色由呼叫端給，沒給時取黏土的固定色。單位是格子的外接圓半徑為 1，底面中心在原點，正面朝 +z，每一個零件以鍵對到建法的表定義，建法收到呼叫端交進來的黏土工具、造景與零件的顏色 */

import type { Group, Object3D } from 'three'

import { Box3, Mesh, Shape } from 'three'

import type {
  ClayTools,
  IllustrationAccent,
  IllustrationBaseKeys,
  IllustrationBodyKeys,
  IllustrationKit,
  IllustrationPart,
  IllustrationStand,
  IllustrationTools,
  SceneryKit,
} from '@/types/scene'

import { shade } from '@/scene/render/colors'

/** 沒有底座、沒有裝飾的鍵 */
export const NO_FRAME = 'none'

/** 可以選的底座，依類別分組，和 BASES 的鍵相同 */
export const BASE_KEYS: {
  [F in keyof IllustrationBaseKeys]: ReadonlyArray<IllustrationBaseKeys[F]>
} = {
  stage: [NO_FRAME, 'plinth', 'pedestal', 'cushion'],
  nature: ['rock', 'island'],
  furniture: ['stand', 'tray'],
}

/** 可以選的主體，依類別分組，和 BODIES 的鍵相同 */
export const BODY_KEYS: {
  [F in keyof IllustrationBodyKeys]: ReadonlyArray<IllustrationBodyKeys[F]>
} = {
  money: ['card', 'coins', 'bars', 'growth', 'safe', 'piggy', 'candles'],
  honor: ['medal', 'trophy', 'pennant', 'crown', 'shield', 'star'],
  places: ['temple', 'lighthouse', 'house'],
  gadgets: ['phone', 'plane', 'cart', 'pump'],
}

/** 可以選的裝飾，第一個是沒有裝飾，和 ACCENTS 的鍵相同 */
export const ACCENT_KEYS: readonly IllustrationAccent[] = [
  NO_FRAME,
  'sparkle',
  'gem',
  'ribbon',
  'flag',
  'up',
  'down',
  'chip',
  'check',
]

/** 裝飾放大幾倍：裝飾照主體的比例建，放大之後在縮圖裡才看得出來 */
const ACCENT_SCALE = 2

/** 底座：依類別分組，每一個交出物件與主體站的頂高 */
const BASES: {
  [F in keyof IllustrationBaseKeys]: Record<
    IllustrationBaseKeys[F],
    IllustrationPart<IllustrationStand>
  >
} = {
  // 檯座
  stage: {
    // 沒有底座
    [NO_FRAME]: ({ group }) => ({ object: group(), top: 0 }),
    // 圓的檯座：上下疊起
    plinth: ({ colors, cylinder, group }, { tone = colors.trim }) => ({
      object: group(
        cylinder(0.34, 0.38, 0.06, shade(tone, 0.9), 0, 0, 0, 32),
        cylinder(0.31, 0.33, 0.05, tone, 0, 0.06, 0, 32),
      ),
      top: 0.11,
    }),
    // 方的台座：底、身與頂疊起
    pedestal: ({ box, colors, group }, { tone = colors.wall }) => ({
      object: group(
        box(0.5, 0.05, 0.36, shade(tone, 0.9)),
        box(0.4, 0.12, 0.28, tone, 0, 0.05, 0),
        box(0.48, 0.04, 0.34, shade(tone, 0.94), 0, 0.17, 0),
      ),
      top: 0.21,
    }),
    // 墊子：每一個角一顆金色的釘
    cushion: ({ ball, box, colors, group }, { tone = colors.coral }) => ({
      object: group(
        box(0.6, 0.09, 0.42, tone),
        [-1, 1].flatMap((dx) =>
          [-1, 1].map((dz) => ball(0.025, colors.gold, dx * 0.29, 0.05, dz * 0.2, 1)),
        ),
      ),
      top: 0.09,
    }),
  },
  // 自然
  nature: {
    // 石頭：壓扁的石頭，第一塊是原色，其餘深一點
    rock: ({ clay, colors, group, put, shape }, { tone = colors.rock }) => ({
      object: group(
        (
          [
            [0, 0.06, 0, 0.14],
            [0.13, 0.04, 0.05, 0.09],
            [-0.12, 0.035, -0.03, 0.08],
          ] as const
        ).map(([x, y, z, radius], index) => {
          const stone = put(
            new Mesh(
              shape('DodecahedronGeometry', radius, 0),
              clay(index === 0 ? tone : shade(tone, 0.92)),
            ),
            x,
            y,
            z,
          )
          stone.scale.set(1.3, 0.7, 1)
          return stone
        }),
      ),
      top: 0.1,
    }),
    // 小島：水、沙與草地疊起
    island: ({ colors, cylinder, group }, { tone = colors.leaf2 }) => ({
      object: group(
        cylinder(0.36, 0.4, 0.05, colors.glass, 0, 0, 0, 28),
        cylinder(0.24, 0.28, 0.07, colors.amber, 0, 0.03, 0, 24),
        cylinder(0.18, 0.22, 0.04, tone, 0, 0.09, 0, 24),
      ),
      top: 0.13,
    }),
  },
  // 家具
  furniture: {
    // 木架：底板與前面一條護條
    stand: ({ box, colors, group }, { tone = colors.woodDark }) => ({
      object: group(
        box(0.56, 0.05, 0.3, tone),
        box(0.5, 0.04, 0.06, shade(tone, 1.15), 0, 0.05, 0.08),
      ),
      top: 0.05,
    }),
    // 托盤：圓盤與一圈邊
    tray: ({ colors, cylinder, group }, { tone = colors.metal }) => ({
      object: group(
        cylinder(0.38, 0.36, 0.03, tone, 0, 0, 0, 32),
        cylinder(0.38, 0.38, 0.015, shade(tone, 1.1), 0, 0.03, 0, 32),
      ),
      top: 0.04,
    }),
  },
}

/** 主體：依類別分組，每一個站在底座的頂上 */
const BODIES: {
  [F in keyof IllustrationBodyKeys]: Record<IllustrationBodyKeys[F], IllustrationPart<Group>>
} = {
  // 財務
  money: {
    // 卡片：四角修圓的卡身、斜過卡面的一條色帶、金色晶片、弧與右下角疊著的圓，立著往後仰
    card: (kit, { tone = kit.colors.coral, alt = kit.colors.teal }) => {
      // 色帶與弧
      const { box, colors, cylinder, group, plate, put, ring } = kit
      const band = box(0.66, 0.045, 0.12, alt, 0.04, 0, 0.1)
      band.rotation.y = 0.32
      const waves = [0.035, 0.06].map((radius) => {
        const mesh = put(ring(radius, 0.008, colors.wall, Math.PI * 0.6), -0.12, 0.045, -0.06)
        mesh.rotation.set(-Math.PI / 2, 0, -Math.PI * 0.3)
        return mesh
      })

      // 疊著的圓：左邊是珊瑚色，右邊是副色淺一點
      const marks = [0.25, 0.32].map((x, index) =>
        cylinder(0.05, 0.05, 0.05, index === 0 ? colors.coral : shade(alt, 1.15), x, 0, 0.16, 20),
      )
      const face = group(
        plate(0.86, 0.04, 0.54, tone),
        band,
        box(0.13, 0.05, 0.1, colors.gold, -0.26, 0, -0.06),
        waves,
        marks,
        box(0.3, 0.05, 0.03, shade(tone, 0.75), -0.17, 0, 0.14),
      )
      return put(standUp(kit, face), 0, 0.28, 0)
    },
    // 疊起來的幣：六角幣，深淺交替，每枚中間一圈深色的內圈
    coins: ({ colors, cylinder, group }, { tone = colors.gold }) => {
      const count = 3
      return group(
        Array.from({ length: count }, (_, index) => {
          // 以中間那一枚為準往兩側錯開
          const offset = index - (count - 1) / 2
          const [x, y, z] = [offset * 0.05, index * 0.065, -offset * 0.03]
          const coin = cylinder(
            0.2,
            0.2,
            0.06,
            index % 2 === 1 ? shade(tone, 0.88) : tone,
            x,
            y,
            z,
            6,
          )
          coin.rotation.y = 0.2 * index
          return group(coin, cylinder(0.12, 0.12, 0.062, shade(tone, 0.8), x, y, z, 6))
        }),
      )
    },
    // 柱列：一排柱子由左往右變矮，低於橫線的柱子取 tone，depth 是橫線往下壓多深，0 到 1
    bars: ({ box, colors, group }, { tone = colors.coral, depth = 0.5 }) => {
      const level = 0.3 - depth * 0.2
      const step = 0.13
      const tops = [0.44, 0.38, 0.41, 0.33, 0.35, level - 0.01, 0.27 - depth * 0.22].map((height) =>
        Math.max(height, 0.05),
      )
      return group(
        tops.map((top, index) =>
          box(
            0.1,
            top,
            0.1,
            top < level ? tone : colors.wall,
            (index - (tops.length - 1) / 2) * step,
            0,
            0,
          ),
        ),
        Array.from({ length: 8 }, (_, index) =>
          box(0.07, 0.014, 0.014, colors.gold, -0.42 + index * 0.12, level, 0.08),
        ),
      )
    },
    // 走勢：由低到高的柱子，最高的一根是 tone，其餘深一點
    growth: ({ box, colors, group }, { tone = colors.teal }) =>
      group(
        [0.16, 0.26, 0.38].map((height, index, all) =>
          box(
            0.12,
            height,
            0.12,
            index === all.length - 1 ? tone : shade(tone, 0.85 + index * 0.05),
            (index - (all.length - 1) / 2) * 0.17,
            0,
            0,
          ),
        ),
      ),
    // 保險箱：方箱、門與轉盤
    safe: (kit, { tone = kit.colors.metal }) => {
      const { box, colors, cylinder, group, put } = kit
      return group(
        box(0.42, 0.42, 0.36, tone),
        box(0.34, 0.34, 0.02, shade(tone, 0.85), 0, 0.04, 0.18),
        put(standUp(kit, cylinder(0.07, 0.07, 0.03, colors.gold, 0, 0, 0, 20), 0), 0, 0.21, 0.19),
        box(0.03, 0.12, 0.03, colors.gold, 0.12, 0.15, 0.2),
      )
    },
    // 存錢筒：圓胖的身子、耳朵、鼻子、投幣口與腳
    piggy: ({ ball, box, colors, cylinder, group }, { tone = colors.coral }) => {
      const body = ball(0.2, tone, 0, 0.2, 0, 3)
      body.scale.set(1.3, 1, 1)
      return group(
        body,
        [-1, 1].map((side) => cylinder(0, 0.05, 0.08, shade(tone, 0.9), side * 0.1, 0.36, 0.06, 4)),
        cylinder(0.06, 0.06, 0.06, shade(tone, 0.92), 0.27, 0.2, 0, 16).rotateZ(Math.PI / 2),
        box(0.1, 0.012, 0.02, shade(tone, 0.6), 0, 0.4, 0),
        [-1, 1].flatMap((dx) =>
          [-1, 1].map((dz) =>
            cylinder(0.03, 0.03, 0.06, shade(tone, 0.9), dx * 0.14, 0, dz * 0.1, 10),
          ),
        ),
      )
    },
    // K 棒：漲跌的 K 棒，每根一條影線
    candles: ({ box, colors, cylinder, group }, { tone = colors.coral, alt = colors.teal }) =>
      group(
        (
          [
            [0.12, 0.2, tone],
            [0.06, 0.28, alt],
            [0.18, 0.24, tone],
          ] as const
        ).map(([from, height, hex], index, all) => {
          // 以中間那一根為準往兩側排
          const x = (index - (all.length - 1) / 2) * 0.16
          return group(
            cylinder(0.008, 0.008, height + 0.1, shade(hex, 0.8), x, from - 0.05, 0, 6),
            box(0.09, height, 0.09, hex, x, from, 0),
          )
        }),
      ),
  },
  // 榮譽
  honor: {
    // 獎牌：圓牌、內圈與緞帶
    medal: ({ box, colors, cylinder, group }, { tone = colors.gold, alt = colors.coral }) => {
      const face = group(
        cylinder(0.2, 0.2, 0.05, tone, 0, 0, 0, 32),
        cylinder(0.14, 0.14, 0.055, shade(tone, 0.9), 0, 0, 0, 32),
      )
      face.rotation.x = Math.PI / 2 - 0.2
      face.position.y = 0.24
      return group(
        face,
        // 左邊的緞帶是副色，右邊深一點，往兩側斜
        [-1, 1].map((side) => {
          const strap = box(
            0.08,
            0.26,
            0.02,
            side < 0 ? alt : shade(alt, 0.85),
            side * 0.06,
            0.38,
            -0.02,
          )
          strap.rotation.z = side * 0.3
          return strap
        }),
      )
    },
    // 獎盃：杯腳、杯身與左右的把手
    trophy: ({ colors, cylinder, group, put, ring }, { tone = colors.gold }) =>
      group(
        cylinder(0.05, 0.07, 0.12, tone, 0, 0, 0, 16),
        cylinder(0.18, 0.08, 0.22, tone, 0, 0.12, 0, 24),
        // 把手：半圈的環，兩側各轉成朝外
        [-1, 1].map((side) => {
          const handle = put(ring(0.07, 0.018, tone, Math.PI), side * 0.18, 0.24, 0)
          handle.rotation.z = (-side * Math.PI) / 2
          return handle
        }),
      ),
    // 錦旗：旗桿與三角旗
    pennant: ({ ball, clay, colors, cylinder, group, put, shape }, { tone = colors.coral }) => {
      const cloth = put(new Mesh(shape('ConeGeometry', 0.1, 0.32, 3), clay(tone)), 0.17, 0.4, 0)
      cloth.rotation.z = -Math.PI / 2
      cloth.scale.z = 0.15
      return group(
        cylinder(0.01, 0.01, 0.52, colors.metal, 0, 0, 0, 8),
        ball(0.02, colors.gold, 0, 0.53, 0, 1),
        cloth,
      )
    },
    // 王冠：一圈底與一圈尖，尖上一顆珠
    crown: (
      { ball, clay, colors, cylinder, group, put, shape },
      { tone = colors.gold, alt = colors.coral },
    ) => {
      const points = 5
      return group(
        cylinder(0.22, 0.22, 0.08, tone, 0, 0, 0, 24),
        Array.from({ length: points }, (_, index) => {
          const angle = (index / points) * Math.PI * 2
          const [x, z] = [Math.cos(angle) * 0.18, Math.sin(angle) * 0.18]
          return group(
            put(new Mesh(shape('ConeGeometry', 0.05, 0.16, 4), clay(tone)), x, 0.16, z),
            ball(0.025, alt, x, 0.25, z, 1),
          )
        }),
      )
    },
    // 盾：立起來的盾牌與中央一道帶
    shield: ({ box, colors, group, profile, put }, { tone = colors.teal, alt = colors.wall }) => {
      const outline = new Shape()
        .moveTo(-0.2, 0.2)
        .lineTo(0.2, 0.2)
        .lineTo(0.2, -0.02)
        .quadraticCurveTo(0.18, -0.2, 0, -0.28)
        .quadraticCurveTo(-0.18, -0.2, -0.2, -0.02)
        .closePath()
      return group(
        put(profile('shield', outline, 0.05, 0.4, tone), 0, 0.3, 0),
        box(0.08, 0.44, 0.07, alt, 0, 0.04, 0),
      )
    },
    // 星：立起來的一顆星
    star: (kit, { tone = kit.colors.gold }) => kit.put(star(kit, 0.22, tone, 0.06), 0, 0.24, 0),
  },
  // 地方
  places: {
    // 小殿：台階、一排柱與雙坡屋頂，屋頂取 tone
    temple: ({ box, colors, cylinder, gable, group }, { tone = colors.coral }) =>
      group(
        box(0.54, 0.04, 0.34, colors.wall),
        [-0.18, 0, 0.18].map((x) => cylinder(0.03, 0.034, 0.26, colors.wall, x, 0.04, 0.08, 14)),
        box(0.56, 0.04, 0.36, colors.wall, 0, 0.3),
        gable(0.58, 0.36, 0.14, tone, 0.34),
      ),
    // 燈塔：紅白相間的塔與燈室
    lighthouse: ({ colors, cylinder, group }, { tone = colors.coral }) =>
      group(
        [0, 1, 2].map((index) =>
          cylinder(
            0.1 - index * 0.015,
            0.12 - index * 0.015,
            0.12,
            index % 2 === 1 ? colors.wall : tone,
            0,
            index * 0.12,
            0,
            16,
          ),
        ),
        cylinder(0.07, 0.07, 0.08, colors.glass, 0, 0.36, 0, 12),
        cylinder(0, 0.09, 0.08, tone, 0, 0.44, 0, 12),
      ),
    // 房子：造景的民宅，屋頂取 tone
    house: ({ colors, scenery }, { tone = colors.coral }) => scenery.house({ roof: tone }),
  },
  // 器具
  gadgets: {
    // 手機：立著的機身、深色的螢幕與發光的弧
    phone: (kit, { tone = kit.colors.ink }) => {
      const { colors, flat, group, plate, put, ring } = kit
      const waves = [0.04, 0.07].map((radius) => {
        const mesh = put(
          ring(radius, 0.008, '', Math.PI * 0.6, flat(colors.glass)),
          -0.02,
          0.05,
          -0.02,
        )
        mesh.rotation.set(-Math.PI / 2, 0, -Math.PI * 0.3)
        return mesh
      })
      return put(
        standUp(
          kit,
          group(
            plate(0.34, 0.04, 0.62, tone),
            plate(0.28, 0.045, 0.5, colors.window, 0, 0.002, -0.02),
            waves,
          ),
          0.15,
        ),
        0,
        0.3,
        0,
      )
    },
    // 飛機：機身、主翼與尾翼
    plane: ({ box, colors, cylinder, group }, { tone = colors.wall, alt = colors.teal }) => {
      // 機身轉成橫的，中心落在 (0, 0.2)
      const body = cylinder(0.05, 0.06, 0.5, tone, 0, 0, 0, 14)
      body.rotation.z = Math.PI / 2
      body.position.set(0, 0.2, 0)
      return group(
        body,
        box(0.14, 0.02, 0.6, alt, 0, 0.19, 0),
        box(0.08, 0.14, 0.02, alt, -0.22, 0.24, 0),
        box(0.06, 0.02, 0.2, alt, -0.22, 0.2, 0),
      )
    },
    // 推車：籃子、把手與輪子
    cart: ({ box, colors, cylinder, group }, { tone = colors.teal }) =>
      group(
        box(0.4, 0.18, 0.26, tone, 0, 0.1, 0),
        box(0.04, 0.2, 0.04, colors.metal, -0.22, 0.2, 0),
        box(0.14, 0.03, 0.04, colors.metal, -0.28, 0.38, 0),
        [-1, 1].map((side) =>
          cylinder(0.05, 0.05, 0.3, colors.ink, side * 0.14, 0.05, 0, 14).rotateX(Math.PI / 2),
        ),
      ),
    // 油槍：加油機的機身、螢幕與吊在側面的管子
    pump: ({ box, colors, group, put, ring }, { tone = colors.coral }) =>
      group(
        box(0.26, 0.42, 0.2, tone),
        box(0.18, 0.1, 0.02, colors.window, 0, 0.26, 0.1),
        put(ring(0.1, 0.015, colors.ink, Math.PI), 0.16, 0.24, 0).rotateZ(-Math.PI / 2),
      ),
  },
}

/** 裝飾：每一個放在主體的右上，放大 ACCENT_SCALE 倍，none 時沒有 */
const ACCENTS: Record<IllustrationAccent, IllustrationPart<Group | undefined>> = {
  // 沒有裝飾
  [NO_FRAME]: () => undefined,
  // 閃光：一大一小的星
  sparkle: (kit, { tone = kit.colors.gold }) =>
    kit.group(star(kit, 0.05, tone, 0.02), kit.put(star(kit, 0.03, tone, 0.015), -0.08, -0.06, 0)),
  // 寶石：拉高的八面體
  gem: ({ clay, colors, group, shape }, { tone = colors.teal }) => {
    const stone = new Mesh(shape('OctahedronGeometry', 0.06, 0), clay(tone))
    stone.scale.y = 1.3
    return group(stone)
  },
  // 緞帶：一顆結與往左右斜斜垂下的帶
  ribbon: ({ ball, box, colors, group }, { tone = colors.coral }) =>
    group(
      // 帶往左右斜斜垂下
      [-1, 1].map((side) => {
        const tail = box(0.03, 0.12, 0.01, tone, side * 0.03, -0.06, 0)
        tail.rotation.z = side * 0.4
        return tail
      }),
      ball(0.035, shade(tone, 0.9), 0, 0, 0, 1),
    ),
  // 小旗：旗桿與一面旗
  flag: ({ box, colors, cylinder, group }, { tone = colors.coral }) =>
    group(
      cylinder(0.006, 0.006, 0.16, colors.metal, 0, -0.08, 0, 6),
      box(0.08, 0.05, 0.01, tone, 0.045, 0.04, 0),
    ),
  // 往上的箭頭
  up: (kit, { tone = kit.colors.coral }) => arrow(kit, 0.14, tone),
  // 往下的箭頭
  down: (kit, { tone = kit.colors.teal }) => arrow(kit, 0.14, tone, true),
  // 晶片：一塊方片與一道刻痕
  chip: ({ box, colors, group }, { tone = colors.gold }) =>
    group(box(0.08, 0.06, 0.02, tone), box(0.05, 0.008, 0.024, shade(tone, 0.8))),
  // 勾：斜的方條
  check: ({ box, colors, group }, { tone = colors.teal }) =>
    group(
      box(0.04, 0.1, 0.03, tone, 0.02, -0.04, 0).rotateZ(-0.6),
      box(0.04, 0.05, 0.03, tone, -0.03, -0.05, 0).rotateZ(0.7),
    ),
}

/**
 * 立起來的一片：平放時朝上的一面轉成朝 +z 的正面，再往後仰一點。
 * @param tools 黏土工具
 * @param object 平放建好的一片
 * @param lean 往後仰幾弧度
 * @returns 立起來的一組
 */
function standUp(tools: ClayTools, object: Object3D, lean = 0.25): Group {
  object.rotation.x = Math.PI / 2 - lean
  return tools.group(object)
}

/**
 * 一個五角星，中心在原點，正面朝 +z。
 * @param tools 黏土工具
 * @param radius 外角的半徑
 * @param hex 顏色
 * @param depth 厚
 * @returns 一顆星
 */
function star(tools: ClayTools, radius: number, hex: string, depth = 0.04): Group {
  // 外角與內角交替的點，內角的半徑也是倒角的寬
  const inner = radius * 0.45
  const points = Array.from({ length: 10 }, (_, index): [number, number] => {
    const angle = Math.PI / 2 + (index * Math.PI) / 5
    const reach = index % 2 === 1 ? inner : radius
    return [Math.cos(angle) * reach, Math.sin(angle) * reach]
  })
  return tools.group(tools.profile(`star${radius}:${depth}`, points, depth, inner, hex))
}

/**
 * 一個粗箭頭：箭身與四角錐的箭頭。
 * @param tools 黏土工具
 * @param size 大小
 * @param hex 顏色
 * @param down 為 true 時往下，其餘往上
 * @returns 一個箭頭
 */
function arrow(tools: ClayTools, size: number, hex: string, down = false): Group {
  // 箭身與箭頭的高，箭頭接在箭身之上
  const { box, clay, group, put, shape } = tools
  const [shaft, tip] = [size * 0.55, size * 0.42]
  const head = put(
    new Mesh(shape('ConeGeometry', size * 0.32, tip, 4), clay(hex)),
    0,
    shaft + tip / 2,
    0,
  )
  head.rotation.y = Math.PI / 4
  const body = group(box(size * 0.22, shaft, size * 0.12, hex, 0, 0, 0), head)

  // 往下的箭頭整個翻過來，底面維持在原點
  if (down) {
    body.rotation.z = Math.PI
    body.position.y = shaft + tip
  }
  return group(body)
}

/**
 * 每一類別的零件拉平成一張表。
 * @param families 依類別分組的零件
 * @returns 零件的鍵對到建法
 */
function flatOf<T>(families: Record<string, Record<string, T>>): Map<string, T> {
  return new Map(Object.values(families).flatMap((parts) => Object.entries(parts)))
}

/**
 * 插圖的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @param scenery sceneryOf 交出的造景，房子共用它的民宅
 * @returns 依零件的鍵建一張插圖
 */
export function illustrationsOf(tools: ClayTools, scenery: SceneryKit): IllustrationKit {
  const kit: IllustrationTools = { ...tools, scenery }
  const [bases, bodies] = [flatOf(BASES), flatOf(BODIES)]

  // 一張插圖：底座、站在底座頂上的主體、主體右上的裝飾，找不到的零件鍵略過
  const illustration: IllustrationKit['illustration'] = ({
    base = NO_FRAME,
    body,
    accent = NO_FRAME,
    tone,
    alt,
    baseTone,
    accentTone,
    depth,
  }) => {
    // 找不到的主體是空的一組
    const support = (bases.get(base) ?? BASES.stage[NO_FRAME])(kit, { tone: baseTone })
    const made = bodies.get(body)
    const main = made ? made(kit, { tone, alt, depth }) : tools.group()
    main.position.y += support.top
    const extra = (ACCENTS[accent] ?? ACCENTS[NO_FRAME])(kit, { tone: accentTone })

    // 裝飾照主體的外框放在右上角，主體是空的時放在預設的右上
    if (extra) {
      const bounds = new Box3().setFromObject(main)
      extra.scale.setScalar(ACCENT_SCALE)
      if (bounds.isEmpty()) {
        extra.position.set(0.2, 0.3, 0)
      } else {
        extra.position.set(bounds.max.x - 0.04, bounds.max.y - 0.02, bounds.max.z)
      }
    }
    return tools.group(support.object, main, extra)
  }

  // 交出建插圖的函式
  return { illustration }
}
