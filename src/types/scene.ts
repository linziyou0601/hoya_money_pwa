/** 場景的型別：顏色、色票、六角格的幾何，與場景的每一層交出與收進的資料 */

import type {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  DataTexture,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  IUniform,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshBasicMaterialParameters,
  MeshStandardMaterial,
  MeshStandardMaterialParameters,
  Object3D,
  OctahedronGeometry,
  Path,
  RingGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  Vector4,
} from 'three'

import type { BadgeProps, IconId, IconPath } from './parts'
import type {
  HeadwearKind,
  KeeperLook,
  OutfitKind,
  PropKind,
  SkyChoice,
  SkyName,
  Species,
  StyleKey,
} from './screen'
import type { Boat, Debt, Flag, Island, Land, LandPart, Lighthouse } from './world'

/** 一個顏色的紅、綠、藍的位元組，各是 0 到 255 */
export type Rgb = [number, number, number]

/** 連字號的名稱寫成小駝峰：wall-shade 是 wallShade */
export type Camel<S extends string> = S extends `${infer Head}-${infer Tail}`
  ? `${Head}${Capitalize<Camel<Tail>>}`
  : S

/** 水面在一個時刻的顏色的名稱：深水、海、陸棚、亮紋、泡沫、乾沙與濕沙 */
export type SeaTone = 'deep' | 'sea' | 'shallow' | 'glint' | 'foam' | 'sand' | 'wet'

/** 黏土的固定色的名稱，變數是 --color-clay-* */
export type ClayTone =
  | 'wall'
  | 'wall-shade'
  | 'trim'
  | 'window'
  | 'glass'
  | 'wood'
  | 'wood-dark'
  | 'trunk'
  | 'leaf-1'
  | 'leaf-2'
  | 'leaf-3'
  | 'rock'
  | 'metal'
  | 'ink'
  | 'coral'
  | 'amber'
  | 'gold'
  | 'teal'
  | 'blue'
  | 'terracotta'
  | 'brick'
  | 'slate'
  | 'verdigris'
  | 'adobe'
  | 'concrete'

/** 角色的固定色的名稱，變數是 --color-figure-* */
export type FigureTone =
  | 'otter'
  | 'otter-light'
  | 'bear'
  | 'bear-light'
  | 'penguin'
  | 'penguin-light'
  | 'owl'
  | 'owl-light'
  | 'robot'
  | 'robot-joint'
  | 'screen'
  | 'glow'
  | 'beak'
  | 'eye'
  | 'cheek'
  | 'nose'
  | 'daily'
  | 'rain'
  | 'sailor'
  | 'sailor-trim'
  | 'tie'
  | 'work'
  | 'work-strap'
  | 'cat'
  | 'cat-light'
  | 'iris'
  | 'fox'
  | 'fox-light'
  | 'rabbit'
  | 'rabbit-light'
  | 'panda'
  | 'panda-dark'
  | 'turtle'
  | 'turtle-light'
  | 'turtle-shell'
  | 'winter'
  | 'scarf'
  | 'festive'
  | 'suit'
  | 'space'
  | 'beret'
  | 'piggy'
  | 'pouch'
  | 'can'

/** 同一個類別每一檔持倉的深淺的調法：往淺調或往深調，比例 0 是陸地色本身 */
export type PlotTint = ['light' | 'dark', number]

/** 場景的色票：讀頁面上的顏色變數換成的十六進位顏色 */
export interface ScenePalette {
  /** 陸地色，依序對到每一個類別 */
  LANDS: string[]
  /** 選取的光 */
  FOCUS: string
  /** 同一個類別每一檔依序取用的調向的顏色與比例 */
  PLOTS: Array<[string, number]>
  /** 顏色往淺調時的終點 */
  PAPER: string
  /** 橋 */
  BRIDGE: string
  /** 粗界線 */
  BORDER: string
  /** 水面在每一個時刻的每一種顏色 */
  SKIES: Record<SkyName, Record<SeaTone, string>>
  /** 天光、地面反光與太陽光 */
  LIGHT: {
    /** 天光 */
    sky: string
    /** 地面反光 */
    ground: string
    /** 太陽光 */
    sun: string
  }
  /** 黏土的固定色，鍵是名稱的小駝峰 */
  CLAY: Record<Camel<ClayTone>, string>
  /** 角色的固定色，鍵是名稱的小駝峰 */
  FIGURE: Record<Camel<FigureTone>, string>
  /** 依變數的名稱讀出一個顏色，名稱是空值時是 PAPER */
  tone: (name: string | null) => string
}

/** 六角格的軸座標 */
export interface HexCell {
  /** 軸座標的 q */
  q: number
  /** 軸座標的 r */
  r: number
}

/** 長在島上的一格：軸座標、平面的位置、對島心的角度與排序的分數 */
export interface IslandCell extends HexCell {
  /** 平面的 x */
  x: number
  /** 平面的 y */
  y: number
  /** 對島心的角度，弧度 */
  a: number
  /** 排序的分數，愈低愈先長出來 */
  score: number
}

/** 長一座島要的資料 */
export interface GrowInput {
  /** 格數 */
  n: number
  /** 平面上的中心，以格子半徑計 */
  centre: readonly [number, number]
  /** 讓每座島的起伏不同 */
  seed: number
  /** 已經用掉的格子，長出的格子加進去 */
  used: Map<string, IslandCell>
}

/** 每格一個像素的貼圖的排法 */
export interface HexGrid {
  /** 第 0 個像素那一格的 q 與 r */
  origin: [number, number]
  /** 貼圖的寬 */
  wide: number
  /** 貼圖的高 */
  tall: number
  /** 一格在 RGBA 貼圖資料裡的起點 */
  texel: (cell: HexCell) => number
}

/** three 內建的幾何，黏土工具的 shape 以類別名建出與共用：每一種的建構參數 */
export interface GeometryArgs {
  /** 方塊 */
  BoxGeometry: ConstructorParameters<typeof BoxGeometry>
  /** 膠囊 */
  CapsuleGeometry: ConstructorParameters<typeof CapsuleGeometry>
  /** 圓片 */
  CircleGeometry: ConstructorParameters<typeof CircleGeometry>
  /** 圓錐 */
  ConeGeometry: ConstructorParameters<typeof ConeGeometry>
  /** 正十二面體 */
  DodecahedronGeometry: ConstructorParameters<typeof DodecahedronGeometry>
  /** 正二十面體 */
  IcosahedronGeometry: ConstructorParameters<typeof IcosahedronGeometry>
  /** 正八面體 */
  OctahedronGeometry: ConstructorParameters<typeof OctahedronGeometry>
  /** 圓環片 */
  RingGeometry: ConstructorParameters<typeof RingGeometry>
  /** 球 */
  SphereGeometry: ConstructorParameters<typeof SphereGeometry>
  /** 圓環 */
  TorusGeometry: ConstructorParameters<typeof TorusGeometry>
}

/** 黏土工具收的輪廓：一個輪廓，或依序連成輪廓的每一點的 x 與 y */
export type ClayOutline = Shape | ReadonlyArray<readonly [number, number]>

/** 收進一組的東西：物件、巢狀的陣列，或條件不成立時的空值，空值略過 */
export type ClayKid = Object3D | undefined | false | readonly ClayKid[]

/** 一組黏土工具：固定色、材質、幾何的快取、基本形、擺放與組合；位置以底面為準，長度以格子的外接圓半徑為 1，圓角與倒角由形狀的大小決定 */
export interface ClayTools {
  /** 黏土的固定色，取自色票的 CLAY */
  colors: Record<Camel<ClayTone>, string>
  /** 黏土材質：受光，粗糙度略低於 1，亮面帶一層柔和的光澤，extra 是發光這一些其他的參數，同一種顏色與參數共用一個 */
  clay: (hex: string, extra?: MeshStandardMaterialParameters) => MeshStandardMaterial
  /** 不受光的材質：發光的晶體與燈、螢幕上的光、臉上的筆畫與白浪用它，extra 是透明度這一些其他的參數，同一種顏色與參數共用一個 */
  flat: (hex: string, extra?: MeshBasicMaterialParameters) => MeshBasicMaterial
  /** 幾何快取：同一個鍵共用一個，第一次用到這個鍵時由 make 建出，素材自己算的曲面也經過這裡 */
  geometry: (key: string, make: () => BufferGeometry) => BufferGeometry
  /** three 內建的幾何，以類別名與建構的參數為鍵共用 */
  shape: <K extends keyof GeometryArgs>(kind: K, ...args: GeometryArgs[K]) => BufferGeometry
  /** 圓角方塊：寬、高、深沿 x、y、z，圓角是最短邊乘上 CLAY.round，x、y、z 是底面的中心 */
  box: (
    width: number,
    height: number,
    depth: number,
    hex: string,
    x?: number,
    y?: number,
    z?: number,
  ) => Mesh
  /** 細條：不修圓角的長方塊，窗櫺、壓條、線腳與齒飾這一些細到看不出圓角的東西用它，x、y、z 是底面的中心 */
  bar: (
    width: number,
    height: number,
    depth: number,
    hex: string,
    x?: number,
    y?: number,
    z?: number,
  ) => Mesh
  /** 輪廓往上擠出：俯看的輪廓擠出高 depth，輪廓的 x、y 對到世界的 x、-z，底面在 y = 0，key 是快取的名稱 */
  extrude: (key: string, outline: ClayOutline, depth: number, hex: string) => Mesh
  /** 側面的輪廓沿寬擠出：輪廓畫在 xy 平面，沿 z 擠出寬 depth，以 z = 0 為中心，拱起的橋面與欄杆這一些順著曲線的帶子用它；帶子彎曲時外接的方框量不出它的厚，厚 thick 由呼叫端給；沒有 key 時是一次性的形狀，物件釋放時一併釋放 */
  profile: (
    key: string | undefined,
    outline: ClayOutline,
    depth: number,
    thick: number,
    hex: string,
  ) => Mesh
  /** 圓角板：平放的薄板，俯看的角修圓，圓角是短邊乘上 CLAY.round，卡片、牌子與螢幕這一些薄的東西用它，x、y、z 是底面的中心 */
  plate: (
    width: number,
    thick: number,
    depth: number,
    hex: string,
    x?: number,
    y?: number,
    z?: number,
  ) => Mesh
  /** 圓柱，上半徑是 0 時是圓錐：上下的邊修圓，幾何以中心為準，繞軸轉時以中心為支點，x、y、z 是底面的中心，sides 是圓周分幾邊 */
  cylinder: (
    top: number,
    bottom: number,
    height: number,
    hex: string,
    x?: number,
    y?: number,
    z?: number,
    sides?: number,
  ) => Mesh
  /** 球：x、y、z 是球心，detail 是二十面體細分幾次 */
  ball: (radius: number, hex: string, x?: number, y?: number, z?: number, detail?: number) => Mesh
  /** 圓環：在 xy 平面上，正面朝 +z，由 +x 起逆時針轉 sweep 弧度，位置在原點；救生圈、滑輪、欄杆的環與臉上的弧線用它，沒有 skin 時是黏土材質 */
  ring: (radius: number, thick: number, hex: string, sweep?: number, skin?: Material) => Mesh
  /** 雙坡屋頂：三角柱，屋脊沿著深的方向，寬是左右兩坡的總寬，中心在原點，y 是底面 */
  gable: (width: number, depth: number, height: number, hex: string, y?: number) => Mesh
  /** 曲面板：寬 × 深的矩形依 heightAt 起伏的厚板，有頂面、往下 thick 的底面與四邊的側帶，位置以矩形的中心為準，曲面的屋頂、旗面與帆用它；同一個 key 要對到同一個起伏，grid 是 x 與 z 各分幾格 */
  sheet: (
    key: string,
    width: number,
    depth: number,
    thick: number,
    heightAt: (x: number, z: number) => number,
    hex: string,
    grid?: readonly [number, number],
  ) => Mesh
  /** 管子：沿著依序的點畫一條兩端開口的圓管，繩子、屋脊與管線用它；沒有 key 時是一次性的形狀，sides 是截面分幾邊 */
  tube: (
    key: string | undefined,
    points: ReadonlyArray<readonly [number, number, number]>,
    radius: number,
    hex: string,
    sides?: number,
  ) => Mesh
  /** 一根斜桿：由 from 到 to 的細方桿，桁架的斜撐、梯子與支架用它；一組的原點在兩端的中點，轉到兩端的方向 */
  strut: (
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    width: number,
    hex: string,
  ) => Group
  /** 一排窗的位置：一列 columns 扇、rows 列，左右以整排的中心置中，由下往上排；每一扇是相對於整排的中心與第一列的底的橫向與高 */
  paneSpots: (columns: number, rows: number, gapX: number, gapY: number) => Array<[number, number]>
  /** 一排窗：貼在 +z 面上的小方塊，厚是 CLAY.pane，z 是貼在哪一個 z，bottom 是最下一列的底，沒有 hex 時是固定色的窗 */
  windows: (
    columns: number,
    rows: number,
    width: number,
    height: number,
    z: number,
    bottom: number,
    gapX: number,
    gapY: number,
    hex?: string,
  ) => Mesh[]
  /** 側面的一排窗：和 windows 相同，貼在 +x 面上，x 是貼在哪一個 x */
  sideWindows: (
    columns: number,
    rows: number,
    width: number,
    height: number,
    x: number,
    bottom: number,
    gapZ: number,
    gapY: number,
    hex?: string,
  ) => Mesh[]
  /** 擺到 x、y、z，交出同一個物件 */
  put: <T extends Object3D>(object: T, x?: number, y?: number, z?: number) => T
  /** 一組：物件與巢狀的陣列收成一個 Group，空值略過 */
  group: (...kids: ClayKid[]) => Group
  /** 方形錐台：底面是寬 × 深的長方形，頂面比底面小 taper 成，1 時是四角錐，四邊對齊 x 與 z，x、y、z 是底面的中心；墩座、塔門、藏式的牆、四坡頂與四角錐用它 */
  frustum: (
    width: number,
    depth: number,
    height: number,
    taper: number,
    hex: string,
    x?: number,
    y?: number,
    z?: number,
  ) => Group
  /** 半球：底面在 y，圓頂與玻璃罩用 */
  hemisphere: (radius: number, hex: string, x: number, y: number, z: number) => Mesh
  /** 燈的材質：不受光，顏色由暗灰往金色走，level 是 0 到 1 的亮度 */
  lamp: (level: number) => MeshBasicMaterial
  /** 光暈：亮著時燈外一圈半透明的金色球，中心在 y，亮度愈高愈大、愈不透明，level 是 0 時沒有 */
  halo: (level: number, y: number) => Mesh | undefined
  /** 烘成一組：頂點不超過 limit 的小零件依材質接成網格，每一種材質畫一次，大的零件留著共用快取的幾何；接成的幾何是一次性的，交出同一個物件 */
  bake: <T extends Object3D>(holder: T, limit: number) => T
  /** 釋放這組工具快取的材質與幾何，釋放之後這組工具不再使用 */
  dispose: () => void
}

