/** 造景：裝飾陸地與天空的素材，樹、灌木、民宅與雲；全部用呼叫端交進來的黏土工具建模，單位是格子的外接圓半徑為 1，底面中心在原點，每一種素材收一個物件，size 是大小的倍數 */

import type { Group } from 'three'

import { Mesh } from 'three'

import type { ClayTools, CloudInput, HouseInput, PlantInput, SceneryKit } from '@/types/scene'

import { shade } from '@/scene/render/colors'

/**
 * 造景的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @returns 每一種造景的建模函式
 */
export function sceneryOf(tools: ClayTools): SceneryKit {
  const { ball, box, clay, colors, cylinder, gable, group, shape, windows } = tools

  // 闊葉樹：樹幹與一大一小的樹冠
  const tree = ({ size = 1, leaf = colors.leaf1 }: PlantInput = {}): Group =>
    group(
      cylinder(0.035 * size, 0.05 * size, 0.22 * size, colors.trunk, 0, 0, 0, 8),
      ball(0.2 * size, leaf, 0, 0.34 * size, 0),
      ball(0.14 * size, shade(leaf, 1.08), 0.08 * size, 0.46 * size, 0.03 * size),
    )

  // 針葉樹：樹幹與上下疊起的圓錐
  const conifer = ({ size = 1, leaf = colors.leaf3 }: PlantInput = {}): Group =>
    group(
      cylinder(0.03 * size, 0.04 * size, 0.14 * size, colors.trunk, 0, 0, 0, 8),
      cylinder(0, 0.2 * size, 0.34 * size, leaf, 0, 0.12 * size, 0, 18),
      cylinder(0, 0.15 * size, 0.26 * size, shade(leaf, 1.07), 0, 0.3 * size, 0, 18),
    )

  // 棕櫚：一節節往一側彎的樹幹，頂上一圈葉，每一片葉的外段往下垂，樹頂下方擠著椰子
  const palm = ({ size = 1, leaf = colors.leaf2 }: PlantInput = {}): Group => {
    // 第幾節的樹幹往側邊偏多少，愈上面偏得愈多
    const lean = (index: number): number => 0.004 * index * index * size

    // 樹幹：每一節深淺交替，樹頂接在最後一節之上
    const segments = 7
    const trunk = Array.from({ length: segments }, (_, index) =>
      cylinder(
        0.032 * size,
        0.04 * size,
        0.085 * size,
        shade(colors.trunk, index % 2 ? 1 : 0.9),
        lean(index),
        index * 0.08 * size,
        0,
        8,
      ),
    )
    const top = [lean(segments), 0.58 * size] as const

    // 葉：每一片繞著樹頂平均排開，相鄰兩片深淺交替
    const fronds = 6
    const leaves = Array.from({ length: fronds }, (_, index) => {
      // 一片葉：內段往外微升、外段往下垂
      const light = index % 2 === 1
      const inner = box(
        0.17 * size,
        0.018 * size,
        0.08 * size,
        light ? leaf : shade(leaf, 0.9),
        0.085 * size,
        0,
        0,
      )
      const outer = group(
        box(
          0.16 * size,
          0.016 * size,
          0.07 * size,
          shade(leaf, light ? 0.95 : 0.86),
          0.08 * size,
          0,
          0,
        ),
      )
      outer.position.x = 0.16 * size
      outer.rotation.z = -0.7
      const frond = group(inner, outer)
      frond.rotation.set(0, (index * 2 * Math.PI) / fronds + 0.3, 0.15)
      frond.position.set(top[0], top[1], 0)
      return frond
    })

    // 椰子：擠在樹頂下方
    const nuts = (
      [
        [0.03, 0.02],
        [-0.02, 0.03],
        [0, -0.03],
      ] as const
    ).map(([x, z]) =>
      ball(0.025 * size, colors.woodDark, top[0] + x * size, top[1] - 0.02 * size, z * size, 1),
    )
    return group(trunk, leaves, nuts)
  }

  // 灌木：擠在一起的球，第一顆是原色，其餘依序由略深到略淺
  const bush = ({ size = 1, leaf = colors.leaf2 }: PlantInput = {}): Group =>
    group(
      (
        [
          [0, 0.08, 0, 0.12],
          [0.1, 0.06, 0.04, 0.09],
          [-0.08, 0.06, -0.03, 0.08],
        ] as const
      ).map(([x, y, z, radius], index) =>
        ball(
          radius * size,
          index === 0 ? leaf : shade(leaf, 0.94 + index * 0.05),
          x * size,
          y * size,
          z * size,
          2,
        ),
      ),
    )

  // 民宅：小屋、屋頂、門、窗、門前的台階與屋頂的煙囪
  const house = ({ size = 1, roof = colors.coral }: HouseInput = {}): Group =>
    group(
      box(0.36 * size, 0.26 * size, 0.3 * size, colors.wall),
      gable(0.44 * size, 0.36 * size, 0.2 * size, roof, 0.26 * size),
      box(0.08 * size, 0.13 * size, 0.02 * size, colors.woodDark, -0.04 * size, 0, 0.155 * size),
      box(0.14 * size, 0.025 * size, 0.06 * size, colors.trim, -0.04 * size, 0, 0.17 * size),
      windows(1, 1, 0.07 * size, 0.07 * size, 0.155 * size, 0.12 * size, 0, 0).map((pane) =>
        pane.translateX(0.1 * size),
      ),
      box(
        0.05 * size,
        0.12 * size,
        0.05 * size,
        shade(colors.trim, 0.92),
        0.1 * size,
        0.33 * size,
        -0.06 * size,
      ),
    )

  // 雲：球疊成的一朵，雨雲是灰的，底下垂著雨絲
  const cloud = ({ size = 1, rain = false, color }: CloudInput = {}): Group => {
    // 指定了顏色時照用，其餘雨雲是深灰、晴雲是牆色
    const fallback = rain ? shade(colors.rock, 0.82) : colors.wall
    const hex = color ?? fallback
    const puffs = (
      [
        [0, 0, 0, 0.32],
        [0.3, -0.05, 0.05, 0.24],
        [-0.3, -0.06, 0.02, 0.22],
        [0.1, 0.12, -0.05, 0.22],
      ] as const
    ).map(([x, y, z, radius]) => {
      const puff = new Mesh(shape('IcosahedronGeometry', radius * size, 2), clay(hex))
      puff.position.set(x * size, y * size, z * size)
      puff.scale.y = 0.8
      return puff
    })
    const drops: Mesh[] = []

    // 雨雲底下垂著雨絲，相鄰的雨絲高低與前後錯開
    if (rain) {
      for (const [index, x] of [-0.25, -0.12, 0.02, 0.15, 0.28].entries()) {
        const odd = index % 2 === 1
        drops.push(
          cylinder(
            0.014 * size,
            0.014 * size,
            0.16 * size,
            colors.glass,
            x * size,
            (odd ? -0.5 : -0.4) * size,
            (odd ? 0.05 : -0.04) * size,
            6,
          ),
        )
      }
    }
    return group(puffs, drops)
  }

  // 交出每一種造景的建模函式
  return { bush, cloud, conifer, house, palm, tree }
}
