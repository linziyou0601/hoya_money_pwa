/** 衣服、頭飾與道具：角色的配件，衣服照身體的三軸半徑、頭飾照頭的半徑長出來，任何一套能穿在任何一隻上。衣服是比身體大一點的殼，包住身體的一段；道具交出物件、握點、姿勢與用幾隻手，角色把手伸到握點，拿在身前的道具擺在 z 大於身體前緣的位置。單位是格子的外接圓半徑為 1，顏色取色票的 FIGURE 與 CLAY，每一種配件以鍵對到建法的表定義，建法收到呼叫端交進來的黏土工具與救生站的模型 */

import type { Group } from 'three'

import { CylinderGeometry, DoubleSide, Mesh, Vector3 } from 'three'

import type {
  ClayTools,
  HeldProp,
  StationKit,
  WearContext,
  WearKit,
  WearMaker,
  WearTools,
} from '@/types/scene'
import type { HeadwearKind, OutfitKind, PropKind } from '@/types/screen'

import { KEEPER_HEADWEAR, KEEPER_OUTFITS, KEEPER_PROPS } from '@/constants/screen'
import { cacheKeyOf } from '@/scene/render/clay'
import { shade } from '@/scene/render/colors'

/** 不穿戴的鍵 */
export const NO_WEAR = 'none'

/** 可以選的衣服，第一個是不穿，其餘和 OUTFIT_MAKERS 的鍵與畫面的選擇的衣服相同 */
export const OUTFITS: readonly OutfitKind[] = KEEPER_OUTFITS

/** 可以選的頭飾，第一個是不戴，其餘和 HEADWEAR_MAKERS 的鍵與畫面的選擇的頭飾相同 */
export const HEADWEAR: readonly HeadwearKind[] = KEEPER_HEADWEAR

/** 可以選的道具，第一個是不拿，其餘和 PROP_MAKERS 的鍵與畫面的選擇的道具相同 */
export const PROPS: readonly PropKind[] = KEEPER_PROPS

