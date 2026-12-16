/** 水面的材質與到陸地的距離場：水面的沙灘、濕沙、淺的陸棚、深水與泡沫都由離最近的陸地多遠決定，距離存在一張貼圖裡，陸地的範圍換了才重算，沉在水下的格子另有一張每格一個像素的貼圖，格子的顏色透出水面，格子之間留一圈水線；貼在水上的紋路一律用世界座標，旋轉與平移相機時紋路留在原地，線寬的下限與細紋的淡出看像素大小，漸層在近似 sRGB 的空間混色，疊上去的泡沫與水沙交界是遮住的比例，在線性空間混色 */

import {
  Color,
  DataTexture,
  LinearFilter,
  RedFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
} from 'three'

import type { FieldBox, LandTile, SceneCell, SeabedMap, WaterMaterial } from '@/types/scene'

import { LAYOUT, SCENE } from '@/scene/settings'

import { bytesOf } from './colors'
import { GLSL, gridOf, INNER } from './hex'

/** 距離場存到多遠，單位是世界單位，更遠的海一律當成深水 */
const REACH = LAYOUT.radius * SCENE.water.reach

/** 距離貼圖長邊的像素上限：一個像素最細是 FIELD_FINE 分之一個格子半徑，地圖大到超過上限時像素隨著變粗 */
const FIELD_MOST = 768

/** 距離貼圖最細時，一個格子半徑分成幾個像素，再粗泡沫會沿著六角的邊抖動 */
const FIELD_FINE = 4

/** 距離轉換裡代表還沒有距離的值，比任何實際的距離平方都大，又不會讓加減溢位 */
const FAR = 1e20

/** 水面的頂點著色器，交出世界座標 */
const WATER_VERTEX = `
  varying vec3 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    at = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`

/**
 * 水面的片段著色器：動態的速度都限制在每秒約 1.5 個世界單位以內，推到最近時每一個影格的位移才不超過一個像素。
 * - uniform：見 WaterUniforms；deep、sea、shallow、glint、foam、sand、wet 是深水、海、陸棚、亮紋、泡沫、乾沙與濕沙
 * - bedOf 讀一格沉在水下的顏色，貼圖範圍以外是 0；hash12 是以乘法與小數部分算的雜湊，座標很大時仍然均勻，算法取自 Dave Hoskins 的 hash12；hash22 是同一個雜湊交出的一對數，當作點在格子裡的位移；vnoise 是 0 到 1 的值雜訊
 * - fbm：幾個八度疊起來，每一層轉一個角度，旋轉相機時看不出沿座標軸的排列，最後除以振幅的合計，值域回到 0 到 1
 * - voronoi：到最近與第二近的點的距離，點在自己的格子裡慢慢繞；比最近的近時原本最近的退成第二近，介於最近與第二近之間時換掉第二近
 * - mixP：漸層在近似 sRGB 的空間混色，線性空間裡淺色會一路勝過深色，漸層看起來像發光；band 是以 c 為中心、半寬 w 的帶子，邊緣以 aa 反鋸齒
 * - px 是一個像素是幾個世界單位；d 是到海岸線的距離，單位是世界單位，陸地裡是 0
 * - sunk：還沒有成為陸地的格子沉在水下，它們的範圍裡是 1，往外半格之內降到 0
 * - open：距離場的斜率在兩岸之間的中線上低於 1，浪線在那裡淡掉，兩邊的浪才不會撞成尖角
 * - cyc、run：每一段海岸自己的節奏，一個來回 8 秒，上沖快、退得慢，相位沿岸慢慢變，整圈才不會一起脈動
 * - 沙灘寬 0.6 格，靠陸地是乾沙，往水邊變濕，陸地腳下一條很細的暗線當接觸陰影；edge 是此刻水與沙的交界
 * - 水深：陸棚寬 1.1 到 1.6 格，上面是淺的，邊緣起伏，用一格半的寬度慢慢漸變到海，近海與外海之間才沒有一條硬邊；到 reach 之前斜率已經歸零，reach 那一圈接得平順；沉在水下的格子上面維持陸棚的深度
 * - 外海的明暗：十格大的一層慢慢漂，三格大的一層往另一個方向漂，整片海才有深淺；深淺分前後漸層，前半由陸棚到海，後半由海到深水
 * - 沉在水下的格子的顏色透出水面，離邊 seabedLine 格子半徑以內是水線，邊緣以一個半像素柔化
 * - 陸棚上的亮紋，網格在畫面上小於約 5 到 12 像素時淡掉，避免閃爍，分支裡不取導數
 * - 水邊一層很薄的水，透出底下的沙，交界以內是沙，以外是水
 * - 泡沫：第一圈貼著水邊，隨著上沖與退下，偶爾斷開；第二圈是由外面往岸邊推進的一條細浪，途中浮現、靠岸前消失，斷成一段一段
 * - 夜裡的星點倒影：每 1.7 格一個位置，其中一成有星，各自以大約 7 秒的週期慢慢明滅，星點小於 3 像素時淡掉；月光是斜過地圖中心的一條柔光，裡面有慢慢漂的明暗
 * - 清晨的薄霧，離地圖中心愈遠愈白
 * - 遞色在轉成輸出的色彩空間之後才加上，暗色的漸層才不會出現色帶；它不隨時間變，動畫的每一格才不會閃
 */