/** 一格陸地：軸座標、平面上的位置與階 */
export interface LandTile extends HexCell {
  /** 平面的 x */
  x: number
  /** 平面的 y */
  y: number
  /** 階，0 是最低的一階，沉在水下的格子是 -1 */
  level: number
}

/** 版面上的一格：位置、階、顏色、所在的區與塊，與選取 */
export interface SceneCell extends LandTile {
  /** 資料色，沉在水下的格子以它透出水面 */
  color: string
  /** 所在的區，區與區之間畫粗界線 */
  region: string
  /** 區裡的哪一塊，同一區裡塊與塊之間畫細界線 */
  plot: number
  /** 選取時畫外框 */
  picked: boolean
}

/** 陸地每格一個像素的貼圖 */
export interface LandBoard {
  /** 第 0 個像素那一格的 q 與 r */
  origin: [number, number]
  /** 資料色，第四個位元組記這一格有沒有顏色 */
  color: DataTexture
  /** 階與三組界線 */
  meta: DataTexture
  /** 一格在貼圖資料裡的起點 */
  texel: (cell: HexCell) => number
}

/** 陸地的著色器收的值 */
export type LandUniforms = {
  /** 每格一個像素，資料色 */
  color: IUniform<DataTexture | null>
  /** 每格一個像素，階、界線與選取的外框 */
  meta: IUniform<DataTexture | null>
  /** 貼圖第 0 個像素那一格的 q 與 r */
  origin: IUniform<Vector2>
  /** 格子外接圓的半徑 */
  radius: IUniform<number>
  /** 第 0 階的頂 */
  floor0: IUniform<number>
  /** 一階的高 */
  rise: IUniform<number>
  /** 水面的高度 */
  sea: IUniform<number>
  /** 指向光的方向 */
  sun: IUniform<Vector3>
  /** 指向相機的方向 */
  eye: IUniform<Vector3>
  /** 這個時刻整片陸地乘上的色調，中午是 1 */
  tint: IUniform<Vector3>
  /** 粗界線的顏色 */
  borderInk: IUniform<Color>
  /** 選取的光的顏色 */
  focusInk: IUniform<Color>
  /** 選取的光明滅到哪裡，0 到 1 */
  pulse: IUniform<number>
}

/** 陸地的材質：著色器收的值有名稱與型別 */
export interface LandMaterial extends ShaderMaterial {
  /** 著色器收的值 */
  uniforms: LandUniforms
}

/** 距離貼圖包住的範圍與解析度 */
export interface FieldBox {
  /** 左下角的世界 x */
  x0: number
  /** 左下角的世界 z */
  z0: number
  /** 一個像素是幾個世界單位 */
  texel: number
  /** 寬的像素數 */
  wide: number
  /** 高的像素數 */
  tall: number
}

/** 沉在水下的格子的顏色 */
export interface SeabedMap {
  /** 第 0 個像素那一格的 q 與 r */
  origin: [number, number]
  /** 每格一個像素，第四個位元組是 255 表示那一格沉在水下 */
  texture: DataTexture
}

/** 水面的著色器收的值 */
export type WaterUniforms = {
  /** 秒，舞台每一個影格寫入，減少動態時停在當下 */
  time: IUniform<number>
  /** 到最近陸地的距離，0 到 1 對應 0 到 reach */
  field: IUniform<DataTexture | null>
  /** 遠處的薄霧幾成 */
  mist: IUniform<number>
  /** 星點與月光幾成 */
  stars: IUniform<number>
  /** 到版面上最近一格的距離，包含還沒有成為陸地的格子 */
  shoal: IUniform<DataTexture | null>
  /** xy 是距離貼圖左下角的世界 x、z，zw 是包住的寬與高 */
  fieldBox: IUniform<Vector4>
  /** 距離貼圖存到多遠，單位是世界單位 */
  reach: IUniform<number>
  /** 格子外接圓的半徑 */
  radius: IUniform<number>
  /** xy 是地圖中心的 x、z，z 是地圖的半徑 */
  mapDisc: IUniform<Vector3>
  /** 泡沫疊上去的比例 */
  foamAlpha: IUniform<number>
  /** 亮紋疊上去的比例 */
  glintAmount: IUniform<number>
  /** 每格一個像素，沉在水下的格子的顏色，第四個位元組是 1 表示有 */
  seabed: IUniform<DataTexture | null>
  /** 貼圖第 0 個像素那一格的 q 與 r */
  seabedOrigin: IUniform<Vector2>
  /** 格子的顏色透出水面幾成 */
  seabedTint: IUniform<number>
  /** 格子之間的水線佔格子半徑的幾成 */
  seabedLine: IUniform<number>
} & Record<SeaTone, IUniform<Color>>

/** 水面的材質：著色器收的值有名稱與型別 */
export interface WaterMaterial extends ShaderMaterial {
  /** 著色器收的值 */
  uniforms: WaterUniforms
}

/** 橋的造型，順序和建築風格相同 */
export type BridgePack =
  | 'balustrade'
  | 'statue'
  | 'gatehouse'
  | 'house'
  | 'covered'
  | 'suspension'
  | 'stucco'
  | 'horseshoe'
  | 'plank'
  | 'humpback'
  | 'slab'
  | 'moon'
  | 'beam'
  | 'aqueduct'
  | 'trestle'
  | 'pavilion'
  | 'teak'
  | 'chain'
  | 'bascule'
  | 'steelarch'
  | 'log'
  | 'mandapa'
  | 'pontoon'
  | 'causeway'
  | 'dingbu'
  | 'geumcheon'
  | 'qeswachaka'
  | 'cantilever'
  | 'guell'
  | 'pierslab'
  | 'boxgirder'
  | 'helix'

/** 橋各部分的顏色，由建築風格給；洞口裡的深色、草皮、博風板與旗這一些不隨風格變的取黏土的固定色 */
export interface BridgeColors {
  /** 橋身與橋面 */
  deck: string
  /** 柱、欄杆柱與燈柱 */
  post: string
  /** 繩、纜、扶手與拱石 */
  rope: string
  /** 牆、欄板與粉彩的橋身 */
  wall: string
  /** 屋頂、尖頂與雕像 */
  roof: string
  /** 燈、寶珠與光環 */
  ornament: string
}

/** 一種橋：造型與各部分的顏色 */
export interface BridgeStyle extends BridgeColors {
  /** 造型 */
  pack: BridgePack
}

/** 橋面的高：收到沿橋走了多遠，交出橋面頂的高 */
export interface BridgeRamp {
  /** 橋面在一個位置的高，單位是世界單位 */
  topAt: (along: number) => number
}

/** 拱起的橋面：高與斜率 */
export interface BridgeArch extends BridgeRamp {
  /** 橋面在一個位置的傾角，單位是弧度 */
  slopeAt: (along: number) => number
}

/** 沿著拱起的橋面的一條帶子 */
export interface BridgeBand {
  /** 帶子的頂比橋面高多少 */
  lift: number
  /** 帶子的厚 */
  tall: number
  /** 帶子的寬 */
  depth: number
  /** 中線離橋的中線多遠，沒有時在中線上 */
  shift?: number
}

/** 拱的形狀：半圓、圓弧在拱頂相交的尖拱、圓心之下再收回的馬蹄拱、拱高比半圓低的低拱 */
export type ArchKind = 'round' | 'pointed' | 'horseshoe' | 'segment'

/** 一個拱洞：輪廓，與圓弧的拱的圓心、半徑與起訖的角度，尖拱沒有圓心 */
export interface ArchPath {
  /** 拱洞的輪廓，是橋身輪廓裡的洞 */
  path: Path
  /** 拱的圓心，沿橋的位置與高 */
  centre?: [number, number]
  /** 拱的半徑 */
  radius?: number
  /** 拱起點的角度，單位是弧度 */
  start?: number
  /** 拱終點的角度，單位是弧度 */
  end?: number
}

