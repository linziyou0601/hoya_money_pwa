/** 站點：水邊的救生站與它的配件、救生圈，小屋與高腳的顏色照風格；全部用呼叫端交進來的黏土工具建模，單位是格子的外接圓半徑為 1，底面中心在原點，正面朝 +z */

import type { Group } from 'three'

import type { ClayTools, LifeguardInput, StationKit } from '@/types/scene'

import { shade } from '@/scene/render/colors'

/**
 * 站點的建模函式。
 * @param tools render 的 clayOf 交出的黏土工具
 * @returns 每一種站點素材的建模函式
 */
export function stationOf(tools: ClayTools): StationKit {
  const { box, colors, cylinder, gable, group, put, ring, strut } = tools

  // 救生圈：紅白相間的環，雙數段是紅、單數段是白，每一段白色的中間綁一圈繩，繩轉到和環的走向垂直
  const lifebuoy = (radius = 0.08): Group => {
    const segments = 8
    const arc = (2 * Math.PI) / segments
    return group(
      Array.from({ length: segments }, (_, index) => {
        const segment = ring(
          radius,
          radius * 0.32,
          index % 2 === 1 ? colors.wall : colors.coral,
          arc,
        )
        segment.rotation.z = index * arc
        return segment
      }),
      Array.from({ length: segments / 2 }, (_, half) => 2 * half + 1).map((index) => {
        const angle = (index + 0.5) * arc
        const wrap = ring(radius * 0.36, radius * 0.05, colors.trim)
        wrap.rotation.x = Math.PI / 2
        const rope = group(wrap)
        rope.rotation.z = angle
        rope.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
        return rope
      }),
    )
  }

  // 救生站：吊板上每一格一個鉤子，吊著時吊一個救生圈，空著時板上畫一圈救生圈的輪廓、鉤子下吊一面紅牌；有空格時屋頂的旗是紅色，沒有時是白色
  const lifeguard = ({ slots, tones }: LifeguardInput): Group => {
    const tone = tones ?? {
      band: colors.coral,
      post: colors.wood,
      roof: colors.coral,
      wall: colors.wall,
    }
    const deckY = 0.56
    const open = slots.some((on) => !on)

    // 高腳：四根木柱，四面各一組交叉的斜撐
    const legs = [
      [-0.3, -0.2],
      [0.3, -0.2],
      [-0.3, 0.2],
      [0.3, 0.2],
    ].map(([x = 0, z = 0]) => box(0.06, deckY, 0.06, tone.post, x, 0, z))
    const braces = group(
      [0.2, -0.2].flatMap((z) => [
        strut([-0.3, 0.05, z], [0.3, deckY - 0.05, z], 0.025, colors.woodDark),
        strut([0.3, 0.05, z], [-0.3, deckY - 0.05, z], 0.025, colors.woodDark),
      ]),
      [-0.3, 0.3].flatMap((x) => [
        strut([x, 0.05, -0.2], [x, deckY - 0.05, 0.2], 0.025, colors.woodDark),
        strut([x, 0.05, 0.2], [x, deckY - 0.05, -0.2], 0.025, colors.woodDark),
      ]),
    )

    // 平台與欄杆：木頭的平台，正面與兩側一圈白色的欄杆架在平台上方
    const rail = (x: number, z: number, railWidth: number, railDepth: number) =>
      box(railWidth, 0.022, railDepth, colors.wall, x, deckY + 0.17, z)
    const deck = group(
      box(0.8, 0.05, 0.56, colors.woodDark, 0, deckY),
      rail(0, 0.27, 0.8, 0.022),
      rail(-0.39, 0, 0.022, 0.56),
      rail(0.39, 0, 0.022, 0.56),
      [
        [-0.39, 0.27],
        [0, 0.27],
        [0.39, 0.27],
        [-0.39, -0.27],
        [0.39, -0.27],
        [-0.39, 0],
        [0.39, 0],
      ].map(([x = 0, z = 0]) => cylinder(0.011, 0.011, 0.17, colors.wall, x, deckY + 0.05, z, 6)),
    )

    // 小屋：風格的牆、一圈帶、正面一排窗、側面的門、雙坡屋頂
    const hut = group(
      box(0.5, 0.32, 0.36, tone.wall, 0, deckY + 0.05, -0.06),
      box(0.52, 0.04, 0.38, tone.band, 0, deckY + 0.08, -0.06),
      box(0.38, 0.1, 0.02, colors.window, 0, deckY + 0.2, 0.12),
      box(0.02, 0.2, 0.1, colors.woodDark, 0.25, deckY + 0.05, -0.06),
      gable(0.62, 0.5, 0.2, tone.roof, deckY + 0.37).translateZ(-0.06),
    )

    // 屋頂的旗與梯子：梯子由地面斜靠到平台的右側，不遮住前面的吊板
    const pole = group(
      cylinder(0.009, 0.009, 0.3, colors.metal, 0.22, deckY + 0.37, -0.2, 6),
      box(0.12, 0.07, 0.01, open ? colors.coral : colors.wall, 0.29, deckY + 0.58, -0.2),
    )
    const ladder = group(
      [-0.06, 0.06].map((z) => strut([0.6, 0, z], [0.4, deckY + 0.02, z], 0.022, colors.wood)),
      [0.12, 0.24, 0.36, 0.48].map((y) =>
        box(0.02, 0.016, 0.14, colors.wood, 0.6 - (0.2 * y) / deckY, y, 0),
      ),
    )

    // 吊板：架在前面兩根柱子上的木板，每一格一個鉤子
    const pitch = 0.2
    const width = pitch * slots.length + 0.06
    const radius = 0.08
    const board = box(width, 0.25, 0.03, colors.wood, 0, 0.2, 0.235)
    const hooks = slots.map((on, index) => {
      const x = (index - (slots.length - 1) / 2) * pitch
      const hook = box(0.014, 0.05, 0.03, colors.metal, x, 0.4, 0.26)
      if (on) return group(hook, put(lifebuoy(radius), x, 0.32, 0.27))
      const outline = put(ring(radius, 0.007, shade(colors.wood, 0.62)), x, 0.32, 0.252)
      return group(
        hook,
        outline,
        box(0.1, 0.08, 0.014, colors.coral, x, 0.3, 0.262),
        box(0.06, 0.016, 0.016, colors.wall, x, 0.332, 0.264),
      )
    })
    return group(legs, braces, deck, hut, pole, ladder, board, hooks)
  }

  // 交出每一種站點素材的建模函式
  return { lifebuoy, lifeguard }
}
