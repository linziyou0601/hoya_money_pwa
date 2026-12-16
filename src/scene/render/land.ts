/** 陸地的幾何、材質與每格一個像素的貼圖：格子畫成一階一階的台地，每一階是連續的一片板，圓角與倒角做在板的輪廓上，格子的顏色、格線、界線與選取的外框由片段著色器依像素落在哪一格畫出來；平面的 x、y 對到世界的 x、z，高度是世界的 y，著色器的方向由 0 度起每 60 度一個，第 j 個方向對著 DIRECTIONS 的第 j 個鄰格 */

import type { BufferGeometry } from 'three'

import {
  Color,
  DataTexture,
  ExtrudeGeometry,
  Path,
  ShaderMaterial,
  Shape,
  Vector2,
  Vector3,
} from 'three'

import type { LandBoard, LandMaterial, LandTile, SceneCell } from '@/types/scene'

import { LAYOUT, SCENE } from '@/scene/settings'

import { bytesOf } from './colors'
import { CORNERS, GLSL, gridOf, NEIGHBORS, roundedPath } from './hex'

/** 併頂點的鍵時，平面座標每一軸留多大的範圍，單位是百分之一；x、z 的範圍與 TALL 相乘的鍵 (2·SPAN)² × TALL 不超過 Number.MAX_SAFE_INTEGER，鍵才精確 */
const SPAN = 400000

/** 併頂點的鍵時，高度留多大的範圍，單位是百分之一，是正負 5 千 */
const TALL = 10000

/** 屬性貼圖的綠色通道第 LAND_BIT_INDEX 位元表示這一格是陸地，低位元是每一個方向的粗界線，片段著色器以 has(m.g, LAND_BIT_INDEX) 讀它 */
const LAND_BIT_INDEX = 6

/** 屬性貼圖的綠色通道表示陸地的那一個位元的值 */
const LAND_BIT = 1 << LAND_BIT_INDEX

/** 著色器第 j 個方向對到的鄰格：由 0 度起每 60 度一個，對著 NEIGHBORS 的前一個，著色器的 STEP 與界線的位元都依它 */
const DIRECTIONS = NEIGHBORS.map((_, j) => NEIGHBORS[(j + 5) % NEIGHBORS.length] ?? [0, 0])

