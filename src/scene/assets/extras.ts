/** 自己做的擺設：3D 的徽章、燈塔、施工中的地、迷霧與奇蹟，與把 SVG 的路徑換成 three 的輪廓；全部用呼叫端交進來的素材建模，單位是格子的外接圓半徑為 1，底面中心在原點，正面朝 +z；徽章的圖示的形狀由呼叫端交進來 */

import type { BufferGeometry, Group, Object3D } from 'three'

import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapePath,
  ShapeUtils,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'

import type { BadgeShape } from '@/types/parts'
import type {
  AssetKits,
  Badge3dInput,
  ClayKid,
  ClayTools,
  IconShapeOf,
  TowerExtraKind,
  TowerExtraMaker,
  TowerInput,
  TowerRoomMaker,
  TowerSpec,
  TowerTone,
  WonderForm,
  WonderInput,
} from '@/types/scene'
import type { StyleKey } from '@/types/screen'

import { BADGE_BASES, BADGE_TRIMS, LAUREL_REACH } from '@/constants/badges'
import { bevelled } from '@/scene/render/clay'
import { blend, shade } from '@/scene/render/colors'
import { CLAY } from '@/scene/settings'

/** 看一段路徑在不在另一段裡面時最多取幾個點 */
const WITHIN_SAMPLES = 12

/** 路徑的每一個指令接幾個數字 */
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }

/** 徽章的大小：整個高是 1；底形的厚、主體浮出來的厚、裝飾的厚、邊緣圓角的大小與最小縮到多小、封好的立體的體積差幾成以內，曲線與圓角各分幾段 */
const BADGE = {
  deep: 0.16,
  relief: 0.07,
  trim: 0.1,
  round: 0.018,
  thin: 0.002,
  leak: 0.002,
  curve: 28,
  bevel: 5,
} as const

/** 燈室：一個時代一種，由舊到新是火盆、木造的燈室、鐵框的燈室、銅頂的燈室、金頂的雙層燈室 */
const ROOMS: readonly [TowerRoomMaker, ...TowerRoomMaker[]] = [
  (tools, colors, y, glow) => ({
    at: y + 0.14,
    parts: [
      tools.cylinder(0.1, 0.05, 0.07, colors.metal, 0, y),
      postsOf(tools, 3, 0.07, 0.008, 0.07, colors.ink, y, 0.5),
      lit(tools.cylinder(0, 0.075, 0.17, colors.amber, 0, y + 0.06), glow),
      lit(tools.cylinder(0, 0.04, 0.1, colors.amber, 0.03, y + 0.06, 0.02), glow),
    ],
  }),
  (tools, colors, y, glow) => ({
    at: y + 0.08,
    parts: [
      postsOf(tools, 4, 0.12, 0.012, 0.17, colors.wood, y, Math.PI / 4),
      lit(tools.cylinder(0.055, 0.055, 0.11, colors.gold, 0, y + 0.02), glow),
      tools.cylinder(0, 0.2, 0.13, colors.woodDark, 0, y + 0.17, 0, 4),
    ],
  }),
  (tools, colors, y, glow) => ({
    at: y + 0.08,
    parts: [
      lit(tools.cylinder(0.1, 0.1, 0.16, colors.gold, 0, y), glow),
      postsOf(tools, 6, 0.105, 0.008, 0.16, colors.ink, y, 0.4),
      tools.cylinder(0.14, 0.14, 0.03, colors.ink, 0, y + 0.16),
      tools.cylinder(0, 0.16, 0.16, colors.coral, 0, y + 0.19),
      tools.ball(0.025, colors.ink, 0, y + 0.36, 0, 2),
    ],
  }),
  (tools, colors, y, glow) => ({
    at: y + 0.1,
    parts: [
      lit(tools.cylinder(0.11, 0.11, 0.2, colors.gold, 0, y), glow),
      postsOf(tools, 8, 0.115, 0.008, 0.2, colors.metal, y, 0.2),
      tools.cylinder(0.15, 0.15, 0.025, colors.metal, 0, y + 0.2),
      domeOf(tools, 0.15, colors.verdigris, y + 0.225, 0.75),
      tools.cylinder(0, 0.018, 0.16, colors.gold, 0, y + 0.32),
    ],
  }),
  (tools, colors, y, glow) => ({
    at: y + 0.12,
    parts: [
      lit(tools.cylinder(0.12, 0.12, 0.18, colors.gold, 0, y), glow),
      postsOf(tools, 8, 0.125, 0.008, 0.18, colors.ink, y, 0.2),
      tools.cylinder(0.16, 0.16, 0.025, colors.ink, 0, y + 0.18),
      tools.put(tools.ring(0.16, 0.012, colors.gold), 0, y + 0.2, 0).rotateX(Math.PI / 2),
      lit(tools.cylinder(0.07, 0.07, 0.1, colors.gold, 0, y + 0.205), glow),
      postsOf(tools, 6, 0.074, 0.006, 0.1, colors.ink, y + 0.205, 0),
      domeOf(tools, 0.1, colors.gold, y + 0.305, 0.85),
      tools.ball(0.028, colors.gold, 0, y + 0.42, 0, 2),
    ],
  }),
]

/**
 * 燈塔的塔身：一種風格一種。sides 是幾邊形，32 是圓；girth 是塔身粗細的倍數；coat 是一層一層相間的顏色，ring 是每一層頂上一圈的顏色，taper 是往上收多少，extra 是每一層多的裝飾，一串時每一層依序加上；foot 是塔腳多的東西，crown 是最上一層的頂上、平台的四周多的東西。
 * shape 是另外的做法：column 是方台上一根有凹槽的圓柱與柱頭，tiers 是一層比一層小的八角塔，交接處有渦卷與金球，skeleton 是四根腳的木架，lantern 是石燈籠，stepped 是下方中八角上圓的塔，pyramid 是一層層往上收、正面一道台階的方形階梯台，stem 是一根彎曲的綠色鑄鐵莖與莖上的葉。
 */
const TOWERS: Record<StyleKey, TowerSpec> = {
  neoclassical: { shape: 'column' },
  baroque: { shape: 'tiers', coat: ['wall', 'alt'], ring: 'ornament' },
  gothic: {
    sides: 8,
    coat: ['trim', 'trim'],
    ring: 'wallShade',
    extra: 'ribs',
    crown: 'pinnacles',
  },
  tudor: { sides: 8, coat: ['wall', 'wall'], ring: 'timber', extra: 'timber' },
  nordic: { sides: 4, coat: ['wall', 'wall'], extra: 'corners' },
  american: { sides: 32, coat: ['wall', 'ink'] },
  mediterranean: { sides: 4, coat: ['wall', 'wall'], ring: 'band', extra: 'arches', foot: 'house' },
  moorish: { sides: 4, coat: ['wall', 'wall'], ring: 'tile', extra: ['sebka', 'merlons'] },
  tropical: { shape: 'skeleton' },
  tang: { sides: 4, coat: ['wall', 'wall'], taper: 1.5, extra: ['pillars', 'eaves'] },
  minnan: { sides: 8, coat: ['wall', 'alt'], ring: 'trim', extra: ['quoins', 'swallow'] },
  japanese: { shape: 'lantern' },
  egyptian: { shape: 'stepped' },
  byzantine: {
    sides: 32,
    coat: ['wall', 'wall'],
    ring: 'trim',
    extra: ['courses', 'arcade'],
    foot: 'steps',
  },
  russian: { sides: 8, coat: ['wall', 'alt'], extra: 'kokoshnik' },
  mughal: { sides: 16, coat: ['wall', 'wall'], ring: 'band', extra: 'balcony' },
  thai: { sides: 4, coat: ['wall', 'wall'], ring: 'ornament', extra: 'redent' },
  tibetan: { sides: 4, coat: ['wall', 'wall'], ring: 'band', taper: 1.6, extra: 'frames' },
  dutch: { sides: 4, coat: ['wall', 'wall'], ring: 'trim', extra: 'shutters', crown: 'gables' },
  artdeco: { sides: 4, coat: ['wall', 'alt'], extra: 'fins' },
  megalithic: { sides: 8, coat: ['wall', 'alt'], taper: 1.7, extra: 'stones' },
  dravidian: { sides: 8, coat: ['wall', 'wall'], girth: 0.55, ring: 'trim', extra: 'lamps' },
  sahel: { sides: 4, coat: ['wall', 'wall'], taper: 1.3, extra: ['spikes', 'stakes'] },
  aztec: { shape: 'pyramid', coat: ['wall', 'alt'] },
  huizhou: { sides: 6, coat: ['wall', 'wall'], extra: ['lattice', 'eaves'] },
  hanok: { sides: 4, coat: ['chimney', 'alt'], taper: 0.6, ring: 'base', crown: 'flues' },
  inca: { sides: 12, coat: ['wall', 'alt'], taper: 1.2, extra: 'niches', crown: 'sun' },
  victorian: { sides: 6, coat: ['post', 'trim'], extra: 'rivets' },
  artnouveau: { shape: 'stem' },
  bauhaus: { sides: 4, coat: ['wall', 'wall'], extra: 'bands' },
  brutalist: { sides: 4, coat: ['wall', 'wall'], taper: 1.3, extra: 'boards', crown: 'overhang' },
  futurist: { sides: 32, coat: ['wall', 'wall'], girth: 0.65, extra: 'helix', crown: 'orbit' },
}