const WATER_FRAGMENT = `
  uniform float time;
  uniform sampler2D field;
  uniform float mist;
  uniform float stars;
  uniform sampler2D shoal;
  uniform vec4 fieldBox;
  uniform float reach;
  uniform float radius;
  uniform vec3 mapDisc;
  uniform vec3 deep;
  uniform vec3 sea;
  uniform vec3 shallow;
  uniform vec3 glint;
  uniform vec3 foam;
  uniform vec3 sand;
  uniform vec3 wet;
  uniform float foamAlpha;
  uniform float glintAmount;
  uniform sampler2D seabed;
  uniform vec2 seabedOrigin;
  uniform float seabedTint;
  uniform float seabedLine;
  varying vec3 at;

  ${GLSL}
  vec4 bedOf(ivec2 h) {
    ivec2 i = h - ivec2(seabedOrigin);
    return any(lessThan(i, ivec2(0))) || any(greaterThanEqual(i, textureSize(seabed, 0))) ? vec4(0.0) : texelFetch(seabed, i, 0);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
               mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  const int OCTAVES = 3;
  float fbm(vec2 p) {
    const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    float sum = 0.0;
    float amp = 0.5;
    for (int k = 0; k < OCTAVES; k++) {
      sum += amp * vnoise(p);
      p = turn * p * 2.03 + 17.1;
      amp *= 0.5;
    }
    return sum / (1.0 - pow(0.5, float(OCTAVES)));
  }

  vec2 voronoi(vec2 p, float t) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = 0.5 + 0.35 * sin(t + 6.2831 * hash22(i + g));
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < f1) {
          f2 = f1;
          f1 = d;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    return sqrt(vec2(f1, f2));
  }

  vec3 mixP(vec3 a, vec3 b, float t) {
    vec3 ga = pow(a, vec3(1.0 / 2.2));
    vec3 gb = pow(b, vec3(1.0 / 2.2));
    return pow(mix(ga, gb, clamp(t, 0.0, 1.0)), vec3(2.2));
  }

  float band(float x, float c, float w, float aa) {
    return 1.0 - smoothstep(w - aa, w + aa, abs(x - c));
  }

  void main() {
    vec2 p = at.xz;
    float px = max(length(dFdx(p)), length(dFdy(p)));

    vec2 uv = (p - fieldBox.xy) / fieldBox.zw;
    float d = texture2D(field, uv).r * reach;
    float aa = max(fwidth(d), 0.001);

    float sunk = 1.0 - smoothstep(0.0, 0.5 * radius, texture2D(shoal, uv).r * reach);

    vec2 tx = 1.0 / vec2(textureSize(field, 0));
    float gx = (texture2D(field, uv + vec2(tx.x, 0.0)).r - texture2D(field, uv - vec2(tx.x, 0.0)).r) / (2.0 * tx.x * fieldBox.z);
    float gz = (texture2D(field, uv + vec2(0.0, tx.y)).r - texture2D(field, uv - vec2(0.0, tx.y)).r) / (2.0 * tx.y * fieldBox.w);
    float open = smoothstep(0.5, 0.85, length(vec2(gx, gz)) * reach);

    float cyc = fract(time / 8.0 + vnoise(p / (6.0 * radius)));
    float run = smoothstep(0.0, 0.3, cyc) * (1.0 - smoothstep(0.3, 1.0, cyc));

    float S = 0.6 * radius;
    float edge = S - 0.28 * radius * run;
    vec3 beach = mixP(sand, wet, smoothstep(0.25 * radius, S, d));
    beach = mixP(wet * 0.55, beach, smoothstep(0.0, 0.12 * radius + px, d));

    float rim = S + radius * (1.1 + 0.5 * vnoise(p / (2.5 * radius)));
    float shelf = smoothstep(rim - 0.5 * radius, rim + 1.0 * radius, d) * (1.0 - sunk);
    float t = clamp((d - S) / (6.0 * radius), 0.0, 1.0);
    float depth = max(0.5 * shelf, 1.0 - (1.0 - t) * (1.0 - t));
    depth = mix(depth, 0.5 * shelf, sunk);
    depth += (fbm(p / (10.0 * radius) + vec2(0.008, 0.005) * time) - 0.5) * 0.3 * shelf;
    depth += (fbm(p / (3.0 * radius) - vec2(0.012, 0.004) * time) - 0.5) * 0.1 * shelf;
    depth = max(clamp(depth, 0.0, 1.0), smoothstep(1.0, 1.8, length(p - mapDisc.xy) / mapDisc.z));
    vec3 water = depth < 0.5 ? mixP(shallow, sea, depth * 2.0) : mixP(sea, deep, depth * 2.0 - 1.0);

    ivec2 bedCell = hexAt(p);
    vec4 bed = bedOf(bedCell);
    vec2 local = p - centreOf(bedCell);
    float rim0 = INNER * radius - max(max(abs(local.x), abs(dot(local, vec2(0.5, INNER)))), abs(dot(local, vec2(-0.5, INNER))));
    water = mixP(water, toLinear(bed.rgb), seabedTint * bed.a * smoothstep(seabedLine * radius, seabedLine * radius + 1.5 * px, rim0));

    float aq = px / (1.3 * radius);
    float caustic = (1.0 - shelf) * smoothstep(5.0, 12.0, 1.0 / aq) * glintAmount;
    if (caustic > 0.001) {
      vec2 q = p / (1.3 * radius);
      q += 0.4 * vec2(vnoise(q * 0.5 + 0.03 * time), vnoise(q * 0.5 + 7.3 - 0.03 * time));
      vec2 v = voronoi(q, 0.3 * time);
      float web = 1.0 - smoothstep(0.0, 0.05 + 1.5 * aq, v.y - v.x);
      water = mixP(water, glint, web * caustic);
    }

    water = mixP(mixP(beach, shallow, 0.5), water, smoothstep(edge, edge + 0.4 * radius, d));
    vec3 color = mix(beach, water, smoothstep(edge - aa, edge + aa, d));

    float w1 = max(0.12 * radius, 0.8 * px);
    float foam1 = band(d, edge + w1, w1, aa)
      * smoothstep(0.15, 0.45, vnoise(p / (0.5 * radius) + vec2(0.0, 0.08 * time)))
      * mix(0.6, 1.0, run);
    float w2 = max(0.07 * radius, 0.6 * px);
    float foam2 = band(d, S + radius * mix(1.4, 0.3, cyc), w2, aa)
      * smoothstep(0.35, 0.65, vnoise(p / (0.7 * radius) - vec2(0.06 * time, 0.0)))
      * smoothstep(0.0, 0.25, cyc) * (1.0 - smoothstep(0.7, 0.95, cyc))
      * open * 0.45;
    color = mix(color, foam, clamp(foam1 + foam2, 0.0, 1.0) * foamAlpha);

    vec2 sg = p / (1.7 * radius);
    vec2 sc = floor(sg);
    float spark = step(0.9, hash12(sc)) * (1.0 - smoothstep(0.0, 0.1 + px / (1.7 * radius), length(fract(sg) - 0.5 - 0.5 * (hash22(sc) - 0.5))));
    spark *= (0.55 + 0.45 * sin(time * 0.9 + 6.2831 * hash12(sc + 7.0))) * smoothstep(3.0, 8.0, 0.3 * radius / px);
    float moon = exp(-pow(dot(p - mapDisc.xy, vec2(0.6, 0.8)) / (0.35 * mapDisc.z), 2.0)) * (0.4 + 0.6 * fbm(p / (4.0 * radius) + vec2(0.0, 0.02) * time));
    color = mix(color, foam, stars * smoothstep(0.0, radius, d) * clamp(spark * 0.7 + moon * 0.08, 0.0, 1.0));

    color = mix(color, foam, mist * (0.1 + 0.5 * smoothstep(0.4, 1.5, length(p - mapDisc.xy) / mapDisc.z)));

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
  }`