/** 衣服：每一套交出罩在身體上的一組 */
const OUTFIT_MAKERS: Record<Exclude<OutfitKind, 'none'>, WearMaker<Group>> = {
  // 日常：襯衫加扣子
  daily: ({ ball, band, colors, front, group }, { figure, rig }) => {
    const by = rig.body[1]
    return group(
      band(rig, 0.18, 0.62, figure.daily),
      [0.06, -0.02].map((dy) => ball(0.012, colors.wall, ...front(rig, by + dy))),
    )
  },
  // 雨衣：長到腰下，一排扣子
  rain: ({ ball, band, front, group }, { figure, rig }) => {
    const by = rig.body[1]
    return group(
      band(rig, 0.16, 0.78, figure.rain),
      [0.07, 0, -0.07].map((dy) => ball(0.012, shade(figure.rain, 0.6), ...front(rig, by + dy))),
    )
  },
  // 水手服：白色的衣身，領口一圈海軍藍的領子從肩膀罩到胸前，前面一個紅領巾的結與往左右垂下的帶
  sailor: ({ ball, band, box, clay, front, group, shape }, { figure, rig }) => {
    const [, by, bz, rx, ry, rz] = rig.body
    const collar = new Mesh(
      shape('SphereGeometry', 1, 32, 12, 0, Math.PI * 2, Math.PI * 0.12, Math.PI * 0.16),
      clay(figure.sailorTrim, { side: DoubleSide }),
    )
    collar.scale.set(rx * 1.1, ry * 1.06, rz * 1.22)
    collar.position.set(0, by, bz)
    const knot = front(rig, by + ry * 0.5, 0.014)
    return group(
      band(rig, 0.16, 0.62, figure.sailor),
      collar,
      ball(0.024, figure.tie, ...knot),
      // 帶從結往左右斜斜垂下
      [-1, 1].map((side) => {
        const tail = box(
          0.022,
          0.06,
          0.01,
          figure.tie,
          knot[0] + side * 0.014,
          knot[1] - 0.07,
          knot[2] - 0.004,
        )
        tail.rotation.z = side * 0.25
        return tail
      }),
    )
  },
  // 吊帶褲：褲身包住下半身，胸前一片護胸貼著身體，吊帶從護胸的上角越過肩膀，扣子是金色的
  work: ({ ball, band, clay, colors, front, group, shape }, { figure, rig }) => {
    const [, by, bz, rx, ry, rz] = rig.body
    const bib = new Mesh(
      shape(
        'SphereGeometry',
        1,
        24,
        12,
        Math.PI * 0.36,
        Math.PI * 0.28,
        Math.PI * 0.32,
        Math.PI * 0.3,
      ),
      clay(figure.work, { side: DoubleSide }),
    )
    bib.scale.set(rx * 1.09, ry * 1.06, rz * 1.21)
    bib.position.set(0, by, bz)

    // 吊帶：左邊一條從護胸的左上角起，右邊一條從右上角起
    const straps = [0.36, 0.6].map((start) => {
      const strap = new Mesh(
        shape(
          'SphereGeometry',
          1,
          16,
          12,
          Math.PI * start,
          Math.PI * 0.04,
          Math.PI * 0.06,
          Math.PI * 0.3,
        ),
        clay(figure.workStrap, { side: DoubleSide }),
      )
      strap.scale.set(rx * 1.1, ry * 1.07, rz * 1.22)
      strap.position.set(0, by, bz)
      return strap
    })
    const buttons = [-1, 1].map((side) =>
      ball(0.01, colors.gold, ...front(rig, by + ry * 0.22, 0.012)).translateX(side * rx * 0.36),
    )
    return group(band(rig, 0.55, 0.92, figure.work), bib, straps, buttons)
  },
  // 冬裝：長到腰下的鋪棉外套，兩道橫的壓線，脖子一圈白色的毛邊領子，上面圍一條紅圍巾，一端垂在胸前
  winter: ({ band, box, colors, front, group, hoop }, { figure, rig }) => {
    const [, by, , , ry] = rig.body
    const neck = by + ry * 0.72
    const end = front(rig, neck - 0.05, 0.02)
    const tail = box(0.042, 0.11, 0.016, figure.scarf, end[0] + 0.045, end[1] - 0.1, end[2])
    tail.rotation.z = 0.12
    return group(
      band(rig, 0.16, 0.84, figure.winter),
      [0.18, -0.26].map((k) => hoop(rig, by + ry * k, 1.005, 0.008, shade(figure.winter, 0.7))),
      hoop(rig, neck - 0.012, 1.1, 0.03, colors.wall),
      hoop(rig, neck + 0.018, 1.02, 0.026, figure.scarf),
      tail,
    )
  },
  // 節慶：長到腳邊的紅色長袍，立起的領子鑲一道金邊，胸前一排金色的盤扣，腰上一條金色的腰帶
  festive: ({ ball, band, box, colors, front, group, hoop }, { figure, rig }) => {
    const [, by, , , ry] = rig.body
    const knots = [0.46, 0.26, 0.06].map((k) => {
      const at = front(rig, by + ry * k, 0.008)
      return group(
        ball(0.011, colors.gold, ...at),
        [-1, 1].map((side) =>
          box(0.026, 0.008, 0.008, colors.gold, at[0] + side * 0.018, at[1] - 0.004, at[2] - 0.004),
        ),
      )
    })
    return group(
      band(rig, 0.14, 0.97, figure.festive),
      hoop(rig, by + ry * 0.74, 1.06, 0.022, figure.festive),
      hoop(rig, by + ry * 0.8, 1.04, 0.008, colors.gold),
      hoop(rig, by - ry * 0.2, 1.01, 0.022, colors.gold),
      knots,
    )
  },
  // 西裝：深色的外套，胸前一塊白襯衫的領口，兩片翻領圍成 V 字，中間一條領帶，下面兩顆扣子
  suit: ({ ball, band, box, clay, colors, front, group, shape, strut }, { figure, rig }) => {
    const [, by, bz, rx, ry, rz] = rig.body
    const shirt = new Mesh(
      shape(
        'SphereGeometry',
        1,
        16,
        10,
        Math.PI * 0.4,
        Math.PI * 0.2,
        Math.PI * 0.1,
        Math.PI * 0.3,
      ),
      clay(colors.wall, { side: DoubleSide }),
    )
    shirt.scale.set(rx * 1.09, ry * 1.06, rz * 1.21)
    shirt.position.set(0, by, bz)

    // 翻領：由領口的兩側斜到胸口的 V 字底
    const top = front(rig, by + ry * 0.74, 0.02)
    const bottom = front(rig, by + ry * 0.22, 0.022)
    const lapels = [-1, 1].map((side) =>
      strut(
        [top[0] + side * rx * 0.36, top[1], top[2] - 0.012],
        [bottom[0] + side * 0.008, bottom[1], bottom[2]],
        0.022,
        shade(figure.suit, 1.4),
      ),
    )

    // 領帶：結在領口，往下斜貼著胸前，尾端一顆菱形
    const knot = front(rig, by + ry * 0.64, 0.024)
    const tip = front(rig, by + ry * 0.12, 0.02)
    const point = box(0.022, 0.022, 0.01, figure.tie, tip[0], tip[1] - 0.016, tip[2])
    point.rotation.z = Math.PI / 4
    return group(
      band(rig, 0.15, 0.85, figure.suit),
      shirt,
      lapels,
      ball(0.014, figure.tie, ...knot),
      strut(knot, tip, 0.022, figure.tie),
      point,
      [0.02, -0.18].map((k) => ball(0.01, shade(figure.suit, 0.6), ...front(rig, by + ry * k))),
    )
  },
  // 太空裝：白色鼓起的連身衣，領口與腰上一圈灰色的環，胸前一塊控制板亮著三顆小燈，左肩一枚圓形的徽章
  space: (
    { band, colors, cylinder, flat, front, group, hoop, plate, put, shape },
    { figure, rig },
  ) => {
    const [bx, by, bz, rx, ry, rz] = rig.body

    // 控制板：立起來貼在胸前的薄板，三顆不受光的小燈
    const at = front(rig, by + ry * 0.24, 0.004)
    const panel = plate(0.12, 0.014, 0.07, figure.screen)
    panel.rotation.x = Math.PI / 2
    panel.position.set(at[0], at[1] + 0.035, at[2])
    const lights = [colors.coral, figure.glow, colors.gold].map((hex, index) =>
      put(
        new Mesh(shape('SphereGeometry', 0.01, 10, 8), flat(hex)),
        at[0] + (index - 1) * 0.032,
        at[1],
        at[2] + 0.016,
      ),
    )

    // 徽章：左肩殼面上的一片圓，軸順著那一點往外的方向
    const spot = new Vector3(-0.52, 0.56, 0.64)
    const badge = cylinder(0.028, 0.028, 0.01, colors.blue)
    badge.quaternion.setFromUnitVectors(
      new Vector3(0, 1, 0),
      new Vector3(spot.x / rx, spot.y / ry, spot.z / rz).normalize(),
    )
    badge.position.set(bx + spot.x * rx * 1.09, by + spot.y * ry * 1.06, bz + spot.z * rz * 1.2)
    return group(
      band(rig, 0.06, 0.95, figure.space),
      hoop(rig, by + ry * 0.8, 1.05, 0.03, colors.metal),
      hoop(rig, by - ry * 0.22, 1.01, 0.024, colors.metal),
      panel,
      lights,
      badge,
    )
  },
}

