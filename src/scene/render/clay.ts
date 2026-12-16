/** 黏土的材質與基本形：每一種素材共用的黏土材質、幾何快取與基本形，素材的形狀與材質都經過這裡；材質是帶一點光澤的黏土，粗糙度與金屬感取 CLAY.finish，位置以底面為準，長度以格子的外接圓半徑為 1，圓角與倒角一律是最短邊乘上 CLAY.round，大小不同的形狀邊緣一樣圓潤，顏色一律由呼叫端給，固定色來自色票的 CLAY */

import type { MeshBasicMaterialParameters, MeshStandardMaterialParameters } from 'three'

import {
  Box2,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ConeGeometry,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  RingGeometry,
  Shape,
  SphereGeometry,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

import type {
  ClayKid,
  ClayOutline,
  ClayTools,
  GeometryArgs,
  Rank,
  ScenePalette,
} from '@/types/scene'

import { CLAY } from '@/scene/settings'

import { blend } from './colors'

/** three 內建的幾何：類別名對到它的類別，黏土工具的 shape 以類別名與建構的參數建出 */
const SHAPES: { [K in keyof GeometryArgs]: new (...args: GeometryArgs[K]) => BufferGeometry } = {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
}

/** 規模的序號，依序是小、中、大 */
const RANKS: readonly Rank[] = [0, 1, 2]

/**
 * 釋放一個物件裡不由快取來的幾何與材質：白浪與繩子這一些一次性的形狀，標了 cached 的留給下一個物件。
 * @param object 要釋放的物件，連同它底下的每一個節點
 */
export function release(object: Object3D): void {
  object.traverse((node) => {
    // 一次性的幾何直接釋放
    if (
      'geometry' in node &&
      node.geometry instanceof BufferGeometry &&
      !node.geometry.userData.cached
    )
      node.geometry.dispose()

    // 一個網格可以有一個或多個材質，一次性的材質連同它的貼圖一起釋放
    for (const material of 'material' in node ? [node.material].flat() : []) {
      if (material instanceof Material && !material.userData.cached) {
        if ('map' in material && material.map instanceof Texture) material.map.dispose()
        material.dispose()
      }
    }
  })
}

/**
 * 快取的鍵：數字取到小數第五位，算法不同而相等的尺寸共用一個。
 * @param values 決定形狀的參數
 * @returns 以逗號串起的鍵
 */
export function cacheKeyOf(values: ReadonlyArray<number | string | boolean | undefined>): string {
  return values
    .map((value) => (typeof value === 'number' ? Number(value.toFixed(5)) : value))
    .join(',')
}

/**
 * 規模的序號：規模取整數，夾進 0 到 count - 1，NaN 時是 0。
 * @param tier 規模
 * @param count 有幾種規模
 * @returns 序號，依序是小、中、大
 */
export function rankOf(tier: number, count: number): Rank {
  return RANKS[Math.max(0, Math.min(count - 1, Math.floor(tier) || 0))] ?? 0
}

/**
 * 帶倒角的擠出：輪廓沿 z 由 -bevel 擠到 depth + bevel，兩端各一圈倒角，倒角收在輪廓之內。
 * @param contour 輪廓
 * @param depth 兩端倒角之間的直段長
 * @param bevel 倒角的大小
 * @param detail 倒角分幾段，曲線分幾段
 * @param detail.segments 倒角分幾段
 * @param detail.curve 曲線分幾段
 * @returns 擠出的幾何
 */
export function bevelled(
  contour: Shape,
  depth: number,
  bevel: number,
  { segments, curve }: { segments: number; curve: number },
): ExtrudeGeometry {
  return new ExtrudeGeometry(contour, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: segments,
    curveSegments: curve,
  })
}

/**
 * 建一組黏土工具。
 * @param palette 色票，paletteOf 讀出的
 * @returns 固定色、材質、幾何的快取、基本形、擺放與組合的工具，以及釋放這組快取的 dispose
 */