/**
 * 一維的距離轉換，算法取自 Felzenszwalb 與 Huttenlocher：格網的一列或一欄就地換成到最近的 0 的距離平方。
 * @param grid 格網，值是距離平方
 * @param offset 這一列或一欄在格網裡的起點
 * @param stride 相鄰的元素在格網裡差幾格
 * @param length 這一列或一欄有幾個元素
 * @param f 暫存這一列或一欄原本的值
 * @param v 暫存下包絡的每一條拋物線的頂點位置
 * @param z 暫存相鄰的拋物線的交點，長度多一個
 */
function edt1d(
  grid: Float64Array,
  offset: number,
  stride: number,
  length: number,
  f: Float64Array,
  v: Int32Array,
  z: Float64Array,
): void {
  // 讀一格的值；每一個索引都在範圍裡
  const read = (array: Float64Array | Int32Array, index: number): number => array[index] ?? 0
  v[0] = 0
  z[0] = -FAR
  z[1] = FAR
  f[0] = read(grid, offset)

  // 由左到右加入每一條拋物線，維持下包絡：加入的拋物線和包絡最右邊那一條比交點，交點落在那一條的起點之前時它被遮住，移除再和前一條比；交點在那一條的起點之後，或包絡已經清空，加入的拋物線接在它的下一個位置，其餘取代它
  for (let q = 1, k = 0; q < length; q += 1) {
    f[q] = read(grid, offset + q * stride)
    let s = 0
    for (;;) {
      const r = read(v, k)
      s = (read(f, q) - read(f, r) + q * q - r * r) / (q - r) / 2
      if (s > read(z, k) || k === 0) break
      k -= 1
    }
    k += s > read(z, k) ? 1 : 0
    v[k] = q
    z[k] = s
    z[k + 1] = FAR
  }

  // 由左到右讀出每一個位置上最低的那一條拋物線，先走到包住這個位置的那一條
  for (let q = 0, k = 0; q < length; q += 1) {
    while (read(z, k + 1) < q) k += 1
    const at = read(v, k)
    grid[offset + q * stride] = read(f, at) + (q - at) * (q - at)
  }
}