/** 圓弧的拱洞：圓心、半徑與起訖的角度都有 */
export interface ArchCircle extends ArchPath {
  /** 拱的圓心，沿橋的位置與高 */
  centre: [number, number]
  /** 拱的半徑 */
  radius: number
  /** 拱起點的角度，單位是弧度 */
  start: number
  /** 拱終點的角度，單位是弧度 */
  end: number
}

/** 不落到水面的拱窗：圓弧的拱洞，加上兩端沿橋的位置 */
export interface ArchOpening extends ArchCircle {
  /** 一端沿橋的位置 */
  from: number
  /** 另一端沿橋的位置 */
  to: number
}

/** 晝夜的方式：依時鐘、循環，或固定在一個時刻 */
export type SkyMode = SkyChoice | 'cycle'

/** 晝夜的混合：時刻、混合的下一個時刻與往它混合幾成 */
export interface SkyBlend {
  /** 現在的時刻 */
  phase: SkyName
  /** 混合的下一個時刻 */
  toward: SkyName
  /** 往下一個時刻混合幾成，0 到 1 */
  amount: number
}

/** 物件的動畫，SCENE.motion 的鍵 */
export type MotionKind = 'idle' | 'flutter' | 'sway' | 'bob'

/** 地圖上點得到的物件種類，PICKS 的值 */
export type PickKind = 'holding' | 'loan' | 'flag' | 'flow' | 'station'

/** 點了選取一個物件時帶的資料：種類與識別 */
export type StagePick = [kind: PickKind, id: string | number]

/** 舞台上的一個物件：建好的 3D 物件與它的擺法 */
export interface StageObject {
  /** 建好的物件 */
  object: Object3D
  /** 站在哪一格的 q 與 r */
  cell?: [number, number]
  /** 沒有站在格子上時在平面上的位置，以格子半徑計 */
  at?: readonly [number, number]
  /** 浮在頂面之上的高，以格子半徑計，沒有時站在頂面 */
  lift?: number
  /** 轉向，單位是度 */
  turn?: number
  /** 放大的倍數 */
  scale?: number
  /** 接觸陰影的半徑，以格子半徑計，沒有時腳下沒有陰影 */
  shadow?: number
  /** 動畫的種類 */
  motion?: MotionKind
  /** 點了選取它的種類與識別 */
  pick?: StagePick
}

/** 物件的動畫：哪一種、靜止時的高與轉向，與錯開的相位 */
export interface ObjectMotion {
  /** 動畫的種類 */
  kind: MotionKind
  /** 靜止時的高 */
  top: number
  /** 靜止時的轉向，單位是弧度 */
  turn: number
  /** 錯開的相位，單位是圈 */
  phase: number
}

/** 標籤的種類，SCENE.label 的鍵：島名與物件名 */
export type LabelKind = 'island' | 'item'

/** 地圖上的一個標籤 */
export interface StageLabel {
  /** 標籤的種類 */
  kind: LabelKind
  /** 名稱 */
  text: string
  /** 第二行，沒有時只寫名稱 */
  sub?: string
  /** 平面的 x */
  x: number
  /** 平面的 y */
  y: number
  /** 所在的階，水上是 -1 */
  level: number
  /** 份量，大的先佔位置 */
  weight: number
  /** 一定要留：擺不下時推回畫面裡再試 */
  keep?: boolean
}

/** 一個標籤與它站的高 */
export interface LabelSpot extends StageLabel {
  /** 站的高，所在那一格的頂面加上這一種標籤站高的距離 */
  z: number
}

/** 擺到畫面上的一個標籤 */
export interface PlacedLabel extends LabelSpot {
  /** 畫面上的 x，單位是 CSS 像素 */
  x: number
  /** 畫面上的 y，單位是 CSS 像素 */
  y: number
  /** 第二行，只寫名稱時是空字串 */
  sub: string
  /** 兩行的間距，單位是像素 */
  gap: number
}

/** 沉下去的格子透出水面的強弱，SCENE.water.seabed.tint 的鍵 */
export type SeabedTint = 'strong' | 'faint'

/** 要畫的一批 */
export interface StageBatch {
  /** 版面上全部的格子，空的時畫一片海 */
  cells: readonly SceneCell[]
  /** 每一座橋兩端的平面位置 */
  bridges?: ReadonlyArray<readonly [readonly [number, number], readonly [number, number]]>
  /** 橋的造型與各部分的顏色，沒有時是第一種造型、色票的橋色 */
  bridge?: BridgeStyle
  /** 每一個物件 */
  objects?: readonly StageObject[]
  /** 每一個標籤，畫完一張之後由 place 擺 */
  labels?: readonly StageLabel[]
  /** dry 時取景看露出水面的格子，all 時沉下去的格子也框進來 */
  frame?: 'dry' | 'all'
  /** 沉下去的格子透出水面的強弱 */
  seabed?: SeabedTint
}

/** 畫面四邊被遮住的像素 */
export interface StageInset {
  /** 上 */
  top: number
  /** 右 */
  right: number
  /** 下 */
  bottom: number
  /** 左 */
  left: number
}

/** 畫一張的大小 */
export interface StageShot {
  /** 寬，單位是 CSS 像素 */
  width: number
  /** 高，單位是 CSS 像素 */
  height: number
  /** 像素密度 */
  ratio?: number
  /** 四周多留幾個格子半徑 */
  margin?: number
  /** 畫面四邊被遮住的像素，島放進剩下的範圍、置中 */
  inset?: StageInset
}

/** 擺標籤時的字與要避開的範圍 */
export interface LabelRoom {
  /** 每一種標籤的字級與第二行的字級，單位是像素 */
  sizes: Record<LabelKind | 'sub', number>
  /** 一段字畫出來的寬，含字距與描邊，由畫字的一方量，沒有時以字數乘字級估 */
  measure?: (kind: LabelKind | 'sub', text: string) => number
  /** 要避開的矩形，依序是左、上、右、下 */
  blocks?: ReadonlyArray<readonly [number, number, number, number]>
}

/** 舞台發出的事件：視角改變要重拍一張、點到物件的種類與識別、主要的時刻換了 */
export type StageEvent =
  | [type: 'view']
  | [type: 'pick', kind: PickKind, id: string | number]
  | [type: 'phase', phase: SkyName]

/** 建舞台的選項 */
export interface StageOptions {
  /** 畫在這張畫布上，沒有時建一張離開畫面的畫布，拍成圖片用 */
  canvas?: HTMLCanvasElement
  /** 發出事件，有畫布也有它時舞台處理地圖上的手勢、晝夜的時鐘與動畫 */
  emit?: (...event: StageEvent) => void
}

/** 兩根手指在畫面上量到的 */
export interface StagePair {
  /** 兩指之間的距離，單位是像素 */
  spread: number
  /** 兩指連線的方向，單位是弧度 */
  angle: number
  /** 每一根手指的高，單位是像素 */
  heights: readonly [number, number]
}

/** 兩指的手勢：zoom 是張開與捏合，twist 是繞著轉，tilt 是一起上下拖曳 */
export type StagePairKind = 'zoom' | 'twist' | 'tilt'

/** 舞台的視角：手勢與按鍵疊在預設取景上的平移、縮放與轉向 */
export interface StageView {
  /** 島在畫面上平移的像素 */
  pan: readonly [number, number]
  /** 放大的倍數 */
  zoom: number
  /** 偏航多轉的弧度 */
  turn: number
  /** 俯仰多轉的弧度 */
  tilt: number
}

/** 舞台這一次畫的東西，換下一批時整組釋放 */
export interface StageDrawing {
  /** 陸地的板、橋、物件與接觸陰影 */
  group: Group
  /** 陸地每格一個像素的貼圖 */
  board: LandBoard
  /** 到陸地的距離貼圖 */
  field: DataTexture
  /** 到版面上每一格的距離貼圖 */
  shoal: DataTexture
  /** 沉在水下的格子的顏色 */
  bed: DataTexture
  /** 地圖的中心 */
  centre: Vector3
  /** 取景的格子 */
  framed: readonly SceneCell[]
  /** 每一個標籤與它站的高 */
  spots: LabelSpot[]
  /** 帶動畫的物件與它的動畫 */
  motions: Map<Object3D, ObjectMotion>
  /** 帶選取資料的物件與它的選取資料 */
  picks: Map<Object3D, StagePick>
}

/** 舞台的操作 */
export interface Stage {
  /** 換一批要畫的東西 */
  draw: (batch: StageBatch) => void
  /** 換晝夜的方式，畫過時立刻重畫一張，系統要求減少動態時循環改依時鐘 */
  setSky: (mode: SkyMode) => void
  /** 依寬高擺好相機再畫一張：沒有畫布時交出 PNG 的 data URL，有畫布與還沒有畫過時沒有 */
  shoot: (frame: StageShot) => string | undefined
  /** 標籤擺到上一張圖上，交出擺得下的標籤 */
  place: (room: LabelRoom) => PlacedLabel[]
  /** 按鍵的視角指令：轉、縮放或歸位，steps 是轉或縮放幾步，負的是反方向 */
  steer: (kind: 'turn' | 'zoom' | 'home', steps?: number) => void
  /** 釋放繪製器、共用的材質、水面、橋的黏土工具與 WebGL 環境 */
  dispose: () => void
}

/** 縮圖相機的方向：都是單位向量 */
export interface ThumbAxes {
  /** 指向相機 */
  back: Vector3
  /** 畫面的右方 */
  right: Vector3
  /** 畫面的上方 */
  up: Vector3
}

/** 縮圖的拍法，欄位和 THUMB.shots 的每一種相同 */
export interface ThumbShot {
  /** 邊長，單位是 CSS 像素 */
  size?: number
  /** 外框佔畫面的幾成 */
  fill?: number
  /** 對準的點，有它時視野的半邊長是 half，裁出頭貼這一些局部 */
  focus?: readonly [number, number, number]
  /** 視野的半邊長，沒有時是外框的半邊長除以 fill */
  half?: number
  /** 為 true 時物件轉到正對相機，臉、卡面與螢幕朝 +z 的物件用它 */
  frontal?: boolean
  /** 俯仰，單位是弧度，沒有時和舞台相同 */
  pitch?: number
}

/** 縮圖相機 */
export interface ThumbCamera {
  /** 拍一張，交出一張 2D 畫布，邊長是 size 乘上像素密度；瀏覽器給不出畫布的 2D 繪圖時拋出錯誤 */
  shot: (object: Object3D, options?: ThumbShot) => HTMLCanvasElement
  /** 釋放繪製器與它的 WebGL 環境 */
  dispose: () => void
}

/** 救生站的小屋與高腳的顏色：牆、帶、屋頂與高腳 */
export interface StationTones {
  /** 牆 */
  wall: string
  /** 一圈帶 */
  band: string
  /** 屋頂 */
  roof: string
  /** 高腳 */
  post: string
}

/** 救生站要的資料 */
export interface LifeguardInput {
  /** 吊板的每一格吊著救生圈或空著 */
  slots: readonly boolean[]
  /** 風格的顏色，沒有時是白牆紅頂的木屋 */
  tones?: StationTones
}

/** 站點的每一種素材的建模函式 */
export interface StationKit {
  /** 救生站：高腳、平台與欄杆、小屋、屋頂的旗、梯子與吊板 */
  lifeguard: (input: LifeguardInput) => Group
  /** 救生圈：紅白相間的環，每一段白色的中間綁一圈繩 */
  lifebuoy: (radius?: number) => Group
}

/** 樹與灌木收的資料 */
export interface PlantInput {
  /** 大小的倍數 */
  size?: number
  /** 葉色，沒有時是那一種植物的固定色 */
  leaf?: string
}