export function clayOf(palette: ScenePalette): ClayTools {
  // 固定色，以及這組工具的材質與幾何快取
  const colors = palette.CLAY
  const clays = new Map<string, MeshStandardMaterial>()
  const flats = new Map<string, MeshBasicMaterial>()
  const forms = new Map<string, BufferGeometry>()

  // 快取：同一個鍵共用一個，第一次用到這個鍵時建一個，標上 cached，釋放物件時略過
  const cached = <T extends { userData: Record<string, unknown> }>(
    store: Map<string, T>,
    key: string,
    make: () => T,
  ): T => {
    const found = store.get(key)
    if (found) return found
    const made = make()
    made.userData.cached = true
    store.set(key, made)
    return made
  }

  // 黏土材質：受光，粗糙度略低於 1，亮面帶一層柔和的光澤，同一種顏色與參數共用一個
  const clay = (hex: string, extra: MeshStandardMaterialParameters = {}): MeshStandardMaterial => {
    const parameters = { ...CLAY.finish, ...extra }
    return cached(
      clays,
      `MeshStandardMaterial${hex}${JSON.stringify(parameters)}`,
      () => new MeshStandardMaterial({ color: hex, ...parameters }),
    )
  }

  // 不受光的材質，發光的晶體與燈、螢幕上的光、臉上的筆畫與白浪用它
  const flat = (hex: string, extra: MeshBasicMaterialParameters = {}): MeshBasicMaterial =>
    cached(
      flats,
      `MeshBasicMaterial${hex}${JSON.stringify(extra)}`,
      () => new MeshBasicMaterial({ color: hex, ...extra }),
    )

  // 幾何快取：同一個鍵共用一個，素材自己算的曲面也經過這裡
  const geometry = (key: string, make: () => BufferGeometry): BufferGeometry =>
    cached(forms, key, make)

  // three 內建的幾何，以類別名與參數為鍵共用
  const shape = <K extends keyof GeometryArgs>(kind: K, ...args: GeometryArgs[K]): BufferGeometry =>
    geometry(`${kind}:${cacheKeyOf(args)}`, () => new SHAPES[kind](...args))

  // 一個網格：幾何與黏土色，擺在 x、y、z
  const mesh = (form: BufferGeometry, hex: string, x: number, y: number, z: number): Mesh => {
    const body = new Mesh(form, clay(hex))
    body.position.set(x, y, z)
    return body
  }

  // 圓角方塊：圓角是最短邊乘上 CLAY.round，位置以底面為準
  const box = (
    width: number,
    height: number,
    depth: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
  ): Mesh =>
    mesh(
      geometry(
        `b${cacheKeyOf([width, height, depth])}`,
        () =>
          new RoundedBoxGeometry(
            width,
            height,
            depth,
            CLAY.segments,
            CLAY.round * Math.min(width, height, depth),
          ),
      ),
      hex,
      x,
      y + height / 2,
      z,
    )

  // 細條：不修圓角的長方塊，窗櫺、壓條、線腳與齒飾這一些細到看不出圓角的東西用它，位置以底面為準
  const bar = (
    width: number,
    height: number,
    depth: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
  ): Mesh => mesh(shape('BoxGeometry', width, height, depth), hex, x, y + height / 2, z)

  // 擠出一個輪廓：倒角是擠出的厚與輪廓最窄處裡短的一邊乘上 CLAY.round，收在輪廓之內，沿 z 由 bevel 擠到 depth - bevel；least 是輪廓最窄的地方多寬
  const extruded = (
    contour: Shape,
    depth: number,
    least: number,
  ): { form: ExtrudeGeometry; bevel: number } => {
    const bevel = CLAY.round * Math.min(depth, least)
    const form = bevelled(contour, Math.max(0.001, depth - bevel * 2), bevel, {
      segments: CLAY.segments,
      curve: CLAY.curve,
    })
    return { form, bevel }
  }

  // 輪廓：點依序連成一個輪廓，已經是輪廓時照用
  const contourOf = (outline: ClayOutline): Shape =>
    outline instanceof Shape ? outline : new Shape(outline.map(([x, y]) => new Vector2(x, y)))

  // 輪廓往上擠出：俯看的輪廓擠出高 depth，輪廓的 x、y 對到世界的 x、-z，網格的位置在原點
  const extrude = (key: string, outline: ClayOutline, depth: number, hex: string): Mesh => {
    const form = geometry(`e${key}`, () => {
      // 俯看的輪廓以外接的方框量最窄的一邊
      const contour = contourOf(outline)
      const bounds = new Box2().setFromPoints(contour.getPoints())
      const { form: solid, bevel } = extruded(
        contour,
        depth,
        Math.min(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y),
      )

      // 擠出的方向轉成往上，底面落在 y = 0
      solid.rotateX(-Math.PI / 2)
      solid.translate(0, bevel, 0)
      solid.computeVertexNormals()
      return solid
    })
    return new Mesh(form, clay(hex))
  }

  // 側面的輪廓沿寬擠出：沿 z 擠出寬 depth，以 z = 0 為中心，帶子彎曲時外接的方框量不出它的厚，厚由呼叫端給，沒有 key 時是一次性的形狀
  const profile = (
    key: string | undefined,
    outline: ClayOutline,
    depth: number,
    thick: number,
    hex: string,
  ): Mesh => {
    // 擠出的範圍由 bevel 到 depth - bevel，移到以 z = 0 為中心
    const make = (): ExtrudeGeometry => {
      const { form, bevel } = extruded(contourOf(outline), depth, thick)
      form.translate(0, 0, -depth / 2 + bevel)
      form.computeVertexNormals()
      return form
    }
    return new Mesh(key ? geometry(`f${key}`, make) : make(), clay(hex))
  }

  // 圓角板：平放的薄板，俯看的角修圓，圓角是短邊乘上 CLAY.round，板薄時角才不會變尖，位置以底面為準
  const plate = (
    width: number,
    thick: number,
    depth: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
  ): Mesh => {
    const corner = CLAY.round * Math.min(width, depth)
    const contour = new Shape()

    // 圓角矩形：每一條邊接一段四分之一圓
    contour.moveTo(-width / 2 + corner, -depth / 2)
    contour.lineTo(width / 2 - corner, -depth / 2)
    contour.quadraticCurveTo(width / 2, -depth / 2, width / 2, -depth / 2 + corner)
    contour.lineTo(width / 2, depth / 2 - corner)
    contour.quadraticCurveTo(width / 2, depth / 2, width / 2 - corner, depth / 2)
    contour.lineTo(-width / 2 + corner, depth / 2)
    contour.quadraticCurveTo(-width / 2, depth / 2, -width / 2, depth / 2 - corner)
    contour.lineTo(-width / 2, -depth / 2 + corner)
    contour.quadraticCurveTo(-width / 2, -depth / 2, -width / 2 + corner, -depth / 2)
    const body = extrude(`p${cacheKeyOf([width, thick, depth])}`, contour, thick, hex)
    body.position.set(x, y, z)
    return body
  }

  // 圓柱，上半徑是 0 時是圓錐：上下的邊修圓，圓角是直徑與高裡最短的一邊乘上 CLAY.round；幾何以中心為準，網格的位置以底面為準，繞軸轉時以中心為支點
  const cylinder = (
    top: number,
    bottom: number,
    height: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
    sides: number = CLAY.cylinder,
  ): Mesh => {
    const form = geometry(`c${cacheKeyOf([top, bottom, height, sides])}`, () => {
      // 側面的輪廓由底的中心走到頂的中心，再繞軸轉一圈
      const edge = CLAY.round * Math.min(2 * Math.max(top, bottom), height)
      const [topEdge, bottomEdge] = [Math.min(edge, top), Math.min(edge, bottom)]
      const points = [new Vector2(0, -height / 2)]

      // 輪廓加上一段四分之一圓，起點與終點的角度單位是度
      const arc = (
        centreX: number,
        centreY: number,
        radius: number,
        from: number,
        to: number,
      ): void => {
        for (let index = 0; index <= CLAY.segments; index += 1) {
          const angle = MathUtils.degToRad(from + ((to - from) * index) / CLAY.segments)
          points.push(
            new Vector2(centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius),
          )
        }
      }

      // 底緣修一段圓角，半徑是 0 時是尖端，直接走到底的外緣
      if (bottomEdge > 0) arc(bottom - bottomEdge, -height / 2 + bottomEdge, bottomEdge, -90, 0)
      else points.push(new Vector2(bottom, -height / 2))

      // 頂緣修一段圓角，圓錐的尖端不修
      if (topEdge > 0) arc(top - topEdge, height / 2 - topEdge, topEdge, 0, 90)
      points.push(new Vector2(0, height / 2))
      return new LatheGeometry(points, sides)
    })
    return mesh(form, hex, x, y + height / 2, z)
  }

  // 球，位置是球心，detail 是二十面體細分幾次
  const ball = (
    radius: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
    detail: number = CLAY.sphere,
  ): Mesh => mesh(shape('IcosahedronGeometry', radius, detail), hex, x, y, z)

  // 圓環：在 xy 平面上，正面朝 +z，由 +x 起逆時針轉 sweep，位置在原點，沒有 skin 時是黏土材質
  const ring = (
    radius: number,
    thick: number,
    hex: string,
    sweep = Math.PI * 2,
    skin: Material = clay(hex),
  ): Mesh =>
    new Mesh(shape('TorusGeometry', radius, thick, CLAY.ring[0], CLAY.ring[1], sweep), skin)

  // 雙坡屋頂：三角柱，屋脊沿著深的方向，倒角是最短邊乘上 CLAY.round，收在外形之內；位置以底面為準，中心在原點
  const gable = (width: number, depth: number, height: number, hex: string, y = 0): Mesh => {
    const form = geometry(`g${cacheKeyOf([width, depth, height])}`, () => {
      // 山牆的三角形，沿 z 擠出屋脊的長
      const contour = new Shape()
      contour.moveTo(-width / 2, 0)
      contour.lineTo(width / 2, 0)
      contour.lineTo(0, height)
      contour.closePath()
      const { form: solid, bevel } = extruded(contour, depth, Math.min(width, height))

      // 擠出的範圍移到以 z = 0 為中心
      solid.translate(0, 0, -depth / 2 + bevel)
      solid.computeVertexNormals()
      return solid
    })
    return mesh(form, hex, 0, y, 0)
  }

  // 曲面板：寬 × 深的矩形依 heightAt 起伏的厚板，有頂面、往下 thick 的底面與四邊的側帶，位置以矩形的中心為準，同一個 key 要對到同一個起伏
  const sheet = (
    key: string,
    width: number,
    depth: number,
    thick: number,
    heightAt: (x: number, z: number) => number,
    hex: string,
    grid: readonly [number, number] = CLAY.sheet,
  ): Mesh => {
    const form = geometry(`h${key}`, () => {
      // 格網上一個點的平面位置，column 是 0 到 columns 的第幾欄，row 是 0 到 rows 的第幾列
      const [columns, rows] = grid
      const position: number[] = []
      const index: number[] = []
      const at = (column: number, row: number): [number, number] => [
        -width / 2 + (width * column) / columns,
        -depth / 2 + (depth * row) / rows,
      ]

      // 頂面與底面各一張格網，底面往下 thick
      for (const [side, drop] of [0, -thick].entries()) {
        // 每一個格點照起伏寫入位置
        const base = position.length / 3
        for (let row = 0; row <= rows; row += 1) {
          for (let column = 0; column <= columns; column += 1) {
            const [x, z] = at(column, row)
            position.push(x, heightAt(x, z) + drop, z)
          }
        }

        // 每一格沿對角線切成三角形，頂面的三角形法向朝上，底面的頂點順序反過來，法向朝下
        for (let row = 0; row < rows; row += 1) {
          for (let column = 0; column < columns; column += 1) {
            const origin = base + row * (columns + 1) + column
            const rowNext = base + (row + 1) * (columns + 1) + column
            const diagonal = rowNext + 1
            const columnNext = origin + 1
            if (side === 0) index.push(origin, rowNext, diagonal, origin, diagonal, columnNext)
            else index.push(origin, diagonal, rowNext, origin, columnNext, diagonal)
          }
        }
      }

      // 側帶：沿著外緣走一圈，每一段接起頂面與底面的點
      const rim: Array<[number, number]> = [
        ...Array.from({ length: columns }, (_, column): [number, number] => [column, 0]),
        ...Array.from({ length: rows }, (_, row): [number, number] => [columns, row]),
        ...Array.from({ length: columns }, (_, column): [number, number] => [
          columns - column,
          rows,
        ]),
        ...Array.from({ length: rows }, (_, row): [number, number] => [0, rows - row]),
      ]
      rim.forEach((point, edgeIndex) => {
        // 這一段的兩端，各寫入頂面與往下 thick 的一點
        const base = position.length / 3
        for (const [column, row] of [point, rim[(edgeIndex + 1) % rim.length] ?? point]) {
          const [x, z] = at(column, row)
          const y = heightAt(x, z)
          position.push(x, y, z, x, y - thick, z)
        }
        index.push(base, base + 2, base + 3, base, base + 3, base + 1)
      })

      // 頂面、底面與側帶的點與三角形組成一個幾何，法向依三角形重算
      const surface = new BufferGeometry()
      surface.setAttribute('position', new Float32BufferAttribute(position, 3))
      surface.setIndex(index)
      surface.computeVertexNormals()
      return surface
    })
    return new Mesh(form, clay(hex))
  }

  // 管子：沿著依序的點畫一條兩端開口的圓管，點連成平滑的曲線，每一個點分 CLAY.tube 段，沒有 key 時是一次性的形狀
  const tube = (
    key: string | undefined,
    points: ReadonlyArray<readonly [number, number, number]>,
    radius: number,
    hex: string,
    sides: number = CLAY.tubeSides,
  ): Mesh => {
    const make = (): TubeGeometry =>
      new TubeGeometry(
        new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))),
        points.length * CLAY.tube,
        radius,
        sides,
        false,
      )
    return new Mesh(key ? geometry(`t${key}`, make) : make(), clay(hex))
  }

  // 一根斜桿：由 from 到 to 的細方桿，以兩端中點為原點、轉到兩端的方向
  const strut = (
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    width: number,
    hex: string,
  ): Group => {
    // 方桿往下移半個長，組的原點落在桿的中點
    const [start, end] = [new Vector3(...from), new Vector3(...to)]
    const length = start.distanceTo(end)
    const one = new Group()
    one.add(box(width, length, width, hex, 0, -length / 2, 0))

    // 放到兩端的中點，再把 +y 轉到兩端的方向
    one.position.copy(start).add(end).multiplyScalar(0.5)
    one.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize())
    return one
  }

  // 一排窗的位置：左右以整排的中心置中，由下往上排，這裡的 windows 與建築的窗共用這個排法
  const paneSpots = (
    columns: number,
    rows: number,
    gapX: number,
    gapY: number,
  ): Array<[number, number]> =>
    Array.from({ length: columns * rows }, (_, index): [number, number] => [
      ((index % columns) - (columns - 1) / 2) * gapX,
      Math.floor(index / columns) * gapY,
    ])

  // 一排窗：貼在 +z 面上的深色小方塊，左右以中心對齊，厚是 CLAY.pane
  const windows = (
    columns: number,
    rows: number,
    width: number,
    height: number,
    z: number,
    bottom: number,
    gapX: number,
    gapY: number,
    hex: string = colors.window,
  ): Mesh[] =>
    paneSpots(columns, rows, gapX, gapY).map(([across, up]) =>
      box(width, height, CLAY.pane, hex, across, bottom + up, z),
    )

  // 側面的一排窗：和 windows 相同，貼在 +x 面上，轉到朝 +x，沿 x 的排列改成沿 z
  const sideWindows = (
    columns: number,
    rows: number,
    width: number,
    height: number,
    x: number,
    bottom: number,
    gapZ: number,
    gapY: number,
    hex: string = colors.window,
  ): Mesh[] =>
    windows(columns, rows, width, height, 0, bottom, gapZ, gapY, hex).map((pane) => {
      pane.rotation.y = Math.PI / 2
      pane.position.set(x, pane.position.y, pane.position.x)
      return pane
    })

  // 擺到 x、y、z
  const put = <T extends Object3D>(object: T, x = 0, y = 0, z = 0): T => {
    object.position.set(x, y, z)
    return object
  }

  // 一組：形狀與巢狀的陣列攤平之後依序加入，條件不成立時傳進來的空值不加
  const group = (...kids: ClayKid[]): Group => {
    const holder = new Group()
    const add = (kid: ClayKid): void => {
      if (kid instanceof Object3D) holder.add(kid)
      else if (kid) kid.forEach(add)
    }
    kids.forEach(add)
    return holder
  }

  // 方形錐台：四邊的圓柱轉 45 度，邊對齊 x 與 z、邊長是寬，外面再沿 z 縮放成深，收分是頂面比底面小幾成，1 時是四角錐
  const frustum = (
    width: number,
    depth: number,
    height: number,
    taper: number,
    hex: string,
    x = 0,
    y = 0,
    z = 0,
  ): Group => {
    const core = cylinder(
      width * Math.SQRT1_2 * (1 - taper),
      width * Math.SQRT1_2,
      height,
      hex,
      0,
      0,
      0,
      4,
    )
    core.rotation.y = Math.PI / 4
    const holder = put(group(core), x, y, z)
    holder.scale.set(1, 1, depth / width)
    return holder
  }

  // 半球：底面在 y，圓頂與玻璃罩用
  const hemisphere = (radius: number, hex: string, x: number, y: number, z: number): Mesh =>
    put(
      new Mesh(
        shape('SphereGeometry', radius, ...CLAY.hemisphere, 0, Math.PI * 2, 0, Math.PI / 2),
        clay(hex),
      ),
      x,
      y,
      z,
    )

  // 燈的材質：不受光，顏色由暗灰往金色走，level 是 0 到 1 的亮度
  const lamp = (level: number): MeshBasicMaterial => flat(blend(colors.rock, colors.gold, level))

  // 光暈：亮著時燈外一圈半透明的金色球，亮度愈高愈大、愈不透明，不亮時沒有
  const halo = (level: number, y: number): Mesh | undefined =>
    level > 0
      ? put(
          new Mesh(
            shape('SphereGeometry', 0.16 + 0.14 * level, 20, 12),
            flat(colors.gold, {
              transparent: true,
              opacity: 0.12 + 0.28 * level,
              depthWrite: false,
            }),
          ),
          0,
          y,
          0,
        )
      : undefined

  // 烘成一組：頂點不超過 limit 的小零件依材質接成網格，以不帶索引的三角形計，holder 裡的零件之後不再個別移動
  const bake = <T extends Object3D>(holder: T, limit: number): T => {
    // 零件的位置換算成相對於 holder：先算好世界矩陣，取 holder 的反矩陣，再準備每一種材質的堆與收進堆的零件
    holder.updateMatrixWorld(true)
    const origin = holder.matrixWorld.clone().invert()
    const piles = new Map<Material | Material[], BufferGeometry[]>()
    const small: Object3D[] = []

    // 小零件依材質分堆，幾何換成不帶索引的三角形，套上它相對於 holder 的位置與方向
    holder.traverse((node) => {
      // 群組本身沒有幾何；頂點數以展開成三角形之後計，帶索引的取索引的個數，其餘取位置的個數，大的零件留著共用快取的幾何
      if (!(node instanceof Mesh)) return
      const piece: BufferGeometry = node.geometry
      const count = piece.index ? piece.index.count : piece.getAttribute('position').count
      if (count > limit) return

      // 帶索引的幾何展開成三角形，其餘複製一份，接的時候才不會改到快取
      const form = piece.index ? piece.toNonIndexed() : piece.clone()
      form.applyMatrix4(new Matrix4().multiplyMatrices(origin, node.matrixWorld))

      // 這一種材質的第一個零件開一堆
      const skin: Material | Material[] = node.material
      const pile = piles.get(skin)
      if (pile) pile.push(form)
      else piles.set(skin, [form])
      small.push(node)
    })

    // 收進堆裡的小零件由原本的位置移除
    small.forEach((node) => node.removeFromParent())

    // 每一堆的位置與法向依序接成一個幾何，接完釋放每一塊的複本
    piles.forEach((pile, skin) => {
      const joined = new BufferGeometry()
      for (const name of ['position', 'normal']) {
        const array = new Float32Array(
          pile.reduce((sum, form) => sum + form.getAttribute(name).array.length, 0),
        )
        pile.reduce((offset, form) => {
          array.set(form.getAttribute(name).array, offset)
          return offset + form.getAttribute(name).array.length
        }, 0)
        joined.setAttribute(name, new BufferAttribute(array, 3))
      }
      pile.forEach((form) => form.dispose())
      holder.add(new Mesh(joined, skin))
    })
    return holder
  }

  // 釋放這組工具快取的材質與幾何，釋放之後這組工具不再使用
  const dispose = (): void => {
    clays.forEach((instance) => instance.dispose())
    flats.forEach((instance) => instance.dispose())
    forms.forEach((form) => form.dispose())
    clays.clear()
    flats.clear()
    forms.clear()
  }

  // 交出這組工具
  return Object.freeze({
    colors,
    clay,
    flat,
    geometry,
    shape,
    box,
    bar,
    extrude,
    profile,
    plate,
    cylinder,
    ball,
    ring,
    gable,
    sheet,
    tube,
    strut,
    paneSpots,
    windows,
    sideWindows,
    put,
    group,
    frustum,
    hemisphere,
    lamp,
    halo,
    bake,
    dispose,
  })
}