/** 每一層多的裝飾：收到這一層的底、一層多高、底與頂的半徑、幾邊形、第幾層與共幾層 */
const TOWER_EXTRAS: Record<TowerExtraKind, TowerExtraMaker> = {
  // 束柱的肋：每一個角一根細的石柱
  ribs: (tools, tone, y, tall, r0, r1, sides) =>
    Array.from({ length: sides }, (_, k) => {
      const a = (k * 2 * Math.PI) / sides
      return tools.strut(
        [Math.cos(a) * r0, y, Math.sin(a) * r0],
        [Math.cos(a) * r1, y + tall, Math.sin(a) * r1],
        0.014,
        tone('wallShade'),
      )
    }),
  // 露明的木條：每一面中間一根直的、一根斜的
  timber: (tools, tone, y, tall, r0, r1, sides) =>
    Array.from({ length: sides }, (_, k) => {
      const a = ((k + 0.5) * 2 * Math.PI) / sides
      const c = Math.cos(Math.PI / sides)
      return tools.strut(
        [Math.cos(a) * r0 * c * 1.02, y, Math.sin(a) * r0 * c * 1.02],
        [Math.cos(a + 0.25) * r1 * c * 1.02, y + tall, Math.sin(a + 0.25) * r1 * c * 1.02],
        0.012,
        tone('timber'),
      )
    }),
  // 轉角板：每一個角一條白色的板
  corners: (tools, tone, y, tall, r0, r1) =>
    [0, 1, 2, 3].map((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2
      return tools.strut(
        [Math.cos(a) * r0, y, Math.sin(a) * r0],
        [Math.cos(a) * r1, y + tall, Math.sin(a) * r1],
        0.026,
        tone('trim'),
      )
    }),
  // 拱窗：正面一扇白框的拱窗與藍色的窗台
  arches: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * Math.SQRT1_2
    return [
      tools.box(0.05, 0.08, 0.02, tone('window'), 0, y + 0.06, d),
      tools.cylinder(0.025, 0.025, 0.02, tone('window'), 0, y + 0.14, d).rotateX(Math.PI / 2),
      tools.box(0.07, 0.012, 0.03, tone('band'), 0, y + 0.05, d + 0.005),
    ]
  },
  // 城垛：最上一層的頂上一圈方墩
  merlons: (tools, tone, y, tall, r0, r1, sides, index, count) =>
    index === count - 1
      ? [-1, 0, 1].flatMap((dx) =>
          [-1, 1].map((dz) =>
            tools.box(0.04, 0.04, 0.04, tone('wall'), dx * r1 * 0.62, y + tall, dz * r1 * 0.66),
          ),
        )
      : [],
  // 塔簷：每一層頂上一圈往外張開的屋簷，轉到和塔身同一個方向
  eaves: (tools, tone, y, tall, r0, r1, sides) => [
    shaftOf(tools, sides, r1 + 0.1, r1 * 0.95, 0.05, tone('roof'), y + tall - 0.035),
  ],
  // 紅柱：每一個角一根紅色的柱，順著塔身往上收
  pillars: (tools, tone, y, tall, r0, r1) =>
    [0, 1, 2, 3].map((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2
      return tools.strut(
        [Math.cos(a) * r0 * 0.97, y, Math.sin(a) * r0 * 0.97],
        [Math.cos(a) * r1 * 0.97, y + tall - 0.03, Math.sin(a) * r1 * 0.97],
        0.028,
        tone('trim'),
      )
    }),
  // 白石的角柱：每一個角一根白色的石條，紅磚的牆夾在白石之間
  quoins: (tools, tone, y, tall, r0, r1, sides) =>
    Array.from({ length: sides }, (_, k) => {
      const a = Math.PI / sides + (k * 2 * Math.PI) / sides
      return tools.strut(
        [Math.cos(a) * r0, y, Math.sin(a) * r0],
        [Math.cos(a) * r1, y + tall, Math.sin(a) * r1],
        0.02,
        tone('trim'),
      )
    }),
  // 燕尾：每一層頂上一圈薄的瓦簷，隔一個角一支往上翹的簷角
  swallow: (tools, tone, y, tall, r0, r1, sides) => [
    shaftOf(tools, sides, r1 + 0.06, r1 + 0.02, 0.025, shade(tone('roof'), 0.85), y + tall - 0.01),
    ...[0, 1, 2, 3].map((k) => {
      const a = Math.PI / sides + (k * 4 * Math.PI) / sides
      const tip = tools.group(tools.cylinder(0.004, 0.022, 0.1, shade(tone('roof'), 0.85)))
      const horn = tools.put(
        tools.group(tip),
        Math.cos(a) * (r1 + 0.05),
        y + tall,
        Math.sin(a) * (r1 + 0.05),
      )
      tip.rotation.z = -0.9
      horn.rotation.y = -a
      return horn
    }),
  ],
  // 磚石相間：每一層三道細的紅磚帶
  courses: (tools, tone, y, tall, r0, r1, sides) =>
    [0.25, 0.5, 0.75].map((t) => {
      const w = (r0 + (r1 - r0) * t) * 1.02
      return shaftOf(tools, sides, w, w, 0.012, tone('alt'), y + tall * t)
    }),
  // 盲拱：每一層一圈紅磚的圓拱，一層比下一層錯開半個
  arcade: (tools, tone, y, tall, r0, r1, sides, index) => {
    const d = (r0 + r1) / 2 + 0.004
    return Array.from({ length: 6 }, (_, k) => {
      const arch = new Shape()
        .moveTo(-0.022, 0)
        .lineTo(0.022, 0)
        .lineTo(0.022, 0.06)
        .absarc(0, 0.06, 0.022, 0, Math.PI, false)
        .lineTo(-0.022, 0)
      const g = tools.group(
        tools.put(tools.profile('tower-arch', arch, 0.012, 0.01, tone('alt')), 0, y + 0.04, d),
      )
      g.rotation.y = ((k + (index % 2) / 2) * Math.PI) / 3
      return g
    })
  },
  // 菱格：每一面一片綠色的菱形，四周一圈白框
  sebka: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * Math.SQRT1_2
    return [0, 1, 2, 3].map((k) => {
      const g = tools.group(
        tools.put(
          tools.bar(0.085, 0.085, 0.01, tone('trim')).rotateZ(Math.PI / 4),
          0,
          y + tall / 2,
          d + 0.003,
        ),
        tools.put(
          tools.bar(0.06, 0.06, 0.012, tone('band')).rotateZ(Math.PI / 4),
          0,
          y + tall / 2,
          d + 0.006,
        ),
      )
      g.rotation.y = (k * Math.PI) / 2
      return g
    })
  },
  // 梯形的黑窗框：每一面一個下寬上窄的黑框，框裡一扇窗
  frames: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * Math.SQRT1_2
    return [0, 1, 2, 3].map((k) => {
      const outline: Array<[number, number]> = [
        [-0.05, 0],
        [0.05, 0],
        [0.034, 0.11],
        [-0.034, 0.11],
      ]
      const g = tools.group(
        tools.put(tools.profile('tower-frame', outline, 0.012, 0.03, tone('ink')), 0, y + 0.04, d),
        tools.box(0.032, 0.06, 0.012, tone('window'), 0, y + 0.065, d + 0.004),
      )
      g.rotation.y = (k * Math.PI) / 2
      return g
    })
  },
  // 百葉：每一面一扇白框的窗，兩側綠色的百葉
  shutters: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * Math.SQRT1_2
    return [0, 1, 2, 3].map((k) => {
      const g = tools.group(
        tools.box(0.1, 0.075, 0.01, tone('door'), 0, y + 0.06, d),
        tools.box(0.045, 0.07, 0.014, tone('trim'), 0, y + 0.063, d + 0.002),
        tools.box(0.03, 0.05, 0.016, tone('window'), 0, y + 0.073, d + 0.004),
      )
      g.rotation.y = (k * Math.PI) / 2
      return g
    })
  },
  // 帽形的小山牆：每一層頂上一圈尖的小山牆
  kokoshnik: (tools, tone, y, tall, r0, r1, sides) =>
    Array.from({ length: sides }, (_, k) => {
      const a = ((k + 0.5) * 2 * Math.PI) / sides
      return tools.cylinder(
        0,
        0.035,
        0.06,
        tone('band'),
        Math.cos(a) * r1 * 0.95,
        y + tall - 0.03,
        Math.sin(a) * r1 * 0.95,
        4,
      )
    }),
  // 陽台：每一層頂上一圈出挑的陽台與托架
  balcony: (tools, tone, y, tall, r0, r1) => [
    tools.cylinder(r1 + 0.07, r1 + 0.04, 0.025, tone('trim'), 0, y + tall - 0.03, 0, 16),
    ...Array.from({ length: 6 }, (_, k) => {
      const a = (k * Math.PI) / 3
      return tools.strut(
        [Math.cos(a) * r1, y + tall - 0.08, Math.sin(a) * r1],
        [Math.cos(a) * (r1 + 0.06), y + tall - 0.03, Math.sin(a) * (r1 + 0.06)],
        0.01,
        tone('trim'),
      )
    }),
  ],
  // 層疊的轉角：每一個角一根內縮的小方柱
  redent: (tools, tone, y, tall, r0, r1) =>
    [0, 1, 2, 3].map((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2
      return tools.box(
        0.04,
        tall,
        0.04,
        tone('wall'),
        Math.cos(a) * r1 * 0.98,
        y,
        Math.sin(a) * r1 * 0.98,
      )
    }),
  // 直的翼板：每一面正中一片深色的翼板
  fins: (tools, tone, y, tall, r0, r1) =>
    [0, 1, 2, 3].map((k) => {
      const a = (k * Math.PI) / 2
      const d = ((r0 + r1) / 2) * Math.SQRT1_2 + 0.01
      const fin = tools.box(0.02, tall, 0.05, tone('trim'), Math.cos(a) * d, y, Math.sin(a) * d)
      fin.rotation.y = -a
      return fin
    }),
  // 堆石：每一層頂上一圈比塔身凸出的扁圓大石
  stones: (tools, tone, y, tall, r0, r1, sides, index) =>
    Array.from({ length: sides + 3 }, (_, k) => {
      const a = ((k + (index % 2) * 0.5) * 2 * Math.PI) / (sides + 3)
      const stone = tools.ball(
        0.05,
        tone(k % 2 ? 'alt' : 'trim'),
        Math.sin(a) * r1,
        y + tall - 0.02,
        Math.cos(a) * r1,
        1,
      )
      stone.scale.set(1.2, 0.6, 1)
      stone.rotation.y = a
      return stone
    }),
  // 油燈的托架：每一層近頂一圈往外伸的小托架，每一支托著一盞小油燈
  lamps: (tools, tone, y, tall, r0, r1) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (k * Math.PI) / 3
      const [x, z] = [Math.sin(a), Math.cos(a)]
      return tools.group(
        tools.strut(
          [x * r1 * 0.9, y + tall * 0.55, z * r1 * 0.9],
          [x * (r1 + 0.06), y + tall * 0.72, z * (r1 + 0.06)],
          0.012,
          tone('bracket'),
        ),
        tools.cylinder(
          0.018,
          0.01,
          0.014,
          tone('ornament'),
          x * (r1 + 0.06),
          y + tall * 0.72,
          z * (r1 + 0.06),
          8,
        ),
        tools.ball(
          0.008,
          tone('amber'),
          x * (r1 + 0.06),
          y + tall * 0.72 + 0.016,
          z * (r1 + 0.06),
          1,
        ),
      )
    }),
  // 錐柱：每一個角一根往上收的泥錐柱，高出這一層的頂
  spikes: (tools, tone, y, tall, r0) =>
    [0, 1, 2, 3].map((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2
      return tools.cylinder(
        0.008,
        0.026,
        tall + 0.05,
        tone('wall'),
        Math.sin(a) * r0,
        y,
        Math.cos(a) * r0,
        8,
      )
    }),
  // 托木：每一面一排伸出牆面的棕櫚木樁
  stakes: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * Math.SQRT1_2
    return [0, 1, 2, 3].flatMap((k) =>
      [-1, 0, 1].map((step) => {
        const stake = tools.cylinder(0.006, 0.006, 0.05, tone('timber'), 0, 0, 0, 6)
        stake.rotation.x = Math.PI / 2
        const g = tools.put(tools.group(stake), step * d * 0.6, y + tall * 0.6, d + 0.01)
        const turn = tools.group(g)
        turn.rotation.y = (k * Math.PI) / 2
        return turn
      }),
    )
  },
  // 漏窗：每一面一扇灰框的方窗，窗裡深色的底與一圈灰瓦的花格
  lattice: (tools, tone, y, tall, r0, r1, sides) => {
    const d = ((r0 + r1) / 2) * Math.cos(Math.PI / sides) + 0.004
    return Array.from({ length: sides }, (_, k) => {
      const g = tools.group(
        tools.box(0.07, 0.07, 0.012, tone('frame'), 0, y + tall * 0.32, d),
        tools.box(0.054, 0.054, 0.014, tone('window'), 0, y + tall * 0.32 + 0.008, d + 0.002),
        tools.put(tools.ring(0.018, 0.004, tone('paper')), 0, y + tall * 0.32 + 0.035, d + 0.01),
      )
      g.rotation.y = Math.PI / sides + (k * 2 * Math.PI) / sides
      return g
    })
  },
  // 梯形的窗洞：每一層一扇深的梯形窗洞，一層比下一層轉一個角度
  niches: (tools, tone, y, tall, r0, r1, sides, index) => {
    const outline: Array<[number, number]> = [
      [-0.035, 0],
      [0.035, 0],
      [0.024, 0.08],
      [-0.024, 0.08],
    ]
    const g = tools.group(
      tools.put(
        tools.profile('tower-niche', outline, 0.012, 0.024, tone('ink')),
        0,
        y + tall * 0.3,
        (r0 + r1) / 2,
      ),
      tools.box(0.07, 0.016, 0.02, tone('lintel'), 0, y + tall * 0.3 + 0.08, (r0 + r1) / 2),
    )
    g.rotation.y = index * 2.1 + Math.PI
    return [g]
  },
  // 鐵板的接縫：每一個角一道直的接縫，每一層正中一道橫的接縫，接縫上一顆顆鉚釘
  rivets: (tools, tone, y, tall, r0, r1, sides) => [
    ...Array.from({ length: sides }, (_, k) => {
      const a = (k * 2 * Math.PI) / sides
      return tools.strut(
        [Math.sin(a) * r0, y, Math.cos(a) * r0],
        [Math.sin(a) * r1, y + tall, Math.cos(a) * r1],
        0.01,
        tone('beam'),
      )
    }),
    shaftOf(
      tools,
      sides,
      ((r0 + r1) / 2) * 1.01,
      ((r0 + r1) / 2) * 1.01,
      0.008,
      tone('beam'),
      y + tall / 2,
    ),
    ...Array.from({ length: sides * 3 }, (_, k) => {
      const a = ((k + 0.5) * 2 * Math.PI) / (sides * 3)
      const reach = ((r0 + r1) / 2) * Math.cos(Math.PI / (sides * 3)) * 1.01
      return tools.ball(
        0.006,
        tone('beam'),
        Math.sin(a) * reach,
        y + tall / 2 + 0.004,
        Math.cos(a) * reach,
        1,
      )
    }),
  ],
  // 水平帶窗：每一面一條橫長的帶窗，黑色的細框
  bands: (tools, tone, y, tall, r0, r1) => {
    const d = ((r0 + r1) / 2) * 1.2 * Math.SQRT1_2
    return [0, 1, 2, 3].map((k) => {
      const g = tools.group(
        tools.box(d * 1.7, 0.05, 0.012, tone('frame'), 0, y + tall * 0.42, d),
        tools.box(d * 1.6, 0.04, 0.014, tone('window'), 0, y + tall * 0.42 + 0.005, d + 0.002),
      )
      g.rotation.y = (k * Math.PI) / 2
      return g
    })
  },
  // 模板紋：每一層一道道橫的模板木紋
  boards: (tools, tone, y, tall, r0, r1, sides) =>
    [0.25, 0.5, 0.75].map((t) => {
      const w = (r0 + (r1 - r0) * t) * 1.2 * 1.01
      return shaftOf(tools, sides, w, w, 0.006, tone('alt'), y + tall * t)
    }),
  // 螺旋的光帶：每一層繞塔身半圈的一段發光的細帶，一層接著一層往上繞
  helix: (tools, tone, y, tall, r0, r1, sides, index) => {
    const band = tools.tube(
      undefined,
      Array.from({ length: 9 }, (_, k): [number, number, number] => {
        const t = k / 8
        const a = (index + t) * Math.PI
        const reach = (r0 + (r1 - r0) * t) * 1.03
        return [Math.sin(a) * reach, y + tall * t, Math.cos(a) * reach]
      }),
      0.01,
      tone('band'),
      6,
    )
    band.material = tools.flat(tone('band'))
    return [band]
  },
}