/** 民宅收的資料 */
export interface HouseInput {
  /** 大小的倍數 */
  size?: number
  /** 屋頂的顏色，沒有時是珊瑚紅 */
  roof?: string
}

/** 雲收的資料 */
export interface CloudInput {
  /** 大小的倍數 */
  size?: number
  /** 為 true 時是灰的雨雲，底下垂著雨絲 */
  rain?: boolean
  /** 指定的顏色，沒有時雨雲是深灰、晴雲是牆色 */
  color?: string
}

/** 造景的每一種素材的建模函式 */
export interface SceneryKit {
  /** 闊葉樹：樹幹與一大一小的樹冠 */
  tree: (input?: PlantInput) => Group
  /** 針葉樹：樹幹與上下疊起的圓錐 */
  conifer: (input?: PlantInput) => Group
  /** 棕櫚：往一側彎的樹幹、一圈下垂的葉與椰子 */
  palm: (input?: PlantInput) => Group
  /** 灌木：擠在一起的球 */
  bush: (input?: PlantInput) => Group
  /** 民宅：小屋、屋頂、門、窗、台階與煙囪 */
  house: (input?: HouseInput) => Group
  /** 雲：球疊成的一朵，雨雲底下垂著雨絲 */
  cloud: (input?: CloudInput) => Group
}

/** 造景的種類，世界依格子的雜湊挑一種種在陸地上 */
export type SceneryKind = keyof SceneryKit

/** 兩手的姿勢：垂著、捧在身前、右手握著、右手舉高、兩手舉高歡呼 */
export type PoseKind = 'rest' | 'hold' | 'grip' | 'raise' | 'cheer'

/** 手的畫法的鍵：掌、鰭、翅膀與金屬的手臂 */
export type ArmKind = 'paw' | 'flipper' | 'wing' | 'metal'

/** 喙的畫法的鍵 */
export type BeakKind = 'penguin' | 'owl'

/** 五官畫在哪裡：臉上或面罩的螢幕上 */
export type FaceKind = 'eyes' | 'screen'

/** 耳朵的樣子：往兩側壓平、往後倒、直立、一隻往下折與垂到臉旁 */
export type EarPose = 'flat' | 'back' | 'up' | 'fold' | 'droop'

/** 表情帶動的部件：耳朵、尾巴、頭與四肢換成的樣子 */
export interface MoodPose {
  /** 耳朵，沒有時是平常的樣子 */
  ears?: EarPose
  /** 尾巴豎起或繞到身前，沒有時是平常的樣子 */
  tail?: 'up' | 'front'
  /** 頭往殼裡縮一截 */
  tuck?: boolean
  /** 手腳縮短 */
  short?: boolean
}

/** 一個物種的骨架：顏色的鍵、身體與頭的尺寸、手與五官的畫法，以及有哪些部件 */
export interface CharacterRig {
  /** 毛色 */
  fur: Camel<FigureTone>
  /** 淺色：肚子、口鼻、內耳與掌 */
  light: Camel<FigureTone>
  /** 腳的顏色 */
  foot: Camel<FigureTone>
  /** 身體的中心的 x、y、z 與三軸的半徑 */
  body: readonly [number, number, number, number, number, number]
  /** 頭的中心的 x、y、z 與半徑 */
  head: readonly [number, number, number, number]
  /** 右肩的位置，左肩是 x 取負 */
  shoulder: readonly [number, number, number]
  /** 手的畫法 */
  arm: ArmKind
  /** 五官畫在哪裡 */
  face: FaceKind
  /** 頭的前面一片弧面的深色面罩、胸前一塊小螢幕，兩側是耳機 */
  visor?: boolean
  /** 耳朵的畫法：圓耳、熊耳、三角形的尖耳或直立的長耳，沒有時沒有耳朵 */
  ears?: 'round' | 'bear' | 'pointed' | 'long'
  /** 耳朵放大的倍數，沒有時是 1 */
  earScale?: number
  /** 耳朵的顏色，外耳與內耳都是它，沒有時外耳是毛色、內耳是淺色 */
  earTone?: Camel<FigureTone>
  /** 尖耳的耳尖的顏色，沒有時耳尖和外耳同色 */
  earTip?: Camel<FigureTone>
  /** 尾巴的畫法：往後拖的一段、一顆小球、往上彎成問號的長尾巴或蓬鬆的大尾巴，沒有時沒有尾巴 */
  tail?: 'otter' | 'ball' | 'curl' | 'brush'
  /** 喙的畫法，有喙時沒有嘴 */
  beak?: BeakKind
  /** 口鼻：圓的橢球或往前伸的尖口鼻，都有鼻頭，沒有時沒有口鼻 */
  muzzle?: 'round' | 'snout'
  /** 圓的口鼻的顏色，沒有時是淺色 */
  muzzleTone?: Camel<FigureTone>
  /** 鼻頭的顏色，沒有時是鼻子的固定色 */
  noseTone?: Camel<FigureTone>
  /** 口鼻兩側的鬍鬚 */
  whiskers?: boolean
  /** 鬍鬚的顏色，沒有時是白色 */
  whiskerTone?: Camel<FigureTone>
  /** 腮紅 */
  cheek?: boolean
  /** 淺色的肚子 */
  belly?: boolean
  /** 企鵝的白臉 */
  mask?: boolean
  /** 貓頭鷹的臉盤 */
  disc?: boolean
  /** 貓頭鷹頭頂的羽冠 */
  tufts?: boolean
  /** 胸前往下彎的羽紋 */
  chevrons?: boolean
  /** 額頭與背上深色的虎斑 */
  stripes?: boolean
  /** 頭頂與兩側深一階的斑 */
  spots?: boolean
  /** 兩顆門牙，嘴是微笑或張開笑時露出來 */
  teeth?: boolean
  /** 手臂與掌的顏色，沒有時手臂是毛色 */
  limbTone?: Camel<FigureTone>
  /** 兩片往外斜的眼圈的顏色，眼睛畫在眼圈上，沒有時沒有眼圈 */
  patches?: Camel<FigureTone>
  /** 肩上一圈帶子的顏色，沒有時沒有帶子 */
  saddle?: Camel<FigureTone>
  /** 背上的龜殼的顏色：圓拱的殼、殼面的盾片與一圈殼緣，沒有時沒有龜殼 */
  shell?: Camel<FigureTone>
  /** 虹膜的顏色：張開的眼睛多一圈虹膜，瞇眼時瞳孔是直的細縫，沒有時沒有虹膜 */
  iris?: Camel<FigureTone>
  /** 杏仁形的眼：張開的眼睛壓扁、外眼角往上斜 */
  almond?: boolean
  /** 這個物種的嘴：表情的嘴換成的形狀 */
  mouths?: Partial<Record<MouthShape, MouthShape>>
  /** 表情帶動的部件：每一種表情時耳朵、尾巴、頭與手腳的樣子 */
  moods?: Partial<Record<Expression, MoodPose>>
}

/** 配件的建法收到的骨架與角色的固定色 */
export interface WearContext {
  /** 骨架 */
  rig: CharacterRig
  /** 角色的固定色 */
  figure: Record<Camel<FigureTone>, string>
}

/** 配件的建法收到的工具：黏土工具加上身體的殼、胸前的一點、身體的一圈與救生站的模型 */
export interface WearTools extends ClayTools {
  /** 身體的一段殼：比身體大一點的橢球面，從身體的 from 成高包到 to 成高，0 是頂、1 是底 */
  band: (rig: CharacterRig, from: number, to: number, hex: string) => Mesh
  /** 胸前的一點：身體前緣在高度 y 的位置再往前 lift，扣子與領巾貼在這裡 */
  front: (rig: CharacterRig, y: number, lift?: number) => [number, number, number]
  /** 身體的一圈：身體的殼在高度 y 的那一圈再放大 grow 倍的水平圓環，粗是 thick，領子、圍巾、壓線與腰帶用它 */
  hoop: (rig: CharacterRig, y: number, grow: number, thick: number, hex: string) => Mesh
  /** 站點的素材，救生圈共用它的模型 */
  station: StationKit
}

/** 拿著的道具：物件、握點、姿勢與用幾隻手 */
export interface HeldProp {
  /** 道具的物件 */
  object: Group
  /** 握點，物件自己的座標，兩手拿的握點在兩手中間 */
  grip: readonly [number, number, number]
  /** 拿著時的姿勢 */
  pose: PoseKind
  /** 用幾隻手，2 時兩手捧著，1 時拿在右手 */
  hands: 1 | 2
}

/** 一種配件的建法：收到配件的工具、骨架與角色的固定色，交出建好的配件 */
export type WearMaker<T> = (tools: WearTools, context: WearContext) => T

/** 配件的建模函式：依鍵建衣服、頭飾與道具 */
export interface WearKit {
  /** 一套罩在身體上的衣服，none 時沒有 */
  outfit: (kind: OutfitKind, context: WearContext) => Group | undefined
  /** 一種戴在頭上的頭飾，none 時沒有 */
  headwear: (kind: HeadwearKind, context: WearContext) => Group | undefined
  /** 一種道具連同握點、姿勢與用幾隻手，none 時沒有 */
  prop: (kind: PropKind, context: WearContext) => HeldProp | undefined
}

/** 表情的種類 */
export type Expression = 'smile' | 'focus' | 'worried' | 'panic' | 'cheer' | 'sleep' | 'wink'

/** 眼睛的形狀：圓眼、瞇眼、睜大、笑彎的弧與閉上的弧 */
export type EyeShape = 'dot' | 'narrow' | 'wide' | 'happy' | 'shut'

/** 張開的眼睛的形狀 */
export type OpenEye = Exclude<EyeShape, 'happy' | 'shut'>

/** 嘴的形狀：微笑、張開笑、小嘴、抿著、驚訝的圓、並排的小弧接成的 ω 與細長的弧 */
export type MouthShape = 'smile' | 'open' | 'small' | 'wavy' | 'o' | 'omega' | 'long'

/** 一種表情：左右眼的形狀、眉毛、嘴與汗 */
export interface FaceSpec {
  /** 左眼與右眼的形狀 */
  eyes: readonly [EyeShape, EyeShape]
  /** 眉毛：平的或內側往上，沒有時沒有眉毛 */
  brows?: 'flat' | 'worried'
  /** 嘴的形狀 */
  mouth: MouthShape
  /** 額角一滴汗 */
  sweat?: boolean
}

/** 一種臉的嘴的尺寸 */
export interface MouthSize {
  /** 微笑的弧的半徑與筆畫的粗 */
  smile: readonly [number, number]
  /** 張開笑的半圓的半徑 */
  open: number
  /** 小嘴的弧的半徑與筆畫的粗 */
  small: readonly [number, number]
  /** 抿著的弧的半徑與筆畫的粗 */
  wavy: readonly [number, number]
  /** 驚訝的圓：只給半徑時是實心的圓，再給外半徑時是圓環的內外半徑 */
  o: readonly [number, number?]
}

/** 手的畫法 */
export interface ArmSpec {
  /** 手臂的粗 */
  radius: number
  /** 前後壓扁成幾成 */
  squash: number
  /** 末端那顆掌的顏色：骨架的淺色或固定色的鍵，沒有時沒有掌 */
  palm?: 'light' | Camel<FigureTone>
  /** 手臂的顏色，沒有時是毛色 */
  color?: Camel<FigureTone>
}