/** 陸地的頂點著色器，交出世界座標與法向量，片段著色器依世界座標換算格子 */
const LAND_VERTEX = `
  varying vec3 vPos;
  varying vec3 vNormal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

/**
 * 陸地的片段著色器：頂面的亮度固定是 1，畫面上的顏色等於資料色，偏離資料色的是靠邊的格線、界線、選取的光與接觸陰影；明暗的係數都在線性空間裡計算，崖面背光 0.6、迎光 0.95，線性的 0.6 約是 sRGB 的 80%，最暗時仍看得出是同一個顏色。
 * - uniform：見 LandUniforms；meta 的 r 是階，g 是粗界線、第 LAND_BIT_INDEX 位元表示陸地，b 是細界線，a 是選取的外框，低位元是每一個方向
 * - 常數：SIXTH 是 60 度的弧度，COOL 是暗面偏向的冷色，暗面往冷色偏；DIR 是每一個方向的單位向量，STEP 是每一個方向的鄰格
 * - cellOf 讀一格在貼圖上的像素，貼圖範圍以外是 0；has 看一個位元組的第 j 位元是 1；band 是離邊 from 到 to 之間的一條帶子，邊緣以一個像素柔化
 * - 一個像素是幾個單位的 px 在分支外面取導數；top 為 1 是頂面，0 是崖面，倒角在兩者之間
 * - 這個像素屬於哪一格：崖面與倒角沿法向量往內退 2.5 單位，才算上面那一格的；j0 是最近的邊，j1 是第二近的邊，三格交會的角要看這兩邊才不缺一塊
 * - 顏色的第四個位元組是 1 表示有顏色；face 是頂面的權重，陸地取頂面的比例，海的格子是 0；一格在畫面上小於 8 像素時格線淡掉，全景才不會出現摩爾紋
 * - 海岸修圓之後有幾個像素落在海的格子裡，改用最近那條邊對面的陸地，那裡不畫線
 * - 格線：貼著邊 0.5 單位暗一成，離邊 0.8 到 1.6 單位往白偏 12%，格子中央約七成的面積是原色
 * - 最近與第二近的邊各看一次：細界線暗 14%、寬 0.7 單位，比格線明顯，比粗界線安靜；粗界線每側 1 單位，縮小時至少四分之三像素，白色的芯外面是 0.6 單位、暗兩成的襯邊，淺色與深色的格子上都看得出來；選取的光貼邊 1 單位是實心的一圈，再往內到 6 單位漸淡，取其中比較亮的一邊；接觸陰影是鄰格每高一階，離邊 4 單位以內暗 8%，最多算兩階
 * - 光愈靠邊愈亮，慢慢明滅，最亮時邊上九成是光的顏色，格子中央保留資料色
 * - 崖面靠近崖底 3 單位內暗兩成，崖底是崖面對著的那一格的頂，對面是海時是水面
 * - 明暗：頂面固定是 1，崖面用包覆式漫射，明暗的交界比較軟，倒角與崖面的邊緣加 5% 的亮；選取範圍邊上的格子，崖面也帶一點光，看起來像由地上亮起來
 */
const LAND_FRAGMENT = `
  uniform sampler2D color;
  uniform sampler2D meta;
  uniform vec2 origin;
  uniform float radius;
  uniform float floor0;
  uniform float rise;
  uniform float sea;
  uniform vec3 sun;
  uniform vec3 eye;
  uniform vec3 tint;
  uniform vec3 borderInk;
  uniform vec3 focusInk;
  uniform float pulse;
  varying vec3 vPos;
  varying vec3 vNormal;

  ${GLSL}
  const float SIXTH = 1.0471976;
  const vec3 COOL = vec3(0.82, 0.88, 1.0);
  const vec2 DIR[6] = vec2[6](vec2(1.0, 0.0), vec2(0.5, INNER), vec2(-0.5, INNER), vec2(-1.0, 0.0), vec2(-0.5, -INNER), vec2(0.5, -INNER));
  const ivec2 STEP[6] = ivec2[6](${DIRECTIONS.map(([q, r]) => `ivec2(${q}, ${r})`).join(', ')});

  vec4 cellOf(sampler2D t, ivec2 h) {
    ivec2 i = h - ivec2(origin);
    return any(lessThan(i, ivec2(0))) || any(greaterThanEqual(i, textureSize(t, 0))) ? vec4(0.0) : texelFetch(t, i, 0);
  }

  bool has(float packed, int j) { return ((uint(packed * 255.0 + 0.5) >> uint(j)) & 1u) == 1u; }

  float band(float d, float from, float to, float px) { return smoothstep(from - px, from + px, d) - smoothstep(to - px, to + px, d); }

  void main() {
    vec3 n = normalize(vNormal);
    float px = max(fwidth(vPos.x), fwidth(vPos.z));
    float top = smoothstep(0.6, 0.95, n.y);

    ivec2 h = hexAt(vPos.xz - n.xz * 2.5);
    vec2 local = vPos.xz - centreOf(h);
    float f = atan(local.y, local.x) / SIXTH;
    float jf = floor(f + 0.5);
    int j0 = int(mod(jf, 6.0));
    int j1 = int(mod(jf + (f > jf ? 1.0 : -1.0), 6.0));
    float d0 = INNER * radius - dot(local, DIR[j0]);
    float d1 = INNER * radius - dot(local, DIR[j1]);

    vec4 paint = cellOf(color, h);
    vec4 m = cellOf(meta, h);
    bool land = has(m.g, ${LAND_BIT_INDEX});
    float face = land ? top : 0.0;
    float grid = face * smoothstep(8.0, 18.0, 2.0 * INNER * radius / px);
    if (!land && paint.a < 0.5) {
      h += STEP[j0];
      m = cellOf(meta, h);
      paint = cellOf(color, h);
    }

    vec3 c = toLinear(paint.rgb);

    c *= 1.0 - 0.10 * grid * band(d0, -1.0, 0.5, px);
    c = mix(c, vec3(1.0), 0.12 * grid * band(d0, 0.8, 1.6, px));

    float level = m.r * 255.0;
    float w = max(1.0, px * 0.75);
    float ao = 1.0;
    float glow = 0.0;
    for (int s = 0; s < 2; s++) {
      int j = s == 0 ? j0 : j1;
      float d = s == 0 ? d0 : d1;
      if (has(m.b, j)) {
        c *= 1.0 - 0.14 * grid * band(d, -1.0, 0.7, px);
      }
      if (has(m.g, j)) {
        c = mix(c, c * 0.78, face * band(d, w, w + 0.6, px));
        c = mix(c, borderInk, 0.9 * face * band(d, -1.0, w, px));
      }
      if (has(m.a, j)) {
        float ring = 1.6 * (1.0 - smoothstep(1.0 - px, 1.0 + px, d));
        float fadeIn = 1.0 - smoothstep(0.0, 6.0, d);
        glow = max(glow, max(fadeIn, ring));
      }
      float up = clamp(cellOf(meta, h + STEP[j]).r * 255.0 - level, 0.0, 2.0);
      ao = min(ao, 1.0 - 0.08 * up * (1.0 - smoothstep(0.0, 4.0, d)));
    }
    c *= mix(1.0, ao, face);
    c = mix(c, focusInk, face * min(glow * (0.7 + 0.25 * pulse), 1.0));

    int jw = int(mod(floor(atan(n.z, n.x) / SIXTH + 0.5), 6.0));
    vec4 o = cellOf(meta, h + STEP[jw]);
    float foot = has(o.g, ${LAND_BIT_INDEX}) ? floor0 + rise * o.r * 255.0 : sea;
    c *= mix(mix(0.8, 1.0, smoothstep(0.0, 3.0, vPos.y - foot)), 1.0, top);

    float wrap = clamp((dot(n, sun) + 0.5) / 1.5, 0.0, 1.0);
    float shade = mix(mix(0.6, 0.95, wrap), 1.0, top);
    vec3 lit = mix(c, c * COOL, (1.0 - shade) * 1.5) * shade;
    lit += (1.0 - top) * 0.05 * pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);
    lit = mix(lit, focusInk, (1.0 - top) * step(0.002, m.a) * (0.3 + 0.15 * pulse));
    gl_FragColor = vec4(lit * tint, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

/**
 * 一組格子的輪廓：每一個角由三格共用，輪廓上的每一個角因此恰好有一條邊由它出發，依起點串起來是封閉的圈。
 * @param tiles 格子
 * @param inside 收到 q 與 r，交出那一格在這一組裡時是 true
 * @returns 每一圈依序的角；外圈逆時針，面積是正的，洞順時針，面積是負的
 */
function loopsOf(
  tiles: readonly LandTile[],
  inside: (q: number, r: number) => boolean,
): Array<Array<[number, number]>> {
  // 一個角的鍵：座標取到百分之一單位，不同的格子算出的同一個角才對得上
  const cornerKeyOf = ([x, y]: readonly [number, number]): string =>
    `${Math.round(x * 100)},${Math.round(y * 100)}`
  const edges = new Map<string, [[number, number], [number, number]]>()

  // 每一格看每一個鄰格，第 k 條邊在第 k 個角與它的下一個角之間，對著第 k 個鄰格；對著外面的邊才留下，鄰格在這一組裡的邊在板的裡面，端點的方向是逆時針
  for (const tile of tiles) {
    NEIGHBORS.forEach(([dq, dr], k) => {
      if (inside(tile.q + dq, tile.r + dr)) return
      const [from, to] = [k, (k + 1) % CORNERS.length].map((n): [number, number] => {
        const [cx, cy] = CORNERS[n] ?? [0, 0]
        return [tile.x + cx * LAYOUT.radius, tile.y + cy * LAYOUT.radius]
      })
      if (from && to) edges.set(cornerKeyOf(from), [from, to])
    })
  }

  // 還有沒串過的邊時，由其中一條開始串一圈：沿著每一條邊的終點找下一條邊，回到起點時那一條邊已經取走，這一圈結束
  const loops: Array<Array<[number, number]>> = []
  while (edges.size) {
    const loop: Array<[number, number]> = []
    let edge = edges.entries().next().value
    while (edge) {
      const [key, [from, to]] = edge
      edges.delete(key)
      loop.push(from)
      const next = cornerKeyOf(to)
      const found = edges.get(next)
      edge = found ? [next, found] : undefined
    }
    loops.push(loop)
  }
  return loops
}

/**
 * 一圈的有向面積：每一個角與下一個角的外積加總之後取一半。
 * @param loop 依序的角
 * @returns 逆時針是正的，順時針是負的
 */
function areaOf(loop: ReadonlyArray<readonly [number, number]>): number {
  return (
    loop.reduce((sum, [x, y], i) => {
      const [nx, ny] = loop[(i + 1) % loop.length] ?? [x, y]
      return sum + x * ny - nx * y
    }, 0) / 2
  )
}

/**
 * 一個點在一圈裡面：由這個點往右的射線每穿過一條邊就翻一次裡外。
 * @param loop 依序的角
 * @param point 點的 x 與 y
 * @returns 在裡面時是 true
 */
function contains(
  loop: ReadonlyArray<readonly [number, number]>,
  point: readonly [number, number],
): boolean {
  const [px, py] = point
  return loop.reduce((inside, [x, y], i) => {
    // 這一條邊跨過點的高度，而且交點在點的右邊
    const [nx, ny] = loop[(i + 1) % loop.length] ?? [x, y]
    const crosses = y > py !== ny > py && px < x + ((py - y) * (nx - x)) / (ny - y)
    return crosses ? !inside : inside
  }, false)
}

/**
 * 崖面與倒角的法向量焊在一起：擠出的幾何每一個三角形各有自己的法向量，倒角與圓角會一段一段，同一個位置上朝正上與正下以外的法向量取平均，頂面維持正上，資料色才均勻。
 * @param geometry 擠出的幾何，法向量就地改寫
 * @returns 同一個幾何
 */
function soften<G extends BufferGeometry>(geometry: G): G {
  const [position, normal] = [
    geometry.getAttribute('position').array,
    geometry.getAttribute('normal').array,
  ]
  const sums = new Map<number, [number, number, number]>()

  // 一個頂點的鍵：位置取到百分之一單位，座標併成一個整數，幾十萬個頂點各查一次，數字的鍵比字串快得多；法向量的 y 超過 0.999 的是頂面與底面，沒有鍵，倒角最平的一段大約 0.98
  const vertexKeyOf = (i: number): number | undefined =>
    Math.abs(normal[i + 1] ?? 0) > 0.999
      ? undefined
      : (Math.round((position[i] ?? 0) * 100) + SPAN) * SPAN * 2 * TALL +
        (Math.round((position[i + 2] ?? 0) * 100) + SPAN) * TALL +
        Math.round((position[i + 1] ?? 0) * 100) +
        TALL / 2

  // 第一輪：同一個位置的法向量加總，頂面與底面的頂點不參與，這個位置第一次出現時由零開始加
  for (let i = 0; i < position.length; i += 3) {
    const key = vertexKeyOf(i)
    if (key === undefined) continue
    const sum = sums.get(key) ?? [0, 0, 0]
    sums.set(key, [
      sum[0] + (normal[i] ?? 0),
      sum[1] + (normal[i + 1] ?? 0),
      sum[2] + (normal[i + 2] ?? 0),
    ])
  }

  // 第二輪：加總的方向寫回每一個頂點，頂面與底面的頂點保持原樣；加總剛好互相抵銷時長度是 0，除以 1 保持原值
  for (let i = 0; i < position.length; i += 3) {
    const key = vertexKeyOf(i)
    const sum = key === undefined ? undefined : sums.get(key)
    if (!sum) continue
    const length = Math.hypot(...sum) || 1
    normal[i] = sum[0] / length
    normal[i + 1] = sum[1] / length
    normal[i + 2] = sum[2] / length
  }
  return geometry
}

/**
 * 一組格子擠成一片板，頂在 top，底在水面下：倒角往內縮，崖面因此剛好落在格邊上，倒角留在板自己的格子裡。
 * @param tiles 板包住的格子
 * @param inside 收到 q 與 r，交出那一格在板裡時是 true
 * @param edge 輪廓的角切掉幾成，與倒角的大小
 * @param edge.cut 每一個角沿兩邊各切掉邊長的幾成
 * @param edge.bevel 倒角的大小
 * @param top 頂面的高度
 * @returns 板的幾何
 */
function slabOf(
  tiles: readonly LandTile[],
  inside: (q: number, r: number) => boolean,
  edge: { cut: number; bevel: number },
  top: number,
): ExtrudeGeometry {
  // 面積是正的圈是外圈，各自成為一個形狀；面積是負的圈是洞，放進包住它的外圈
  const loops = loopsOf(tiles, inside)
  const outers = loops
    .filter((loop) => areaOf(loop) > 0)
    .map((loop) => ({ loop, shape: roundedPath(new Shape(), loop, edge.cut) }))
  for (const hole of loops.filter((loop) => areaOf(loop) < 0)) {
    const [first] = hole
    if (!first) continue
    outers
      .find((outer) => contains(outer.loop, first))
      ?.shape.holes.push(roundedPath(new Path(), hole, edge.cut))
  }

  // 擠出的方向是 z，轉成水平之後是高度；深度減去上下的倒角，整塊板才剛好由底到頂
  const geometry = new ExtrudeGeometry(
    outers.map((outer) => outer.shape),
    {
      depth: top - SCENE.land.bottom - edge.bevel * 2,
      bevelEnabled: true,
      bevelThickness: edge.bevel,
      bevelSize: edge.bevel,
      bevelOffset: -edge.bevel,
      bevelSegments: SCENE.land.segments,
      curveSegments: SCENE.land.segments,
    },
  )

  // 著色器依世界座標查格子，用不到貼圖座標，移除它每塊板少四分之一的記憶體
  geometry.deleteAttribute('uv')
  return soften(geometry.rotateX(-Math.PI / 2).translate(0, SCENE.land.bottom + edge.bevel, 0))
}

/**
 * 一階的頂面在世界裡的高度。
 * @param level 階，0 是最低的一階
 * @returns 高度
 */
export function heightOf(level: number): number {
  return SCENE.land.floor + SCENE.land.rise * level
}

/**
 * 陸地有幾階：最高的階加一。
 * @param tiles 陸地的格子
 * @returns 階數，一格陸地也沒有時是 0
 */
export function levelsOf(tiles: readonly LandTile[]): number {
  return tiles.reduce((high, tile) => Math.max(high, tile.level), -1) + 1
}

/**
 * 一階的板：第 n 階的板包住階不低於 n 的格子，底都在水面下，上層的板遮住下層；第 0 階的輪廓是海岸，用海岸的圓角與倒角，其餘各階的輪廓是台地的崖，用台地的。
 * @param tiles 陸地的格子
 * @param levelAt 收到 q 與 r，交出那一格的階，海的格子是 -1
 * @param level 要擠出的那一階
 * @returns 那一階的板
 */
export function slabAt(
  tiles: readonly LandTile[],
  levelAt: (q: number, r: number) => number,
  level: number,
): ExtrudeGeometry {
  return slabOf(
    tiles.filter((tile) => tile.level >= level),
    (q, r) => levelAt(q, r) >= level,
    level ? SCENE.land.cliff : SCENE.land.coast,
    heightOf(level),
  )
}

/**
 * 每格一個像素的貼圖，排法依 gridOf，沒有格子的像素是 0；DataTexture 的預設是每一個像素 RGBA 的位元組、最近點取樣、沒有 mipmap，正是逐格查表要的。
 * @param cells 版面上全部的格子
 * @returns 第 0 個像素那一格、顏色、階與界線，與一格在貼圖資料裡的起點
 */
export function boardOf(cells: readonly LandTile[]): LandBoard {
  const { origin, wide, tall, texel } = gridOf(cells)
  const make = (): DataTexture => new DataTexture(new Uint8Array(wide * tall * 4), wide, tall)
  return { origin, color: make(), meta: make(), texel }
}

/**
 * 重寫每一格的屬性：階、粗界線、細界線與選取的外框；每一組界線的第 j 位元是著色器第 j 個方向的鄰格，粗界線的位元組加上 LAND_BIT 表示陸地。
 * @param board boardOf 交出的貼圖
 * @param cells 全部的格子
 * @param cellAt 收到 q 與 r，交出那一格，沒有這一格時沒有
 * @param levelOf 收到一格，交出它的階，海的格子是 -1
 */
export function markBoard(
  board: LandBoard,
  cells: readonly SceneCell[],
  cellAt: (q: number, r: number) => SceneCell | undefined,
  levelOf: (cell: SceneCell) => number,
): void {
  // 陸地的格子寫入屬性，其餘留 0
  const data = board.meta.image.data?.fill(0)
  if (!data) return
  for (const cell of cells.filter((one) => levelOf(one) >= 0)) {
    // 每一個方向各看一次鄰格，鄰格是陸地才有界線可以畫：粗界線在不同的 region 之間，細界線在同一個 region 裡不同的 plot 之間，外框在選取的格子對著沒有選取的格子或海的那幾條邊
    let thick = LAND_BIT
    let thin = 0
    let ring = 0
    for (const [j, [dq, dr]] of DIRECTIONS.entries()) {
      const next = cellAt(cell.q + dq, cell.r + dr)
      const near = next && levelOf(next) >= 0 ? next : undefined
      thick |= near && near.region !== cell.region ? 1 << j : 0
      thin |= near && near.region === cell.region && near.plot !== cell.plot ? 1 << j : 0
      ring |= cell.picked && !near?.picked ? 1 << j : 0
    }
    data.set([levelOf(cell), thick, thin, ring], board.texel(cell))
  }

  // 屬性改完，下一次畫時重新上傳貼圖
  board.meta.needsUpdate = true
}

/**
 * 寫入每一格的顏色：陸地的格子寫資料色並把第四個位元組設為 255，海的格子整個像素是 0。
 * @param board boardOf 交出的貼圖
 * @param cells 全部的格子
 * @param levelOf 收到一格，交出它的階，海的格子是 -1
 */
export function paintBoard(
  board: LandBoard,
  cells: readonly SceneCell[],
  levelOf: (cell: SceneCell) => number,
): void {
  // 每一格寫入資料色，海的格子沒有顏色
  const data = board.color.image.data
  if (!data) return
  for (const cell of cells) {
    data.set(levelOf(cell) < 0 ? [0, 0, 0, 0] : [...bytesOf(cell.color), 255], board.texel(cell))
  }

  // 顏色改過，下一次畫時重新上傳貼圖
  board.color.needsUpdate = true
}

/**
 * 陸地的材質，各階的板共用一個，顏色與界線都由貼圖查；貼圖、原點、光與相機的方向、這個時刻的色調、界線與選取的光的顏色、光明滅到哪裡由舞台寫入 uniform。
 * @returns 材質
 */
export function landMaterial(): LandMaterial {
  return Object.assign(
    new ShaderMaterial({ vertexShader: LAND_VERTEX, fragmentShader: LAND_FRAGMENT }),
    {
      uniforms: {
        color: { value: null },
        meta: { value: null },
        origin: { value: new Vector2() },
        radius: { value: LAYOUT.radius },
        floor0: { value: SCENE.land.floor },
        rise: { value: SCENE.land.rise },
        sea: { value: SCENE.water.level },
        sun: { value: new Vector3(0, 1, 0) },
        eye: { value: new Vector3(0, 1, 0) },
        tint: { value: new Vector3(1, 1, 1) },
        borderInk: { value: new Color() },
        focusInk: { value: new Color() },
        pulse: { value: 1 },
      },
    },
  )
}