/** 塔腳多的東西：收到底座的頂 */
const TOWER_FEET: Record<
  NonNullable<TowerSpec['foot']>,
  (tools: ClayTools, tone: (key?: TowerTone) => string, y: number) => Object3D[]
> = {
  // 守塔人的屋：塔腳一棟白牆的矮屋，紅瓦的四坡頂，藍色的門窗
  house: (tools, tone, y) => {
    const roof = tools.cylinder(Math.SQRT1_2 * 0.45, Math.SQRT1_2, 0.09, tone('roof'), 0, 0, 0, 4)
    roof.rotation.y = Math.PI / 4
    const hip = tools.put(tools.group(roof), 0, y + 0.16, 0)
    hip.scale.set(0.7, 1, 0.52)
    return [
      tools.box(0.62, 0.16, 0.44, tone('wall'), 0, y, 0),
      hip,
      tools.box(0.07, 0.11, 0.01, tone('band'), 0.16, y, 0.222),
      ...[-0.16, 0].map((x) => tools.box(0.06, 0.06, 0.01, tone('band'), x, y + 0.06, 0.222)),
      tools.box(0.01, 0.06, 0.06, tone('band'), 0.312, y + 0.06, 0),
    ]
  },
  // 台階：塔腳兩圈往外的石階
  steps: (tools, tone) => [
    tools.cylinder(0.36, 0.38, 0.04, tone('base'), 0, 0, 0, 8),
    tools.cylinder(0.32, 0.34, 0.04, tone('trim'), 0, 0.04, 0, 8),
  ],
}

/** 最上一層頂上、平台四周多的東西：收到塔身的頂、頂的半徑、幾邊形與光 */
const TOWER_CROWNS: Record<
  NonNullable<TowerSpec['crown']>,
  (
    tools: ClayTools,
    tone: (key?: TowerTone) => string,
    top: number,
    r1: number,
    sides: number,
    level: number,
  ) => Object3D[]
> = {
  // 小尖塔：隔一個角一座細的尖塔，高出平台
  pinnacles: (tools, tone, top, r1, sides) =>
    [0, 1, 2, 3].flatMap((k) => {
      const a = Math.PI / sides + (k * 4 * Math.PI) / sides
      const x = Math.cos(a) * (r1 + 0.035)
      const z = Math.sin(a) * (r1 + 0.035)
      return [
        tools.cylinder(0.026, 0.03, 0.14, tone('trim'), x, top - 0.1, z, 8),
        tools.cylinder(0, 0.032, 0.18, tone('roof'), x, top + 0.04, z, 8),
      ]
    }),
  // 階梯山牆：四面各一片往上三階的磚牆，每一階頂上一條白石
  gables: (tools, tone, top, r1) => {
    const d = r1 * Math.SQRT1_2 + 0.01
    const steps: Array<[number, number]> = [
      [0.3, 0],
      [0.2, 1],
      [0.1, 2],
    ]
    return [0, 1, 2, 3].map((k) => {
      const g = tools.group(
        steps.flatMap(([w, step]) => [
          tools.box(w, 0.055, 0.035, tone('wall'), 0, top - 0.02 + step * 0.055, d),
          tools.box(w + 0.014, 0.012, 0.042, tone('trim'), 0, top + 0.033 + step * 0.055, d),
        ]),
      )
      g.rotation.y = (k * Math.PI) / 2
      return g
    })
  },
  // 煙孔：平台前緣並排一排矮的磚砌方煙囪，正面一個深色的孔，亮燈時每一個煙孔透出火光
  flues: (tools, tone, top, r1, sides, level) =>
    [-2, -1, 0, 1, 2].flatMap((k) => {
      const [x, z] = [k * r1 * 0.4, r1 * 0.8]
      return [
        tools.box(0.05, 0.07, 0.05, tone('chimney'), x, top, z),
        lit(
          tools.box(0.03, 0.03, 0.012, tone('ink'), x, top + 0.025, z + 0.022),
          tools.lamp(level),
        ),
        lit(tools.box(0.034, 0.008, 0.034, tone('ink'), x, top + 0.066, z), tools.lamp(level)),
      ]
    }),
  // 太陽盤：平台後緣立起一面金色的圓盤，盤心亮燈時發光
  sun: (tools, tone, top, r1, sides, level) => [
    tools.box(0.03, 0.18, 0.03, tone('wall'), 0, top, -r1 * 0.95),
    tools
      .cylinder(0.13, 0.13, 0.02, tone('ornament'), 0, top + 0.26, -r1 * 0.95 - 0.02)
      .rotateX(Math.PI / 2),
    lit(
      tools.cylinder(0.09, 0.09, 0.024, tone('ornament'), 0, top + 0.26, -r1 * 0.95 - 0.02),
      tools.lamp(level),
    ).rotateX(Math.PI / 2),
  ],
  // 懸挑平台：塔頂一片比塔身寬很多的厚混凝土板
  overhang: (tools, tone, top, r1) => [
    tools.box(r1 * 3, 0.05, r1 * 3, tone('trim'), 0, top - 0.05, 0),
  ],
  // 發光的環：平台之上一圈平放的發光細環
  orbit: (tools, tone, top, r1) => [
    tools
      .put(
        tools.ring(r1 + 0.09, 0.012, tone('band'), Math.PI * 2, tools.flat(tone('band'))),
        0,
        top + 0.16,
        0,
      )
      .rotateX(Math.PI / 2),
  ],
}