/**
 * 距離貼圖包住的範圍與解析度：包住全部的格子，四周多留距離場存得到的距離再加兩格。
 * @param cells 版面上全部的格子
 * @returns 左下角的世界 x、z，一個像素是幾個單位，與寬和高的像素數
 */
export function fieldBoxOf(cells: readonly LandTile[]): FieldBox {
  // 格子在平面上的範圍
  const margin = REACH + LAYOUT.radius * 2
  const [xs, zs] = [cells.map((cell) => cell.x), cells.map((cell) => cell.y)]
  const [x0, z0] = [Math.min(...xs) - margin, Math.min(...zs) - margin]
  const [across, along] = [Math.max(...xs) + margin - x0, Math.max(...zs) + margin - z0]
  const texel = Math.max(LAYOUT.radius / FIELD_FINE, Math.max(across, along) / FIELD_MOST)
  return { x0, z0, texel, wide: Math.ceil(across / texel), tall: Math.ceil(along / texel) }
}

/**
 * 到最近一格的距離場：每一格的六角形填進格網，再做縱橫的距離轉換。
 * @param cells 要量距離的格子，空的時整張都是最遠
 * @param box fieldBoxOf 交出的範圍
 * @returns 單通道的貼圖，0 到 255 對應 0 到距離場存得到的距離
 */
