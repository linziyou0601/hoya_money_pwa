/** 島的形狀：世界的排法裡的幾何，把格數長成島的格子、分區與台地；只處理格子的幾何，格子代表什麼由 build.ts 對照，座標由 render 的 hex.ts 換算 */

import type { GrowInput, HexCell, IslandCell } from '@/types/scene'

import { axialOf, cellKeyOf, centreOf, NEIGHBORS } from '@/scene/render/hex'
import { LAYOUT } from '@/scene/settings'

/** 二維的正弦雜湊的常用係數：只求打散，取小數部分得到 0 到 1 的偽亂數 */
const HASH = { q: 127.1, r: 311.7, scale: 43758.5453 } as const

/** 海岸起伏的幅度合計，海岸最多凸出幾成 */
const SWELL = LAYOUT.coast.waves.reduce((sum, wave) => sum + wave[1], 0)

/**
 * 一格的雜湊：同一格每次相同，海岸的凹凸與造景的挑選由它打散。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @returns 0 到 1
 */
export function hash(q: number, r: number): number {
  const noise = Math.sin(q * HASH.q + r * HASH.r) * HASH.scale
  return noise - Math.floor(noise)
}

/**
 * 一座島最遠的半徑：一格的面積是 3√3 / 2，n 格圍成的圓再放大到海岸最凸的地方。
 * @param n 格數
 * @returns 半徑，以格子半徑計
 */
export function radiusOf(n: number): number {
  return Math.sqrt((n * 3 * Math.sqrt(3)) / (2 * Math.PI)) * (1 + SWELL)
}

/**
 * 由一個中心長出 n 格：候選的格子照距離乘上海岸起伏再加一點雜湊排序，取前 n 個，略過已經用掉的格子。
 * @param input 格數、中心、種子與已經用掉的格子
 * @returns 長出的每一格，也記進已經用掉的格子
 */
export function grow(input: GrowInput): IslandCell[] {
  // 中心換成平面座標與最近的一格，候選的範圍是島最遠的半徑再多兩格
  const { centre, n, seed, used } = input
  const cx = centre[0] * LAYOUT.radius
  const cy = centre[1] * LAYOUT.radius
  const [q0, r0] = axialOf(cx, cy)
  const span = Math.ceil(radiusOf(n)) + 2
  const candidates: IslandCell[] = []

  // 中心附近的每一格都是候選：範圍是六角形，第三軸超出時與別的島用掉的格子不算
  for (let dq = -span; dq <= span; dq++) {
    for (let dr = -span; dr <= span; dr++) {
      const q = q0 + dq
      const r = r0 + dr
      if (Math.abs(dq + dr) > span || used.has(cellKeyOf(q, r))) continue
      const [x, y] = centreOf(q, r)
      const a = Math.atan2(y - cy, x - cx)
      const d = Math.hypot(x - cx, y - cy) / LAYOUT.radius
      const wobble =
        1 +
        LAYOUT.coast.waves.reduce(
          (sum, [count, amp, mul, phase]) => sum + amp * Math.sin(count * a + seed * mul + phase),
          0,
        )
      candidates.push({ a, q, r, score: d * wobble + hash(q, r) * LAYOUT.coast.jitter, x, y })
    }
  }

  // 分數低的先取，取滿 n 格，記成已經用掉
  const cells = candidates.sort((one, other) => one.score - other.score).slice(0, n)
  for (const cell of cells) used.set(cellKeyOf(cell.q, cell.r), cell)
  return cells
}

/**
 * 離海的步數：碰到開口的格子是 0，一圈一圈往內加一。
 * @param cells 一座島的格子
 * @param at 軸座標上的那一格，沒有時是沒有
 * @param open 一格或沒有時，那裡是開口的時候交出 true，開口是海
 * @returns 每一格的步數
 */
export function stepsOf<C extends HexCell>(
  cells: readonly C[],
  at: (q: number, r: number) => C | undefined,
  open: (cell: C | undefined) => boolean,
): Map<C, number> {
  const steps = new Map<C, number>()
  const mine = new Set(cells)

  // 第一圈：碰到開口的格子
  let front = cells.filter((cell) =>
    NEIGHBORS.some(([dq, dr]) => open(at(cell.q + dq, cell.r + dr))),
  )
  for (const cell of front) steps.set(cell, 0)

  // 一圈一圈往內：同一座島裡、還沒有步數的鄰格是下一圈
  for (let step = 1; front.length; step++) {
    const next: C[] = []
    for (const cell of front) {
      for (const [dq, dr] of NEIGHBORS) {
        const near = at(cell.q + dq, cell.r + dr)
        if (near && mine.has(near) && !steps.has(near)) {
          steps.set(near, step)
          next.push(near)
        }
      }
    }
    front = next
  }
  return steps
}

/**
 * 放射狀分區：照角度由島心切到海岸，每一區分到它的格數，剩下的歸第一區。
 * @param cells 一座島的格子，每一格有角度
 * @param counts 每一區的格數，依序
 * @returns 和 cells 同序，每一格屬於第幾區
 */
export function sectorsOf(cells: readonly IslandCell[], counts: readonly number[]): number[] {
  const byAngle = [...cells].sort((one, other) => one.a - other.a)
  const zone = new Map<IslandCell, number>()
  let at = 0

  // 照角度的順序，每一區取它的格數，格子用完就停
  counts.forEach((count, index) => {
    for (let taken = 0; taken < count && at < byAngle.length; taken += 1) {
      const cell = byAngle[at]
      if (cell) zone.set(cell, index)
      at += 1
    }
  })

  // 分完之後剩下的格子歸第一區
  for (const cell of byAngle.slice(at)) zone.set(cell, 0)
  return cells.map((cell) => zone.get(cell) ?? 0)
}

/**
 * 台地的階：離海愈遠愈高，每一格的階不超過它的上限，最外一圈是海岸，一律是第 0 階。
 * @param cells 一座島露出水面的格子
 * @param steps 每一格離海的步數
 * @param capOf 一格最高能到第幾階
 * @returns 和 cells 同序的階
 */
export function terracesOf<C>(
  cells: readonly C[],
  steps: ReadonlyMap<C, number>,
  capOf: (cell: C) => number,
): number[] {
  return cells.map((cell) =>
    Math.min(capOf(cell), Math.floor((steps.get(cell) ?? 0) * LAYOUT.step)),
  )
}