/** 奇蹟的台座：方尖碑、拱門、圓柱、階梯台、亭，照達成的順序輪流 */
const FORMS: readonly [WonderForm, ...WonderForm[]] = [
  (tools, colors) => ({
    parts: [
      tools.box(0.56, 0.08, 0.56, colors.trim),
      tools.box(0.4, 0.07, 0.4, colors.wall, 0, 0.08),
      tools.cylinder(0.075, 0.14, 0.86, colors.wall, 0, 0.15, 0, 4),
      tools.cylinder(0, 0.075, 0.11, colors.gold, 0, 1.01, 0, 4),
    ],
    spot: [0, 0.34, 0.17],
    size: 0.3,
  }),
  (tools, colors) => ({
    parts: [
      tools.box(0.9, 0.06, 0.34, colors.trim),
      [-0.3, 0.3].map((x) => tools.box(0.14, 0.56, 0.18, colors.terracotta, x, 0.06)),
      tools.box(0.82, 0.12, 0.22, colors.trim, 0, 0.62),
      tools.gable(0.82, 0.22, 0.12, colors.terracotta, 0.74),
    ],
    spot: [0, 0.86, 0],
    size: 0.36,
  }),
  (tools, colors) => ({
    parts: [
      tools.cylinder(0.2, 0.24, 0.08, colors.trim),
      tools.cylinder(0.14, 0.16, 0.05, colors.wall, 0, 0.08),
      tools.cylinder(0.09, 0.1, 0.62, colors.wall, 0, 0.13),
      tools.cylinder(0.15, 0.1, 0.06, colors.trim, 0, 0.75),
      tools.box(0.32, 0.04, 0.32, colors.gold, 0, 0.81),
    ],
    spot: [0, 0.85, 0],
    size: 0.44,
  }),
  (tools, colors) => ({
    parts: [
      tools.box(0.9, 0.14, 0.9, colors.slate),
      tools.box(0.66, 0.14, 0.66, colors.wall, 0, 0.14),
      tools.box(0.42, 0.14, 0.42, colors.slate, 0, 0.28),
      tools.box(0.16, 0.03, 0.3, colors.wood, 0, 0.14, 0.4),
    ],
    spot: [0, 0.42, 0],
    size: 0.46,
  }),
  (tools, colors) => ({
    parts: [
      tools.cylinder(0.36, 0.4, 0.08, colors.trim),
      postsOf(tools, 6, 0.3, 0.022, 0.5, colors.wall, 0.08, 0.5),
      tools.cylinder(0.36, 0.36, 0.04, colors.trim, 0, 0.58),
      domeOf(tools, 0.34, colors.teal, 0.62, 0.6),
      tools.ball(0.035, colors.gold, 0, 0.84, 0, 2),
    ],
    spot: [0, 0.1, 0],
    size: 0.4,
  }),
]

/** 攝影棚的環境圖：上亮下暗的漸層與兩塊亮的柔光板，琺瑯與金屬照著它反光；第一次用到時畫一張，整頁共用 */
let studio: CanvasTexture | undefined

/** 徽章的材質：同一種與同一個顏色共用一個，拍完縮圖時留著 */
const finishes = new Map<string, MeshStandardMaterial>()

/**
 * 路徑的字的每一個指令：同一個字母後面接著好幾組數字時分成好幾個，M 之後的每一組是 L。
 * @param d 路徑的字
 * @returns 每一個指令的字母與數字
 */
function commandsOf(d: string): Array<[string, number[]]> {
  const out: Array<[string, number[]]> = []
  for (const [, c = '', rest = ''] of d.matchAll(
    /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g,
  )) {
    // 弧的大弧與順向的旗標可以和後面的數字黏在一起寫，逐一照位置讀；其餘的指令讀出每一個數字
    const nums: number[] = []
    const n = ARGS[c.toUpperCase()] ?? 0
    const re = /[+-]?(?:\d*\.\d+|\d+\.?)(?:e[+-]?\d+)?/gi
    if (c.toUpperCase() === 'A') {
      let i = 0
      let k = 0
      const read = (flag: boolean): boolean => {
        while (/[\s,]/.test(rest[i] ?? '')) i++
        if (i >= rest.length) return false
        if (flag) {
          nums.push(Number(rest[i]))
          i++
          return true
        }
        re.lastIndex = i
        const hit = re.exec(rest)
        if (!hit || hit.index !== i) return false
        nums.push(Number(hit[0]))
        i = re.lastIndex
        return true
      }
      while (read(k % 7 === 3 || k % 7 === 4)) k++
    } else {
      for (const m of rest.matchAll(re)) nums.push(Number(m[0]))
    }

    // 沒有數字的指令原樣，其餘每幾個數字一個
    if (!n) {
      out.push([c, []])
      continue
    }
    for (let i = 0; i + n <= nums.length; i += n)
      out.push([i > 0 && c === 'M' ? 'L' : i > 0 && c === 'm' ? 'l' : c, nums.slice(i, i + n)])
  }
  return out
}

/**
 * 一段弧換成三次曲線，每一段不超過四分之一圈。
 * @param x1 起點的 x
 * @param y1 起點的 y
 * @param rx 橫的半徑
 * @param ry 直的半徑
 * @param phi 轉幾度
 * @param large 大弧
 * @param sweep 順向
 * @param x2 終點的 x
 * @param y2 終點的 y
 * @returns 每一段三次曲線的控制點與終點
 */
function arcOf(
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  phi: number,
  large: number,
  sweep: number,
  x2: number,
  y2: number,
): Array<[number, number, number, number, number, number]> {
  // 半徑是 0 時是一條直線
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]]

  // 換到弧的座標，半徑不夠時放大到剛好
  const sin = Math.sin((phi * Math.PI) / 180)
  const cos = Math.cos((phi * Math.PI) / 180)
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const px = cos * dx + sin * dy
  const py = -sin * dx + cos * dy
  rx = Math.abs(rx)
  ry = Math.abs(ry)
  const grow = Math.sqrt((px * px) / (rx * rx) + (py * py) / (ry * ry))
  if (grow > 1) {
    rx *= grow
    ry *= grow
  }

  // 圓心與起訖的角度
  const sign = large === sweep ? -1 : 1
  const k =
    sign *
    Math.sqrt(
      Math.max(
        0,
        (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) /
          (rx * rx * py * py + ry * ry * px * px),
      ),
    )
  const cxp = (k * rx * py) / ry
  const cyp = (-k * ry * px) / rx
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number): number =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const a1 = angle(1, 0, (px - cxp) / rx, (py - cyp) / ry)
  let da = angle((px - cxp) / rx, (py - cyp) / ry, (-px - cxp) / rx, (-py - cyp) / ry)
  if (!sweep && da > 0) da -= 2 * Math.PI
  if (sweep && da < 0) da += 2 * Math.PI

  // 每一段不超過四分之一圈，控制點沿切線放 4 / 3 tan(段的角度 / 4)
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2)))
  const step = da / n
  const t = (4 / 3) * Math.tan(step / 4)
  const at = (a: number): [number, number] => [
    cx + rx * Math.cos(a) * cos - ry * Math.sin(a) * sin,
    cy + rx * Math.cos(a) * sin + ry * Math.sin(a) * cos,
  ]
  const turn = (a: number): [number, number] => [
    -rx * Math.sin(a) * cos - ry * Math.cos(a) * sin,
    -rx * Math.sin(a) * sin + ry * Math.cos(a) * cos,
  ]
  const out: Array<[number, number, number, number, number, number]> = []
  for (let i = 0; i < n; i++) {
    const a = a1 + i * step
    const b = a + step
    const [ax, ay] = at(a)
    const [bx, by] = at(b)
    const [tax, tay] = turn(a)
    const [tbx, tby] = turn(b)
    out.push([ax + t * tax, ay + t * tay, bx - t * tbx, by - t * tby, bx, by])
  }
  return out
}

/**
 * 一點在不在多邊形裡：由這一點往右的射線穿過奇數條邊時在裡面，每一條邊算一端、不算另一端，穿過頂點時只數一次。
 * @param point 一點
 * @param polygon 多邊形的每一個頂點
 * @returns 在裡面時是 true
 */
function isInside(point: Vector2, polygon: readonly Vector2[]): boolean {
  let inside = false
  polygon.forEach((b, i) => {
    const a = polygon.at(i - 1) ?? b
    if (a.y > point.y === b.y > point.y) return
    const x = a.x + ((point.y - a.y) / (b.y - a.y)) * (b.x - a.x)
    if (point.x < x) inside = !inside
  })
  return inside
}

/**
 * 一段路徑在不在另一段裡面：沿著它取幾個點，過半在裡面才算，只碰到一點時不算。
 * @param inner 一段的每一個頂點
 * @param outer 另一段的每一個頂點
 * @returns 在裡面時是 true
 */
function isWithin(inner: readonly Vector2[], outer: readonly Vector2[]): boolean {
  const step = Math.ceil(inner.length / WITHIN_SAMPLES)
  const picked = inner.filter((_, i) => i % step === 0)
  return picked.filter((point) => isInside(point, outer)).length * 2 > picked.length
}

/**
 * 路徑換成輪廓，照 SVG 填色的規則：有繞數的地方有顏色。外面沒有顏色、裡面有的那一段是實心，外面有、裡面沒有的是洞，兩邊都有的不畫；洞歸到包住它的最小的實心。
 * @param path 畫好的路徑
 * @returns 每一個輪廓，帶著它的洞
 */
function solidsOf(path: ShapePath): Shape[] {
  const subs = path.subPaths.map((sub) => {
    const points = sub.getPoints()
    const area = ShapeUtils.area(points)
    return { points, size: Math.abs(area), sub, turn: Math.sign(area) }
  })

  // 每一段外面與裡面的繞數
  const parts = subs.map((one) => {
    const outside = subs
      .filter((x) => x.size > one.size && isWithin(one.points, x.points))
      .reduce((sum, x) => sum + x.turn, 0)
    return { ...one, outside, inside: outside + one.turn }
  })

  // 實心：洞歸到包住它的最小的那一個
  const solids = parts
    .filter((x) => x.outside === 0 && x.inside !== 0)
    .map((x) => {
      const shape = new Shape()
      shape.curves = x.sub.curves
      return { points: x.points, shape, size: x.size }
    })
  const smallest = [...solids].sort((a, b) => a.size - b.size)
  for (const hole of parts.filter((x) => x.outside !== 0 && x.inside === 0))
    smallest
      .find((x) => x.size > hole.size && isWithin(hole.points, x.points))
      ?.shape.holes.push(hole.sub)
  return solids.map((x) => x.shape)
}