export function fieldOf(cells: readonly LandTile[], box: FieldBox): DataTexture {
  // 每一格看它四周的像素：像素的中心落在尖角朝 z 的六角形裡，左右的直邊與上下的斜邊都沒有超過，內切圓半徑是外接圓的 INNER 倍
  const { x0, z0, texel, wide, tall } = box
  const grid = new Float64Array(wide * tall).fill(FAR)
  const inner = LAYOUT.radius * INNER
  for (const cell of cells) {
    for (
      let j = Math.floor((cell.y - LAYOUT.radius - z0) / texel);
      j <= Math.ceil((cell.y + LAYOUT.radius - z0) / texel);
      j += 1
    ) {
      for (
        let i = Math.floor((cell.x - LAYOUT.radius - x0) / texel);
        i <= Math.ceil((cell.x + LAYOUT.radius - x0) / texel);
        i += 1
      ) {
        const [dx, dz] = [
          Math.abs(x0 + (i + 0.5) * texel - cell.x),
          Math.abs(z0 + (j + 0.5) * texel - cell.y),
        ]
        if (dx <= inner && dx / 2 + dz * INNER <= inner) grid[j * wide + i] = 0
      }
    }
  }

  // 先轉每一欄，再轉每一列，得到平面上的距離平方
  const most = Math.max(wide, tall)
  const [f, v, z] = [new Float64Array(most), new Int32Array(most), new Float64Array(most + 1)]
  for (let i = 0; i < wide; i += 1) edt1d(grid, i, wide, tall, f, v, z)
  for (let j = 0; j < tall; j += 1) edt1d(grid, j * wide, 1, wide, f, v, z)

  // 像素中心到像素中心的距離減半個像素，近似到海岸線的距離
  const data = new Uint8Array(wide * tall)
  for (let k = 0; k < data.length; k += 1) {
    data[k] = Math.round(
      Math.min(Math.max(Math.sqrt(grid[k] ?? FAR) * texel - texel / 2, 0) / REACH, 1) * 255,
    )
  }

  // 距離要在像素之間內插；寬度不一定是 4 的倍數，每一列以位元組對齊，貼圖才不會錯開成斜紋
  const texture = new DataTexture(data, wide, tall, RedFormat, UnsignedByteType)
  return Object.assign(texture, {
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    unpackAlignment: 1,
    needsUpdate: true,
  })
}

/**
 * 沉在水下的格子的顏色：每格一個像素，排法依 gridOf，包住每一格海的格子。
 * @param cells 版面上全部的格子，海的格子階是 -1
 * @returns 第 0 個像素那一格的 q 與 r，與貼圖，第四個位元組是 255 表示那一格沉在水下
 */
export function seabedOf(cells: readonly SceneCell[]): SeabedMap {
  // 沒有沉在水下的格子時，貼圖只有原點的一個空像素
  const sunk = cells.filter((cell) => cell.level < 0)
  const { origin, wide, tall, texel } = gridOf(sunk.length ? sunk : [{ q: 0, r: 0 }])
  const data = new Uint8Array(wide * tall * 4)

  // 每一格寫入顏色的位元組，第四個位元組標記有顏色
  sunk.forEach((cell) => {
    data.set([...bytesOf(cell.color), 255], texel(cell))
  })

  // 資料寫好，下一次畫時上傳貼圖
  const texture = new DataTexture(data, wide, tall)
  texture.needsUpdate = true
  return { origin, texture }
}

/**
 * 水面的材質：距離貼圖、範圍、地圖的中心與半徑、這個時刻的顏色與比例、時間由舞台寫入 uniform，水面的顏色先放空的，色票來了才填。
 * @returns 材質
 */
export function waterMaterial(): WaterMaterial {
  return Object.assign(
    new ShaderMaterial({ vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT }),
    {
      uniforms: {
        time: { value: 0 },
        field: { value: null },
        mist: { value: 0 },
        stars: { value: 0 },
        shoal: { value: null },
        fieldBox: { value: new Vector4(0, 0, 1, 1) },
        reach: { value: REACH },
        radius: { value: LAYOUT.radius },
        mapDisc: { value: new Vector3(0, 0, 1) },
        foamAlpha: { value: 0 },
        glintAmount: { value: 0 },
        seabed: { value: null },
        seabedOrigin: { value: new Vector2() },
        seabedTint: { value: SCENE.water.seabed.tint.faint },
        seabedLine: { value: SCENE.water.seabed.line },
        deep: { value: new Color() },
        sea: { value: new Color() },
        shallow: { value: new Color() },
        glint: { value: new Color() },
        foam: { value: new Color() },
        sand: { value: new Color() },
        wet: { value: new Color() },
      },
    },
  )
}