/** 頭飾：每一種交出戴在頭上的一組 */
const HEADWEAR_MAKERS: Record<Exclude<HeadwearKind, 'none'>, WearMaker<Group>> = {
  // 兜帽：比頭大一圈的球殼，前面留出臉的開口，球殼的經度 π/2 是正前方，開口左右各 63 度
  hood: ({ clay, group, shape }, { figure, rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const shell = new Mesh(
      shape('SphereGeometry', hr * 1.1, 32, 20, Math.PI * 0.85, Math.PI * 1.3, 0, Math.PI * 0.72),
      clay(figure.rain, { side: DoubleSide }),
    )
    shell.position.set(hx, hy + 0.01, hz - 0.01)
    return group(shell)
  },
  // 水手帽：帽身、一圈藍帶與帽簷，往一側歪
  sailor: ({ cylinder, group }, { figure, rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const top = hy + hr * 0.92
    return group(
      cylinder(hr * 0.72, hr * 0.78, 0.07, figure.sailor, hx, top - 0.02, hz, 28),
      cylinder(hr * 0.79, hr * 0.79, 0.022, figure.sailorTrim, hx, top - 0.02, hz, 28),
      cylinder(hr * 0.86, hr * 0.86, 0.012, figure.sailor, hx, top - 0.024, hz, 28),
    ).rotateZ(-0.12)
  },
  // 安全帽：半球的帽殼、一圈帽簷與頂上的一條稜
  hardhat: ({ box, clay, colors, cylinder, group, put, shape }, { rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const top = hy + hr * 0.92
    const dome = put(
      new Mesh(
        shape('SphereGeometry', hr * 0.86, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        clay(colors.amber),
      ),
      hx,
      top - hr * 0.3,
      hz,
    )
    return group(
      dome,
      cylinder(
        hr * 1.02,
        hr * 1.02,
        0.018,
        shade(colors.amber, 0.92),
        hx,
        top - hr * 0.32,
        hz + 0.02,
        28,
      ),
      box(0.03, 0.02, hr * 1.5, shade(colors.amber, 0.9), hx, top + hr * 0.5, hz),
    )
  },
  // 皇冠：頭頂一圈往上微微張開的金色冠，每一個尖頂一顆珍珠，正面一顆紅寶石
  crown: ({ ball, clay, colors, geometry, group, shape }, { rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const [radius, seat, tall] = [hr * CROWN.radius, hy + hr * CROWN.seat, hr * CROWN.tall]
    const band = new Mesh(
      geometry(`crown${cacheKeyOf([radius, tall])}`, () => {
        return new CylinderGeometry(radius * 1.12, radius, tall, 28, 1, true)
      }),
      clay(colors.gold, { side: DoubleSide }),
    )
    band.position.set(hx, seat + tall / 2, hz)
    const points = Array.from({ length: CROWN.points }, (_, index) => {
      const angle = Math.PI / 2 + (index * Math.PI * 2) / CROWN.points
      const [x, z] = [Math.cos(angle) * radius * 1.12, Math.sin(angle) * radius * 1.12]
      const spike = new Mesh(shape('ConeGeometry', hr * 0.1, hr * 0.26, 12), clay(colors.gold))
      spike.position.set(hx + x, seat + tall + hr * 0.12, hz + z)
      return group(spike, ball(hr * 0.06, colors.wall, hx + x, seat + tall + hr * 0.26, hz + z))
    })
    return group(
      band,
      points,
      ball(hr * 0.08, colors.coral, hx, seat + tall * 0.5, hz + radius * 1.06 + hr * 0.03),
    )
  },
  // 貝雷帽：扁圓的軟帽往一側歪，頂上一根小柄
  beret: ({ clay, cylinder, group, shape }, { figure, rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const cap = new Mesh(shape('SphereGeometry', 1, 28, 16), clay(figure.beret))
    cap.scale.set(hr * 1.02, hr * 0.3, hr * 1)
    const stem = cylinder(
      hr * 0.05,
      hr * 0.06,
      hr * 0.16,
      shade(figure.beret, 0.8),
      0,
      hr * 0.24,
      0,
    )
    const hat = group(cap, stem)
    hat.position.set(hx + hr * 0.16, hy + hr * 0.78, hz - hr * 0.04)
    hat.rotation.set(-0.1, 0, -0.32)
    return hat
  },
  // 花冠：頭頂一圈深淺交錯的綠葉，正面半圈錯開排著小花，花瓣輪流用幾種裝飾色，花心是金色
  wreath: ({ ball, clay, colors, group, shape }, { rig }) => {
    const [hx, hy, hz, hr] = rig.head
    const [radius, seat] = [hr * WREATH.radius, hy + hr * WREATH.seat]
    const greens = [colors.leaf1, colors.leaf2, colors.leaf3]
    const leaves = Array.from({ length: WREATH.leaves }, (_, index) => {
      const angle = (index * Math.PI * 2) / WREATH.leaves
      const leaf = new Mesh(
        shape('SphereGeometry', 1, 12, 8),
        clay(greens[index % greens.length] ?? colors.leaf1),
      )
      leaf.scale.set(hr * 0.17, hr * 0.06, hr * 0.09)
      leaf.position.set(hx + Math.cos(angle) * radius, seat, hz + Math.sin(angle) * radius)
      leaf.rotation.set(0, -angle + Math.PI / 2 + 0.5, 0.35)
      return leaf
    })
    const tones = [colors.coral, colors.amber, colors.wall, colors.blue]
    const flowers = Array.from({ length: WREATH.flowers }, (_, index) => {
      const hex = tones[index % tones.length] ?? colors.coral
      const angle = Math.PI / 2 + (index - (WREATH.flowers - 1) / 2) * WREATH.spread
      const [x, z] = [hx + Math.cos(angle) * radius, hz + Math.sin(angle) * radius]
      const petals = Array.from({ length: WREATH.petals }, (_, k) => {
        const turn = (k * Math.PI * 2) / WREATH.petals
        return ball(
          hr * 0.055,
          hex,
          x + Math.cos(turn) * hr * 0.07,
          seat + hr * 0.07,
          z + Math.sin(turn) * hr * 0.07,
        )
      })
      return group(petals, ball(hr * 0.05, colors.gold, x, seat + hr * 0.09, z))
    })
    return group(leaves, flowers)
  },
}

/** 道具：每一種交出物件、握點、姿勢與用幾隻手，握點是物件自己的座標，兩手拿的握點在兩手中間 */
const PROP_MAKERS: Record<Exclude<PropKind, 'none'>, WearMaker<HeldProp>> = {
  // 望遠鏡：一節節的筒，往外側斜斜朝上，正面看得到整支，握在最細的那一節
  telescope: ({ colors, cylinder, group }) => {
    const tube = group(
      cylinder(0.024, 0.028, 0.12, colors.ink, 0, 0, 0, 14),
      cylinder(0.03, 0.034, 0.1, colors.gold, 0, 0.12, 0, 14),
      cylinder(0.038, 0.038, 0.035, colors.ink, 0, 0.22, 0, 14),
    )
    tube.rotation.z = -0.9
    return { object: group(tube), grip: [0, 0.02, 0], pose: 'grip', hands: 1 }
  },
  // 雨傘：傘柄與彎鉤、紅白相間繞一圈的傘面，撐在頭上
  umbrella: ({ ball, clay, colors, cylinder, group, shape }) => {
    const panels = 8
    const arc = (2 * Math.PI) / panels
    const canopy = group(
      Array.from(
        { length: panels },
        (_, index) =>
          new Mesh(
            shape('ConeGeometry', 0.34, 0.12, 2, 1, true, index * arc, arc),
            clay(index % 2 === 1 ? colors.wall : colors.coral, { side: DoubleSide }),
          ),
      ),
    )
    canopy.position.y = 0.42
    return {
      object: group(
        cylinder(0.008, 0.008, 0.42, colors.ink, 0, 0, 0, 8),
        canopy,
        ball(0.015, colors.ink, 0, 0.49, 0, 1),
      ),
      grip: [0, 0.04, 0],
      pose: 'raise',
      hands: 1,
    }
  },
  // 書：兩手捧在身前的厚書，封面是青綠色、書頁是白的，擺在身體前面
  book: ({ box, colors, group }) => {
    const book = group(
      box(0.2, 0.15, 0.04, colors.teal, 0, 0, 0),
      box(0.19, 0.14, 0.03, colors.wall, 0.006, 0.005, 0.006),
      box(0.02, 0.15, 0.042, shade(colors.teal, 0.8), -0.1, 0, 0),
    )
    book.rotation.x = -0.25
    return { object: group(book), grip: [0, 0.06, -0.055], pose: 'hold', hands: 2 }
  },
  // 旗：舉高的旗桿與金色的旗
  flag: ({ ball, box, colors, cylinder, group }) => {
    return {
      object: group(
        cylinder(0.009, 0.009, 0.5, colors.metal, 0, 0, 0, 8),
        ball(0.016, colors.gold, 0, 0.5, 0, 1),
        box(0.18, 0.11, 0.012, colors.gold, 0.09, 0.36, 0),
      ),
      grip: [0, 0.12, 0],
      pose: 'raise',
      hands: 1,
    }
  },
  // 扳手：握柄與開口的頭，斜握在身前
  wrench: ({ box, colors, group, put, ring }) => {
    const head = put(ring(0.048, 0.018, colors.metal, Math.PI * 1.5), 0, 0.23, 0)
    head.rotation.z = Math.PI * 0.25
    const tool = group(
      box(0.034, 0.22, 0.02, colors.metal, 0, 0, 0),
      box(0.04, 0.08, 0.026, colors.coral, 0, 0, 0),
      head,
    )
    tool.rotation.z = -0.6
    return { object: group(tool), grip: [0, 0.04, 0], pose: 'grip', hands: 1 }
  },
  // 救生圈：兩手扶在身前，環面朝前，整個在身體前緣之外
  lifebuoy: ({ group, station }) => {
    return { object: group(station.lifebuoy(0.11)), grip: [0, 0, -0.06], pose: 'hold', hands: 2 }
  },
  // 存錢筒：兩手捧在身前的粉紅小豬，臉朝前偏向一側，鼻子上一對鼻孔，背上一道投幣口，底下是短短的腳
  piggy: ({ ball, box, clay, colors, cylinder, group, put, shape }, { figure }) => {
    const pink = figure.piggy
    const body = new Mesh(shape('SphereGeometry', 1, 24, 16), clay(pink))
    body.scale.set(0.085, 0.07, 0.075)
    const snout = cylinder(0.026, 0.028, 0.02, shade(pink, 0.85), 0, -0.01, 0)
    snout.rotation.x = Math.PI / 2
    snout.position.set(0, -0.005, 0.078)
    const ears = [-1, 1].map((side) => {
      const ear = put(
        new Mesh(shape('ConeGeometry', 0.018, 0.03, 10), clay(shade(pink, 0.9))),
        side * 0.04,
        0.065,
        0.03,
      )
      ear.rotation.z = -side * 0.4
      return ear
    })
    const pig = group(
      body,
      snout,
      [-1, 1].map((side) => ball(0.005, colors.ink, side * 0.009, -0.005, 0.09)),
      [-1, 1].map((side) => ball(0.007, colors.ink, side * 0.032, 0.025, 0.064)),
      ears,
      box(0.04, 0.006, 0.012, colors.ink, 0, 0.068, -0.012),
      (
        [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ] as const
      ).map(([x, z]) =>
        cylinder(0.014, 0.014, 0.03, shade(pink, 0.85), x * 0.045, -0.085, z * 0.035),
      ),
    )
    pig.rotation.y = 0.45
    return { object: group(pig), grip: [0, 0.02, -0.075], pose: 'hold', hands: 2 }
  },
  // 錢袋：右手提著束口的布袋，袋口用繩子紮起來，口上露出三枚金幣，手握在袋口靠身體那一側
  pouch: ({ clay, colors, cylinder, group, ring, shape }, { figure }) => {
    const cloth = figure.pouch
    const bag = new Mesh(shape('SphereGeometry', 1, 24, 16), clay(cloth))
    bag.scale.set(0.07, 0.068, 0.066)
    const string = ring(0.024, 0.006, shade(cloth, 0.55))
    string.rotation.x = Math.PI / 2
    string.position.y = 0.062
    const coins = (
      [
        [-0.012, 0.004, -0.4],
        [0.014, 0.012, 0.3],
        [0, -0.012, 0.05],
      ] as const
    ).map(([x, z, tilt]) => {
      const coin = cylinder(0.02, 0.02, 0.006, colors.gold, x, 0.092, z)
      coin.rotation.set(1.1, 0, tilt)
      return coin
    })
    return {
      object: group(
        bag,
        cylinder(0.022, 0.034, 0.03, cloth, 0, 0.05, 0),
        string,
        cylinder(0.04, 0.022, 0.024, shade(cloth, 1.1), 0, 0.074, 0),
        coins,
      ),
      grip: [-0.04, 0.062, -0.02],
      pose: 'grip',
      hands: 1,
    }
  },
  // 鑰匙：右手舉著一把大的金色鑰匙，頭是一個圈，柄往下，下端兩齒，握在柄上，往外側斜
  key: ({ box, colors, cylinder, group, put, ring }) => {
    const tool = group(
      put(ring(0.042, 0.014, colors.gold), 0, 0.23, 0),
      cylinder(0.012, 0.012, 0.2, colors.gold, 0, -0.01, 0),
      box(0.034, 0.018, 0.014, colors.gold, 0.02, -0.01, -0.007),
      box(0.026, 0.016, 0.014, colors.gold, 0.016, 0.026, -0.007),
    )
    tool.rotation.z = -0.3
    return { object: group(tool), grip: [0, 0.06, 0], pose: 'raise', hands: 1 }
  },
  // 澆水壺：右手提著頂上的把手，壺身是圓桶，壺嘴由下往前斜伸，前端一片蓮蓬頭，整把往外側轉，正面看得到壺嘴
  can: ({ cylinder, group, put, ring }, { figure }) => {
    const tin = figure.can
    const handle = put(ring(0.04, 0.009, shade(tin, 0.75), Math.PI), 0, 0.1, 0)
    handle.rotation.y = Math.PI / 2
    const spout = group(
      cylinder(0.009, 0.013, 0.12, tin, 0, 0, 0, 12),
      cylinder(0.024, 0.012, 0.016, shade(tin, 0.8), 0, 0.118, 0, 16),
    )
    spout.position.set(0, 0.03, 0.045)
    spout.rotation.x = 1
    const pot = group(cylinder(0.058, 0.064, 0.1, tin, 0, 0, 0, 24), handle, spout)
    pot.rotation.y = 0.9
    return {
      object: group(pot),
      grip: [-0.03, 0.14, -0.03],
      pose: 'grip',
      hands: 1,
    }
  },
  // 天平：兩手捧著底座，中間一根柱，頂上一根橫桿與一顆珠，兩端各用細繩吊一個淺的秤盤，都是金色
  scales: ({ ball, box, colors, cylinder, group }) => {
    const gold = colors.gold
    const pans = [-1, 1].map((side) =>
      group(
        cylinder(0.003, 0.003, 0.06, shade(gold, 0.8), side * 0.09, 0.1, 0, 6),
        cylinder(0.036, 0.022, 0.012, gold, side * 0.09, 0.09, 0),
      ),
    )
    return {
      object: group(
        cylinder(0.05, 0.056, 0.022, gold, 0, 0, 0),
        cylinder(0.008, 0.01, 0.14, gold, 0, 0.02, 0, 10),
        box(0.2, 0.012, 0.012, gold, 0, 0.155, 0),
        ball(0.013, gold, 0, 0.175, 0),
        pans,
      ),
      grip: [0, 0.03, -0.065],
      pose: 'hold',
      hands: 2,
    }
  },
  // 算盤：兩手捧在身前的木框，三根橫桿上各穿一排珠子，每一排一種裝飾色，往後仰一點
  abacus: ({ box, colors, cylinder, group, shape, clay }) => {
    const wood = colors.wood
    const rows = [colors.coral, colors.amber, colors.teal].map((hex, row) => {
      const y = 0.035 + row * 0.03
      const rod = cylinder(0.003, 0.003, 0.19, colors.woodDark, 0, 0, 0, 6)
      rod.rotation.z = Math.PI / 2
      rod.position.set(0, y, 0)
      const beads = [-0.06, -0.035, -0.01, 0.035, 0.06].map((x) => {
        const bead = new Mesh(shape('SphereGeometry', 1, 12, 8), clay(hex))
        bead.scale.set(0.009, 0.012, 0.012)
        bead.position.set(x, y, 0)
        return bead
      })
      return group(rod, beads)
    })
    const frame = group(
      box(0.23, 0.02, 0.026, wood, 0, 0, 0),
      box(0.23, 0.02, 0.026, wood, 0, 0.11, 0),
      [-1, 1].map((side) => box(0.02, 0.13, 0.026, wood, side * 0.105, 0, 0)),
      rows,
    )
    frame.rotation.x = -0.25
    return { object: group(frame), grip: [0, 0.06, -0.06], pose: 'hold', hands: 2 }
  },
}

/** 身體的殼比身體大的倍數，依序是左右、上下、前後，肚子往前凸出身體約一成，前後放大到包住它 */
const SHELL = [1.07, 1.04, 1.18] as const

/** 皇冠：底的半徑、坐在頭上的高與冠的高，都是頭的半徑的幾倍，與尖頂的數目 */
const CROWN = { radius: 0.44, seat: 0.82, tall: 0.26, points: 5 } as const

/** 花冠：一圈的半徑與坐在頭上的高，是頭的半徑的幾倍，葉子、小花與一朵花的花瓣的數目，與相鄰兩朵花隔多少弧度 */
const WREATH = {
  radius: 0.5,
  seat: 0.82,
  leaves: 14,
  flowers: 5,
  petals: 5,
  spread: Math.PI / 4.5,
} as const

/**
 * 配件的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @param station stationOf 交出的站點素材，救生圈共用它的模型
 * @returns 依鍵建衣服、頭飾與道具
 */
export function wearOf(tools: ClayTools, station: StationKit): WearKit {
  const { clay, shape } = tools

  // 身體的一圈：殼在高度 y 的那一圈再放大 grow 倍，躺平在水平面上，前後照殼的比例壓扁
  const hoop: WearTools['hoop'] = (rig, y, grow, thick, hex) => {
    const [bx, by, bz, rx, ry, rz] = rig.body
    const ratio = (y - by) / (ry * SHELL[1])
    const reach = Math.sqrt(Math.max(0, 1 - ratio * ratio)) * grow
    const loop = tools.ring(rx * SHELL[0] * reach, thick, hex)
    loop.rotation.x = Math.PI / 2
    loop.scale.y = (rz * SHELL[2]) / (rx * SHELL[0])
    loop.position.set(bx, y, bz)
    return loop
  }

  // 身體的一段殼：比身體大一點的橢球面，從 from 包到 to，0 是頂、1 是底
  const band: WearTools['band'] = (rig, from, to, hex) => {
    const [bx, by, bz, rx, ry, rz] = rig.body
    const shell = new Mesh(
      shape('SphereGeometry', 1, 32, 20, 0, Math.PI * 2, Math.PI * from, Math.PI * (to - from)),
      clay(hex, { side: DoubleSide }),
    )
    shell.scale.set(rx * SHELL[0], ry * SHELL[1], rz * SHELL[2])
    shell.position.set(bx, by, bz)
    return shell
  }

  // 胸前的一點：身體前緣在高度 y 的位置，扣子與領巾貼在這裡
  const front: WearTools['front'] = (rig, y, lift = 0.01) => {
    const [, by, bz, , ry, rz] = rig.body
    const ratio = (y - by) / ry
    return [0, y, bz + rz * SHELL[2] * Math.sqrt(Math.max(0, 1 - ratio * ratio)) + lift]
  }

  // 每一種配件的建法收到的工具：黏土工具加上身體的殼、胸前的一點、身體的一圈與救生站的模型
  const kit: WearTools = { ...tools, band, front, hoop, station }

  // 依鍵從表裡取建法來建，none 時沒有
  const make = <K extends string, T>(
    makers: Partial<Record<K, WearMaker<T>>>,
    kind: K,
    context: WearContext,
  ): T | undefined => makers[kind]?.(kit, context)

  // 交出依鍵建衣服、頭飾與道具的函式
  return {
    headwear: (kind, context) => make(HEADWEAR_MAKERS, kind, context),
    outfit: (kind, context) => make(OUTFIT_MAKERS, kind, context),
    prop: (kind, context) => make(PROP_MAKERS, kind, context),
  }
}