/**
 * 路徑的字換成輪廓：方框的中心對到原點，y 往上；洞照 SVG 填色的規則判定。
 * @param ds 每一段路徑的字
 * @param box 畫它的方框的邊長
 * @param size 畫出來多大
 * @returns 每一個輪廓
 */
function shapesOf(ds: readonly string[], box: number, size: number): Shape[] {
  const path = new ShapePath()
  const k = size / box
  const X = (x: number): number => (x - box / 2) * k
  const Y = (y: number): number => (box / 2 - y) * k

  // 每一段路徑由原點起，記著目前的點、這一段的起點、上一個控制點與上一個指令
  for (const d of ds) {
    let x = 0
    let y = 0
    let sx = 0
    let sy = 0
    let qx = 0
    let qy = 0
    let last = ''
    for (const [c, a] of commandsOf(d)) {
      // 小寫的是相對於目前的點
      const rel = c === c.toLowerCase() && c !== 'z'
      const C = c.toUpperCase()
      const ox = rel ? x : 0
      const oy = rel ? y : 0
      const [a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, a6 = 0] = a

      // 每一種指令畫一段，接著的 S 與 T 的第一個控制點是上一個控制點對目前的點的鏡射
      if (C === 'M') {
        x = a0 + ox
        y = a1 + oy
        sx = x
        sy = y
        path.moveTo(X(x), Y(y))
      } else if (C === 'L') {
        x = a0 + ox
        y = a1 + oy
        path.lineTo(X(x), Y(y))
      } else if (C === 'H') {
        x = a0 + ox
        path.lineTo(X(x), Y(y))
      } else if (C === 'V') {
        y = a0 + oy
        path.lineTo(X(x), Y(y))
      } else if (C === 'C') {
        path.bezierCurveTo(X(a0 + ox), Y(a1 + oy), X(a2 + ox), Y(a3 + oy), X(a4 + ox), Y(a5 + oy))
        qx = a2 + ox
        qy = a3 + oy
        x = a4 + ox
        y = a5 + oy
      } else if (C === 'S') {
        const bx = 'CS'.includes(last) ? 2 * x - qx : x
        const by = 'CS'.includes(last) ? 2 * y - qy : y
        path.bezierCurveTo(X(bx), Y(by), X(a0 + ox), Y(a1 + oy), X(a2 + ox), Y(a3 + oy))
        qx = a0 + ox
        qy = a1 + oy
        x = a2 + ox
        y = a3 + oy
      } else if (C === 'Q') {
        path.quadraticCurveTo(X(a0 + ox), Y(a1 + oy), X(a2 + ox), Y(a3 + oy))
        qx = a0 + ox
        qy = a1 + oy
        x = a2 + ox
        y = a3 + oy
      } else if (C === 'T') {
        const bx = 'QT'.includes(last) ? 2 * x - qx : x
        const by = 'QT'.includes(last) ? 2 * y - qy : y
        path.quadraticCurveTo(X(bx), Y(by), X(a0 + ox), Y(a1 + oy))
        qx = bx
        qy = by
        x = a0 + ox
        y = a1 + oy
      } else if (C === 'A') {
        for (const [b0, b1, b2, b3, b4, b5] of arcOf(x, y, a0, a1, a2, a3, a4, a5 + ox, a6 + oy))
          path.bezierCurveTo(X(b0), Y(b1), X(b2), Y(b3), X(b4), Y(b5))
        x = a5 + ox
        y = a6 + oy
      } else if (C === 'Z') {
        x = sx
        y = sy
        if (path.currentPath?.curves.length) path.currentPath.closePath()
      }
      last = C
    }
  }
  return solidsOf(path)
}

/**
 * 一個幾何封好了沒有：封好的立體由 x 方向與 z 方向算出的體積相同，正面切的三角形和側面的邊緣對不上時不同。
 * @param form 沒有索引的幾何
 * @returns 封好了時是 true
 */
function isSealed(form: BufferGeometry): boolean {
  const at = form.getAttribute('position')
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  let alongX = 0
  let alongZ = 0
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i)
    b.fromBufferAttribute(at, i + 1)
    c.fromBufferAttribute(at, i + 2)
    const x = a.x + b.x + c.x
    const z = a.z + b.z + c.z
    b.sub(a).cross(c.sub(a))
    alongX += x * b.x
    alongZ += z * b.z
  }
  return Math.abs(alongX - alongZ) <= Math.abs(alongX) * BADGE.leak
}

/**
 * 站著的一片：輪廓擠出厚度，邊緣修圓，以 z = 0 為中心。細的地方兩邊的圓角收進去會交叉，正面封不好，圓角縮小到封得好為止，最小的也封不好時不修圓。
 * @param shape 輪廓
 * @param deep 厚度
 * @returns 幾何
 */
function plateOf(shape: Shape, deep: number): BufferGeometry {
  const built = (b: number): BufferGeometry =>
    bevelled(shape, deep - 2 * b, b, { segments: BADGE.bevel, curve: BADGE.curve }).translate(
      0,
      0,
      -deep / 2 + b,
    )
  let round = Math.min(BADGE.round, deep * 0.3)
  let form = built(round)
  while (!isSealed(form) && round > 0) {
    form.dispose()
    round = round > BADGE.thin ? round * 0.6 : 0
    form = built(round)
  }
  form.computeVertexNormals()
  return form
}

/**
 * 一個底形的路徑的字：圓、圓角方、多邊形照屬性寫成路徑，路徑原樣。
 * @param shape 底形的標籤與屬性
 * @param shape.tag 標籤
 * @param shape.attrs 屬性
 * @returns 路徑的字
 */
