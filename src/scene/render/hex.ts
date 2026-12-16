/** 六角格的幾何：3D 的繪製與世界的排法共用的六角格換算，程式與著色器用同一套；尖頂六角，外接圓半徑是 LAYOUT.radius，平面的 x、y 對到世界的 x、z */

import type { Path } from 'three'

import type { HexCell, HexGrid } from '@/types/scene'

import { LAYOUT } from '@/scene/settings'

import { SRGB } from './colors'

/** 內切圓半徑是外接圓的幾倍，√3 / 2，程式與 GLSL 取同一個值 */
export const INNER = Math.sqrt(3) / 2

/** 每一個鄰格在軸座標的位移，照邊的順序：第 k 條邊在第 k 個角與它的下一個角之間，對著第 k 個鄰格 */
export const NEIGHBORS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [1, 0],
]

/** 一格的每一個角在平面上的方向，外接圓半徑當作 1，由 30 度起每 60 度一個；第 k 個角與下一個角之間的邊對著 NEIGHBORS 的第 k 個鄰格 */
export const CORNERS: ReadonlyArray<readonly [number, number]> = [30, 90, 150, 210, 270, 330].map(
  (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)],
)

/** 著色器共用的一段 GLSL，用到它的著色器宣告一個叫 radius 的 uniform，值是格子的外接圓半徑：INNER 是內切圓半徑對外接圓的倍數；hexAt 是平面上的一點落在哪一格，立方座標四捨五入，差得最多的那一軸由另外兩軸推回，和 axialOf 相同；centreOf 是一格的中心；toLinear 是 sRGB 的位元組換成線性，係數取 colors.ts 的 SRGB */
export const GLSL = `
  const float INNER = ${INNER.toFixed(7)};

  ivec2 hexAt(vec2 p) {
    float r = p.y / (1.5 * radius);
    float q = p.x / (2.0 * INNER * radius) - r * 0.5;
    vec3 c = vec3(q, -q - r, r);
    vec3 k = floor(c + 0.5);
    vec3 d = abs(k - c);
    if (d.x > d.y && d.x > d.z) {
      k.x = -k.y - k.z;
    } else if (d.y > d.z) {
      k.y = -k.x - k.z;
    } else {
      k.z = -k.x - k.y;
    }
    return ivec2(k.xz);
  }

  vec2 centreOf(ivec2 h) {
    return vec2(2.0 * INNER * radius * (float(h.x) + float(h.y) * 0.5), 1.5 * radius * float(h.y));
  }

  vec3 toLinear(vec3 c) {
    return mix(c / ${SRGB.slope.toFixed(2)}, pow((c + ${SRGB.offset}) / ${(1 + SRGB.offset).toFixed(3)}, vec3(${SRGB.gamma.toFixed(1)})), step(${SRGB.knee}, c));
  }
  `

/**
 * 一格的鍵：以軸座標查格子的 Map 共用這個寫法。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @returns q,r
 */
export function cellKeyOf(q: number, r: number): string {
  return `${q},${r}`
}

/**
 * 一格的中心在平面上的位置。
 * @param q 軸座標的 q
 * @param r 軸座標的 r
 * @returns x 與 y
 */
export function centreOf(q: number, r: number): [number, number] {
  return [2 * INNER * LAYOUT.radius * (q + r / 2), 1.5 * LAYOUT.radius * r]
}

/**
 * 平面上的一點落在哪一格：立方座標四捨五入，差得最多的那一軸由另外兩軸推回，進位的規則和 GLSL 的 hexAt 相同。
 * @param x 平面的 x
 * @param y 平面的 y
 * @returns 那一格的 q 與 r
 */
export function axialOf(x: number, y: number): [number, number] {
  // 平面座標換成小數的立方座標，再各自四捨五入
  const r = y / (1.5 * LAYOUT.radius)
  const q = x / (2 * INNER * LAYOUT.radius) - r / 2
  let rq = Math.round(q)
  const rs = Math.round(-q - r)
  let rr = Math.round(r)
  const dq = Math.abs(rq - q)
  const ds = Math.abs(rs + q + r)
  const dr = Math.abs(rr - r)

  // q 差得最多時推回 q，r 差得不比 s 少時推回 r，s 差得最多時 q 與 r 照寫的用
  if (dq > ds && dq > dr) rq = -rs - rr
  else if (dr >= ds) rr = -rq - rs
  return [rq, rr]
}

/**
 * 每格一個像素的貼圖怎麼排：像素的位置是 q 減最小的 q、r 減最小的 r，包住這些格子的 q 與 r 各自的範圍。
 * @param cells 要包住的格子，至少一格
 * @returns 第 0 個像素那一格、貼圖的寬與高，與一格在資料裡的起點
 */
export function gridOf(cells: readonly HexCell[]): HexGrid {
  const qs = cells.map((cell) => cell.q)
  const rs = cells.map((cell) => cell.r)
  const origin: [number, number] = [Math.min(...qs), Math.min(...rs)]
  const wide = Math.max(...qs) - origin[0] + 1
  const tall = Math.max(...rs) - origin[1] + 1
  return {
    origin,
    tall,
    texel: (cell) => ((cell.r - origin[1]) * wide + cell.q - origin[0]) * 4,
    wide,
  }
}

/**
 * 一圈角畫成路徑，每一個角修圓：直線走到切點，再以這個角為控制點彎到下一個切點；y 寫成 -y，幾何轉成水平之後才落在世界的 z = y。
 * @param path 要畫上去的路徑
 * @param loop 依序的每一個角
 * @param cut 每一個角沿兩邊各切掉邊長的幾成
 * @returns 同一條路徑
 */
export function roundedPath<P extends Path>(
  path: P,
  loop: ReadonlyArray<readonly [number, number]>,
  cut: number,
): P {
  // 由一個角往另一個角走 cut 成的位置，y 寫成 -y
  const toward = (
    from: readonly [number, number],
    to: readonly [number, number],
  ): [number, number] => [from[0] + (to[0] - from[0]) * cut, -(from[1] + (to[1] - from[1]) * cut)]

  // 第一個角是路徑的起點，其餘的角接著畫
  loop.forEach((corner, index) => {
    const before = loop.at(index - 1) ?? corner
    const after = loop[(index + 1) % loop.length] ?? corner
    const [sx, sy] = toward(corner, before)
    if (index === 0) path.moveTo(sx, sy)
    else path.lineTo(sx, sy)
    const [ex, ey] = toward(corner, after)
    path.quadraticCurveTo(corner[0], -corner[1], ex, ey)
  })
  return path
}