/** 喙的畫法：圓錐與它貼在臉上的位置 */
export interface BeakSpec {
  /** 圓錐的底半徑 */
  radius: number
  /** 圓錐的長 */
  length: number
  /** 圓錐的邊數 */
  sides: number
  /** 往前轉的角度，單位是弧度 */
  tilt: number
  /** 貼在臉上的高，是頭的半徑的幾倍 */
  at: number
  /** 沿法向往外浮多少 */
  lift: number
}

/** 嘴貼在臉上的位置 */
export interface FaceMouth {
  /** 臉上的 x 與 y */
  at: readonly [number, number]
  /** 沿法向往外浮多少 */
  lift: number
}

/** 臉上的五官要的東西 */
export interface EyesFaceInput {
  /** 表情 */
  face: FaceSpec
  /** 骨架 */
  rig: CharacterRig
  /** 毛色 */
  fur: string
  /** 頭的半徑 */
  hr: number
  /** 把部件貼在臉上，朝著曲面的法向 */
  stick: <T extends Object3D>(mesh: T, x: number, y: number, lift?: number) => T
  /** 嘴的位置與往外浮多少，有喙時沒有嘴 */
  mouth: FaceMouth | undefined
}

/** 螢幕上的臉要的東西 */
export interface ScreenFaceInput {
  /** 角色的部件，畫好的形狀加進這裡 */
  parts: ClayKid[]
  /** 表情 */
  face: FaceSpec
  /** 螢幕前面的中心 */
  at: readonly [number, number, number]
  /** 頭的半徑 */
  hr: number
}

/** 角色收的資料：物種、表情與穿戴 */
export interface CharacterInput {
  /** 物種 */
  species: Species
  /** 表情，沒有時是微笑 */
  expression?: Expression
  /** 衣服，沒有時不穿 */
  outfit?: OutfitKind
  /** 頭飾，沒有時不戴 */
  headwear?: HeadwearKind
  /** 道具，沒有時不拿 */
  prop?: PropKind
}

/** 角色的建模函式 */
export interface CharacterKit {
  /** 一個角色：骨架、五官、衣服、頭飾與道具，userData.head 是頭的中心與半徑，頭貼依它取景 */
  character: (input: CharacterInput) => Group
}

/** 插圖的零件的建法收到的工具：黏土工具加上造景的素材 */
export interface IllustrationTools extends ClayTools {
  /** 造景的素材，房子共用它的民宅 */
  scenery: SceneryKit
}

/** 插圖的零件收的顏色，沒有時各零件取自己的固定色 */
export interface IllustrationTones {
  /** 主色 */
  tone?: string
  /** 副色 */
  alt?: string
  /** 柱列的橫線往下壓多深，0 到 1 */
  depth?: number
}

/** 一種插圖的零件的建法：收到工具與顏色，交出建好的零件 */
export type IllustrationPart<T> = (tools: IllustrationTools, tones: IllustrationTones) => T

/** 建好的底座：物件與主體站的頂高 */
export interface IllustrationStand {
  /** 底座的物件 */
  object: Group
  /** 主體站的頂高 */
  top: number
}

/** 底座依類別分組的鍵 */
export interface IllustrationBaseKeys {
  /** 檯座，none 是沒有底座 */
  stage: 'none' | 'plinth' | 'pedestal' | 'cushion'
  /** 自然 */
  nature: 'rock' | 'island'
  /** 家具 */
  furniture: 'stand' | 'tray'
}

/** 主體依類別分組的鍵 */
export interface IllustrationBodyKeys {
  /** 財務 */
  money: 'card' | 'coins' | 'bars' | 'growth' | 'safe' | 'piggy' | 'candles'
  /** 榮譽 */
  honor: 'medal' | 'trophy' | 'pennant' | 'crown' | 'shield' | 'star'
  /** 地方 */
  places: 'temple' | 'lighthouse' | 'house'
  /** 器具 */
  gadgets: 'phone' | 'plane' | 'cart' | 'pump'
}

/** 底座的鍵 */
export type IllustrationBase = IllustrationBaseKeys[keyof IllustrationBaseKeys]

/** 主體的鍵 */
export type IllustrationBody = IllustrationBodyKeys[keyof IllustrationBodyKeys]

/** 裝飾的鍵，none 是沒有裝飾 */
export type IllustrationAccent =
  'none' | 'sparkle' | 'gem' | 'ribbon' | 'flag' | 'up' | 'down' | 'chip' | 'check'

/** 一張插圖收的資料：零件的鍵與顏色 */
export interface IllustrationInput {
  /** 底座，沒有時沒有底座 */
  base?: IllustrationBase
  /** 主體 */
  body: IllustrationBody
  /** 裝飾，沒有時沒有裝飾 */
  accent?: IllustrationAccent
  /** 主體的主色 */
  tone?: string
  /** 主體的副色 */
  alt?: string
  /** 底座的顏色 */
  baseTone?: string
  /** 裝飾的顏色 */
  accentTone?: string
  /** 柱列的橫線往下壓多深，0 到 1 */
  depth?: number
}

/** 插圖的建模函式 */
export interface IllustrationKit {
  /** 一張插圖：底座、站在底座頂上的主體與主體右上的裝飾 */
  illustration: (input: IllustrationInput) => Group
}

/** 一個點的 x、y、z */
export type Point3 = readonly [number, number, number]

/** 一個點的 x、y */
export type Point2 = readonly [number, number]

/** 建築的規模的序號：0 是小、1 是中、2 是大 */
export type Rank = 0 | 1 | 2

/** 一種風格的部件的顏色，每一種風格的 tones 覆寫預設的其中幾個 */
export interface BuildingTones {
  /** 主牆 */
  wall: string
  /** 柱廊後的內牆與塔的第一段 */
  inner: string
  /** 牆的第二色 */
  alt: string
  /** 飾邊與簷口 */
  trim: string
  /** 屋頂 */
  roof: string
  /** 屋脊與脊飾 */
  ridge: string
  /** 腰帶與楣心 */
  band: string
  /** 柱上的橫樑 */
  lintel: string
  /** 柱身 */
  pillar: string
  /** 柱頭與托木 */
  bracket: string
  /** 台基 */
  base: string
  /** 窗玻璃 */
  window: string
  /** 窗框與門框 */
  frame: string
  /** 格扇、障子與花窗的格 */
  paper: string
  /** 窗旁的板 */
  shutter: string
  /** 牆上露明的木條 */
  timber: string
  /** 彩磚與彩繪 */
  tile: string
  /** 牆上的花 */
  flower: string
  /** 門板 */
  door: string
  /** 洞口的柱與橋樁 */
  post: string
  /** 洞口的橫樑 */
  beam: string
  /** 招牌 */
  sign: string
  /** 圓頂 */
  dome: string
  /** 多層屋頂上層的顏色，沒有時和屋頂同色 */
  roof2?: string
  /** 頂飾與小飾 */
  ornament: string
  /** 煙囪 */
  chimney: string
  /** 橋面 */
  deck: string
  /** 橋的繩 */
  rope: string
}

/** 船用到的部件的顏色：風格的顏色補上預設，牆與飾邊是白色，其餘取黏土的固定色 */
export type BoatTones = Pick<
  BuildingTones,
  | 'wall'
  | 'trim'
  | 'alt'
  | 'roof'
  | 'ridge'
  | 'band'
  | 'timber'
  | 'door'
  | 'post'
  | 'beam'
  | 'sign'
  | 'ornament'
  | 'deck'
  | 'dome'
  | 'paper'
  | 'flower'
  | 'rope'
>

/** 船身的一端的線形 */
export interface HullEnd {
  /** 收窄段佔船長的幾成 */
  taper: number
  /** 收窄的曲線，半寬照 (1 - u^a)^b 收 */
  curve: readonly [number, number]
  /** 最末端剩下的半寬比例，0 是尖、大於 0 是方尾 */
  tip: number
  /** 船舷往這一端翹高多少 */
  rise: number
  /** 船底往這一端離水多高 */
  lift: number
  /** 愈大翹起愈集中在最末端 */
  power: number
}

/** 船身的線形，長度以船長為 1 */
export interface HullLine {
  /** 船長 */
  length: number
  /** 最寬處的半寬 */
  beam: number
  /** 船舯從船底到船舷的高 */
  depth: number
  /** 船底的半寬佔船舷半寬的幾成，愈大船底愈平 */
  bilge: number
  /** 甲板比船舷低多少 */
  bulwark: number
  /** 舷牆的厚 */
  thick: number
  /** 船尾 */
  stern: HullEnd
  /** 船頭 */
  bow: HullEnd
}

/** 一種船覆寫的線形：每一個欄位沒有時取預設的線形 */
export interface HullShape {
  /** 船長 */
  length?: number
  /** 最寬處的半寬 */
  beam?: number
  /** 船舯從船底到船舷的高 */
  depth?: number
  /** 船底的半寬佔船舷半寬的幾成 */
  bilge?: number
  /** 甲板比船舷低多少 */
  bulwark?: number
  /** 舷牆的厚 */
  thick?: number
  /** 船尾覆寫的線形 */
  stern?: Partial<HullEnd>
  /** 船頭覆寫的線形 */
  bow?: Partial<HullEnd>
}

/** 船身在一站的量 */
export interface HullStation {
  /** 沿船長的位置 */
  x: number
  /** 半寬 */
  wide: number
  /** 船舷的高 */
  top: number
  /** 船底的高 */
  bottom: number
  /** 甲板的高 */
  deck: number
}

/** 船身的哪一部分：吃水線以下、吃水線以上、甲板與船舷的線 */
export type HullPart = 'band' | 'shell' | 'deck' | 'stripe'

/** 縫成面的點與三角形 */
export interface HullSurface {
  /** 每一個點的 x、y、z 依序排開 */
  position: number[]
  /** 每一個三角形的點的序號 */
  index: number[]
}

/** 船身的上色：甲板色與船舷的線 */
export interface HullPaint {
  /** 甲板色，沒有時不鋪甲板 */
  deck: string | undefined
  /** 船舷的線：離船舷頂的上緣、下緣與顏色 */
  stripes?: ReadonlyArray<readonly [number, number, string]>
}

/** 帆的花紋：直條紋、十字、橫帶與斜十字 */
export type SailPattern = 'stripes' | 'cross' | 'band' | 'saltire'

/** 帆面上依序的角：左下、右下、右上、左上，三角帆的右上與左上是同一點 */
export type SailCorners = readonly [Point2, Point2, Point2, Point2]

/** 帆面的鼓起與花紋 */
export interface SailCloth {
  /** 中間鼓起多少 */
  belly?: number
  /** 花紋，沒有時整片一色 */
  pattern?: SailPattern
  /** 花紋的第二色，沒有時和帆同色 */
  ink?: string
}

/** 橫帆的形 */
export interface SquareSail extends SailCloth {
  /** 帆頂寬佔帆底寬的幾成 */
  taper?: number
}

/** 縱帆的桁 */
export interface ForeAftSail extends SailCloth {
  /** 每一根桁接起的角的序號，一端與另一端 */
  spars?: ReadonlyArray<readonly [0 | 1 | 2 | 3, 0 | 1 | 2 | 3]>
}

/** 一根桅的擺法 */
export interface MastOptions {
  /** 往船頭傾的弧度 */
  lean?: number
  /** 桅腳的半徑 */
  radius?: number
  /** 桅的顏色 */
  hex?: string
}