function dOf({ tag, attrs }: BadgeShape): string {
  const n = (k: string): number => Number(attrs[k] ?? 0)
  if (tag === 'circle') {
    const [cx, cy, r] = [n('cx'), n('cy'), n('r')]
    return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`
  }
  if (tag === 'rect') {
    const [x, y, w, hh, r] = [n('x'), n('y'), n('width'), n('height'), n('rx')]
    return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + hh - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + hh}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + hh - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  }
  if (tag === 'polygon')
    return `M${String(attrs.points ?? '')
      .trim()
      .split(/\s+/)
      .join('L')}Z`
  return String(attrs.d ?? '')
}

/**
 * 攝影棚的環境圖：第一次用到時畫一張，之後交出同一張。
 * @returns 環境圖
 * @throws 瀏覽器給不出畫布的 2D 繪圖時
 */
function studioOf(): CanvasTexture {
  if (studio) return studio
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 })
  const x = c.getContext('2d')
  if (!x) throw new Error('no 2d canvas')

  // 上亮下暗的漸層與兩塊亮的柔光板
  const g = x.createLinearGradient(0, 0, 0, 256)
  const stops: Array<[number, string]> = [
    [0, '#ffffff'],
    [0.42, '#eef2f5'],
    [0.6, '#b9c3cc'],
    [1, '#4b545d'],
  ]
  stops.forEach(([at, hex]) => g.addColorStop(at, hex))
  x.fillStyle = g
  x.fillRect(0, 0, 512, 256)
  x.fillStyle = '#ffffff'
  x.fillRect(70, 34, 120, 46)
  x.fillRect(330, 46, 90, 36)

  // 照著它反光的環境圖
  studio = new CanvasTexture(c)
  studio.mapping = EquirectangularReflectionMapping
  studio.colorSpace = SRGBColorSpace
  return studio
}

/**
 * 徽章的材質：enamel 是上了亮漆的琺瑯，metal 是有反光的金屬；同一種與同一個顏色共用一個，標上 cached，拍完縮圖時留著。
 * @param kind 哪一種
 * @param hex 顏色
 * @returns 材質
 */
function finishOf(kind: 'enamel' | 'metal', hex: string): MeshStandardMaterial {
  const k = `${kind}|${hex}`
  const found = finishes.get(k)
  if (found) return found
  const m =
    kind === 'metal'
      ? new MeshStandardMaterial({
          color: hex,
          roughness: 0.3,
          metalness: 0.7,
          envMap: studioOf(),
          envMapIntensity: 1.5,
        })
      : new MeshPhysicalMaterial({
          color: hex,
          roughness: 0.34,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
          envMap: studioOf(),
          envMapIntensity: 0.75,
        })
  m.userData.cached = true
  finishes.set(k, m)
  return m
}

/**
 * 繞一圈平均排開的幾根柱。
 * @param tools 工具
 * @param n 幾根
 * @param radius 半徑
 * @param thick 粗
 * @param tall 高
 * @param hex 顏色
 * @param y 底的高
 * @param turn 第一根轉幾弧度
 * @returns 每一根柱
 */
function postsOf(
  tools: ClayTools,
  n: number,
  radius: number,
  thick: number,
  tall: number,
  hex: string,
  y: number,
  turn = 0,
): Object3D[] {
  return Array.from({ length: n }, (_, k) => {
    const a = turn + (k * 2 * Math.PI) / n
    return tools.cylinder(thick, thick, tall, hex, Math.cos(a) * radius, y, Math.sin(a) * radius, 5)
  })
}

/**
 * 壓扁的球：圓頂用它。
 * @param tools 工具
 * @param radius 半徑
 * @param hex 顏色
 * @param y 球心的高
 * @param squash 高壓成幾成
 * @returns 網格
 */
function domeOf(tools: ClayTools, radius: number, hex: string, y: number, squash: number): Mesh {
  const m = tools.ball(radius, hex, 0, y, 0)
  m.scale.y = squash
  return m
}

/**
 * 燈：換成燈的材質。
 * @param mesh 網格
 * @param glow 燈的材質
 * @returns 同一個網格
 */
function lit(mesh: Mesh, glow: MeshBasicMaterial): Mesh {
  mesh.material = glow
  return mesh
}

/**
 * 一層塔身：四邊形與八邊形轉到一面朝前。
 * @param tools 工具
 * @param sides 幾邊形
 * @param r0 底的半徑
 * @param r1 頂的半徑
 * @param tall 高
 * @param hex 顏色
 * @param y 底
 * @returns 網格
 */
function shaftOf(
  tools: ClayTools,
  sides: number,
  r0: number,
  r1: number,
  tall: number,
  hex: string,
  y: number,
): Mesh {
  const m = tools.cylinder(r1, r0, tall, hex, 0, y, 0, sides)
  if (sides === 4) m.rotation.y = Math.PI / 4
  if (sides === 8) m.rotation.y = Math.PI / 8
  return m
}

/**
 * 塔頂：平台與一圈欄杆、這個時代的燈室、亮著時的光暈。
 * @param tools 工具
 * @param tone 顏色的函式
 * @param parts 塔身的零件
 * @param top 塔身的頂
 * @param room 第幾個時代的燈室
 * @param level 光，0 到 1
 * @param deck 平台的半徑
 * @returns 一座燈塔
 */
function finish(
  tools: ClayTools,
  tone: (key?: TowerTone) => string,
  parts: ClayKid[],
  top: number,
  room: number,
  level: number,
  deck: number,
): Group {
  const colors = tools.colors
  const made = (ROOMS[Math.max(1, Math.min(ROOMS.length, Math.round(room))) - 1] ?? ROOMS[0])(
    tools,
    colors,
    top + 0.03,
    tools.lamp(level),
  )
  return tools.group(
    tools.halo(level, made.at),
    parts,
    tools.cylinder(deck, deck, 0.03, tone('trim'), 0, top),
    tools.put(tools.ring(deck - 0.01, 0.008, colors.ink), 0, top + 0.09, 0).rotateX(Math.PI / 2),
    postsOf(tools, 8, deck - 0.01, 0.006, 0.09, colors.ink, top),
    made.parts,
  )
}

/**
 * 圓角的厚片：俯看的輪廓往上擠出，邊緣修圓，底在 y = 0。
 * @param tools 工具
 * @param key 快取的鍵
 * @param shape 輪廓
 * @param deep 厚
 * @param skin 材質
 * @param round 圓角
 * @returns 網格
 */
function slabOf(
  tools: ClayTools,
  key: string,
  shape: Shape,
  deep: number,
  skin: MeshStandardMaterial,
  round = 0.03,
): Mesh {
  const b = Math.min(round, deep * 0.4)
  const form = tools.geometry(key, () => {
    const g = bevelled(shape, deep - b, b, { segments: 4, curve: 16 })
    g.rotateX(-Math.PI / 2)
    g.computeVertexNormals()
    return g
  })
  return new Mesh(form, skin)
}

/**
 * 3D 的徽章：站著、正面朝前。底形照 2D 的底形擠出厚度、邊緣修圓，是主色的亮漆琺瑯；主體的圖示是浮在正面的白色琺瑯，沒有圖示時是名稱的第一個字；外框與圓點是輔色的琺瑯，沒有輔色時是主色的深一階；皇冠、月桂、閃光是金。
 * @param kits 素材
 * @param badge 徽章的屬性
 * @param iconOf 圖示的形狀
 * @returns 3D 物件
 * @throws 瀏覽器給不出畫布的 2D 繪圖時
 */
export function badge3d(kits: AssetKits, badge: Badge3dInput, iconOf: IconShapeOf): Group {
  // 顏色：主色、輔色，沒有輔色時是主色的深一階，金是輔色或黃的淺一階再淡一點
  const { base = 'circle', main, name, hue = 'ink', trim = 'none' } = badge
  const secondary = badge.secondary === 'none' ? undefined : badge.secondary
  const tools = kits.tools
  const tone = (h: string, step = 400): string => kits.palette.tone(`--color-${h}-${step}`)
  const pearl = kits.palette.tone('--color-ink-50')
  const B = BADGE_BASES[base]
  const R = BADGE_TRIMS[trim]
  const body = tone(hue)
  const accent = secondary ? tone(secondary) : tone(hue, 600)
  const gold = blend(tone(secondary ?? 'yellow', 300), '#ffffff', 0.12)
  const key = (...xs: Array<string | number>): string => `badge:${xs.join(':')}`

  // 站著的一片：輪廓擠出厚度，邊緣修圓，以 z = 0 為中心；底形的輪廓放大幾倍
  const stand = (
    k: string,
    shapes: readonly Shape[],
    deep: number,
    hex: string,
    z = 0,
    kind: 'enamel' | 'metal' = 'enamel',
  ): Mesh[] =>
    shapes.map((sh, i) => {
      const form = tools.geometry(key('solid', k, i, deep), () => plateOf(sh, deep))
      return tools.put(new Mesh(form, finishOf(kind, hex)), 0, 0, z)
    })
  const outline = (scale = 1): Shape[] => (B.shape ? shapesOf([dOf(B.shape)], 100, scale) : [])
  const iconPaths = (id: `${string}:${string}`): { ds: string[]; box: number } => {
    const shape = iconOf(id)
    return { ds: shape?.paths.map((p) => p.d) ?? [], box: shape?.box ?? 1 }
  }
  const parts: ClayKid[] = []

  // 底形：沒有底形的徽章只有主體
  parts.push(stand(`base:${base}`, outline(), BADGE.deep, body))

  // 主體：圖示浮在正面；沒有圖示時是名稱的第一個字，畫在一片 128 像素見方的貼圖上，字是貼圖的四分之三大、加粗，字型照設計變數 --font-sans
  const room = B.room / 100
  const lift = B.lift / 100
  const front = BADGE.deep / 2 + BADGE.relief / 2
  if (main) {
    const { ds, box } = iconPaths(main)
    const g = tools.group(
      stand(
        `main:${main}:${room}`,
        shapesOf(ds, box, room),
        base === 'none' ? BADGE.deep : BADGE.relief,
        base === 'none' ? body : pearl,
        base === 'none' ? 0 : front,
      ),
    )
    g.position.y = lift
    parts.push(g)
  } else if (name) {
    const S = 128
    const c = Object.assign(document.createElement('canvas'), { width: S, height: S })
    const x = c.getContext('2d')
    if (!x) throw new Error('no 2d canvas')
    x.fillStyle = pearl
    x.font = `700 ${S * 0.75}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-sans')}`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText([...name][0] ?? '', S / 2, S * 0.55)
    const face = new Mesh(
      new PlaneGeometry(room, room),
      new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true }),
    )
    face.position.set(0, lift, BADGE.deep / 2 + 0.004)
    parts.push(face)
  }

  // 裝飾的做法：實心圖示的一片、底形挖空的框、角落的圓點與記號
  const glyph = (
    icon: string,
    size: number,
    x: number,
    y: number,
    hex: string,
    z = front,
    kind: 'enamel' | 'metal' = 'metal',
  ): Group => {
    const { ds, box } = iconPaths(`ph:${icon}`)
    const g = tools.group(
      stand(`trim:${icon}:${size}`, shapesOf(ds, box, size), BADGE.trim, hex, z, kind),
    )
    g.position.set(x, y, 0)
    return g
  }
  const frame = (outer: number, inner: number, k: string): Mesh[] => {
    const [o] = outline(outer)
    const [i] = outline(inner)
    if (!o || !i) return []
    o.holes.push(i)
    return stand(`frame:${base}:${k}`, [o], BADGE.trim, accent)
  }
  const pip = (x: number, y: number, icon?: string): Object3D[] => {
    const dot = tools.put(
      new Mesh(tools.shape('SphereGeometry', 0.17, 32, 20), finishOf('enamel', accent)),
      x,
      y,
      front - 0.06,
    )
    return [dot, ...(icon ? [glyph(icon, 0.2, x, y, pearl, front + 0.08, 'enamel')] : [])]
  }

  // 底形與主體照裝飾縮小、往下移，月桂照底形的最外緣縮
  const scaled = R.scale === 'laurel' ? LAUREL_REACH / B.reach : R.scale
  const drop = -R.drop / 100
  const core = tools.group(parts)
  core.scale.setScalar(scaled)
  core.position.y = drop

  // 裝飾：每一種有自己的 3D 的做法
  const decorations: Record<NonNullable<Badge3dInput['trim']>, () => Object3D[]> = {
    none: () => [],
    ring: () => frame(1.0, 0.86, 'ring'),
    double: () => [...frame(1.0, 0.9, 'double-a'), ...frame(0.82, 0.72, 'double-b')],
    dashed: () => {
      const [o] = outline(0.93)
      return o
        ? o
            .getSpacedPoints(18)
            .slice(0, 18)
            .map((p) =>
              tools.put(
                new Mesh(tools.shape('SphereGeometry', 0.035, 16, 10), finishOf('metal', accent)),
                p.x,
                p.y,
                0,
              ),
            )
        : []
    },
    pip: () => pip(0.32, 0.32),
    star: () => pip(0.3, 0.3, 'star'),
    check: () => pip(0.3, -0.3, 'check-fat'),
    lock: () => pip(0.3, -0.3, 'lock-simple'),
    crown: () => [glyph('crown-simple', 0.4, 0, 0.42, gold, 0)],
    ribbon: () =>
      [-1, 1].flatMap((side) =>
        stand(
          `ribbon:${side}`,
          shapesOf(
            [side < 0 ? 'M24 58L46 66L40 100L32 88L20 94Z' : 'M76 58L54 66L60 100L68 88L80 94Z'],
            100,
            1,
          ),
          BADGE.trim,
          accent,
          -BADGE.deep / 2,
        ),
      ),
    laurel: () =>
      [-1, 1].flatMap((side) =>
        Array.from({ length: 5 }, (_, k) => {
          const a = ((50 + 30 * k) * Math.PI) / 180
          const r = 0.44
          const leaf = new Shape().absellipse(0, 0, 0.04, 0.085, 0, Math.PI * 2)
          return stand('leaf', [leaf], 0.06, gold, 0, 'metal').map((m) => {
            m.position.set(side * r * Math.sin(a), r * Math.cos(a), -0.02)
            m.rotation.z = -side * (a - Math.PI / 2 + 0.26)
            return m
          })
        }).flat(),
      ),
    sparkle: () => [
      glyph('sparkle', 0.34, 0.32, 0.3, gold),
      glyph('sparkle', 0.18, -0.3, -0.28, gold),
    ],
  }
  return tools.group(core, decorations[trim]())
}

/**
 * 燈塔：塔身照風格，一層一段，愈往上愈細，層數有上限；最下一層有門，其餘每一層一扇窗、繞著塔往上轉。燈室是第幾個時代的那一種；光是 0 到 1，燈由暗灰到金色，亮著時外面一圈光暈。
 * @param kits 素材
 * @param input 層數、燈室、光與風格
 * @returns 3D 物件
 */
