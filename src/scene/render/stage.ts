/** 舞台：陸地、水面、橋與物件組成一個畫面，3D 繪製的組裝，把收到的格子、橋與物件畫成一個畫面，處理地圖上的手勢與動畫；收進呼叫端給的格子、橋的兩端、造型與顏色、建好的物件，以及點了選取它的資料，有畫布與事件的出口時，舞台自己處理拖曳、旋轉、縮放、點選、晝夜的時鐘與動畫，視角改變、點到物件與主要的時刻換了時發出事件，沒有畫布時只拍成圖片；靜止時不重畫，頁面在背景時不動，系統要求減少動態時不動畫、循環的晝夜改依時鐘 */

import type { Light, Object3D } from 'three'

import {
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'

import type {
  LabelKind,
  LabelRoom,
  LabelSpot,
  ObjectMotion,
  PlacedLabel,
  SceneCell,
  ScenePalette,
  SeabedTint,
  SeaTone,
  SkyBlend,
  SkyMode,
  Stage,
  StageBatch,
  StageDrawing,
  StageEvent,
  StageInset,
  StageOptions,
  StagePair,
  StagePairKind,
  StagePick,
  StageShot,
  StageView,
} from '@/types/scene'
import type { SkyName } from '@/types/screen'

import { NO_INSET } from '@/constants/world'
import { CLAY, CONTROLS, LAYOUT, SCENE, SKY, THUMB, TIME } from '@/scene/settings'

import { bridgeOf, PACK_KEYS } from './bridge'
import { clayOf, release } from './clay'
import { SEA_TONES } from './colors'
import { cellKeyOf, CORNERS } from './hex'
import { boardOf, heightOf, landMaterial, levelsOf, markBoard, paintBoard, slabAt } from './land'
import { fieldBoxOf, fieldOf, seabedOf, waterMaterial } from './water'

/** 預設的視角：島在畫面上沒有平移、沒有放大，偏航與俯仰沒有多轉 */
const HOME: StageView = { pan: [0, 0], zoom: 1, turn: 0, tilt: 0 }

/** 沉下去的格子透出水面的強弱沒有給時取的鍵 */
const SEABED_DEFAULT: SeabedTint = 'faint'

/**
 * 系統要求減少動態。
 * @returns 要求時是 true
 */
function prefersStill(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 一個時刻的設定。
 * @param name 時刻的名稱
 * @returns SKY.phases 裡那一項，找不到時是一開始的時刻
 */
function phaseOf(name: SkyName): (typeof SKY.phases)[number] {
  return (
    SKY.phases.find((one) => one.name === name) ??
    SKY.phases.find((one) => one.name === SKY.start) ??
    SKY.phases[0]
  )
}

/**
 * 某個鐘點的晝夜：落在哪一個時刻的範圍，離範圍的尾端不到 SKY.blend 小時時往下一個時刻混合；時刻的範圍可以跨過午夜，鐘點與加 24 之後的值任一個落在範圍裡就算那一個時刻，凌晨的鐘點加 24 才和範圍的尾端比得起來。
 * @param hour 鐘點，0 到 24
 * @returns 時刻、混合的下一個時刻，以及往它混合幾成
 */
function skyAt(hour: number): SkyBlend {
  const index = Math.max(
    0,
    SKY.phases.findIndex(({ from, to }) =>
      [hour, hour + 24].some((value) => value >= from && value < to),
    ),
  )
  const one = SKY.phases[index] ?? SKY.phases[0]
  const next = SKY.phases[(index + 1) % SKY.phases.length] ?? SKY.phases[0]
  const now = hour < one.from ? hour + 24 : hour
  return {
    phase: one.name,
    toward: next.name,
    amount: Math.max(0, Math.min(1, (now - (one.to - SKY.blend)) / SKY.blend)),
  }
}

/**
 * 現在的晝夜：依時鐘時看現在的鐘點，循環時看經過的時間，一整天走 SKY.cycle 秒，其餘固定在那一個時刻、不混合。
 * @param mode 晝夜的方式
 * @returns 時刻、混合的下一個時刻與幾成
 */
function blendOf(mode: SkyMode): SkyBlend {
  if (mode === SKY.modes.cycle) return skyAt(((Date.now() / (SKY.cycle * TIME.second)) % 1) * 24)
  if (mode === SKY.modes.auto) {
    const clock = new Date()
    return skyAt(clock.getHours() + clock.getMinutes() / 60)
  }
  const name = phaseOf(mode).name
  return { phase: name, toward: name, amount: 0 }
}

/**
 * 主要的時刻：混合超過一半時是下一個時刻，其餘是現在的時刻。
 * @param blend 晝夜的混合
 * @returns 時刻的名稱
 */
function mainOf(blend: SkyBlend): SkyName {
  return blend.amount > 0.5 ? blend.toward : blend.phase
}

/**
 * 接觸陰影的貼圖：中心深、往外透明的圓。
 * @param ink 陰影的顏色
 * @returns 貼圖
 * @throws 瀏覽器給不出畫布的 2D 繪圖時
 */
function shadowTexture(ink: string): CanvasTexture {
  const size = CLAY.shadowTexture
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no 2d canvas')
  const fill = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  fill.addColorStop(0, ink)
  fill.addColorStop(1, `${ink}00`)
  context.fillStyle = fill
  context.fillRect(0, 0, size, size)
  return new CanvasTexture(canvas)
}

/**
 * 前兩根手指在畫面上量到的：之間的距離、連線的方向與各自的高。
 * @param touches 每一根手指的 x 與 y
 * @returns 量到的
 */
function pairOf(touches: Map<number, [number, number]>): StagePair {
  const [one = [0, 0], other = [0, 0]] = [...touches.values()]
  return {
    spread: Math.hypot(other[0] - one[0], other[1] - one[1]),
    angle: Math.atan2(other[1] - one[1], other[0] - one[0]),
    heights: [one[1], other[1]],
  }
}

/**
 * 由一個方向轉到另一個方向的角度，取近的那一邊。
 * @param from 原來的方向，單位是弧度
 * @param to 後來的方向，單位是弧度
 * @returns 轉的弧度，畫面上順時針是正的
 */
function swingOf(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

/**
 * 兩指的中點往下移動的像素。
 * @param from 原來量到的
 * @param now 後來量到的
 * @returns 移動的像素，往上是負的
 */
function dropOf(from: StagePair, now: StagePair): number {
  return (now.heights[0] + now.heights[1] - from.heights[0] - from.heights[1]) / 2
}

/**
 * 兩指的手勢是哪一個：每一根手指張開或捏合、繞著轉、一起上下拖曳各移動了多少像素，最多的那一個超過 CONTROLS.grip 時認定是它；一起上下拖曳取移動得少的那一根，方向相反與有一根沒有動時是 0。
 * @param from 手勢開始時量到的
 * @param now 這一次量到的
 * @returns 手勢，還看不出來時沒有
 */
function pairKindOf(from: StagePair, now: StagePair): StagePairKind | undefined {
  const [one, other] = [now.heights[0] - from.heights[0], now.heights[1] - from.heights[1]]
  const stretch = Math.abs(now.spread - from.spread) / 2
  const arc = (Math.abs(swingOf(from.angle, now.angle)) * from.spread) / 2
  const slide = one * other > 0 ? Math.min(Math.abs(one), Math.abs(other)) : 0
  const most = Math.max(stretch, arc, slide)
  if (most <= CONTROLS.grip) return undefined
  if (most === stretch) return 'zoom'
  return most === arc ? 'twist' : 'tilt'
}

/**
 * 由對準的地方指向相機的方向：偏航繞著鉛直軸轉，俯仰由水平往上抬。
 * @param yaw 偏航，單位是弧度
 * @param pitch 俯仰，單位是弧度
 * @returns 單位向量
 */
export function backOf(yaw: number, pitch: number): Vector3 {
  return new Vector3(
    Math.cos(pitch) * Math.sin(yaw),
    Math.sin(pitch),
    Math.cos(pitch) * Math.cos(yaw),
  )
}

/**
 * 黏土物件的一組光：天光由上、地面反光由下，太陽在 SCENE.light.from 的方向，舞台與縮圖的相機共用。
 * @param palette 色票，取光的顏色
 * @param distance 太陽離原點多遠
 * @returns 天光與太陽
 */
export function lightsOf(palette: ScenePalette, distance: number): Light[] {
  const sun = new DirectionalLight(palette.LIGHT.sun, CLAY.sun)
  sun.position
    .set(...SCENE.light.from)
    .normalize()
    .multiplyScalar(distance)
  return [new HemisphereLight(palette.LIGHT.sky, palette.LIGHT.ground, CLAY.sky), sun]
}

/**
 * 建一個舞台：有畫布時畫在它上面，沒有時建一張離開畫面的畫布，拍成圖片用；有畫布也有 emit 時處理地圖上的手勢、晝夜的時鐘與動畫，並發出事件。
 * @param palette 色票，paletteOf 讀出的
 * @param options 畫布與發出事件的函式
 * @returns 舞台的操作
 */
export function stageOf(palette: ScenePalette, options: StageOptions = {}): Stage {
  // 繪製器、場景與正交相機，沒有畫布時保留畫面的緩衝，拍成圖片用
  const { canvas, emit } = options
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !canvas })
  const world = new Scene()
  const background = new Color()
  world.background = background
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, SCENE.view.depth)

  // 陸地與水面的材質整個舞台共用，換下一批時不釋放；界線與選取的光的顏色取色票，橋的黏土工具的顏色每一次畫的時候依橋的設定給
  const material = landMaterial()
  material.uniforms.borderInk.value.set(palette.BORDER)
  material.uniforms.focusInk.value.set(palette.FOCUS)
  material.userData.cached = true
  const water = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), waterMaterial())
  world.add(water)
  const tools = clayOf(palette)

  // 黏土物件的光和縮圖同一組，太陽的方向另交給陸地的材質，明暗同一個方向
  const sun = new Vector3(...SCENE.light.from).normalize()
  world.add(...lightsOf(palette, SCENE.view.distance))

  // 接觸陰影：每一個物件共用一張貼圖、一個材質與一個幾何
  const shadow = shadowTexture(palette.CLAY.ink)
  const blotMaterial = new MeshBasicMaterial({
    map: shadow,
    transparent: true,
    opacity: CLAY.shadow,
    depthWrite: false,
  })
  const blotGeometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  blotMaterial.userData.cached = true
  blotGeometry.userData.cached = true

  // 這一次畫的東西，換下一批時整組釋放；視角是手勢與按鍵疊在預設取景上的平移、縮放與轉向，晝夜是設定的方式與它算出的混合；上一次拍的大小、四周多留的格子半徑與讓出的範圍，視角改變時照它重拍
  let drawn: StageDrawing | undefined
  let viewing: StageView = { ...HOME }
  let mode: SkyMode = SKY.start
  let blend = blendOf(mode)
  let size: StageShot | undefined
  const picker = new Raycaster()

  // 換一批要畫的東西：沒有任何格子時以原點一格沉在水下的格子撐出水面的範圍，畫一片海；沒有橋的造型時是第一種造型、色票的橋色
  function draw({
    cells: given,
    bridges = [],
    bridge = {
      pack: PACK_KEYS[0],
      deck: palette.BRIDGE,
      post: palette.CLAY.woodDark,
      rope: palette.CLAY.wood,
      wall: palette.CLAY.wall,
      roof: palette.CLAY.terracotta,
      ornament: palette.CLAY.gold,
    },
    objects = [],
    labels = [],
    frame = 'dry',
    seabed = SEABED_DEFAULT,
  }: StageBatch): void {
    clear()
    const cells: readonly SceneCell[] = given.length
      ? given
      : [
          {
            q: 0,
            r: 0,
            x: 0,
            y: 0,
            level: -1,
            color: palette.SKIES[blend.phase].deep,
            region: '',
            plot: -1,
            picked: false,
          },
        ]

    // 這一批的物件群組、依軸座標查格子，以及露出水面的格子
    const group = new Group()
    const at = new Map(cells.map((cell): [string, SceneCell] => [cellKeyOf(cell.q, cell.r), cell]))
    const levelAt = (q: number, r: number): number => at.get(cellKeyOf(q, r))?.level ?? -1
    const dry = cells.filter((cell) => cell.level >= 0)

    // 陸地：每一階一片板，共用同一個材質，每格一個像素的貼圖記顏色、界線與選取
    const board = boardOf(cells)
    Object.assign(material.uniforms, {
      color: { value: board.color },
      meta: { value: board.meta },
    })
    material.uniforms.origin.value.set(...board.origin)
    markBoard(
      board,
      cells,
      (q, r) => at.get(cellKeyOf(q, r)),
      (cell) => cell.level,
    )
    paintBoard(board, cells, (cell) => cell.level)
    const slabs = Array.from({ length: levelsOf(dry) }, (_, level) => slabAt(dry, levelAt, level))
    slabs.forEach((geometry) => group.add(new Mesh(geometry, material)))

    // 水面：到陸地與到版面上每一格的距離，鋪到看不到邊
    const span = fieldBoxOf(cells)
    const uniforms = water.material.uniforms
    const [xs, ys] = [cells.map((cell) => cell.x), cells.map((cell) => cell.y)]
    const centre = new Vector3(
      (Math.min(...xs) + Math.max(...xs)) / 2,
      0,
      (Math.min(...ys) + Math.max(...ys)) / 2,
    )
    const radius =
      Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 +
      LAYOUT.radius * SCENE.map.rim
    const field = fieldOf(dry, span)
    const shoal = fieldOf(cells, span)
    uniforms.field.value = field
    uniforms.shoal.value = shoal

    // 水下的格子：每格一個像素的顏色與透出水面的強弱
    const bed = seabedOf(cells)
    uniforms.seabed.value = bed.texture
    uniforms.seabedTint.value = SCENE.water.seabed.tint[seabed]
    uniforms.seabedOrigin.value.set(...bed.origin)
    uniforms.fieldBox.value.set(span.x0, span.z0, span.wide * span.texel, span.tall * span.texel)
    uniforms.mapDisc.value.set(centre.x, centre.z, radius)
    water.scale.setScalar(radius * SCENE.map.sea)
    water.position.set(centre.x, SCENE.water.level, centre.z)

    // 橋：依造型建
    bridges.forEach(([from, to]) => group.add(bridgeOf(bridge.pack, from, to, tools, bridge)))

    // 物件：站在格子的頂面或浮在它上方，放大到格子的尺寸，腳下一片接觸陰影
    const motions = new Map<Object3D, ObjectMotion>()
    const picks = new Map<Object3D, StagePick>()
    objects.forEach((one, index) => {
      // 站在格子上時取格子的中心與頂面，其餘取平面的位置與水面，帶 lift 的物件浮在頂面之上
      const cell = one.cell ? at.get(cellKeyOf(one.cell[0], one.cell[1])) : undefined
      const [x, y] = cell
        ? [cell.x, cell.y]
        : [(one.at?.[0] ?? 0) * LAYOUT.radius, (one.at?.[1] ?? 0) * LAYOUT.radius]
      const ground = cell && cell.level >= 0 ? heightOf(cell.level) : SCENE.water.level
      const top = ground + (one.lift ?? 0) * LAYOUT.radius
      const holder = new Group()
      holder.add(one.object)
      if (one.pick) picks.set(holder, one.pick)
      holder.scale.setScalar(LAYOUT.radius * (one.scale ?? 1))
      holder.rotation.y = MathUtils.degToRad(one.turn ?? 0)
      holder.position.set(x, top, y)

      // 動畫：哪一種、靜止時的高與轉向，以及錯開每一個的相位
      if (one.motion) {
        motions.set(holder, {
          kind: one.motion,
          top,
          turn: holder.rotation.y,
          phase: index * SCENE.motion.stagger,
        })
      }
      group.add(holder)

      // 有陰影半徑的物件腳下一片接觸陰影，抬離頂面一點，畫在頂面之後
      if (one.shadow) {
        const blot = new Mesh(blotGeometry, blotMaterial)
        blot.scale.setScalar(one.shadow * LAYOUT.radius)
        blot.position.set(x, ground + SCENE.shadow.lift, y)
        blot.renderOrder = 1
        group.add(blot)
      }
    })
    world.add(group)

    // 標籤站在所在那一格的頂面，畫完一張之後才依那一張的相機投影
    const spots = labels.map((one): LabelSpot => ({
      ...one,
      z:
        (one.level >= 0 ? heightOf(one.level) : SCENE.water.level) +
        LAYOUT.radius * SCENE.label[one.kind].lift,
    }))
    drawn = {
      group,
      board,
      field,
      shoal,
      bed: bed.texture,
      centre,
      framed: frame === 'all' ? cells : dry,
      spots,
      motions,
      picks,
    }
    applySky()
  }

  // 現在的晝夜寫進材質：水面的顏色、泡沫與亮紋、薄霧與星點、陸地乘上的色調，底色是深水；between 是現在與下一個時刻之間的一個數，color 是現在與下一個時刻之間的一個水面顏色
  function applySky(): void {
    const [one, other] = [phaseOf(blend.phase), phaseOf(blend.toward)]
    const uniforms = water.material.uniforms
    const between = (from: number, to: number): number => from + (to - from) * blend.amount
    const color = (name: SeaTone): Color =>
      new Color(palette.SKIES[one.name][name]).lerp(
        new Color(palette.SKIES[other.name][name]),
        blend.amount,
      )
    SEA_TONES.forEach((name) => uniforms[name].value.copy(color(name)))
    uniforms.foamAlpha.value = between(one.foam, other.foam)
    uniforms.glintAmount.value = between(one.glint, other.glint)
    uniforms.mist.value = between(one.mist, other.mist)
    uniforms.stars.value = between(one.stars, other.stars)
    material.uniforms.tint.value.fromArray(
      one.tint.map((value, index) => between(value, other.tint[index] ?? value)),
    )
    background.copy(color('deep'))
  }

  // 換晝夜的方式：系統要求減少動態時循環改依時鐘，方式沒有變時不重算
  function setSky(next: SkyMode): void {
    const wanted = next === SKY.modes.cycle && prefersStill() ? SKY.modes.auto : next
    if (wanted === mode) return
    mode = wanted
    refreshSky()
  }

  // 依現在的方式重算晝夜，畫過時寫進材質並重畫，還沒有畫過時只記下來，主要的時刻換了時發出 phase
  function refreshSky(): void {
    const before = mainOf(blend)
    blend = blendOf(mode)
    const main = mainOf(blend)
    if (drawn) {
      applySky()
      renderer.render(world, camera)
    }
    if (main !== before) emit?.('phase', main)
  }

  // 擺好相機：由預設的偏航與俯仰看向陸地的中心，正交的視野包住全部的陸地與物件，四周多留 margin 個格子半徑；inset 是畫面四邊被遮住的像素，島放進剩下的範圍、置中
  function aim(
    current: StageDrawing,
    width: number,
    height: number,
    margin: number,
    inset: StageInset,
  ): void {
    const back = backOf(SCENE.view.yaw + viewing.turn, SCENE.view.pitch + viewing.tilt)
    camera.position.copy(current.centre).addScaledVector(back, SCENE.view.distance)
    camera.up.set(0, 1, 0)
    camera.lookAt(current.centre)
    camera.updateMatrixWorld()

    // 每一格陸地頂面與水面各一圈的角，與每一個物件的外框，投影到相機的座標，取最寬與最高；逐一投影的角比整組的外框貼身，偏航 45 度時整組外框的對角線正好橫在畫面上，島的兩側會空出一大片
    const view = camera.matrixWorldInverse
    const corners: Vector3[] = []
    const mark = (x: number, y: number, z: number): void => {
      corners.push(new Vector3(x, y, z).applyMatrix4(view))
    }

    // 取景的格子的頂面與水面各一圈角，與陸地以外的每一個物件的外框的角
    current.framed.forEach((cell) => {
      for (const y of [heightOf(Math.max(0, cell.level)), SCENE.water.level]) {
        CORNERS.forEach(([dx, dz]) =>
          mark(cell.x + dx * LAYOUT.radius, y, cell.y + dz * LAYOUT.radius),
        )
      }
    })
    current.group.children
      .filter((child) => !(child instanceof Mesh) || child.material !== material)
      .forEach((child) => {
        const bounds = new Box3().setFromObject(child)
        for (const x of [bounds.min.x, bounds.max.x]) {
          for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) mark(x, y, z)
          }
        }
      })

    // 投影之後的範圍；剩下的範圍裡一個像素是幾個世界單位，取寬與高裡比較緊的那一邊，島的中心對到剩下範圍的中心
    const left = Math.min(...corners.map((corner) => corner.x))
    const right = Math.max(...corners.map((corner) => corner.x))
    const bottom = Math.min(...corners.map((corner) => corner.y))
    const top = Math.max(...corners.map((corner) => corner.y))
    const pad = margin * LAYOUT.radius
    const roomWidth = Math.max(1, width - inset.left - inset.right)
    const roomHeight = Math.max(1, height - inset.top - inset.bottom)
    const unit =
      Math.max((right - left + pad * 2) / roomWidth, (top - bottom + pad * 2) / roomHeight) /
      viewing.zoom
    const viewLeft = (left + right) / 2 - (inset.left + roomWidth / 2 + viewing.pan[0]) * unit
    const viewTop = (bottom + top) / 2 + (inset.top + roomHeight / 2 + viewing.pan[1]) * unit
    Object.assign(camera, {
      left: viewLeft,
      right: viewLeft + width * unit,
      top: viewTop,
      bottom: viewTop - height * unit,
    })
    camera.updateProjectionMatrix()

    // 光與相機的方向寫給陸地的著色器，光隨多轉的偏航一起轉
    material.uniforms.sun.value.copy(sun).applyAxisAngle(new Vector3(0, 1, 0), viewing.turn)
    material.uniforms.eye.value.copy(back)
  }

  // 畫一張：記下這一張的大小，擺標籤、點選與重拍都依它，擺好相機再畫，沒有畫布時讀成 PNG，還沒有東西可以拍時不畫
  function shoot({
    width,
    height,
    ratio = THUMB.ratio,
    margin = SCENE.map.margin,
    inset = NO_INSET,
  }: StageShot): string | undefined {
    const current = drawn
    if (!current) return undefined
    size = { width, height, ratio, margin, inset }
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    aim(current, width, height, margin, inset)
    renderer.render(world, camera)
    return canvas ? undefined : renderer.domElement.toDataURL('image/png')
  }

  // 標籤擺到上一張圖上：依份量由大到小佔位置，原位擺不下時往上下試幾個位置，再擺不下時去掉第二行、只寫名稱再試一輪，都擺不下或落在要避開的矩形裡就不擺，一定要留的標籤推回畫面裡再試；還沒有拍過時沒有相機可以投影
  function place({ sizes, measure, blocks = [] }: LabelRoom): PlacedLabel[] {
    const [current, shot] = [drawn, size]
    if (!current || !shot) return []
    const { width, height } = shot
    const { wide, tall, tail, pad, tries } = SCENE.label
    const boxes: Array<readonly [number, number, number, number]> = [...blocks]
    const placed: PlacedLabel[] = []

    // 一段字畫出來的寬，沒有量的函式時以字數乘字級估；一個範圍擺得下：在畫面裡，而且和每一個已經擺好的範圍與要避開的矩形都不重疊
    const widthOf = (kind: LabelKind | 'sub', text: string): number =>
      measure ? measure(kind, text) : text.length * sizes[kind] * wide
    const fits = (box: readonly [number, number, number, number]): boolean =>
      box[0] >= 0 &&
      box[1] >= 0 &&
      box[2] <= width &&
      box[3] <= height &&
      boxes.every(
        (other) => box[2] < other[0] || other[2] < box[0] || box[3] < other[1] || other[3] < box[1],
      )

    // 投影到畫面上，字級由畫字的一方給，往下移的距離依種類；名稱加第二行、只寫名稱依序試，一種寫法每一個位置都擺不下時換下一種
    const order = [...current.spots].sort((one, other) => other.weight - one.weight)
    order.forEach((one) => {
      const screen = new Vector3(one.x, one.z, one.y).project(camera)
      const line = sizes[one.kind] * tall
      const projected = ((screen.x + 1) / 2) * width
      const y = ((1 - screen.y) / 2) * height + SCENE.label[one.kind].drop
      for (const sub of one.sub ? [one.sub, ''] : ['']) {
        // 一定要留的標籤推回畫面裡，其餘的照投影的位置；boxAt 是往下移一段之後佔的左、上、右、下
        const span = Math.max(widthOf(one.kind, one.text), sub ? widthOf('sub', sub) : 0) + pad
        const below = sub ? sizes.sub * tall : 0
        const x = one.keep ? Math.min(Math.max(projected, span / 2), width - span / 2) : projected
        const boxAt = (shift: number): [number, number, number, number] => [
          x - span / 2,
          y + shift - line,
          x + span / 2,
          y + shift + below + line * tail,
        ]
        const shift = tries.map((step) => step * line).find((step) => fits(boxAt(step)))
        if (shift === undefined) continue
        boxes.push(boxAt(shift))
        placed.push({ ...one, sub, x, y: y + shift, gap: sizes.sub * tall })
        return
      }
    })
    return placed
  }

  // 點選：上一張圖上 x、y 的那一個物件帶的選取資料，由近到遠看點到的每一個網格，往上找到第一個帶選取資料的物件；還沒有拍過與沒點到時沒有
  function pickAt(x: number, y: number): StagePick | undefined {
    const [current, shot] = [drawn, size]
    if (!current || !shot) return undefined
    picker.setFromCamera(new Vector2((x / shot.width) * 2 - 1, 1 - (y / shot.height) * 2), camera)
    for (const hit of picker.intersectObjects(current.group.children, true)) {
      for (let node: Object3D | null = hit.object; node; node = node.parent) {
        const pick = current.picks.get(node)
        if (pick) return pick
      }
    }
    return undefined
  }

  // 改視角，再發出 view 讓呼叫端重拍一張
  function moveView(change: Partial<StageView>): void {
    viewing = { ...viewing, ...change }
    emit?.('view')
  }

  // 放大或縮小一個倍數，夾在 CONTROLS.zoom 的範圍裡，大於 1 是放大
  function zoomBy(factor: number): void {
    moveView({
      zoom: Math.max(CONTROLS.zoom[0], Math.min(CONTROLS.zoom[1], viewing.zoom * factor)),
    })
  }

  // 按鍵的視角指令：轉每一步轉 CONTROLS.turn 弧度，縮放每一步乘上 CONTROLS.step，歸位回到預設的視角
  function steer(kind: 'turn' | 'zoom' | 'home', steps = 0): void {
    if (kind === 'turn') moveView({ turn: viewing.turn + steps * CONTROLS.turn })
    if (kind === 'zoom') zoomBy(CONTROLS.step ** steps)
    if (kind === 'home') moveView({ ...HOME })
  }

  // 動一格：水面的時間往前走，帶動畫的物件依 SCENE.motion 起伏與擺動，用上一張的相機重畫一張；起伏與擺動都是正弦，一秒轉 speed 圈，會前後搖晃的物件不左右擺，改繞 z 軸搖
  function animate(current: StageDrawing, seconds: number): void {
    water.material.uniforms.time.value = seconds
    current.motions.forEach((motion, holder) => {
      const rule = SCENE.motion[motion.kind]
      const wave = Math.sin((seconds * rule.speed + motion.phase) * Math.PI * 2)
      holder.position.y = motion.top + wave * rule.lift * LAYOUT.radius
      if (rule.rock) holder.rotation.z = wave * rule.angle
      else holder.rotation.y = motion.turn + wave * rule.angle
    })
    renderer.render(world, camera)
  }

  // 接上畫布的手勢與每一格的計時：拖曳平移，Shift 或右鍵拖曳旋轉，滾輪縮放，兩指張開與捏合是縮放、繞著轉是偏航、一起上下拖曳是俯仰，雙擊歸位，沒怎麼移動就放開時點選；晝夜依時鐘或循環到時間就重算，動畫依每秒的上限動一格，閒置超過 SCENE.motion.rest 秒時停下
  function listen(surface: HTMLCanvasElement, send: (...event: StageEvent) => void): void {
    // 按著的每一根手指的位置與這一次按下的手勢，最後一次操作的時間、上一次重算晝夜與上一次動畫的時間
    const touches = new Map<number, [number, number]>()
    let press: { moved: number; turn: boolean; pair?: StagePair; kind?: StagePairKind } | undefined
    let active = performance.now()
    let refreshedAt = 0
    let animatedAt = 0

    // 俯仰多轉畫面上的一段像素，夾在 CONTROLS.tilt 的範圍內，畫面的高是半圈
    const tiltBy = (dy: number): number =>
      Math.max(
        CONTROLS.tilt[0],
        Math.min(CONTROLS.tilt[1], viewing.tilt + (dy / surface.clientHeight) * Math.PI),
      )

    // 右鍵拖曳是旋轉，地圖上不出右鍵選單；按下時捉住指標，記下這一次平移或旋轉，第二根手指放下時記下兩指量到的，之後依它的變化認定手勢
    surface.addEventListener('contextmenu', (event) => event.preventDefault())
    surface.addEventListener('pointerdown', (event) => {
      surface.setPointerCapture(event.pointerId)
      touches.set(event.pointerId, [event.clientX, event.clientY])
      press = {
        moved: 0,
        turn: event.shiftKey || event.button === 2,
        pair: touches.size === 2 ? pairOf(touches) : undefined,
      }
    })

    // 移動：沒有按下的指標只是經過；兩指時先和手勢開始時量到的比，認定了手勢才動，之後只做那一個手勢，每一次和上一次量到的比，縮放照距離的比例、偏航照連線轉的角度、俯仰照兩指的中點移動的高；旋轉時左右是偏航、不設限，上下是俯仰、夾在範圍內，平移時島隨游標移動
    surface.addEventListener('pointermove', (event) => {
      const current = press
      const last = touches.get(event.pointerId)
      if (!current || !last) return
      const [dx, dy] = [event.clientX - last[0], event.clientY - last[1]]
      touches.set(event.pointerId, [event.clientX, event.clientY])
      current.moved += Math.abs(dx) + Math.abs(dy)
      if (touches.size === 2) {
        const pair = pairOf(touches)
        const from = current.pair ?? pair
        current.pair = pair
        if (current.kind === 'zoom') {
          if (from.spread) zoomBy(pair.spread / from.spread)
        } else if (current.kind === 'twist') {
          moveView({ turn: viewing.turn + swingOf(from.angle, pair.angle) })
        } else if (current.kind === 'tilt') {
          moveView({ tilt: tiltBy(dropOf(from, pair)) })
        } else {
          current.kind = pairKindOf(from, pair)
          if (!current.kind) current.pair = from
        }
        return
      }
      if (current.turn) {
        moveView({
          turn: viewing.turn + (dx / surface.clientWidth) * Math.PI * 2,
          tilt: tiltBy(dy),
        })
      } else {
        moveView({ pan: [viewing.pan[0] + dx, viewing.pan[1] + dy] })
      }
    })

    // 放開一根手指或滑鼠：真的放開、最後一根手指、而且移動不超過 CONTROLS.click 像素才算點選，點到帶選取資料的物件時發出 pick，每一根手指都放開了時手勢結束；系統收回指標時也放掉那一根手指，長按出了選單這一些情況之後的手勢照手指的數目判斷
    const letGo = (event: PointerEvent): void => {
      touches.delete(event.pointerId)
      if (press && press.moved <= CONTROLS.click && event.type === 'pointerup' && !touches.size) {
        const box = surface.getBoundingClientRect()
        const pick = pickAt(event.clientX - box.left, event.clientY - box.top)
        if (pick) send('pick', ...pick)
      }
      if (!touches.size) press = undefined
    }
    surface.addEventListener('pointerup', letGo)
    surface.addEventListener('pointercancel', letGo)
    surface.addEventListener('lostpointercapture', letGo)

    // 滾輪縮放，雙擊回到預設的視角，任何操作都把動畫叫醒
    surface.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault()
        zoomBy(Math.exp(-event.deltaY * CONTROLS.wheel))
      },
      { passive: false },
    )
    surface.addEventListener('dblclick', () => steer('home'))
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) {
      addEventListener(
        type,
        () => {
          active = performance.now()
        },
        { passive: true },
      )
    }

    // 每一格：頁面在背景與還沒有畫過時什麼都不做；重算晝夜的間隔，循環是 SKY.cycleTick 毫秒，依時鐘是 SKY.clock 毫秒，固定的時刻不重算；最近有操作、離上一格夠久、而且系統沒有要求減少動態時動一格
    const tick = (time: number): void => {
      const current = drawn
      if (!document.hidden && current) {
        let every = 0
        if (mode === SKY.modes.cycle) every = SKY.cycleTick
        else if (mode === SKY.modes.auto) every = SKY.clock
        if (every && time - refreshedAt > every) {
          refreshedAt = time
          refreshSky()
        }
        if (
          !prefersStill() &&
          time - active < SCENE.motion.rest * TIME.second &&
          time - animatedAt >= TIME.second / SCENE.motion.fps
        ) {
          animatedAt = time
          animate(current, time / TIME.second)
        }
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  // 釋放上一批：一次性的幾何與材質、每格一個像素的貼圖與距離貼圖，共用的材質留著；一次性的是陸地的板、橋、繩與物件裡沒有快取的形狀，還沒有畫過時沒有東西可以釋放
  function clear(): void {
    if (!drawn) return
    world.remove(drawn.group)
    release(drawn.group)
    for (const texture of [
      drawn.board.color,
      drawn.board.meta,
      drawn.field,
      drawn.shoal,
      drawn.bed,
    ])
      texture.dispose()
    drawn = undefined
  }

  // 釋放繪製器、共用的材質、水面、橋的黏土工具與它的 WebGL 環境
  function dispose(): void {
    clear()
    for (const one of [
      shadow,
      blotMaterial,
      blotGeometry,
      material,
      water.geometry,
      water.material,
    ])
      one.dispose()
    tools.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }

  // 有畫布與事件的出口時接上手勢與計時
  if (canvas && emit) listen(canvas, emit)
  return Object.freeze({ draw, setSky, shoot, place, steer, dispose })
}