/** 一根繫橫帆的桅：帆的疊法 */
export interface SquareRigOptions {
  /** 最下一張帆的底 */
  foot?: number
  /** 最下一張帆的高 */
  tall?: number
  /** 最下一張帆的寬 */
  wide?: number
  /** 疊幾張 */
  count: number
  /** 帆的顏色 */
  hex: string
  /** 帆的花紋 */
  pattern?: SailPattern
  /** 花紋的第二色 */
  ink?: string
  /** 往船頭傾的弧度 */
  lean?: number
  /** 桅高，沒有時是最上一張帆之上再多一點 */
  height?: number
  /** 桅頂長旗的顏色，沒有時沒有長旗 */
  flag?: string
  /** 桅頂長旗的長 */
  flagLong?: number
}

/** 兩側的槳 */
export interface OarOptions {
  /** 槳伸出船舷多遠 */
  reach?: number
  /** 槳往後斜多少 */
  sweep?: number
  /** 槳的顏色 */
  hex?: string
}

/** 一艘船的建模工具：黏土工具加上量船身的高與寬，與建船身、桅與帆、槳與小零件，座標以船長為 1 */
export interface VesselTools extends ClayTools {
  /** 風格的顏色 */
  tone: BoatTones
  /** 船身色 */
  hull: string
  /** 船身的線形 */
  line: HullLine
  /** 船舷在 x 的高 */
  topAt: (x: number) => number
  /** 甲板在 x 的高 */
  deckAt: (x: number) => number
  /** 船殼在 x、高 y 處的半寬 */
  sideAt: (x: number, y: number) => number
  /** 沿著船身的艙樓：俯看的輪廓順著船舷從 from 到 to，往內縮 inset，往上擠出 tall */
  castle: (from: number, to: number, y: number, tall: number, hex: string, inset: number) => Mesh
  /** 兩側的槳：從船舷往外、往後斜進水面，xs 是每一支槳在船舷的 x */
  oars: (xs: readonly number[], options?: OarOptions) => Group[]
  /** 兩側船舷的圓盾，顏色依序輪替 */
  shields: (xs: readonly number[], hexes: readonly string[]) => Mesh[]
  /** 兩側船舷的一排砲門 */
  ports: (xs: readonly number[], y: number, hex: string) => Mesh[]
  /** 船頭兩側的一對眼睛 */
  eyes: (x: number, y: number, radius: number) => Mesh[]
  /** 一根桅與繫在它上面的東西：組的原點在桅腳，繫的東西以桅為 y 軸擺放 */
  rig: (x: number, height: number, parts: ClayKid, options?: MastOptions) => Group
  /** 橫帆：帆面轉成正對船頭、往前鼓起，貼在桅前，頂上一根橫桁 */
  square: (bottom: number, top: number, wide: number, hex: string, options?: SquareSail) => Group
  /** 一根繫橫帆的桅：帆由下往上疊，每一張比下一張矮一些、窄一些，桅頂可以繫長旗 */
  squareRig: (x: number, options: SquareRigOptions) => Group
  /** 縱帆：帆面在船的中線上，往 +z 鼓起，帆邊上的桁從一個角接到另一個角 */
  foreAft: (corners: SailCorners, hex: string, options?: ForeAftSail) => Group
  /** 硬帆：平的四邊形帆面，由下往上等距的帆骨橫過帆面，count 是帆面分成幾段 */
  junk: (corners: SailCorners, hex: string, ribs: string, count: number) => Group
  /** 船頭的三角帆：帆角、帆頂與帆尾，座標是船的座標 */
  jib: (tack: Point2, head: Point2, clew: Point2, hex: string) => Group
  /** 蟹爪帆：兩根桁從帆腳往上張開，夾著上緣往內凹的帆面 */
  claw: (x: number, y: number, size: number, hex: string, spar: string) => Group
  /** 長旗：桅頂往後飄的三角旗，以桅為 y 軸 */
  pennant: (y: number, hex: string, long: number) => Mesh
  /** 船尾的旗：一根旗桿與一面方旗 */
  ensign: (x: number, y: number, hex: string) => Group
  /** 側面的圓片：正面朝 ±z 的薄圓柱，中心在 x、y、z */
  disc: (radius: number, hex: string, x: number, y: number, z: number) => Mesh
  /** 一個坐著的人：袍子的身體、頭與帽 */
  crew: (x: number, z: number, y: number, robe: string) => Group
  /** 一條沿著點彎過去的細管，繩、索、頸與彩帶用它 */
  rope: (points: readonly Point3[], radius: number, hex: string) => Mesh
  /** 另一個船身：own 覆寫預設的線形，deck 是甲板色，沒有時不鋪甲板 */
  hullOf: (name: string, own: HullShape, deck: string | undefined) => Group
}

/** 一種風格的船型 */
export interface VesselSpec {
  /** 覆寫預設的船身線形 */
  line: HullShape
  /** 收到風格的顏色、黏土的固定色與船身色，交出甲板色與船舷的線 */
  paint: (tone: BoatTones, colors: ClayTools['colors'], hull: string) => HullPaint
  /** 收到船的建模工具與規模，交出船身以外的配備 */
  fit: (tools: VesselTools, rank: Rank) => ClayKid[]
}

/** 船收的資料 */
export interface BoatInput {
  /** 從 0 起的規模，0 是小、1 是中、2 是大 */
  tier: number
  /** 船身色 */
  hull: string
  /** 風格的顏色，帆、艙房與飾取它，沒有的部件取預設 */
  tones?: Partial<BoatTones>
  /** 建築風格，沒有對應的船型時是新古典的三桅帆船 */
  style?: StyleKey
}

/** 吊車收的資料 */
export interface CraneInput {
  /** 貨的顏色 */
  cargo: string
  /** 貨卸完了沒有，卸完時吊臂收平、貨放在地上 */
  cleared?: boolean
}

/** 燈塔收的資料 */
export interface LighthouseInput {
  /** 燈的亮度，0 到 1 */
  glow: number
}

/** 旗收的資料 */
export interface FlagInput {
  /** 旗的顏色 */
  cloth: string
}

/** 港口的每一種素材的建模函式 */
export interface HarborKit {
  /** 船：照風格的船型，整艘照規模放大，船尾拖一道白浪 */
  boat: (input: BoatInput) => Group
  /** 吊車：底座、桁架的塔身、駕駛室、吊臂、吊鉤與貨 */
  crane: (input: CraneInput) => Group
  /** 燈塔：台座、紅白相間的塔身、看台、燈室與屋頂 */
  lighthouse: (input: LighthouseInput) => Group
  /** 旗：石座、旗桿、頂上的金球與一面飄動的旗 */
  flag: (input: FlagInput) => Group
}

/** 旋轉體的輪廓：洋蔥頂、球根圓頂、鐘形頂、玉米形的塔與拋物線的細塔 */
export type ProfileKind = 'onion' | 'bulb' | 'bell' | 'prang' | 'parabola'

/** 洞口頂的形：平頂、半圓拱、尖拱、馬蹄拱與四心扁拱 */
export type ArchForm = 'round' | 'pointed' | 'horseshoe' | 'tudor'

/** 斜屋頂的形 */
export type RoofKind =
  | 'pediment'
  | 'mansard'
  | 'steep'
  | 'cross'
  | 'saddle'
  | 'dormer'
  | 'tile'
  | 'terrace'
  | 'hip'
  | 'swallow'
  | 'irimoya'
  | 'thatch'
  | 'domed'
  | 'onion'
  | 'gorge'
  | 'tent'
  | 'chhatri'
  | 'tiered'
  | 'golden'
  | 'stepgable'
  | 'setback'
  | 'turf'
  | 'shala'
  | 'mudspire'
  | 'crest'
  | 'horsehead'
  | 'paljak'
  | 'ichu'
  | 'queenanne'
  | 'dragon'
  | 'rooftop'
  | 'folded'
  | 'solar'

/** 平頂的收邊的形 */
export type TopKind =
  | 'cornice'
  | 'balustrade'
  | 'pinnacle'
  | 'battlement'
  | 'coping'
  | 'rounded'
  | 'parapet'
  | 'merlon'
  | 'eave'
  | 'cavetto'
  | 'arcade'
  | 'kokoshnik'
  | 'kiosk'
  | 'naga'
  | 'penbe'
  | 'stepped'
  | 'zigzag'
  | 'rubble'
  | 'kudu'
  | 'cones'
  | 'almena'
  | 'cresting'
  | 'wave'
  | 'beamend'
  | 'planter'

/** 牆面的飾的形 */
export type WallKind =
  | 'pilaster'
  | 'bay'
  | 'buttress'
  | 'timber'
  | 'boards'
  | 'clapboard'
  | 'bougainvillea'
  | 'zellige'
  | 'frame'
  | 'brick'
  | 'wainscot'
  | 'weave'
  | 'relief'
  | 'banded'
  | 'logs'
  | 'inlay'
  | 'gilded'
  | 'battered'
  | 'quoined'
  | 'fluted'
  | 'drystone'
  | 'koshta'
  | 'toron'
  | 'talud'
  | 'whitewash'
  | 'dancheong'
  | 'ashlar'
  | 'polychrome'
  | 'trencadis'
  | 'curtain'
  | 'boardmarked'
  | 'diagrid'

/** 柱的形 */
export type ColumnKind =
  | 'ionic'
  | 'paired'
  | 'cluster'
  | 'post'
  | 'pier'
  | 'round'
  | 'slender'
  | 'doric'
  | 'pillar'
  | 'stone'
  | 'stilt'
  | 'papyrus'
  | 'impost'
  | 'jug'
  | 'baluster'
  | 'lotus'
  | 'bracket'
  | 'brickpier'
  | 'reeded'
  | 'menhir'
  | 'yali'
  | 'serpent'
  | 'castiron'
  | 'bone'
  | 'pilotis'
  | 'vpier'
  | 'branch'

/** 窗的形 */
export type WindowKind =
  | 'hooded'
  | 'ornate'
  | 'lancet'
  | 'mullioned'
  | 'cross'
  | 'shutter'
  | 'horseshoe'
  | 'shuttered'
  | 'lattice'
  | 'barred'
  | 'shoji'
  | 'louver'
  | 'slit'
  | 'triple'
  | 'nalichnik'
  | 'jali'
  | 'flame'
  | 'trapezoid'
  | 'sash'
  | 'strip'
  | 'fret'
  | 'leak'
  | 'changho'
  | 'niche'
  | 'baywindow'
  | 'whiplash'
  | 'ribbon'
  | 'coffer'
  | 'pod'

/** 門的形 */
export type DoorKind =
  | 'pedimented'
  | 'arched'
  | 'pointed'
  | 'tudor'
  | 'horseshoe'
  | 'paneled'
  | 'plain'
  | 'studded'
  | 'framed'
  | 'sliding'
  | 'pylon'
  | 'mosaic'
  | 'carved'
  | 'iwan'
  | 'flamed'
  | 'valance'
  | 'stoop'
  | 'sunburst'
  | 'trilithon'
  | 'dvara'
  | 'maw'
  | 'mentou'
  | 'taegeuk'
  | 'doublejamb'
  | 'guimard'
  | 'glide'

/** 台基的形 */
export type BaseKind = 'slab' | 'steps' | 'platform' | 'granite' | 'stilts' | 'andenes'