export function lighthouse3d(kits: AssetKits, input: TowerInput): Group {
  // 顏色先找風格給建築以外的物件的顏色，再找黏土的固定色
  const { floors, room, light, style } = input
  const tools = kits.tools
  const colors = tools.colors
  const table: Partial<Record<TowerTone, string>> = {
    ...colors,
    ...kits.buildings.otherTonesOf(style),
  }
  const tone = (key?: TowerTone): string =>
    (key === undefined ? undefined : table[key]) ?? colors.wall
  const spec = TOWERS[style]
  const n = Math.max(1, Math.min(8, Math.round(floors)))
  const tall = 0.2
  const level = Math.max(0, Math.min(1, light))
  const parts: ClayKid[] = []

  // 塔身每一層的半徑：底 0.2，往上收；門與窗：最下一層一扇門，其餘一扇窗，每一層轉一個角度，四邊形的塔轉到最近的一面，門窗才貼在牆上
  const r = (i: number): number => (0.2 - 0.075 * (spec.taper ?? 1) * (i / n)) * (spec.girth ?? 1)
  const hole = (i: number, y: number, d: number, sides = 0): Group => {
    const g = tools.group(
      i === 0
        ? tools.box(0.07, 0.12, 0.03, colors.woodDark, 0, y + 0.01, d)
        : tools.box(0.04, 0.06, 0.02, colors.window, 0, y + 0.07, d),
    )
    // 四邊形轉到最近的一面；六邊形的面在相鄰的角的正中，轉到最近的那一面
    const face = (2 * Math.PI) / sides
    g.rotation.y =
      sides === 4
        ? Math.round((i * 2.1) / (Math.PI / 2)) * (Math.PI / 2)
        : sides === 6
          ? Math.round((i * 2.1 - face / 2) / face) * face + face / 2
          : i * 2.1
    return g
  }

  // 方台與圓柱：兩階白石的台階與一座方的柱礎，柱礎正面一扇門，台階四角各一個石甕；柱身一層一段往上微收，往上的每一層一扇窗，凹槽是一圈由柱腳直通柱頭的細線，柱頭是一圈外張的圓盤與方的頂板
  if (spec.shape === 'column') {
    const foot = 0.27
    const top = foot + n * tall
    const radius = (i: number): number => 0.15 - 0.03 * (i / n)
    parts.push(
      tools.box(0.62, 0.05, 0.62, tone('base')),
      tools.box(0.52, 0.05, 0.52, tone('trim'), 0, 0.05),
      tools.box(0.4, 0.14, 0.4, tone('wall'), 0, 0.1),
      tools.box(0.44, 0.03, 0.44, tone('trim'), 0, 0.24),
      hole(0, 0.1, 0.2),
    )
    ;[-1, 1].forEach((sx) =>
      [-1, 1].forEach((sz) =>
        parts.push(
          tools.cylinder(0.022, 0.014, 0.03, tone('trim'), sx * 0.23, 0.1, sz * 0.23, 10),
          tools.ball(0.03, tone('wall'), sx * 0.23, 0.155, sz * 0.23),
        ),
      ),
    )
    for (let i = 0; i < n; i++) {
      const y = foot + i * tall
      parts.push(tools.cylinder(radius(i + 1), radius(i), tall, tone('wall'), 0, y, 0, 24))
      if (i > 0) parts.push(hole(i, y, (radius(i) + radius(i + 1)) / 2))
    }
    parts.push(
      Array.from({ length: 12 }, (_, k) => {
        const a = (k * Math.PI) / 6
        return tools.strut(
          [Math.cos(a) * radius(0), foot, Math.sin(a) * radius(0)],
          [Math.cos(a) * radius(n), top, Math.sin(a) * radius(n)],
          0.014,
          tone('alt'),
        )
      }),
    )
    parts.push(
      tools.cylinder(radius(n) + 0.05, radius(n), 0.045, tone('wall'), 0, top, 0, 24),
      tools.box(0.34, 0.04, 0.34, tone('trim'), 0, top + 0.045),
    )
    return finish(tools, tone, parts, top + 0.085, room, level, 0.2)
  }

  // 八角的白石底座，每一層一段八角的塔身，一層比一層小；每一層頂上一圈白簷與金邊，隔一個角一根白色的壁柱，上一層和這一層交接的其餘的角各一個靠著上一層的白色渦卷與一顆金球
  if (spec.shape === 'tiers') {
    const w = (i: number): number => 0.22 - 0.09 * (i / n)
    parts.push(shaftOf(tools, 8, 0.31, 0.29, 0.08, tone('trim'), 0))
    for (let i = 0; i < n; i++) {
      const y = 0.08 + i * tall
      const r0 = w(i)
      const r1 = w(i) * 0.96
      parts.push(
        shaftOf(tools, 8, r0, r1, tall - 0.03, tone(spec.coat?.[i % 2]), y),
        hole(i, y, r0 * 0.93),
        shaftOf(tools, 8, r1 + 0.03, r1 + 0.025, 0.03, tone('trim'), y + tall - 0.03),
        shaftOf(tools, 8, r1 + 0.034, r1 + 0.034, 0.012, tone(spec.ring), y + tall - 0.02),
      )
      ;[0, 1, 2, 3].forEach((k) => {
        const a = Math.PI / 8 + (k * Math.PI) / 2
        parts.push(
          tools.box(
            0.03,
            tall - 0.03,
            0.03,
            tone('trim'),
            Math.cos(a) * r0 * 0.97,
            y,
            Math.sin(a) * r0 * 0.97,
          ),
        )
      })
      if (i < n - 1) {
        ;[0, 1, 2, 3].forEach((k) => {
          const a = Math.PI / 8 + Math.PI / 4 + (k * Math.PI) / 2
          const scroll = tools.group(
            tools.put(tools.ring(0.04, 0.012, tone('trim'), Math.PI), w(i + 1) + 0.03, y + tall, 0),
          )
          scroll.rotation.y = -a
          parts.push(
            scroll,
            tools.ball(
              0.024,
              tone('ornament'),
              Math.cos(a) * (r1 + 0.012),
              y + tall + 0.022,
              Math.sin(a) * (r1 + 0.012),
            ),
          )
        })
      }
    }
    return finish(tools, tone, parts, 0.08 + n * tall, room, level, w(n - 1) * 0.96 + 0.05)
  }

  // 四根腳的木架：腳由底的四角斜到頂，每一層一個交叉的斜撐與一圈橫木，正中一根細的梯
  if (spec.shape === 'skeleton') {
    const top = 0.08 + n * tall
    const foot = 0.26
    const head = 0.12
    const at = (t: number): number => foot + (head - foot) * t
    parts.push(tools.cylinder(0.3, 0.32, 0.06, tone('base')))
    ;[0, 1, 2, 3].forEach((k) => {
      const a = Math.PI / 4 + (k * Math.PI) / 2
      parts.push(
        tools.strut(
          [Math.cos(a) * foot, 0.06, Math.sin(a) * foot],
          [Math.cos(a) * head, top, Math.sin(a) * head],
          0.03,
          tone('post'),
        ),
      )
    })
    for (let i = 0; i < n; i++) {
      const y0 = 0.06 + i * tall
      const y1 = y0 + tall
      const w0 = at(i / n)
      const w1 = at((i + 1) / n)
      ;[0, 1, 2, 3].forEach((k) => {
        const a = Math.PI / 4 + (k * Math.PI) / 2
        const b = a + Math.PI / 2
        parts.push(
          tools.strut(
            [Math.cos(a) * w0, y0, Math.sin(a) * w0],
            [Math.cos(b) * w1, y1, Math.sin(b) * w1],
            0.012,
            tone('beam'),
          ),
          tools.strut(
            [Math.cos(a) * w1, y1, Math.sin(a) * w1],
            [Math.cos(b) * w1, y1, Math.sin(b) * w1],
            0.016,
            tone('post'),
          ),
        )
      })
    }
    parts.push(tools.box(0.05, top - 0.06, 0.012, tone('beam'), 0, 0.06, 0))
    return finish(tools, tone, parts, top, room, level, 0.18)
  }

  // 石燈籠：六角的台座，每一層一段往上收的石柱與一片外翹的笠，頂層的笠最大
  if (spec.shape === 'lantern') {
    parts.push(
      tools.cylinder(0.26, 0.3, 0.06, tone('base'), 0, 0, 0, 6),
      tools.cylinder(0.2, 0.24, 0.06, colors.rock, 0, 0.06, 0, 6),
    )
    for (let i = 0; i < n; i++) {
      const y = 0.12 + i * tall
      const w = 0.13 - 0.04 * (i / n)
      parts.push(
        tools.cylinder(
          w * 0.9,
          w,
          tall - 0.05,
          i % 2 ? colors.rock : shade(colors.rock, 0.92),
          0,
          y,
          0,
          6,
        ),
        tools.cylinder(w * 0.5, w + 0.08, 0.05, shade(colors.rock, 0.85), 0, y + tall - 0.05, 0, 6),
        hole(i, y, w * 0.85),
      )
    }
    return finish(tools, tone, parts, 0.12 + n * tall, room, level, 0.17)
  }

  // 下中上：下方是方的塔、中間八角、上面圓的，砂岩色，段與段之間一道外撇的簷
  if (spec.shape === 'stepped') {
    const split = [Math.ceil(n * 0.45), Math.ceil(n * 0.8)]
    const [first = 0, second = 0] = split
    parts.push(tools.box(0.56, 0.1, 0.56, tone('base')))
    for (let i = 0; i < n; i++) {
      const y = 0.1 + i * tall
      const sides = i < first ? 4 : i < second ? 8 : 32
      const w = sides === 4 ? 0.24 : sides === 8 ? 0.17 : 0.13
      parts.push(
        shaftOf(tools, sides, w, w * 0.96, tall, i % 2 ? tone('alt') : tone('wall'), y),
        hole(i, y, w * 0.8),
      )
      if (i === first - 1 || i === second - 1)
        parts.push(shaftOf(tools, sides, w + 0.04, w + 0.06, 0.04, tone('trim'), y + tall - 0.04))
    }
    return finish(tools, tone, parts, 0.1 + n * tall, room, level, 0.16)
  }

  // 方形的階梯台：一層層往上收的方台，相間的顏色，每一層頂上一道飾邊，正面一道由地面直上頂的台階，最下一層一扇門
  if (spec.shape === 'pyramid') {
    const w = (i: number): number => 0.34 - 0.2 * (i / n)
    for (let i = 0; i < n; i++) {
      const y = i * tall
      parts.push(
        tools.frustum(w(i) * 2, w(i) * 2, tall, 0.08, tone(spec.coat?.[i % 2]), 0, y, 0),
        tools.box(w(i) * 2 * 0.95, 0.02, w(i) * 2 * 0.95, tone('band'), 0, y + tall - 0.02, 0),
      )
    }
    const top = n * tall
    parts.push(
      tools.strut([0, 0.02, w(0) + 0.02], [0, top, w(n - 1) * 0.9], 0.1, tone('trim')),
      hole(0, 0, w(0) + 0.08),
    )
    return finish(tools, tone, parts, top, room, level, w(n - 1) * 0.8)
  }

  // 鑄鐵莖：方的石座上一根往上彎了又彎回來的綠色鐵莖，莖上幾片葉與一圈捲鬚，頂上的平台在莖的正上方
  if (spec.shape === 'stem') {
    const top = 0.1 + n * tall
    const stem = tools.tube(
      undefined,
      [
        [0, 0.08, 0],
        [0.07, 0.1 + top * 0.25, 0.03],
        [-0.06, 0.1 + top * 0.55, -0.02],
        [0.03, 0.1 + top * 0.82, 0.01],
        [0, top, 0],
      ],
      0.035,
      tone('frame'),
      10,
    )
    parts.push(
      tools.box(0.32, 0.1, 0.32, tone('base')),
      tools.cylinder(0.06, 0.08, 0.06, tone('frame'), 0, 0.08, 0, 12),
      stem,
      [0.3, 0.5, 0.7].map((t, k) => {
        const leaf = tools.ball(0.05, tone('roof'), (k % 2 ? -1 : 1) * 0.06, top * t, 0.02, 1)
        leaf.scale.set(1.4, 0.35, 0.8)
        leaf.rotation.z = (k % 2 ? 1 : -1) * 0.5
        return leaf
      }),
      tools.put(tools.ring(0.04, 0.008, tone('frame'), Math.PI * 1.5), 0.07, top * 0.4, 0.02),
      tools.cylinder(0.1, 0.05, 0.06, tone('frame'), 0, top - 0.05, 0, 12),
    )
    return finish(tools, tone, parts, top, room, level, 0.14)
  }

  // 一般的做法：底座、塔腳多的東西、一層一段的塔身，相間的顏色，每一層頂上一圈顏色與這個風格的裝飾，最上一層頂上這個風格的頂飾
  const sides = spec.sides ?? CLAY.cylinder
  const extras: readonly TowerExtraKind[] =
    spec.extra === undefined ? [] : typeof spec.extra === 'string' ? [spec.extra] : spec.extra
  const wide = sides === 4 ? 1.2 : 1
  parts.push(shaftOf(tools, sides, 0.3, 0.26, 0.1, tone('base'), 0))
  if (spec.foot) parts.push(...TOWER_FEET[spec.foot](tools, tone, 0))
  for (let i = 0; i < n; i++) {
    const y = 0.08 + i * tall
    const r0 = r(i)
    const r1 = r(i + 1)
    parts.push(
      shaftOf(tools, sides, r0 * wide, r1 * wide, tall, tone(spec.coat?.[i % 2]), y),
      hole(i, y, ((r0 + r1) / 2) * (sides === 4 ? 0.85 : sides === 6 ? 0.88 : 1), sides),
    )
    if (spec.ring) {
      const band = r1 * (sides === 4 ? 1.24 : 1.05)
      parts.push(shaftOf(tools, sides, band, band, 0.02, tone(spec.ring), y + tall - 0.02))
    }
    extras.forEach((key) =>
      parts.push(...TOWER_EXTRAS[key](tools, tone, y, tall, r0 * wide, r1 * wide, sides, i, n)),
    )
  }
  if (spec.crown)
    parts.push(...TOWER_CROWNS[spec.crown](tools, tone, 0.08 + n * tall, r(n) * wide, sides, level))
  return finish(tools, tone, parts, 0.08 + n * tall, room, level, r(n) + 0.04)
}