/** 頂飾的形 */
export type CrownKind =
  | 'rotunda'
  | 'onion'
  | 'steeple'
  | 'turret'
  | 'vane'
  | 'cupola'
  | 'dome'
  | 'minaret'
  | 'rings'
  | 'ridge'
  | 'finial'
  | 'tiers'
  | 'obelisk'
  | 'ribdome'
  | 'kremlin'
  | 'bulb'
  | 'chedi'
  | 'banner'
  | 'windmill'
  | 'spire'
  | 'dolmen'
  | 'kalasha'
  | 'egg'
  | 'brazier'
  | 'stonepagoda'
  | 'intihuatana'
  | 'clock'
  | 'mosaicspire'
  | 'cube'
  | 'ventilator'
  | 'turbine'

/** 門廊的形 */
export type PorchKind =
  | 'portico'
  | 'pergola'
  | 'veranda'
  | 'canopy'
  | 'pylon'
  | 'karahafu'
  | 'marquise'
  | 'slabhood'
  | 'shell'

/** 煙囪的形 */
export type ChimneyKind = 'plain' | 'stack' | 'ondol' | 'twist'

/** 高樓的輪廓 */
export type TowerKind =
  | 'capitol'
  | 'helm'
  | 'spire'
  | 'gatehouse'
  | 'stave'
  | 'steeple'
  | 'campanile'
  | 'minaret'
  | 'meru'
  | 'pagoda'
  | 'belltower'
  | 'fivestorey'
  | 'obelisk'
  | 'cascade'
  | 'tented'
  | 'minar'
  | 'prang'
  | 'dzong'
  | 'mill'
  | 'skyscraper'
  | 'monolith'
  | 'gopuram'
  | 'sankore'
  | 'ehecatl'
  | 'paifang'
  | 'gongsimdon'
  | 'torreon'
  | 'clocktower'
  | 'sagrada'
  | 'stairtower'
  | 'trellick'
  | 'vforest'

/** 大樓的輪廓 */
export type HqKind =
  | 'exchange'
  | 'palace'
  | 'cathedral'
  | 'jetty'
  | 'lodge'
  | 'mansion'
  | 'cubes'
  | 'kasbah'
  | 'longhouse'
  | 'citygate'
  | 'tulou'
  | 'keep'
  | 'pylon'
  | 'greatdome'
  | 'onions'
  | 'mausoleum'
  | 'prasat'
  | 'potala'
  | 'canal'
  | 'ziggurat'
  | 'stonehenge'
  | 'vimana'
  | 'djenne'
  | 'templomayor'
  | 'ancestral'
  | 'gyeonghoeru'
  | 'sacsayhuaman'
  | 'crystal'
  | 'batllo'
  | 'dessau'
  | 'cityhall'
  | 'biodome'

/** 建築類型：柱廊殿、大廳、廠房、高樓、圓頂觀測站、大樓與礦坑 */
export type BuildingFamily = 'bank' | 'hall' | 'fab' | 'tower' | 'dome' | 'hq' | 'mine'

/** 一種建築風格：每一種部件用哪一個形與屋頂的陡度、橋的造型，以及和預設不同的部件顏色 */
export interface BuildingStyle {
  /** 斜屋頂 */
  roof: RoofKind
  /** 乘上建築類型給的屋頂高 */
  pitch: number
  /** 平頂的收邊 */
  top: TopKind
  /** 牆面的飾 */
  wall: WallKind
  /** 柱 */
  column: ColumnKind
  /** 窗 */
  window: WindowKind
  /** 門 */
  door: DoorKind
  /** 台基 */
  base: BaseKind
  /** 頂飾，高樓或大樓的頂上、觀測站的台座角上與礦坑的門框上都有 */
  crown: CrownKind
  /** 門廊 */
  porch: PorchKind
  /** 煙囪，沒有時沒有煙囪 */
  chimney?: ChimneyKind
  /** 高樓的輪廓 */
  tower: TowerKind
  /** 大樓的輪廓 */
  hq: HqKind
  /** 為 true 時洞口的門框是圓柱，橫樑上有一片小屋頂 */
  gate: boolean
  /** 橋的造型 */
  bridge: BridgePack
  /** 收到黏土的固定色與裝飾色，交出和預設不同的部件顏色 */
  tones: (colors: ClayTools['colors'], accent: string) => Partial<BuildingTones>
}

/** 一種風格配上一個裝飾色的部件：每一個部件交出一組物件，原點在部件的底面中心，正面朝 +z */
export interface BuildingParts {
  /** 部件的顏色 */
  tones: BuildingTones
  /** 平頂的收邊高出頂面多少，頂飾與招牌站在它上面 */
  rise: number
  /** 斜屋頂：width 左右、depth 前後與 height 簷口到屋脊，height 乘上風格的陡度，簷口在 y = 0 */
  roof: (width: number, depth: number, height: number) => Group
  /** 平頂的收邊，底在 y = 0 */
  top: (width: number, depth: number) => Group
  /** 台基，高是建築類型給的高乘上台基的倍數，頂在 lift 交出的高 */
  base: (width: number, depth: number, height: number) => Group
  /** 台基實際的高，台基上的東西站在這個高 */
  lift: (height: number) => number
  /** 頂飾，底在 y = 0 */
  crown: (radius: number) => Group
  /** 門廊，柱站在前緣 */
  porch: (width: number, depth: number, height: number) => Group
  /** 一座高樓，底在 y = 0 */
  tower: (rank: Rank) => Group
  /** 一棟大樓，底在 y = 0 */
  hq: (rank: Rank) => Group
  /** 一排柱，每一根擺到它的 x，z 是柱的 z，y 是柱底 */
  columns: (xs: readonly number[], z: number, y: number, height: number, radius: number) => Group[]
  /** 一扇門，z 是正面，y 是底，x 是中心 */
  door: (width: number, height: number, z: number, y?: number, x?: number) => Group
  /** 正面的一排窗，一列一列由下往上排，x 是整排的中心 */
  windows: (
    columns: number,
    rows: number,
    width: number,
    height: number,
    z: number,
    bottom: number,
    gapX: number,
    gapY: number,
    x?: number,
  ) => Group[]
  /** 側面的一排窗，貼在 x 的那一面上，x 是正的時朝 +x、負的時朝 -x，z 是整排的中心 */
  sideWindows: (
    columns: number,
    rows: number,
    width: number,
    height: number,
    x: number,
    bottom: number,
    gapZ: number,
    gapY: number,
    z?: number,
  ) => Group[]
  /** 牆面的飾，貼在一塊牆的前、後、右、左 */
  wall: (
    width: number,
    height: number,
    depth: number,
    x?: number,
    y?: number,
    z?: number,
  ) => Group[]
  /** 煙囪，沒有煙囪的風格沒有 */
  chimney: (x: number, y: number, z: number, height: number) => Group | undefined
  /** 洞口的門框：柱、橫樑與深色的洞口，橫樑上一片這個風格的小屋頂與頂飾，底在 y = 0 */
  gate: (width: number, height: number) => Group
}

/** 一塊樓的位置、顏色與窗：高樓與大樓的每一段用它 */
export interface MassOptions {
  /** 中心的 x */
  x?: number
  /** 底的 y */
  y?: number
  /** 中心的 z */
  z?: number
  /** 牆的顏色，沒有時是主牆 */
  hex?: string
  /** 窗有幾列，0 時不開窗 */
  rows?: number
  /** 正面一列幾扇，0 時正面不開窗 */
  columns?: number
  /** 側面一列幾扇，沒有時和正面相同 */
  sides?: number
  /** 一扇窗的寬與高 */
  pane?: readonly [number, number]
  /** 窗從多高開始平均分 */
  floor?: number
}

/** 一棟建築收的資料 */
export interface BuildingInput {
  /** 建築風格 */
  style: StyleKey
  /** 建築類型 */
  family: BuildingFamily
  /** 從 0 起的規模，超過時用最大的一種 */
  tier: number
  /** 裝飾色，每一種風格都出現在某個部件上 */
  accent: string
}

/** 建築的建模函式 */
export interface BuildingsKit {
  /** 一棟建築：外層的縮放是 1，小零件已照材質烘成一組 */
  building: (input: BuildingInput) => Group
  /** 一種風格給建築以外的物件用的顏色，裝飾色固定是黏土的珊瑚紅 */
  otherTonesOf: (style: StyleKey) => BuildingTones
  /** 一種風格的橋：造型與各部分的顏色 */
  bridgeStyleOf: (style: StyleKey) => BridgeStyle
}

/** 一份色票建出的素材：色票、黏土工具、每一種素材的建模函式與釋放快取的 dispose */
export interface AssetKits {
  /** 色票 */
  palette: ScenePalette
  /** 每一種素材共用的黏土工具 */
  tools: ClayTools
  /** 站點 */
  station: StationKit
  /** 造景 */
  scenery: SceneryKit
  /** 衣服、頭飾與道具 */
  wear: WearKit
  /** 建築 */
  buildings: BuildingsKit
  /** 港口 */
  harbor: HarborKit
  /** 角色 */
  characters: CharacterKit
  /** 插圖 */
  illustrations: IllustrationKit
  /** 釋放這組素材共用的材質與幾何 */
  dispose: () => void
}

/** 一個圖示的形狀：邊長與每一段路徑，沒有這個圖示時是沒有 */
export type IconShapeOf = (id: IconId) => { box: number; paths: IconPath[] } | undefined

/** 3D 的徽章收的資料：和 2D 的徽章相同的底形、主體、名稱、主色、輔色與裝飾 */
export type Badge3dInput = Omit<BadgeProps, 'size'>

/** 燈塔的塔身與燈室的顏色的鍵：先找風格給建築以外的物件的顏色，再找黏土的固定色 */
export type TowerTone = keyof BuildingTones | Camel<ClayTone>

/** 燈塔每一層多的裝飾的鍵 */
export type TowerExtraKind =
  | 'ribs'
  | 'timber'
  | 'corners'
  | 'arches'
  | 'merlons'
  | 'eaves'
  | 'pillars'
  | 'quoins'
  | 'swallow'
  | 'courses'
  | 'arcade'
  | 'sebka'
  | 'frames'
  | 'shutters'
  | 'kokoshnik'
  | 'balcony'
  | 'redent'
  | 'fins'
  | 'stones'
  | 'lamps'
  | 'spikes'
  | 'stakes'
  | 'lattice'
  | 'niches'
  | 'rivets'
  | 'bands'
  | 'boards'
  | 'helix'

/** 一種風格的燈塔的塔身：另外的做法，或幾邊形、相間的顏色、每一層頂上一圈的顏色、往上收多少、每一層多的裝飾、塔腳與頂上多的東西 */
export interface TowerSpec {
  /** 另外的做法：column 是方台上的圓柱，tiers 是一層比一層小的八角塔，skeleton 是四根腳的木架，lantern 是石燈籠，stepped 是下方中八角上圓的塔，pyramid 是正面有台階的方形階梯台，stem 是彎曲的鑄鐵莖；沒有時是一般的做法 */
  shape?: 'column' | 'tiers' | 'skeleton' | 'lantern' | 'stepped' | 'pyramid' | 'stem'
  /** 幾邊形，32 是圓 */
  sides?: number
  /** 塔身粗細的倍數，沒有時是 1 */
  girth?: number
  /** 一層一層相間的顏色 */
  coat?: readonly [TowerTone, TowerTone]
  /** 每一層頂上一圈的顏色 */
  ring?: TowerTone
  /** 往上收多少的倍數，沒有時是 1 */
  taper?: number
  /** 每一層多的裝飾，一串時依序加上 */
  extra?: TowerExtraKind | readonly TowerExtraKind[]
  /** 塔腳多的東西：守塔人的屋或台階 */
  foot?: 'house' | 'steps'
  /** 最上一層的頂上、平台的四周多的東西：小尖塔、階梯山牆、一排煙孔、太陽盤、厚的懸挑平台或發光的環 */
  crown?: 'pinnacles' | 'gables' | 'flues' | 'sun' | 'overhang' | 'orbit'
}

/** 燈塔收的資料：層數、第幾個時代的燈室、光與風格 */
export interface TowerInput extends Lighthouse {
  /** 建築風格 */
  style: StyleKey
}

/** 一個時代的燈室：零件與光的中心的高 */
export interface TowerRoom {
  /** 光的中心的高 */
  at: number
  /** 零件 */
  parts: ClayKid[]
}

/** 一個時代的燈室的做法：收到工具、黏土的固定色、底的高與燈的材質 */
export type TowerRoomMaker = (
  tools: ClayTools,
  colors: ClayTools['colors'],
  y: number,
  glow: MeshBasicMaterial,
) => TowerRoom

/** 燈塔每一層多的裝飾的做法：收到工具、顏色的函式、這一層的底、一層多高、底與頂的半徑、幾邊形、第幾層與共幾層 */
export type TowerExtraMaker = (
  tools: ClayTools,
  tone: (key?: TowerTone) => string,
  y: number,
  tall: number,
  r0: number,
  r1: number,
  sides: number,
  index: number,
  count: number,
) => Object3D[]

/** 奇蹟的一種台座：零件、徽章放在哪裡與徽章多大 */
export interface WonderStand {
  /** 零件 */
  parts: ClayKid[]
  /** 徽章的底放在哪裡：x、底的高與 z */
  spot: readonly [number, number, number]
  /** 徽章多大 */
  size: number
}

/** 奇蹟的一種台座的做法：收到工具與黏土的固定色 */
export type WonderForm = (tools: ClayTools, colors: ClayTools['colors']) => WonderStand

/** 奇蹟收的資料：目標的徽章、名稱與第幾種台座 */
export interface WonderInput {
  /** 目標的徽章，沒有時畫名稱的第一個字 */
  badge?: Badge3dInput
  /** 目標的名稱 */
  name?: string
  /** 第幾種台座，超過時輪流 */
  form?: number
}

/** 場景讀的世界：島嶼與進展的世界裡排島要的那幾樣；下一格的施工沒有時不放施工中的地 */
export interface SceneWorld {
  /** 地與島嶼：每一座島嶼、每一筆負債、沉下去的格數與下一格 */
  land: {
    /** 每一座島嶼的類別、名稱與每一片地 */
    islands: Array<
      Pick<Island, 'group' | 'name'> & {
        /** 每一片地的科目、單位、格數、虧了幾成與有沒有迷霧 */
        lands: Array<Pick<Land, 'node' | 'unit' | 'cells' | 'cloud' | 'fog'>>
      }
    >
    /** 每一筆負債的科目與格數 */
    debts: Array<Pick<Debt, 'node' | 'cells'>>
    /** 沉下去的格數 */
    sunk: LandPart['sunk']
    /** 下一格：建到幾成，沒有時不放施工中的地 */
    next?: LandPart['next']
  }
  /** 每一艘船：流入或流出與多少 */
  boats: Array<Pick<Boat, 'kind' | 'amount'>>
  /** 每一面旗的狀態 */
  flags: Array<Pick<Flag, 'flag'>>
  /** 燈塔 */
  lighthouse: Lighthouse
  /** 奇蹟：達成的目標的識別 */
  wonders: string[]
}

/** 世界的描述裡的一個存放地：一座島 */
export interface WorldCustody {
  /** 識別 */
  id: string
  /** 島名 */
  label: string
}

/** 世界的描述裡的一檔持倉：一片地 */
export interface WorldHolding {
  /** 識別 */
  id: string
  /** 名稱 */
  label: string
  /** 在哪一個存放地 */
  custody: string
  /** 類別 */
  class: string
  /** 角色，決定台地最高幾階 */
  role: string
  /** 價值：格數 */
  value: number
  /** 報酬，沒有時是沒有報酬 */
  ret?: number
  /** 標籤的第二行 */
  tag: string
}

/** 世界的描述裡的一筆負債 */
export interface WorldLoan {
  /** 餘額 */
  balance: number
  /** 還清了 */
  cleared: boolean
}

/** 世界的描述裡的一艘船：進港或出港與金額 */
export interface WorldFlow {
  /** 方向 */
  kind: 'in' | 'out'
  /** 金額 */
  value: number
}

/** 世界的描述裡的一面旗：狀態 */
export interface WorldMilestone {
  /** 狀態 */
  state: Flag['flag']
}

/** 標籤的字：名稱與第二行 */
export interface WorldCaption {
  /** 名稱 */
  text: string
  /** 第二行 */
  sub: string
}

/** 世界的描述：排島的引擎收的存放地、持倉、負債、收付、旗與保障 */
export interface WorldScene {
  /** 每一個存放地 */
  custodies: WorldCustody[]
  /** 每一檔持倉 */
  holdings: WorldHolding[]
  /** 負債的總額 */
  debt: number
  /** 每一筆負債 */
  loans: WorldLoan[]
  /** 每一艘船 */
  flows: WorldFlow[]
  /** 每一面旗 */
  milestones: WorldMilestone[]
  /** 每一個保障類別有沒有保障 */
  cover: boolean[]
  /** 救生站的標籤 */
  station: WorldCaption
  /** 選取的那一檔持倉的識別，沒有時沒有選取 */
  picked?: string
}

/** 排法的對照裡的一個類別：陸地色的序號與建築的類型 */
export interface LandKind {
  /** 陸地色的序號 */
  color: number
  /** 建築的類型 */
  family: BuildingFamily
}

/** 排法的對照：一格的金額、類別、島的排法、角色、規模的門檻、顏色、風格、島主與造景 */
export interface WorldMapping {
  /** 一格的金額 */
  unit: number
  /** 每一個類別，other 是沒有列出的類別 */
  classes: Record<string, LandKind> & { other: LandKind }
  /** 島的排法：中心島、外島的角度、島與島之間的海寬、起伏的種子與每一座島多加的種子 */
  islands: {
    /** 中心島的存放地，沒有時是第一個 */
    hub?: string
    /** 外島的角度，單位是度 */
    around: Record<string, number>
    /** 島與島之間多隔幾個格子半徑 */
    gap: number
    /** 第一座島的起伏的種子 */
    seed: number
    /** 每一座島多加的種子 */
    seedStep: number
  }
  /** 角色：分區的順序與台地最高幾階 */
  roles: {
    /** 分區的順序 */
    order: string[]
    /** 每一種角色的台地最高幾階 */
    cap: Record<string, number>
  }
  /** 規模的門檻：建築照格數，船照金額 */
  tiers: {
    /** 建築 */
    buildings: number[]
    /** 船 */
    boats: number[]
  }
  /** 顏色的變數名 */
  colors: {
    /** 每一個類別的資料色 */
    classes: string[]
    /** 漲 */
    up: string
    /** 跌 */
    down: string
    /** 進港的船 */
    inbound: string
    /** 出港的船 */
    outbound: string
    /** 每一筆負債依序輪流 */
    loans: string[]
    /** 每一種狀態的旗 */
    flags: Record<Flag['flag'], string>
    /** 每一種等級 */
    status: Record<'critical' | 'serious' | 'warning' | 'good' | 'neutral', string>
    /** 成就卡 */
    cards: string
    /** 獎勵 */
    prizes: string
    /** 燈號 */
    signal: string
    /** 價格 */
    price: string
  }
  /** 建築風格 */
  style: StyleKey
  /** 島主的樣子 */
  keeper: CharacterInput
  /** 造景的種類 */
  scenery: SceneryKind[]
}

/** 這一種檢視的地：褪色、負債的顏色與雨雲 */
export interface WorldLook {
  /** 露出水面的地往紙色淡幾成 */
  fade: number
  /** 為 true 時沉下去的格子染負債的顏色 */
  sunk: boolean
  /** 為 true 時賠錢的那一檔上空有雨雲 */
  clouds: boolean
}

/** 長成一座島的格子：所在的那一檔、那一座島、離海的步數、沉下去沒有、分到的負債與階 */
export interface WorldCell extends IslandCell {
  /** 所在的那一檔 */
  holding: WorldHolding
  /** 所在的那一座島 */
  island: WorldIsland
  /** 離海的步數 */
  inland: number
  /** 沉下去了 */
  sunk: boolean
  /** 分到第幾筆負債，沒有時沒有分到 */
  loan?: number
  /** 階 */
  level: number
}

/** 排好的一座島：存放地、長的順序與格子 */
export interface WorldIsland {
  /** 存放地 */
  custody: WorldCustody
  /** 第幾座長的，中心島是 0 */
  index: number
  /** 格子 */
  cells: WorldCell[]
}

/** 排好的一個物件：舞台的擺法，加上它代表的那一筆、標籤站的格子 */
export interface WorldObject extends StageObject {
  /** 建築與雨雲的那一檔 */
  holding?: WorldHolding
  /** 標籤站的格子 */
  spot?: WorldCell
  /** 救生站的標籤 */
  station?: WorldCaption
  /** 奇蹟的目標的識別 */
  wonder?: string
}

/** 排好的一個標籤：物件的標籤另有點了選取它的種類與識別 */
export interface WorldLabel extends StageLabel {
  /** 點了選取它的種類與識別，島名與燈塔沒有 */
  pick?: StagePick
}

/** 排好的一批：舞台要畫的格子、物件、橋、標籤與取景 */
export interface WorldBatch extends StageBatch {
  /** 版面上全部的格子 */
  cells: SceneCell[]
  /** 每一個物件 */
  objects: WorldObject[]
  /** 每一個標籤 */
  labels: WorldLabel[]
}

/** 由世界排一批的選項：科目的名稱、風格、島主的樣子、檢視、目標的徽章、圖示的形狀與選取的一片地 */
export interface BatchOptions {
  /** 科目與目標的名稱，給了單位時連單位一起寫；沒有時是識別 */
  nameOf?: (id: string, unit?: string) => string
  /** 建築風格，沒有時是新古典 */
  style?: StyleKey
  /** 島主的物種與穿戴，沒有時照畫面的選擇的預設 */
  keeper?: KeeperLook
  /** 這一種檢視的地 */
  look?: WorldLook
  /** 一個目標的徽章，沒有時畫名稱的第一個字 */
  badgeOf?: (id: string) => Badge3dInput | undefined
  /** 圖示的形狀，奇蹟的徽章用它 */
  iconOf?: IconShapeOf
  /** 選取的一片地，寫成「科目|單位」 */
  picked?: string
}

/** 場景的素材：色票、素材與縮圖的相機，整頁共用一份 */
export interface SceneKit {
  /** 色票 */
  palette: ScenePalette
  /** 素材 */
  kits: AssetKits
  /** 縮圖的相機 */
  camera: ThumbCamera
}

/** 拍好的一張場景的圖：PNG 的網址、擺好的標籤與大小 */
export interface PictureTaken {
  /** PNG 的網址 */
  url: string
  /** 擺好的標籤 */
  labels: PlacedLabel[]
  /** 寬，單位是 CSS 像素 */
  width: number
  /** 高，單位是 CSS 像素 */
  height: number
}

/** 場景的一塊的狀態：載入中、畫好了或畫不出來 */
export type StageState = 'loading' | 'ready' | 'failed'

/** 做出一樣 3D 物件的函式：收素材與圖示的形狀，縮圖拍它 */
export type ThumbMaker = (kits: AssetKits, iconOf: IconShapeOf) => Object3D