/**
 * 施工中的地，大小是一格：圓角的六角分成六片，建到幾成就填好幾片，每一片是沙的底與地的顏色的頂，邊緣都修圓；最新的那一片上一堆圓的沙；四周六根圓頭的木樁，樁與樁之間兩道往下垂的繩。
 * @param kits 素材
 * @param progress 建到幾成，0 到 1
 * @returns 3D 物件
 */
export function site3d(kits: AssetKits, progress = 0): Group {
  const tools = kits.tools
  const colors = tools.colors
  const sand = kits.palette.tone('--color-sand-noon')
  const soil = kits.palette.LANDS[0] ?? kits.palette.PAPER
  const done = Math.round(Math.max(0, Math.min(1, progress)) * 6)
  const tall = 0.32

  // 六角的角與圓角：角 k 在 30° + 60° × k；圓角是以角為控制點的曲線，曲線的中點在角的射線上，分給兩邊的片
  const R0 = 0.84
  const cut = 0.28
  const corner = (k: number): Vector2 => {
    const a = Math.PI / 6 + (k * Math.PI) / 3
    return new Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(R0)
  }
  const toward = (p: Vector2, q: Vector2, t: number): Vector2 => p.clone().lerp(q, t)
  const curveAt = (k: number): { a: Vector2; p: Vector2; b: Vector2; mid: Vector2 } => {
    const p = corner(k)
    const a = toward(p, corner(k - 1), cut)
    const b = toward(p, corner(k + 1), cut)
    return { a, p, b, mid: a.clone().add(p.clone().multiplyScalar(2)).add(b).multiplyScalar(0.25) }
  }

  // 第 k 片：中心、角 k 的後半段圓角、沿邊、角 k + 1 的前半段圓角，回到中心；scale 是縮小的倍數
  const wedge = (k: number, scale: number): Shape => {
    const c0 = curveAt(k)
    const c1 = curveAt(k + 1)
    const sh = new Shape()
    const m = (v: Vector2): Vector2 => v.clone().multiplyScalar(scale)
    sh.moveTo(0, 0)
    sh.lineTo(m(c0.mid).x, m(c0.mid).y)
    sh.quadraticCurveTo(
      m(c0.p.clone().add(c0.b).multiplyScalar(0.5)).x,
      m(c0.p.clone().add(c0.b).multiplyScalar(0.5)).y,
      m(c0.b).x,
      m(c0.b).y,
    )
    sh.lineTo(m(c1.a).x, m(c1.a).y)
    sh.quadraticCurveTo(
      m(c1.a.clone().add(c1.p).multiplyScalar(0.5)).x,
      m(c1.a.clone().add(c1.p).multiplyScalar(0.5)).y,
      m(c1.mid).x,
      m(c1.mid).y,
    )
    sh.lineTo(0, 0)
    return sh
  }

  // 建好的每一片
  const sandSkin = tools.clay(sand)
  const soilSkin = tools.clay(soil)
  const pieces = Array.from({ length: done }, (_, k) => [
    slabOf(tools, `site:sand:${k}`, wedge(k, 1), tall - 0.08, sandSkin, 0.03),
    tools.put(
      slabOf(tools, `site:soil:${k}`, wedge(k, 0.9), 0.08, soilSkin, 0.03),
      0,
      tall - 0.08,
      0,
    ),
  ])

  // 最新的那一片上一堆圓的沙
  let mound: Mesh | undefined
  if (done > 0 && done < 6) {
    const c = corner(done - 1)
      .add(corner(done))
      .multiplyScalar(0.32)
    mound = tools.ball(0.13, blend(sand, colors.wood, 0.2), c.x, tall + 0.01, -c.y)
    mound.scale.y = 0.55
  }

  // 木樁：在每一個圓角的中點往外一點，圓頭
  const posts = Array.from({ length: 6 }, (_, k) => {
    const p = curveAt(k).mid.clone().multiplyScalar(1.06)
    return tools.group(
      tools.cylinder(0.032, 0.036, 0.6, colors.woodDark, p.x, -0.2, -p.y, 10),
      tools.ball(0.036, colors.woodDark, p.x, 0.4, -p.y, 2),
    )
  })

  // 繩：樁與樁之間兩道，中間往下垂
  const ropes = [0.36, 0.24].flatMap((h, row) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = curveAt(k).mid.clone().multiplyScalar(1.06)
      const b = curveAt(k + 1)
        .mid.clone()
        .multiplyScalar(1.06)
      const points = Array.from({ length: 7 }, (_, i): [number, number, number] => {
        const t = i / 6
        const v = a.clone().lerp(b, t)
        return [v.x, h - Math.sin(t * Math.PI) * 0.05, -v.y]
      })
      return tools.tube(
        `site:rope:${row}:${k}`,
        points,
        0.008,
        row ? colors.wood : blend(colors.wood, colors.wall, 0.3),
      )
    }),
  )
  return tools.group(posts, ropes, pieces, mound)
}

/**
 * 一團迷霧：幾顆壓扁的白色黏土球疊成的一片低雲，大小與位置照種子，每一團不同。
 * @param kits 素材
 * @param seed 種子
 * @returns 3D 物件
 */
export function fog3d(kits: AssetKits, seed = 0): Group {
  const tools = kits.tools
  const rnd = (k: number): number => {
    const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  const skin = tools.clay(blend(kits.palette.tone('--color-foam-noon'), '#ffffff', 0.4))
  return tools.group(
    [0, 1, 2, 3, 4].map((k) => {
      const r = 0.24 + rnd(k + 2) * 0.14
      const puff = tools.ball(
        r,
        '#ffffff',
        (rnd(k) - 0.5) * 0.8,
        0.06 + rnd(k + 9) * 0.1,
        (rnd(k + 4) - 0.5) * 0.8,
        2,
      )
      puff.material = skin
      puff.scale.y = 0.55 + rnd(k + 5) * 0.2
      return puff
    }),
  )
}

/**
 * 奇蹟：一座台座，上面或正面是那個目標的 3D 的徽章。
 * @param kits 素材
 * @param input 徽章、名稱與第幾種台座
 * @param iconOf 圖示的形狀
 * @returns 3D 物件
 * @throws 瀏覽器給不出畫布的 2D 繪圖時
 */
export function wonder3d(kits: AssetKits, input: WonderInput, iconOf: IconShapeOf): Group {
  const { badge, name = '', form = 0 } = input
  const tools = kits.tools
  const made = (FORMS[((form % FORMS.length) + FORMS.length) % FORMS.length] ?? FORMS[0])(
    tools,
    tools.colors,
  )
  const medal = badge3d(kits, { name, ...badge }, iconOf)
  medal.scale.setScalar(made.size)
  medal.position.set(made.spot[0], made.spot[1] + made.size / 2, made.spot[2])
  return tools.group(made.parts, medal)
}
