/** 建築：建築類型乘上風格，每一種建築類型照規模長大的量體配上一種風格的部件，長成一棟建築；同一種風格也交出建築以外的物件與橋的顏色，整座島是同一套風格。建築類型定量體與擺位：牆的大小、屋頂與窗在哪裡、規模大時多出哪些部位；高樓與大樓的輪廓照那一種風格真的建築長，由風格的 tower 與 hq 從 TOWERS 與 HQS 取，規模大時一樣多出部位。風格交出部件：屋頂的形與陡度、牆面的飾、柱、門、窗、台基、門廊、煙囪與頂飾，以及每個部件的顏色。建築類型以小規模為單位建模，整棟照規模乘上 SIZES，建好之後小零件照材質烘成一組；有厚度的量體用圓角方塊，窗櫺、壓條與線腳這些細的東西用細條。呼叫端給風格、建築類型、規模與裝飾色，裝飾色在每一種風格裡都出現在某個部件上，部件與量體用呼叫端交進來的黏土工具建模 */

import type { Group, MeshStandardMaterial, Object3D } from 'three'

import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MathUtils,
  Mesh,
  Shape,
  Vector2,
  Vector3,
} from 'three'

import type {
  ArchForm,
  BaseKind,
  BuildingFamily,
  BuildingParts,
  BuildingsKit,
  BuildingStyle,
  BuildingTones,
  ChimneyKind,
  ClayOutline,
  ClayTools,
  ColumnKind,
  CrownKind,
  DoorKind,
  HqKind,
  MassOptions,
  Point2,
  Point3,
  PorchKind,
  ProfileKind,
  Rank,
  RoofKind,
  TopKind,
  TowerKind,
  WallKind,
  WindowKind,
} from '@/types/scene'
import type { StyleKey } from '@/types/screen'

import { STYLES as STYLE_ORDER } from '@/constants/screen'
import { cacheKeyOf, rankOf } from '@/scene/render/clay'
import { blend, shade } from '@/scene/render/colors'

/** 可以選的風格，和 STYLES 的鍵與畫面的選擇的建築風格相同 */
export const STYLE_KEYS: readonly StyleKey[] = STYLE_ORDER

/** 每一種規模的尺寸，依序是小、中、大，規模超過時用最大的一種 */
const SIZES = [0.72, 0.88, 1.04] as const

/** 烘成一組的零件上限：頂點數不超過它的小零件接成一個網格，牆與屋頂這些大的零件留著共用幾何 */
const BAKE = 1200

/** 馬蹄拱的弧在拱腳以下多轉的角度，單位是弧度 */
const HORSESHOE = 0.45

/** 屋頂寬過它才加山牆的窗、脊飾與山花飾，小的屋頂放不下 */
const BIG_ROOF = 0.5

/** 屋頂寬過它才加凸出的交叉山牆與老虎窗，它們比山牆的飾佔更多寬 */
const WIDE_ROOF = 0.6

/** 屋頂的寬與深裡短的一邊窄過它時，俄式的屋頂是一道桶形屋頂，放不下半圓的山牆與洋蔥頂 */
const NARROW_ROOF = 0.4

/** 救生站、船與橋這些建築以外的物件的裝飾色，固定是黏土的珊瑚紅 */
const OTHER_ACCENT = 'coral'

/** 台基的台階幾層 */
const STEP_COUNT = 3

/** 旋轉體繞一圈分幾邊 */
const TURNS = 16

/** 旋轉體的輪廓：每一種是最寬處半徑 1、高 1 的 `[半徑, 高]`，由底往上，繞 y 軸轉一圈成形 */
const PROFILES: Record<ProfileKind, readonly Point2[]> = {
  // 洋蔥頂：底下收頸，鼓到三成高最寬，再凹著收成細長的尖
  onion: [
    [0, 0],
    [0.6, 0],
    [0.8, 0.06],
    [0.96, 0.18],
    [1, 0.3],
    [0.94, 0.42],
    [0.78, 0.54],
    [0.55, 0.66],
    [0.32, 0.78],
    [0.15, 0.88],
    [0.05, 0.96],
    [0, 1],
  ],
  // 球根圓頂：底下一圈收頸，鼓得比洋蔥頂圓，頂上收成短的尖
  bulb: [
    [0, 0],
    [0.72, 0],
    [0.8, 0.04],
    [0.95, 0.15],
    [1, 0.3],
    [0.98, 0.45],
    [0.88, 0.6],
    [0.68, 0.74],
    [0.42, 0.86],
    [0.2, 0.94],
    [0.06, 0.99],
    [0, 1],
  ],
  // 鐘形頂：底緣最寬，往上鼓一段再凹著收到細頸
  bell: [
    [0, 0],
    [0.86, 0],
    [1, 0.14],
    [1, 0.3],
    [0.86, 0.52],
    [0.6, 0.72],
    [0.38, 0.86],
    [0.26, 0.95],
    [0, 1],
  ],
  // 玉米形的塔：下段直，往上愈收愈快，頂上圓鈍
  prang: [
    [0, 0],
    [1, 0],
    [1, 0.2],
    [0.96, 0.38],
    [0.86, 0.54],
    [0.7, 0.7],
    [0.5, 0.83],
    [0.28, 0.93],
    [0.1, 0.98],
    [0, 1],
  ],
  // 拋物線的細塔：底下最寬，往上愈收愈快，頂上收成尖
  parabola: [
    [0, 0],
    [1, 0],
    [0.95, 0.1],
    [0.89, 0.2],
    [0.84, 0.3],
    [0.77, 0.4],
    [0.71, 0.5],
    [0.63, 0.6],
    [0.55, 0.7],
    [0.45, 0.8],
    [0.32, 0.9],
    [0.17, 0.97],
    [0, 1],
  ],
}

/** 洞口頂的形：每一種收到輪廓、半寬與高，從右下角往上畫到左側的拱腳 */
const ARCHES: Record<ArchForm, (form: Shape, half: number, height: number) => void> = {
  // 半圓拱：兩側直到拱腳，上面半個圓
  round: (form, half, height) => {
    const spring = Math.max(height * 0.4, height - half)
    form.lineTo(half, spring)
    form.absarc(0, spring, half, 0, Math.PI, false)
  },
  // 尖拱：左右的弧在頂上交成尖
  pointed: (form, half, height) => {
    const spring = Math.max(height * 0.35, height - half * 1.7)
    form.lineTo(half, spring)
    form.quadraticCurveTo(half, spring + (height - spring) * 0.6, 0, height)
    form.quadraticCurveTo(-half, spring + (height - spring) * 0.6, -half, spring)
  },
  // 馬蹄拱：圓心高過拱腳，弧往兩側鼓出洞口的寬
  horseshoe: (form, half, height) => {
    const radius = half / Math.cos(HORSESHOE)
    const centre = height - radius
    form.lineTo(half, Math.max(0, centre - radius * Math.sin(HORSESHOE)))
    form.absarc(0, centre, radius, -HORSESHOE, Math.PI + HORSESHOE, false)
  },
  // 四心扁拱：兩側直到拱腳，左右淺的弧在頂上交成鈍角
  tudor: (form, half, height) => {
    const spring = height - half * 0.55
    const rise = height - spring
    form.lineTo(half, spring)
    form.quadraticCurveTo(half, spring + rise * 0.8, half * 0.4, spring + rise * 0.82)
    form.lineTo(0, height)
    form.lineTo(-half * 0.4, spring + rise * 0.82)
    form.quadraticCurveTo(-half, spring + rise * 0.8, -half, spring)
  },
}

/**
 * 風格：每一種部件用哪一個形與屋頂的陡度。各鍵可用的形是 partsOf 裡同名的表：
 * - roof：斜屋頂，取 ROOFS；top：平頂的收邊，取 TOPS
 * - wall：牆面的飾，取 WALLS；column：柱，取 COLUMNS
 * - window：窗，取 WINDOWS；door：門，取 DOORS
 * - base：台基，取 BASES；crown：頂飾，取 CROWNS，高樓或大樓的頂上、觀測站的台座角上與礦坑的門框上都有
 * - porch：門廊，取 PORCHES；chimney：煙囪，取 CHIMNEYS，沒有時沒有煙囪
 * - tower：高樓的輪廓，取 TOWERS；hq：大樓的輪廓，取 HQS
 * - pitch：乘上建築類型給的屋頂高
 * - gate：為 true 時洞口的門框是圓柱，橫樑上有一片小屋頂
 * - bridge：橋的造型，render 的 bridge 的 PACK_KEYS 之一
 * - tones：收到固定色與裝飾色，交出和 defaultTonesOf 不同的部件顏色
 */
const STYLES: Record<StyleKey, BuildingStyle> = {
  // 新古典：白石、低的三角山牆與齒飾簷口、通高的愛奧尼柱廊、壁柱與粗石的基座、窗上的三角楣、帶柱廊鼓座的圓頂；高樓是柱廊鼓座上的國會圓頂，大樓是正面通高柱廊與三角楣的交易所
  neoclassical: {
    roof: 'pediment',
    pitch: 0.8,
    top: 'cornice',
    wall: 'pilaster',
    column: 'ionic',
    window: 'hooded',
    door: 'pedimented',
    base: 'steps',
    crown: 'rotunda',
    porch: 'portico',
    chimney: undefined,
    tower: 'capitol',
    hq: 'exchange',
    gate: false,
    bridge: 'balustrade',
    tones: (colors, accent) => ({
      alt: colors.wallShade,
      roof: blend(colors.wallShade, colors.slate, 0.3),
      band: blend(colors.wall, accent, 0.4),
      bracket: colors.wall,
      frame: colors.wall,
      post: colors.trim,
      beam: colors.wall,
      sign: blend(colors.wall, accent, 0.5),
      dome: colors.verdigris,
      deck: colors.wall,
      rope: colors.trim,
    }),
  },
  // 巴洛克：粉彩的牆配白色飾邊、凸出的中央開間、銅綠的孟莎屋頂與牛眼窗、弧形山牆與渦卷、成對的柱、拱窗與拱心石、層疊的洋蔥頂與金飾；高樓是鐘形頂的鐘樓，大樓是孟莎屋頂的宮殿
  baroque: {
    roof: 'mansard',
    pitch: 1.15,
    top: 'balustrade',
    wall: 'bay',
    column: 'paired',
    window: 'ornate',
    door: 'arched',
    base: 'steps',
    crown: 'onion',
    porch: 'portico',
    chimney: undefined,
    tower: 'helm',
    hq: 'palace',
    gate: false,
    bridge: 'statue',
    tones: (colors, accent) => ({
      wall: blend(colors.wall, accent, 0.3),
      inner: blend(colors.wall, accent, 0.3),
      alt: blend(colors.wall, accent, 0.55),
      trim: colors.wall,
      roof: colors.verdigris,
      ridge: colors.gold,
      band: colors.wall,
      bracket: colors.gold,
      frame: colors.wall,
      post: colors.trim,
      beam: colors.wall,
      sign: colors.gold,
      dome: colors.verdigris,
      deck: blend(colors.wall, colors.trim, 0.5),
      rope: colors.gold,
    }),
  },
  // 哥德：灰石的牆與角上的扶壁、陡的石板瓦山牆與玫瑰窗、尖拱窗裡彩色的玻璃、束柱、小尖塔的女兒牆、八角的高尖塔；高樓是方塔與尖塔，大樓是雙塔正面與飛扶壁的主教座堂
  gothic: {
    roof: 'steep',
    pitch: 1.7,
    top: 'pinnacle',
    wall: 'buttress',
    column: 'cluster',
    window: 'lancet',
    door: 'pointed',
    base: 'granite',
    crown: 'steeple',
    porch: 'portico',
    chimney: undefined,
    tower: 'spire',
    hq: 'cathedral',
    gate: false,
    bridge: 'gatehouse',
    tones: (colors, accent) => {
      const stone = blend(colors.rock, colors.wall, 0.45)
      const dark = blend(colors.rock, colors.ink, 0.22)
      return {
        wall: stone,
        inner: stone,
        alt: blend(colors.rock, colors.wallShade, 0.3),
        trim: dark,
        roof: colors.slate,
        ridge: blend(colors.slate, colors.ink, 0.4),
        band: dark,
        lintel: stone,
        pillar: blend(colors.rock, colors.wall, 0.3),
        bracket: dark,
        base: dark,
        window: blend(colors.window, accent, 0.5),
        frame: dark,
        post: dark,
        beam: dark,
        dome: colors.slate,
        chimney: dark,
        deck: blend(colors.rock, colors.wall, 0.3),
      }
    },
  },
  // 都鐸：米白灰泥的牆與深色露明的木構、陡的雙坡加一面朝前的交叉山牆、石框的直櫺窗、四心扁拱的木門、成束的高煙囪、城垛與八角的角樓；高樓是兩座角樓夾著的紅磚門樓，大樓是一層一層往外伸的木構樓房
  tudor: {
    roof: 'cross',
    pitch: 1.5,
    top: 'battlement',
    wall: 'timber',
    column: 'post',
    window: 'mullioned',
    door: 'tudor',
    base: 'granite',
    crown: 'turret',
    porch: 'portico',
    chimney: 'stack',
    tower: 'gatehouse',
    hq: 'jetty',
    gate: false,
    bridge: 'house',
    tones: (colors, accent) => {
      const oak = blend(colors.woodDark, colors.ink, 0.45)
      const stone = blend(colors.rock, colors.wall, 0.5)
      return {
        wall: blend(colors.wall, colors.amber, 0.08),
        inner: blend(colors.wall, colors.amber, 0.08),
        alt: blend(colors.wall, colors.amber, 0.16),
        trim: stone,
        roof: blend(colors.brick, colors.woodDark, 0.45),
        ridge: blend(colors.brick, colors.ink, 0.35),
        band: oak,
        lintel: oak,
        pillar: oak,
        bracket: oak,
        base: colors.rock,
        frame: stone,
        timber: oak,
        door: blend(accent, colors.woodDark, 0.55),
        post: oak,
        beam: oak,
        dome: blend(colors.brick, colors.woodDark, 0.45),
        chimney: colors.brick,
        deck: stone,
        rope: oak,
      }
    },
  },
  // 北歐：漆成裝飾色的直板木牆、白色的轉角板與窗框、陡而深色的雙坡與在山尖交叉的白色封簷板、山尖的龍頭、白框的十字格窗、石砌的基礎、尖頂與風向標；高樓是層層陡頂的木板教堂，大樓是龍式的木造旅館
  nordic: {
    roof: 'saddle',
    pitch: 1.45,
    top: 'coping',
    wall: 'boards',
    column: 'pier',
    window: 'cross',
    door: 'plain',
    base: 'slab',
    crown: 'vane',
    porch: 'portico',
    chimney: 'plain',
    tower: 'stave',
    hq: 'lodge',
    gate: false,
    bridge: 'covered',
    tones: (colors, accent) => ({
      wall: accent,
      inner: accent,
      alt: blend(accent, colors.wall, 0.4),
      trim: colors.wall,
      roof: blend(colors.slate, colors.ink, 0.45),
      ridge: colors.ink,
      band: colors.wall,
      bracket: colors.wall,
      base: colors.rock,
      frame: colors.wall,
      timber: shade(accent, 0.86),
      door: blend(colors.ink, accent, 0.35),
      post: colors.wall,
      beam: colors.wall,
      sign: blend(colors.ink, accent, 0.25),
      dome: blend(colors.slate, colors.ink, 0.45),
      chimney: colors.wall,
      deck: colors.wood,
    }),
  },
  // 美式：淺色的橫向雨淋板與白色轉角板、帶老虎窗的複折雙坡、白框上下窗與兩旁深綠的百葉、白柱的前廊與欄杆、紅門與紅磚的煙囪、屋頂的小亭與風向標；高樓是殖民地教堂的白色尖塔，大樓是兩端高煙囪的喬治亞式宅邸
  american: {
    roof: 'dormer',
    pitch: 1.15,
    top: 'parapet',
    wall: 'clapboard',
    column: 'doric',
    window: 'shuttered',
    door: 'paneled',
    base: 'slab',
    crown: 'cupola',
    porch: 'veranda',
    chimney: 'plain',
    tower: 'steeple',
    hq: 'mansion',
    gate: false,
    bridge: 'suspension',
    tones: (colors, accent) => {
      const siding = blend(colors.wall, accent, 0.55)
      return {
        wall: siding,
        inner: siding,
        alt: blend(colors.wall, accent, 0.35),
        trim: colors.wall,
        roof: blend(colors.slate, colors.ink, 0.15),
        ridge: blend(colors.slate, colors.ink, 0.4),
        band: colors.wall,
        bracket: colors.wall,
        base: colors.brick,
        frame: colors.wall,
        shutter: blend(colors.ink, colors.leaf3, 0.3),
        timber: shade(siding, 0.86),
        door: blend(colors.brick, colors.ink, 0.2),
        post: colors.wall,
        beam: colors.wall,
        dome: colors.wall,
        chimney: colors.brick,
        deck: blend(colors.slate, colors.wall, 0.45),
        rope: blend(colors.coral, colors.terracotta, 0.4),
      }
    },
  },
  // 地中海：白色灰泥的厚牆與藍色的勒腳、低緩的陶瓦筒瓦、圓拱的窗配藍色的百葉、藍色的拱門、木樑的花架與裝飾色的九重葛、藍色的圓頂與白色的十字；高樓是陶瓦頂的鐘塔，大樓是錯落的白屋與藍圓頂
  mediterranean: {
    roof: 'tile',
    pitch: 0.55,
    top: 'rounded',
    wall: 'bougainvillea',
    column: 'round',
    window: 'shutter',
    door: 'arched',
    base: 'slab',
    crown: 'dome',
    porch: 'pergola',
    chimney: undefined,
    tower: 'campanile',
    hq: 'cubes',
    gate: false,
    bridge: 'stucco',
    tones: (colors) => ({
      alt: blend(colors.wall, colors.wallShade, 0.3),
      trim: colors.wall,
      roof: colors.terracotta,
      ridge: shade(colors.terracotta, 0.86),
      band: colors.blue,
      bracket: colors.wall,
      base: blend(colors.wall, colors.wallShade, 0.6),
      frame: colors.wall,
      shutter: colors.blue,
      timber: colors.wood,
      door: colors.blue,
      post: colors.wall,
      dome: colors.blue,
      ornament: colors.wall,
      chimney: colors.wall,
      deck: colors.wall,
      rope: colors.blue,
    }),
  },
  // 摩爾：沙色的厚牆與彩磚的牆裙、城垛的平頂、綠瓦的四角攢尖、馬蹄拱的窗與門外的方框、木格的花窗、細柱與方柱頭、方塔的叫拜塔；高樓是方形的宣禮塔，大樓是四角方塔的卡斯巴
  moorish: {
    roof: 'terrace',
    pitch: 0.8,
    top: 'merlon',
    wall: 'zellige',
    column: 'slender',
    window: 'horseshoe',
    door: 'horseshoe',
    base: 'slab',
    crown: 'minaret',
    porch: 'portico',
    chimney: undefined,
    tower: 'minaret',
    hq: 'kasbah',
    gate: false,
    bridge: 'horseshoe',
    tones: (colors) => {
      const sand = blend(colors.wall, colors.amber, 0.24)
      const stucco = blend(colors.wall, colors.amber, 0.12)
      return {
        wall: sand,
        inner: sand,
        alt: blend(colors.wall, colors.amber, 0.34),
        trim: stucco,
        roof: colors.verdigris,
        ridge: shade(colors.verdigris, 0.82),
        band: colors.teal,
        lintel: sand,
        bracket: stucco,
        base: blend(colors.wall, colors.amber, 0.4),
        frame: stucco,
        paper: colors.wood,
        post: sand,
        dome: colors.verdigris,
        deck: sand,
        rope: blend(colors.brick, colors.coral, 0.3),
      }
    },
  },
  // 東南亞：深色木構撐得高的高腳屋、編竹的牆、層疊的茅草四坡、百葉窗、層層收小的尖頂；高樓是層層茅草頂的須彌山塔，大樓是兩端翹角的高腳長屋
  tropical: {
    roof: 'thatch',
    pitch: 1.2,
    top: 'eave',
    wall: 'weave',
    column: 'stilt',
    window: 'louver',
    door: 'framed',
    base: 'stilts',
    crown: 'tiers',
    porch: 'portico',
    chimney: undefined,
    tower: 'meru',
    hq: 'longhouse',
    gate: true,
    bridge: 'plank',
    tones: (colors, accent) => ({
      wall: blend(colors.wood, colors.wall, 0.35),
      inner: blend(colors.wood, colors.wall, 0.35),
      alt: blend(colors.wood, colors.wall, 0.2),
      trim: colors.woodDark,
      roof: blend(colors.amber, colors.wood, 0.45),
      ridge: blend(colors.amber, colors.woodDark, 0.5),
      band: colors.woodDark,
      lintel: colors.woodDark,
      pillar: colors.woodDark,
      bracket: accent,
      base: colors.woodDark,
      frame: colors.woodDark,
      paper: blend(colors.wall, colors.amber, 0.2),
      dome: blend(colors.amber, colors.wood, 0.45),
      deck: colors.wood,
      rope: blend(colors.amber, colors.wood, 0.5),
    }),
  },
  // 唐風：白牆與紅柱、柱上的額枋與斗拱、出簷深、四角起翹的廡殿頂與簷下的斗栱、直櫺的格扇、門釘的大門、高的台基、相輪；高樓是方形的樓閣式磚塔，大樓是城台上重簷的城樓
  tang: {
    roof: 'hip',
    pitch: 1,
    top: 'eave',
    wall: 'frame',
    column: 'pillar',
    window: 'lattice',
    door: 'studded',
    base: 'platform',
    crown: 'rings',
    porch: 'portico',
    chimney: undefined,
    tower: 'pagoda',
    hq: 'citygate',
    gate: true,
    bridge: 'humpback',
    tones: (colors, accent) => {
      const red = blend(colors.coral, colors.woodDark, 0.3)
      return {
        trim: red,
        roof: blend(colors.ink, colors.metal, 0.42),
        ridge: blend(colors.ink, colors.metal, 0.2),
        band: red,
        lintel: red,
        pillar: blend(colors.coral, colors.woodDark, 0.22),
        bracket: blend(accent, colors.teal, 0.45),
        base: colors.rock,
        window: blend(colors.coral, colors.woodDark, 0.45),
        frame: red,
        paper: blend(colors.wall, colors.amber, 0.2),
        door: blend(colors.coral, colors.woodDark, 0.22),
        post: blend(colors.coral, colors.woodDark, 0.22),
        beam: red,
        sign: blend(accent, colors.teal, 0.45),
        dome: blend(colors.ink, colors.metal, 0.42),
        deck: blend(colors.rock, colors.slate, 0.25),
        rope: colors.gold,
      }
    },
  },
  // 閩南：紅磚的牆與花崗石的裙堵、裝飾色的水車堵、燕尾脊的雙坡與脊上剪黏的龍、石框的直櫺窗、石柱、脊上的小亭；高樓是燕尾脊鐘亭的鐘樓，大樓是圓形的土樓
  minnan: {
    roof: 'swallow',
    pitch: 1,
    top: 'coping',
    wall: 'brick',
    column: 'stone',
    window: 'barred',
    door: 'framed',
    base: 'granite',
    crown: 'ridge',
    porch: 'portico',
    chimney: undefined,
    tower: 'belltower',
    hq: 'tulou',
    gate: true,
    bridge: 'slab',
    tones: (colors, accent) => {
      const brick = blend(colors.coral, colors.woodDark, 0.35)
      const granite = blend(colors.rock, colors.wall, 0.5)
      return {
        wall: brick,
        inner: brick,
        alt: blend(colors.coral, colors.woodDark, 0.25),
        trim: colors.wall,
        roof: blend(colors.coral, colors.amber, 0.3),
        ridge: blend(colors.coral, colors.amber, 0.15),
        band: colors.wall,
        pillar: blend(colors.rock, colors.wall, 0.45),
        bracket: colors.wall,
        base: granite,
        frame: colors.wall,
        post: brick,
        beam: colors.wall,
        dome: blend(colors.coral, colors.amber, 0.3),
        ornament: blend(accent, colors.teal, 0.4),
        deck: granite,
        rope: colors.woodDark,
      }
    },
  },
  // 日式：白牆、深色的腰板與長押、木柱、出簷深的入母屋、障子與拉門、高的台基、唐破風的玄關、寶珠；高樓是五重塔，大樓是石垣上的天守
  japanese: {
    roof: 'irimoya',
    pitch: 1.05,
    top: 'eave',
    wall: 'wainscot',
    column: 'pillar',
    window: 'shoji',
    door: 'sliding',
    base: 'platform',
    crown: 'finial',
    porch: 'karahafu',
    chimney: undefined,
    tower: 'fivestorey',
    hq: 'keep',
    gate: true,
    bridge: 'moon',
    tones: (colors) => ({
      trim: colors.woodDark,
      roof: blend(colors.ink, colors.metal, 0.35),
      ridge: blend(colors.ink, colors.metal, 0.15),
      band: colors.woodDark,
      lintel: colors.woodDark,
      pillar: blend(colors.wood, colors.woodDark, 0.5),
      bracket: colors.wood,
      base: colors.rock,
      frame: colors.woodDark,
      paper: blend(colors.wall, colors.amber, 0.08),
      door: blend(colors.wall, colors.amber, 0.08),
      post: blend(colors.coral, colors.woodDark, 0.25),
      beam: colors.woodDark,
      dome: blend(colors.ink, colors.metal, 0.35),
      deck: blend(colors.coral, colors.amber, 0.2),
      rope: blend(colors.coral, colors.woodDark, 0.25),
    }),
  },
  // 埃及：砂岩的牆、外撇的凹弧簷口的平頂、紙莎草柱、細長的窗縫、塔門與帶翼的日輪、金頂的方尖碑；高樓是方尖碑，大樓是塔門的神殿
  egyptian: {
    roof: 'gorge',
    pitch: 1,
    top: 'cavetto',
    wall: 'relief',
    column: 'papyrus',
    window: 'slit',
    door: 'pylon',
    base: 'steps',
    crown: 'obelisk',
    porch: 'pylon',
    chimney: undefined,
    tower: 'obelisk',
    hq: 'pylon',
    gate: false,
    bridge: 'beam',
    tones: (colors, accent) => ({
      wall: blend(colors.wallShade, colors.gold, 0.32),
      inner: blend(colors.wallShade, colors.gold, 0.4),
      alt: blend(colors.wallShade, colors.wood, 0.3),
      trim: blend(colors.wall, colors.gold, 0.2),
      roof: blend(colors.wallShade, colors.gold, 0.45),
      ridge: colors.gold,
      band: blend(colors.blue, colors.teal, 0.3),
      lintel: blend(colors.wallShade, colors.gold, 0.3),
      pillar: blend(colors.wall, colors.gold, 0.26),
      bracket: blend(colors.blue, colors.teal, 0.3),
      base: blend(colors.wallShade, colors.wood, 0.45),
      frame: blend(colors.wallShade, colors.wood, 0.45),
      door: colors.woodDark,
      tile: accent,
      sign: blend(colors.blue, colors.teal, 0.3),
      dome: colors.gold,
      deck: blend(colors.wallShade, colors.gold, 0.36),
      post: blend(colors.wallShade, colors.wood, 0.45),
      rope: colors.gold,
    }),
  },
  // 拜占庭：紅磚與白石相間的牆、盲拱的簷帶、籃形柱頭、三連拱窗、金色鑲嵌的拱門、低的鉛灰圓頂、開窗鼓座上的大圓頂；高樓是鼓座層疊的十字形教堂，大樓是半圓頂簇擁的大圓頂教堂
  byzantine: {
    roof: 'domed',
    pitch: 0.7,
    top: 'arcade',
    wall: 'banded',
    column: 'impost',
    window: 'triple',
    door: 'mosaic',
    base: 'granite',
    crown: 'ribdome',
    porch: 'portico',
    chimney: undefined,
    tower: 'cascade',
    hq: 'greatdome',
    gate: false,
    bridge: 'aqueduct',
    tones: (colors) => ({
      wall: blend(colors.wall, colors.amber, 0.12),
      inner: blend(colors.wall, colors.amber, 0.18),
      alt: blend(colors.brick, colors.terracotta, 0.4),
      trim: blend(colors.wall, colors.amber, 0.08),
      roof: blend(colors.metal, colors.slate, 0.45),
      ridge: colors.gold,
      band: blend(colors.brick, colors.terracotta, 0.4),
      bracket: blend(colors.wall, colors.gold, 0.35),
      base: blend(colors.rock, colors.wallShade, 0.4),
      frame: blend(colors.brick, colors.terracotta, 0.4),
      tile: colors.gold,
      sign: colors.gold,
      dome: blend(colors.metal, colors.slate, 0.45),
      deck: blend(colors.wall, colors.amber, 0.18),
      post: blend(colors.brick, colors.terracotta, 0.4),
      rope: blend(colors.brick, colors.terracotta, 0.4),
    }),
  },
  // 俄羅斯：原木的牆與交叉的木頭端、帽形的山牆帶、壺形的柱、雕花的窗框、尖拱的雕花門、半圓山牆上的洋蔥頂與桶形屋頂、一大四小的彩色洋蔥頂；高樓是帳篷頂的鐘樓，大樓是層層洋蔥頂的木教堂
  russian: {
    roof: 'onion',
    pitch: 1.35,
    top: 'kokoshnik',
    wall: 'logs',
    column: 'jug',
    window: 'nalichnik',
    door: 'carved',
    base: 'slab',
    crown: 'kremlin',
    porch: 'portico',
    chimney: 'plain',
    tower: 'tented',
    hq: 'onions',
    gate: false,
    bridge: 'trestle',
    tones: (colors, accent) => ({
      wall: blend(colors.wood, colors.amber, 0.15),
      inner: blend(colors.wood, colors.amber, 0.2),
      alt: colors.woodDark,
      trim: colors.wall,
      roof: blend(colors.verdigris, colors.teal, 0.4),
      ridge: colors.gold,
      band: blend(colors.coral, colors.brick, 0.5),
      bracket: colors.wall,
      base: blend(colors.rock, colors.slate, 0.25),
      frame: colors.wall,
      shutter: blend(colors.blue, colors.wall, 0.25),
      door: blend(colors.coral, colors.brick, 0.6),
      tile: accent,
      sign: blend(colors.coral, colors.brick, 0.5),
      dome: colors.gold,
      deck: colors.wood,
      post: colors.woodDark,
      beam: colors.wood,
      rope: colors.woodDark,
    }),
  },
  // 蒙兀兒：白色大理石的牆與嵌飾的框、轉角的小亭、壺腹的柱、尖拱的花格窗、方框裡的尖拱大門、蓮花座上的球根圓頂；高樓是陽台一圈一圈的圓形宣禮塔，大樓是四角宣禮塔的陵墓
  mughal: {
    roof: 'chhatri',
    pitch: 0.6,
    top: 'kiosk',
    wall: 'inlay',
    column: 'baluster',
    window: 'jali',
    door: 'iwan',
    base: 'platform',
    crown: 'bulb',
    porch: 'portico',
    chimney: undefined,
    tower: 'minar',
    hq: 'mausoleum',
    gate: false,
    bridge: 'pavilion',
    tones: (colors) => ({
      wall: blend(colors.wall, colors.rock, 0.12),
      inner: blend(colors.wall, colors.rock, 0.2),
      alt: blend(colors.wall, colors.coral, 0.18),
      trim: colors.wall,
      roof: colors.wall,
      ridge: colors.gold,
      band: blend(colors.teal, colors.blue, 0.35),
      bracket: colors.wall,
      base: blend(colors.coral, colors.brick, 0.45),
      frame: blend(colors.teal, colors.blue, 0.35),
      paper: colors.wall,
      door: colors.woodDark,
      tile: blend(colors.teal, colors.blue, 0.35),
      sign: blend(colors.teal, colors.blue, 0.35),
      dome: colors.wall,
      deck: blend(colors.coral, colors.brick, 0.35),
      post: colors.wall,
      rope: blend(colors.teal, colors.blue, 0.35),
    }),
  },
  // 泰式：白牆與金色的飾帶、紅色的牆裙、蓮花柱頭的八角柱、火焰形的窗楣與門楣、橘與綠交疊的多層屋頂與鴟尾、金色的鐘形塔；高樓是玉米形的塔，大樓是十字交叉的多層山牆與金色尖塔的宮殿
  thai: {
    roof: 'tiered',
    pitch: 1.3,
    top: 'naga',
    wall: 'gilded',
    column: 'lotus',
    window: 'flame',
    door: 'flamed',
    base: 'platform',
    crown: 'chedi',
    porch: 'portico',
    chimney: undefined,
    tower: 'prang',
    hq: 'prasat',
    gate: true,
    bridge: 'teak',
    tones: (colors) => ({
      wall: colors.wall,
      inner: colors.wall,
      alt: blend(colors.brick, colors.coral, 0.4),
      trim: colors.gold,
      roof: blend(colors.terracotta, colors.amber, 0.35),
      roof2: blend(colors.verdigris, colors.teal, 0.55),
      ridge: colors.gold,
      band: colors.gold,
      bracket: colors.gold,
      pillar: colors.wall,
      base: blend(colors.wall, colors.rock, 0.3),
      frame: colors.gold,
      door: blend(colors.brick, colors.ink, 0.3),
      tile: colors.gold,
      sign: colors.gold,
      dome: colors.gold,
      deck: blend(colors.wood, colors.woodDark, 0.4),
      post: blend(colors.brick, colors.coral, 0.4),
      rope: colors.gold,
    }),
  },
  // 藏式：往上收的白牆、暗紅的邊瑪牆帶與金飾、紅色的方柱與多層的托木、黑框的梯形窗與彩色的窗簾、平頂上的金頂小殿與勝利幢；高樓是收分的宗堡主樓，大樓是白宮兩翼夾著紅宮的布達拉宮
  tibetan: {
    roof: 'golden',
    pitch: 0.7,
    top: 'penbe',
    wall: 'battered',
    column: 'bracket',
    window: 'trapezoid',
    door: 'valance',
    base: 'granite',
    crown: 'banner',
    porch: 'portico',
    chimney: undefined,
    tower: 'dzong',
    hq: 'potala',
    gate: false,
    bridge: 'chain',
    tones: (colors, accent) => ({
      wall: colors.wall,
      inner: colors.wall,
      alt: blend(colors.brick, colors.ink, 0.35),
      trim: blend(colors.brick, colors.ink, 0.35),
      roof: colors.gold,
      ridge: colors.gold,
      band: blend(colors.brick, colors.ink, 0.35),
      lintel: blend(colors.brick, colors.ink, 0.2),
      pillar: blend(colors.brick, colors.coral, 0.3),
      bracket: blend(colors.amber, colors.teal, 0.2),
      base: blend(colors.rock, colors.slate, 0.4),
      frame: colors.ink,
      door: blend(colors.brick, colors.coral, 0.3),
      tile: accent,
      sign: colors.gold,
      dome: colors.gold,
      deck: colors.woodDark,
      post: colors.woodDark,
      beam: blend(colors.brick, colors.ink, 0.2),
      rope: colors.metal,
    }),
  },
  // 荷蘭：紅磚牆與白色的石帶與轉角石、階梯形的山牆、白框的多格上下窗與斜紋的百葉、綠色的門與門楣窗、塔頂的風車；高樓是塔式風車，大樓是一排階梯形、頸形與鐘形山牆的運河屋
  dutch: {
    roof: 'stepgable',
    pitch: 1.3,
    top: 'stepped',
    wall: 'quoined',
    column: 'brickpier',
    window: 'sash',
    door: 'stoop',
    base: 'slab',
    crown: 'windmill',
    porch: 'portico',
    chimney: 'plain',
    tower: 'mill',
    hq: 'canal',
    gate: false,
    bridge: 'bascule',
    tones: (colors, accent) => ({
      wall: blend(colors.brick, colors.terracotta, 0.25),
      inner: blend(colors.brick, colors.terracotta, 0.35),
      alt: blend(colors.brick, colors.ink, 0.15),
      trim: colors.wall,
      roof: blend(colors.slate, colors.ink, 0.3),
      ridge: colors.wall,
      band: colors.wall,
      bracket: colors.wall,
      base: blend(colors.rock, colors.slate, 0.3),
      frame: colors.wall,
      shutter: blend(colors.verdigris, colors.ink, 0.35),
      door: blend(colors.verdigris, colors.ink, 0.35),
      tile: accent,
      sign: colors.wall,
      chimney: blend(colors.brick, colors.ink, 0.15),
      dome: blend(colors.slate, colors.ink, 0.3),
      deck: colors.wall,
      post: colors.wall,
      rope: colors.ink,
    }),
  },
  // 裝飾藝術：奶油色的牆與通高的直紋、黑與金的人字帶、溝紋的方柱、直條的窗與窗下的飾板、旭日的門楣、退縮的階梯屋頂、旭日拱層疊的尖塔；高樓是退縮與細尖塔的摩天樓，大樓是對稱往上收的金字形大樓
  artdeco: {
    roof: 'setback',
    pitch: 1,
    top: 'zigzag',
    wall: 'fluted',
    column: 'reeded',
    window: 'strip',
    door: 'sunburst',
    base: 'slab',
    crown: 'spire',
    porch: 'canopy',
    chimney: undefined,
    tower: 'skyscraper',
    hq: 'ziggurat',
    gate: false,
    bridge: 'steelarch',
    tones: (colors) => ({
      wall: blend(colors.wall, colors.amber, 0.14),
      inner: blend(colors.wall, colors.amber, 0.2),
      alt: blend(colors.wallShade, colors.amber, 0.2),
      trim: blend(colors.ink, colors.slate, 0.3),
      roof: blend(colors.metal, colors.wall, 0.3),
      ridge: colors.gold,
      band: colors.gold,
      bracket: colors.gold,
      base: blend(colors.ink, colors.slate, 0.3),
      frame: blend(colors.ink, colors.slate, 0.3),
      window: blend(colors.window, colors.ink, 0.2),
      door: blend(colors.ink, colors.slate, 0.3),
      tile: colors.gold,
      sign: colors.gold,
      dome: blend(colors.metal, colors.wall, 0.3),
      deck: blend(colors.metal, colors.slate, 0.25),
      post: blend(colors.metal, colors.slate, 0.35),
      rope: blend(colors.metal, colors.slate, 0.35),
    }),
  },
  // 巨石：灰綠的乾砌石牆、四角圓起的草皮頂、往上收的粗糙立石與螺旋刻紋、三石門與窗縫、支石墓；高樓是刻滿螺旋紋的高立石，大樓是立石頂著石楣的巨石陣
  megalithic: {
    roof: 'turf',
    pitch: 0.75,
    top: 'rubble',
    wall: 'drystone',
    column: 'menhir',
    window: 'slit',
    door: 'trilithon',
    base: 'granite',
    crown: 'dolmen',
    porch: 'portico',
    chimney: undefined,
    tower: 'monolith',
    hq: 'stonehenge',
    gate: false,
    bridge: 'log',
    tones: (colors, accent) => {
      const stone = blend(colors.rock, colors.leaf3, 0.2)
      const dark = blend(colors.rock, colors.ink, 0.28)
      return {
        wall: stone,
        inner: stone,
        alt: blend(stone, colors.ink, 0.14),
        trim: blend(colors.rock, colors.wall, 0.3),
        roof: blend(colors.leaf3, colors.leaf1, 0.3),
        ridge: blend(colors.leaf3, colors.ink, 0.25),
        band: colors.wall,
        lintel: stone,
        pillar: blend(colors.rock, colors.leaf3, 0.1),
        bracket: dark,
        base: dark,
        frame: blend(colors.rock, colors.wall, 0.2),
        door: blend(colors.ink, colors.woodDark, 0.3),
        tile: accent,
        sign: blend(colors.terracotta, colors.amber, 0.45),
        dome: blend(colors.leaf3, colors.leaf1, 0.3),
        ornament: blend(colors.terracotta, colors.amber, 0.45),
        post: blend(colors.wood, colors.woodDark, 0.4),
        beam: colors.wood,
        deck: colors.wood,
        rope: blend(colors.leaf3, colors.woodDark, 0.55),
      }
    },
  },
  // 達羅毗荼：灰褐的花崗岩牆與一開間一座的壁龕、雕神獸的方柱、退進去的雕花門框與守門神、石的花格窗、桶形拱頂與金罐、粉紅青綠鵝黃的彩繪；高樓是一層層往上收的瞿布羅，大樓是方錐高塔的大廟
  dravidian: {
    roof: 'shala',
    pitch: 0.9,
    top: 'kudu',
    wall: 'koshta',
    column: 'yali',
    window: 'jali',
    door: 'dvara',
    base: 'platform',
    crown: 'kalasha',
    porch: 'portico',
    chimney: undefined,
    tower: 'gopuram',
    hq: 'vimana',
    gate: false,
    bridge: 'mandapa',
    tones: (colors, accent) => {
      const granite = blend(colors.rock, colors.wood, 0.35)
      return {
        wall: granite,
        inner: granite,
        alt: blend(colors.rock, colors.woodDark, 0.45),
        trim: blend(colors.rock, colors.wall, 0.3),
        roof: blend(colors.coral, colors.wall, 0.45),
        roof2: blend(colors.teal, colors.wall, 0.35),
        ridge: colors.gold,
        band: blend(colors.amber, colors.wall, 0.35),
        lintel: granite,
        pillar: blend(colors.rock, colors.wood, 0.28),
        bracket: blend(colors.rock, colors.wall, 0.3),
        base: blend(colors.rock, colors.woodDark, 0.5),
        frame: granite,
        paper: blend(colors.rock, colors.wall, 0.3),
        door: colors.woodDark,
        tile: accent,
        sign: colors.gold,
        dome: blend(colors.teal, colors.wall, 0.35),
        ornament: colors.gold,
        post: granite,
        beam: granite,
        deck: blend(colors.rock, colors.wood, 0.3),
        rope: blend(colors.rock, colors.woodDark, 0.45),
      }
    },
  },
  // 薩赫勒：圓潤的泥磚牆與伸出牆面的棕櫚木樁、正面一排錐形泥柱與柱頂的白蛋、泥色的圓柱、窗縫、門釘的深色木門與靛藍的門飾；高樓是滿是托木的方錐泥塔，大樓是三座方塔與扶壁柱的大清真寺
  sahel: {
    roof: 'mudspire',
    pitch: 1,
    top: 'cones',
    wall: 'toron',
    column: 'round',
    window: 'slit',
    door: 'studded',
    base: 'platform',
    crown: 'egg',
    porch: 'portico',
    chimney: undefined,
    tower: 'sankore',
    hq: 'djenne',
    gate: false,
    bridge: 'pontoon',
    tones: (colors, accent) => {
      const palm = blend(colors.woodDark, colors.ink, 0.35)
      return {
        wall: colors.adobe,
        inner: colors.adobe,
        alt: shade(colors.adobe, 0.9),
        trim: blend(colors.adobe, colors.wall, 0.22),
        roof: colors.adobe,
        ridge: shade(colors.adobe, 0.86),
        band: shade(colors.adobe, 0.92),
        timber: palm,
        lintel: palm,
        pillar: colors.adobe,
        bracket: shade(colors.adobe, 0.9),
        base: shade(colors.adobe, 0.84),
        frame: shade(colors.adobe, 0.8),
        door: palm,
        tile: accent,
        sign: accent,
        dome: colors.adobe,
        ornament: colors.wall,
        post: palm,
        beam: colors.wood,
        deck: colors.wood,
        rope: blend(colors.amber, colors.wood, 0.5),
      }
    },
  },
  // 阿茲特克：白灰泥的坡牆與朱紅白相間的鑲板、羽蛇柱、階梯回紋的窗、蛇口的門、正面高的頂冠與貝殼形的雉堞、石火盆、黑曜石的黑；高樓是圓台上茅草圓錐頂的風神廟，大樓是頂上並立兩座神殿的階梯金字塔
  aztec: {
    roof: 'crest',
    pitch: 1,
    top: 'almena',
    wall: 'talud',
    column: 'serpent',
    window: 'fret',
    door: 'maw',
    base: 'steps',
    crown: 'brazier',
    porch: 'portico',
    chimney: undefined,
    tower: 'ehecatl',
    hq: 'templomayor',
    gate: false,
    bridge: 'causeway',
    tones: (colors, accent) => {
      const vermilion = blend(colors.coral, colors.brick, 0.4)
      const turquoise = blend(colors.teal, colors.verdigris, 0.4)
      const stone = blend(colors.rock, colors.wall, 0.45)
      return {
        wall: blend(colors.wall, colors.amber, 0.06),
        inner: blend(colors.wall, colors.amber, 0.06),
        alt: vermilion,
        trim: stone,
        roof: vermilion,
        roof2: blend(colors.gold, colors.wallShade, 0.38),
        ridge: turquoise,
        band: turquoise,
        lintel: stone,
        pillar: stone,
        bracket: turquoise,
        base: blend(colors.rock, colors.wallShade, 0.4),
        frame: vermilion,
        door: blend(colors.ink, colors.slate, 0.2),
        tile: accent,
        sign: vermilion,
        dome: turquoise,
        ornament: colors.gold,
        post: colors.wood,
        beam: colors.wood,
        deck: blend(colors.rock, colors.wallShade, 0.4),
        rope: blend(colors.amber, colors.wood, 0.5),
      }
    },
  },
  // 徽派：粉白的牆與淡淡的水痕、灰石的勒腳、黑瓦的雙坡與一階一階的馬頭牆、白牆上灰瓦花格的漏窗、磚雕的門樓、石柱與寶珠；高樓是三間四柱的石牌坊，大樓是一進一進往後升高的祠堂
  huizhou: {
    roof: 'horsehead',
    pitch: 1.1,
    top: 'coping',
    wall: 'whitewash',
    column: 'stone',
    window: 'leak',
    door: 'mentou',
    base: 'granite',
    crown: 'finial',
    porch: 'portico',
    chimney: undefined,
    tower: 'paifang',
    hq: 'ancestral',
    gate: true,
    bridge: 'dingbu',
    tones: (colors, accent) => {
      const tile = blend(colors.ink, colors.slate, 0.35)
      const stone = blend(colors.rock, colors.slate, 0.3)
      return {
        wall: colors.wall,
        inner: colors.wall,
        alt: blend(colors.wall, colors.rock, 0.4),
        trim: tile,
        roof: tile,
        ridge: blend(colors.ink, colors.slate, 0.15),
        band: stone,
        lintel: stone,
        pillar: blend(colors.rock, colors.slate, 0.2),
        bracket: blend(colors.woodDark, colors.ink, 0.2),
        base: stone,
        frame: stone,
        paper: blend(colors.slate, colors.rock, 0.5),
        door: blend(colors.woodDark, colors.ink, 0.35),
        tile: accent,
        sign: accent,
        dome: tile,
        ornament: blend(colors.ink, colors.slate, 0.25),
        post: blend(colors.woodDark, colors.ink, 0.2),
        beam: colors.woodDark,
        deck: blend(colors.rock, colors.slate, 0.25),
        rope: colors.woodDark,
      }
    },
  },
  // 韓屋：石砌的牆裙與白灰牆、紅褐的圓柱與丹青的斗拱、柱頭上青綠為底的丹青帶、亞字格的窗、太極的木門、深曲而四角高翹的八作屋頂、溫突的煙囪與小石塔；高樓是華城的空心墩，大樓是池中石柱撐起的慶會樓
  hanok: {
    roof: 'paljak',
    pitch: 1.05,
    top: 'eave',
    wall: 'dancheong',
    column: 'pillar',
    window: 'changho',
    door: 'taegeuk',
    base: 'platform',
    crown: 'stonepagoda',
    porch: 'portico',
    chimney: 'ondol',
    tower: 'gongsimdon',
    hq: 'gyeonghoeru',
    gate: true,
    bridge: 'geumcheon',
    tones: (colors, accent) => {
      const red = blend(colors.coral, colors.woodDark, 0.45)
      const green = blend(colors.teal, colors.verdigris, 0.5)
      const stone = blend(colors.rock, colors.wall, 0.3)
      return {
        wall: colors.wall,
        inner: colors.wall,
        alt: blend(colors.rock, colors.wallShade, 0.5),
        trim: red,
        roof: blend(colors.slate, colors.ink, 0.25),
        ridge: blend(colors.wall, colors.rock, 0.2),
        band: green,
        lintel: green,
        pillar: red,
        bracket: green,
        base: blend(colors.rock, colors.slate, 0.25),
        frame: blend(colors.woodDark, colors.coral, 0.3),
        paper: blend(colors.wall, colors.amber, 0.06),
        door: blend(colors.woodDark, colors.wood, 0.4),
        tile: accent,
        sign: red,
        chimney: blend(colors.brick, colors.rock, 0.35),
        dome: blend(colors.slate, colors.ink, 0.25),
        ornament: blend(colors.rock, colors.slate, 0.2),
        post: stone,
        beam: stone,
        deck: stone,
        rope: blend(colors.rock, colors.slate, 0.2),
      }
    },
  },
  // 印加：灰白花崗岩的多邊形石砌與梯形的壁龕、往上微收的牆、深的梯形窗洞與整石的楣、雙重的梯形門框、伊丘草的陡雙坡與石的山牆、梯田的台基、拴日石；高樓是大岩石上弧形的太陽神殿塔，大樓是鋸齒形巨石城牆的薩克塞瓦曼
  inca: {
    roof: 'ichu',
    pitch: 1.5,
    top: 'coping',
    wall: 'ashlar',
    column: 'stone',
    window: 'niche',
    door: 'doublejamb',
    base: 'andenes',
    crown: 'intihuatana',
    porch: 'portico',
    chimney: undefined,
    tower: 'torreon',
    hq: 'sacsayhuaman',
    gate: false,
    bridge: 'qeswachaka',
    tones: (colors, accent) => {
      const granite = blend(colors.rock, colors.wall, 0.35)
      const grass = blend(colors.gold, colors.wallShade, 0.38)
      return {
        wall: granite,
        inner: granite,
        alt: blend(colors.rock, colors.ink, 0.14),
        trim: blend(colors.rock, colors.wall, 0.55),
        roof: grass,
        ridge: blend(colors.gold, colors.woodDark, 0.45),
        band: blend(colors.rock, colors.ink, 0.2),
        lintel: blend(colors.rock, colors.wall, 0.45),
        pillar: blend(colors.rock, colors.wall, 0.4),
        bracket: granite,
        base: blend(colors.rock, colors.ink, 0.1),
        frame: blend(colors.rock, colors.ink, 0.2),
        door: blend(colors.ink, colors.rock, 0.3),
        tile: accent,
        sign: colors.gold,
        dome: grass,
        ornament: colors.gold,
        post: granite,
        beam: granite,
        deck: blend(colors.gold, colors.wood, 0.4),
        rope: blend(colors.gold, colors.wood, 0.5),
      }
    },
  },
  // 維多利亞：紅磚牆與奶黃磚的橫帶和窗拱、黑色的鑄鐵柱與花飾欄、三面凸出的凸窗、陡的雙坡與圓的角塔、灰藍與裝飾色相間的魚鱗瓦、成束的高煙囪、四面鐘的小塔；高樓是四角小尖塔的鐘樓，大樓是鑄鐵與玻璃的水晶宮
  victorian: {
    roof: 'queenanne',
    pitch: 1.45,
    top: 'cresting',
    wall: 'polychrome',
    column: 'castiron',
    window: 'baywindow',
    door: 'paneled',
    base: 'steps',
    crown: 'clock',
    porch: 'veranda',
    chimney: 'stack',
    tower: 'clocktower',
    hq: 'crystal',
    gate: false,
    bridge: 'cantilever',
    tones: (colors, accent) => {
      const brick = blend(colors.brick, colors.terracotta, 0.2)
      const cream = blend(colors.wall, colors.amber, 0.25)
      const iron = blend(colors.ink, colors.slate, 0.2)
      const green = blend(colors.verdigris, colors.ink, 0.55)
      return {
        wall: brick,
        inner: brick,
        alt: cream,
        trim: cream,
        roof: blend(colors.slate, colors.blue, 0.25),
        roof2: accent,
        ridge: iron,
        band: cream,
        lintel: cream,
        pillar: iron,
        bracket: iron,
        base: blend(colors.rock, colors.slate, 0.3),
        frame: colors.wall,
        shutter: green,
        door: green,
        tile: accent,
        sign: green,
        chimney: blend(colors.brick, colors.ink, 0.15),
        dome: blend(colors.slate, colors.blue, 0.25),
        ornament: colors.gold,
        post: blend(colors.coral, colors.brick, 0.5),
        beam: iron,
        deck: blend(colors.slate, colors.ink, 0.3),
        rope: iron,
      }
    },
  },
  // 新藝術：象牙白的牆嵌滿彩色的碎瓷、骨頭般鼓起的白柱、彎曲鐵框的鞭形窗、綠色鑄鐵植物莖的門與花苞燈、拱起彎曲的龍背屋頂與綠到藍的魚鱗瓦、扭轉的碎瓷煙囪、立體十字的尖頂；高樓是往上收成拋物線的聖家堂鐘塔，大樓是波浪立面的巴特婁之家
  artnouveau: {
    roof: 'dragon',
    pitch: 1.1,
    top: 'wave',
    wall: 'trencadis',
    column: 'bone',
    window: 'whiplash',
    door: 'guimard',
    base: 'slab',
    crown: 'mosaicspire',
    porch: 'marquise',
    chimney: 'twist',
    tower: 'sagrada',
    hq: 'batllo',
    gate: false,
    bridge: 'guell',
    tones: (colors, accent) => {
      const ivory = blend(colors.wall, colors.amber, 0.1)
      const iron = blend(colors.verdigris, colors.ink, 0.45)
      return {
        wall: ivory,
        inner: ivory,
        alt: blend(colors.teal, colors.blue, 0.4),
        trim: colors.wall,
        roof: blend(colors.verdigris, colors.teal, 0.5),
        roof2: blend(colors.blue, colors.teal, 0.35),
        ridge: blend(colors.coral, colors.wall, 0.4),
        band: blend(colors.coral, colors.wall, 0.45),
        lintel: ivory,
        pillar: ivory,
        bracket: ivory,
        base: blend(colors.rock, colors.amber, 0.2),
        frame: iron,
        door: iron,
        tile: accent,
        flower: blend(colors.coral, colors.wall, 0.4),
        sign: colors.gold,
        chimney: blend(colors.teal, colors.blue, 0.4),
        dome: blend(colors.verdigris, colors.teal, 0.5),
        ornament: colors.gold,
        post: blend(colors.rock, colors.woodDark, 0.3),
        beam: blend(colors.rock, colors.amber, 0.25),
        deck: blend(colors.rock, colors.amber, 0.25),
        rope: iron,
      }
    },
  },
  // 包浩斯：白色光面的牆與轉角的玻璃帷幕、細的白色圓柱撐起上面的樓、黑框的水平帶窗、一片原色的門、平屋頂上的鋼管欄杆與花台、白色的小方塊亭；高樓是看得到折返樓梯的玻璃樓梯塔，大樓是風車形接起的德紹校舍
  bauhaus: {
    roof: 'rooftop',
    pitch: 0.4,
    top: 'parapet',
    wall: 'curtain',
    column: 'pilotis',
    window: 'ribbon',
    door: 'plain',
    base: 'slab',
    crown: 'cube',
    porch: 'canopy',
    chimney: undefined,
    tower: 'stairtower',
    hq: 'dessau',
    gate: false,
    bridge: 'pierslab',
    tones: (colors, accent) => {
      const gray = blend(colors.wall, colors.rock, 0.45)
      return {
        wall: colors.wall,
        inner: blend(colors.wall, colors.rock, 0.25),
        alt: gray,
        trim: blend(colors.wall, colors.rock, 0.2),
        roof: gray,
        ridge: colors.ink,
        band: blend(colors.wall, colors.rock, 0.3),
        lintel: colors.wall,
        pillar: colors.wall,
        bracket: colors.wall,
        base: blend(colors.rock, colors.slate, 0.2),
        window: blend(colors.window, colors.glass, 0.25),
        frame: colors.ink,
        door: accent,
        tile: accent,
        flower: colors.leaf2,
        sign: accent,
        dome: colors.glass,
        ornament: blend(colors.amber, colors.gold, 0.5),
        post: colors.wall,
        beam: colors.wall,
        deck: colors.wall,
        rope: colors.metal,
      }
    },
  },
  // 粗獷主義：留著模板木紋與繫結孔的清水混凝土牆、伸出牆外的粗梁頭、V 字形的粗柱、退在厚牆裡的深格窗、V 形折板的鋸齒屋頂、混凝土的懸挑與斜切的通風塔、苔綠的植栽與鏽紅的鋼；高樓是空中走廊接起服務塔的崔利克塔，大樓是上面往外伸的倒階梯市政廳
  brutalist: {
    roof: 'folded',
    pitch: 0.8,
    top: 'beamend',
    wall: 'boardmarked',
    column: 'vpier',
    window: 'coffer',
    door: 'plain',
    base: 'slab',
    crown: 'ventilator',
    porch: 'slabhood',
    chimney: undefined,
    tower: 'trellick',
    hq: 'cityhall',
    gate: false,
    bridge: 'boxgirder',
    tones: (colors, accent) => {
      const rust = blend(colors.brick, colors.terracotta, 0.4)
      return {
        wall: colors.concrete,
        inner: colors.concrete,
        alt: shade(colors.concrete, 0.88),
        trim: blend(colors.concrete, colors.wall, 0.2),
        roof: colors.concrete,
        ridge: shade(colors.concrete, 0.84),
        band: shade(colors.concrete, 0.9),
        lintel: colors.concrete,
        pillar: colors.concrete,
        bracket: colors.concrete,
        base: shade(colors.concrete, 0.8),
        window: blend(colors.window, colors.ink, 0.3),
        frame: blend(colors.concrete, colors.ink, 0.4),
        door: blend(colors.woodDark, colors.ink, 0.4),
        tile: accent,
        flower: blend(colors.leaf3, colors.ink, 0.2),
        sign: rust,
        chimney: colors.concrete,
        dome: colors.concrete,
        ornament: rust,
        post: colors.concrete,
        beam: colors.concrete,
        deck: shade(colors.concrete, 0.92),
        rope: rust,
      }
    },
  },
  // 未來城：白色的菱形斜格網包住玻璃、往上分叉的樹形柱、圓角的大片玻璃與發光的細線、上緣一道光帶的玻璃自動門、鋪滿太陽能板的斜屋面與屋脊的小風力機、種滿灌木的花台、曲面的薄殼雨棚、螺旋的風力機；高樓是陽台長著樹的垂直森林，大樓是六角格網的透明生態圓頂
  futurist: {
    roof: 'solar',
    pitch: 0.6,
    top: 'planter',
    wall: 'diagrid',
    column: 'branch',
    window: 'pod',
    door: 'glide',
    base: 'slab',
    crown: 'turbine',
    porch: 'shell',
    chimney: undefined,
    tower: 'vforest',
    hq: 'biodome',
    gate: false,
    bridge: 'helix',
    tones: (colors, accent) => ({
      wall: colors.wall,
      inner: blend(colors.wall, colors.glass, 0.3),
      alt: blend(colors.glass, colors.teal, 0.3),
      trim: colors.wall,
      roof: blend(colors.blue, colors.ink, 0.45),
      ridge: colors.metal,
      band: blend(colors.teal, colors.glass, 0.4),
      lintel: colors.wall,
      pillar: colors.wall,
      bracket: colors.wall,
      base: blend(colors.rock, colors.wall, 0.4),
      window: blend(colors.glass, colors.teal, 0.35),
      frame: colors.wall,
      door: blend(colors.glass, colors.teal, 0.2),
      tile: accent,
      flower: colors.leaf1,
      sign: accent,
      dome: colors.glass,
      ornament: blend(colors.teal, colors.glass, 0.5),
      post: colors.wall,
      beam: colors.wall,
      deck: colors.wall,
      rope: colors.wall,
    }),
  },
}

/**
 * 部件顏色的預設，每一種風格的 tones 覆寫其中幾個。部件的鍵：
 * - 牆：wall 主牆，inner 柱廊後的內牆與塔的第一段，alt 第二色，trim 飾邊與簷口，band 腰帶與楣心，timber 牆上露明的木條，tile 彩磚與彩繪，flower 牆上的花
 * - 屋頂：roof 屋頂，ridge 屋脊與脊飾，dome 圓頂，ornament 頂飾與小飾，chimney 煙囪
 * - 柱與台基：lintel 柱上的橫樑，pillar 柱身，bracket 柱頭與托木，base 台基
 * - 窗與門：window 窗玻璃，frame 窗框與門框，paper 格扇、障子與花窗的格，shutter 窗旁的板，door 門板
 * - 洞口與橋：post 洞口的柱與橋樁，beam 洞口的橫樑，sign 招牌，deck 橋面，rope 橋的繩
 * @param colors 黏土的固定色
 * @param accent 裝飾色
 * @returns 部件的顏色
 */
const defaultTonesOf = (colors: ClayTools['colors'], accent: string): BuildingTones => ({
  wall: colors.wall,
  inner: colors.wall,
  alt: blend(colors.wall, colors.wallShade, 0.4),
  trim: colors.trim,
  roof: colors.wallShade,
  ridge: colors.trim,
  band: blend(colors.wall, accent, 0.5),
  lintel: colors.wall,
  pillar: colors.wall,
  bracket: colors.trim,
  base: colors.trim,
  window: colors.window,
  frame: colors.trim,
  paper: colors.wall,
  shutter: blend(colors.window, accent, 0.4),
  timber: colors.woodDark,
  tile: accent,
  flower: accent,
  door: colors.woodDark,
  post: colors.woodDark,
  beam: colors.wood,
  sign: accent,
  dome: colors.glass,
  ornament: colors.gold,
  chimney: colors.trim,
  deck: colors.trim,
  rope: colors.ink,
})

/**
 * 一種風格的定義。
 * @param key 風格的鍵
 * @returns STYLES 裡那一種，找不到時是第一種
 */
const styleOf = (key: StyleKey): BuildingStyle => STYLES[key] ?? STYLES.neoclassical

/**
 * 一種風格配上一個裝飾色的部件顏色，風格的 tones 覆寫 defaultTonesOf 裡的幾個。
 * @param colors 黏土的固定色
 * @param key 風格的鍵，找不到時是第一種
 * @param accent 裝飾色
 * @returns 部件的顏色，鍵同 defaultTonesOf
 */
const tonesOf = (colors: ClayTools['colors'], key: StyleKey, accent: string): BuildingTones => ({
  ...defaultTonesOf(colors, accent),
  ...styleOf(key).tones(colors, accent),
})

/**
 * 右半輪廓的鏡射：點的順序反過來、x 取負號，接在右半之後是輪廓的左半。
 * @param right 右半輪廓，由底往上
 * @returns 左半輪廓，由上往底
 */
const mirrored = (right: ReadonlyArray<readonly [number, number]>): Array<[number, number]> =>
  right.map(([x, y]): [number, number] => [-x, y]).reverse()

/**
 * 建築的建模函式。
 * @param tools clay.js 的 clayOf 交出的工具
 * @returns 建一棟建築，以及一種風格給建築以外的物件與橋的顏色
 */
export function buildingsOf(tools: ClayTools): BuildingsKit {
  const {
    colors,
    clay,
    flat,
    geometry,
    shape,
    box,
    bar,
    cylinder,
    ball,
    ring,
    gable,
    frustum,
    hemisphere,
    sheet,
    tube,
    strut,
    extrude,
    profile,
    paneSpots,
    group,
    put,
    bake,
  } = tools

  // 一片圓：圓柱轉成正面朝 +z，畫圓窗、圓牌、渦卷與舷窗
  const disc = (
    radius: number,
    thick: number,
    hex: string,
    x: number,
    y: number,
    z: number,
  ): Mesh => {
    const mesh = put(cylinder(radius, radius, thick, hex, 0, 0, 0), x, y, z)
    mesh.rotation.x = Math.PI / 2
    return mesh
  }

  // 四角錐：底是正方形，四邊對齊 x 與 z
  const pyramid = (
    side: number,
    height: number,
    hex: string,
    x: number,
    y: number,
    z: number,
  ): Group => frustum(side, side, height, 1, hex, x, y, z)

  // 旋轉體：PROFILES 的一種輪廓繞 y 軸轉一圈，依半徑與高縮放，洋蔥頂、球根圓頂、鐘形頂與泰式的塔用它。幾何只依輪廓快取，大小由縮放給，同一種輪廓不同的大小共用一份
  const turned = (
    kind: ProfileKind,
    radius: number,
    height: number,
    hex: string,
    x: number = 0,
    y: number = 0,
    z: number = 0,
  ): Mesh => {
    const body = put(
      new Mesh(
        geometry(
          `lathe${kind}`,
          () =>
            new LatheGeometry(
              PROFILES[kind].map(([r, h]) => new Vector2(r, h)),
              TURNS,
            ),
        ),
        clay(hex),
      ),
      x,
      y,
      z,
    )
    body.scale.set(radius, height, radius)
    return body
  }

  // 斜的細條：從 from 到 to 的不修圓角細方桿，斜撐、斜紋的百葉、人字紋與封簷板這些細的東西用它，和細條一樣烘成一組；有厚度的斜桿用 strut
  const slat = (
    from: readonly number[],
    to: readonly number[],
    width: number,
    hex: string,
  ): Group => {
    const [start, end] = [new Vector3(...from), new Vector3(...to)]
    const length = start.distanceTo(end)
    // 細條往下移半個長，組的原點落在桿的中點，再放到兩端的中點、把 +y 轉到兩端的方向
    const one = group(bar(width, length, width, hex, 0, -length / 2, 0))
    one.position.copy(start).add(end).multiplyScalar(0.5)
    one.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(start).normalize())
    return one
  }

  // 屋脊沿著 x 的雙坡：長邊的簷口朝前，簷口在 y = 0
  const ridged = (width: number, depth: number, height: number, hex: string): Group => {
    const body = gable(depth, width, height, hex)
    body.rotation.y = Math.PI / 2
    return group(body)
  }

  // 四坡頂：四面坡從簷口直直往上，簷口在 y = 0
  const hipped = (
    width: number,
    depth: number,
    height: number,
    plateau: number,
    hex: string,
  ): Mesh => {
    const thick = height * 0.12
    const run = Math.min(width, depth) / 2

    // 坡面的高：離最近的簷口愈遠愈高，到了留平的範圍就不再升
    const rise = (x: number, z: number): number =>
      height *
      Math.min(
        1,
        Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z)) / (run * (1 - plateau)),
      )
    return put(
      sheet(`hp${cacheKeyOf([width, depth, height, plateau])}`, width, depth, thick, rise, hex),
      0,
      thick,
      0,
    )
  }

  // 小尖塔：細的方柱頂上一個四角錐，方柱佔全高的五成五，其餘是角錐
  const pinnacle = (
    radius: number,
    height: number,
    hex: string,
    x: number,
    y: number,
    z: number,
  ): Group => {
    const shaft = height * 0.55
    return put(
      group(
        box(radius * 2, shaft, radius * 2, hex),
        pyramid(radius * 2.4, height - shaft, hex, 0, shaft, 0),
      ),
      x,
      y,
      z,
    )
  }

  // 繞一圈平均排開的角度
  const anglesAround = (count: number, offset: number = 0): number[] =>
    Array.from({ length: count }, (_, index) => (2 * Math.PI * index) / count + offset)

  // 一圈等距的點：沿著 width × depth 的四邊，大約每 every 一個
  const around = (width: number, depth: number, every: number): Point3[] => {
    const [nx, nz] = [
      Math.max(2, Math.round(width / every)),
      Math.max(2, Math.round(depth / every)),
    ]
    // 前後的邊含轉角，左右的邊不含轉角
    const xs = Array.from({ length: nx + 1 }, (_, index) => -width / 2 + (width * index) / nx)
    const zs = Array.from({ length: nz - 1 }, (_, index) => -depth / 2 + (depth * (index + 1)) / nz)
    return [
      ...xs.flatMap((x): Point3[] => [
        [x, depth / 2, 0],
        [x, -depth / 2, 0],
      ]),
      ...zs.flatMap((z): Point3[] => [
        [width / 2, z, Math.PI / 2],
        [-width / 2, z, Math.PI / 2],
      ]),
    ]
  }

  // 一排等距的點：只有一個時在正中，其餘第一個與最後一個離兩端 inset
  const spread = (span: number, count: number, inset: number = 0): number[] =>
    Array.from({ length: count }, (_, index) =>
      count === 1 ? 0 : -span / 2 + inset + ((span - inset * 2) * index) / (count - 1),
    )

  // 洞口的輪廓，底邊在 y = 0
  const archContourOf = (kind: ArchForm, width: number, height: number): Shape => {
    const half = width / 2
    const form = new Shape()
    form.moveTo(-half, 0)
    form.lineTo(half, 0)
    ARCHES[kind](form, half, height)
    form.lineTo(-half, 0)
    return form
  }

  // 立起的一片：輪廓擠出，正面朝 +z，厚度的中線在 z = 0，輪廓的 y 對到世界的 y。洞口、階梯山牆、梯形的窗框與火焰形的楣用它
  const standOf = (key: string, outline: ClayOutline, thick: number, hex: string): Group => {
    const plaque = extrude(key, outline, thick, hex)
    plaque.rotation.x = Math.PI / 2
    plaque.position.z = -thick / 2
    return group(plaque)
  }

  // 立起的一片洞口：洞口的輪廓擠出，底邊在 y = 0
  const face = (kind: ArchForm, width: number, height: number, thick: number, hex: string): Group =>
    standOf(
      `${kind}${cacheKeyOf([width, height, thick])}`,
      archContourOf(kind, width, height),
      thick,
      hex,
    )

  // 發光：物件裡的每一個網格換成不受光的材質，窗邊的細線、光帶、火與燈用它
  const glow = <T extends Object3D>(object: T, hex: string): T => {
    object.traverse((node) => {
      if (node instanceof Mesh) node.material = flat(hex)
    })
    return object
  }

  // 格網的半球：二十面體細分一次，留下赤道以上的三角形，落到赤道以下的角收平在赤道上，每一個面各自的法線，看得出一格一格的玻璃；半徑 1，底在 y = 0
  const geodesic = (): BufferGeometry =>
    geometry('geodesic', () => {
      const corners = shape('IcosahedronGeometry', 1, 1).getAttribute('position')
      const kept: number[] = []
      for (let index = 0; index < corners.count; index += 3) {
        const middle = [0, 1, 2].reduce((sum, corner) => sum + corners.getY(index + corner), 0) / 3
        if (middle < 0) continue
        for (let corner = 0; corner < 3; corner += 1)
          kept.push(
            corners.getX(index + corner),
            Math.max(0, corners.getY(index + corner)),
            corners.getZ(index + corner),
          )
      }
      const form = new BufferGeometry()
      form.setAttribute('position', new Float32BufferAttribute(kept, 3))
      form.computeVertexNormals()
      return form
    })

  // 一種風格配上一個裝飾色的部件。每一個部件交出一組物件，原點在部件的底面中心，正面朝 +z
  function partsOf(key: StyleKey, accent: string): BuildingParts {
    const spec = styleOf(key)
    const tones = tonesOf(colors, key, accent)

    // 方窗的窗框與玻璃：窗框比玻璃四邊各大一點、往後退一點
    const pane = (width: number, height: number): Mesh[] => [
      bar(width + 0.03, height + 0.03, 0.024, tones.frame, 0, -0.015, -0.004),
      bar(width, height, 0.03, tones.window),
    ]

    // 梯形：底寬 bottom、頂寬 top、高 height 的輪廓點，底邊在 y = 0
    const trapezoid = (bottom: number, top: number, height: number): Array<[number, number]> => [
      [-bottom / 2, 0],
      [bottom / 2, 0],
      [top / 2, height],
      [-top / 2, height],
    ]

    // 階梯山牆的輪廓：底寬 width、高 height，兩側各 steps 階往中間收，頂上一段平的
    const stepped = (width: number, height: number, steps: number): Array<[number, number]> => {
      const half = width / 2,
        run = (half * 0.82) / steps,
        rise = height / (steps + 1),
        right: Array<[number, number]> = [[half, 0]]
      for (let index = 0; index < steps; index += 1)
        right.push(
          [half - run * index, rise * (index + 1)],
          [half - run * (index + 1), rise * (index + 1)],
        )
      right.push([half - run * steps, height])
      return [...right, ...mirrored(right)]
    }

    // 火焰形的楣：底寬 width、高 height，兩側往內凹、頂上收成一個往上的尖，兩端各一個往外翹的角
    const flameOf = (width: number, height: number): Array<[number, number]> => {
      const half = width / 2,
        side = Array.from({ length: 7 }, (_, index): [number, number] => {
          const t = index / 6
          return [half * (1 - t) ** 1.6 * (1 - 0.15 * Math.sin(t * Math.PI)), height * t]
        })
      const right: Array<[number, number]> = [[half + width * 0.12, height * 0.1], ...side]
      return [...right, ...mirrored(right.slice(0, -1))]
    }

    // 頸形山牆的輪廓：底寬 width、高 height，兩肩低，中間一段直立的頸，頂上一小段三角楣
    const neckOf = (width: number, height: number): Array<[number, number]> => {
      const right: Array<[number, number]> = [
        [width / 2, 0],
        [width / 2, height * 0.3],
        [width * 0.22, height * 0.42],
        [width * 0.22, height * 0.86],
      ]
      return [...right, [0, height], ...mirrored(right)]
    }

    // 鐘形山牆的輪廓：底寬 width、高 height，兩側先往內凹、再往外鼓成鐘的肩，頂上收圓
    const bellOf = (width: number, height: number): Array<[number, number]> => {
      const right = (
        [
          [0.5, 0],
          [0.5, 0.15],
          [0.38, 0.3],
          [0.3, 0.45],
          [0.32, 0.62],
          [0.26, 0.8],
          [0.14, 0.94],
        ] as const
      ).map(([x, y]): [number, number] => [width * x, height * y])
      return [...right, [0, height], ...mirrored(right)]
    }

    // 窗：每一種收到寬 width 與高 height，交出一扇窗，底在 y = 0，正面貼在 z = 0
    const WINDOWS: Record<WindowKind, (width: number, height: number) => Group> = {
      // 三角楣窗：白框的長方窗、中間一根直櫺、窗台，頂上一片小三角楣
      hooded: (width, height) =>
        group(
          pane(width, height),
          bar(width * 0.06, height, 0.034, tones.frame),
          bar(width + 0.05, 0.018, 0.044, tones.trim, 0, -0.032, 0.006),
          put(gable(width + 0.06, 0.035, height * 0.26, tones.trim), 0, height + 0.016, 0.006),
        ),
      // 拱窗與拱心石：白色的拱框、拱頂一塊拱心石與窗台
      ornate: (width, height) =>
        group(
          put(face('round', width + 0.035, height + 0.025, 0.024, tones.frame), 0, -0.015, -0.004),
          face('round', width, height, 0.03, tones.window),
          bar(width * 0.22, 0.035, 0.04, tones.bracket, 0, height - 0.01, 0.006),
          bar(width + 0.05, 0.02, 0.044, tones.trim, 0, -0.034, 0.006),
        ),
      // 尖拱窗：深色的石框、彩色的玻璃、中間一根直櫺與頂上一個小圓窗
      lancet: (width, height) =>
        group(
          put(face('pointed', width + 0.03, height + 0.03, 0.024, tones.frame), 0, -0.015, -0.004),
          face('pointed', width, height, 0.03, tones.window),
          bar(width * 0.08, height * 0.62, 0.034, tones.frame),
          disc(width * 0.16, 0.034, tones.frame, 0, height * 0.74, 0),
        ),
      // 直櫺窗：淺色的石框，兩根直櫺與一道橫檔分出六格，頂上一道滴水線腳
      mullioned: (width, height) =>
        group(
          pane(width, height),
          [-1, 1].map((side) =>
            bar(width * 0.07, height, 0.034, tones.frame, side * width * 0.17, 0, 0),
          ),
          bar(width, height * 0.07, 0.034, tones.frame, 0, height * 0.62, 0),
          bar(width + 0.04, 0.016, 0.04, tones.frame, 0, height + 0.008, 0.004),
        ),
      // 十字格窗：白色的窗框，一根直櫺與兩道橫檔分出六格，窗台
      cross: (width, height) =>
        group(
          pane(width, height),
          bar(width * 0.08, height, 0.034, tones.frame),
          [0.36, 0.68].map((ratio) =>
            bar(width, height * 0.06, 0.034, tones.frame, 0, height * ratio, 0),
          ),
          bar(width + 0.04, 0.016, 0.04, tones.frame, 0, -0.026, 0.006),
        ),
      // 拱窗與百葉：白框的圓拱窗，兩旁各一片打開的藍色百葉，百葉上兩道橫的板縫
      shutter: (width, height) =>
        group(
          put(face('round', width + 0.03, height + 0.02, 0.024, tones.frame), 0, -0.01, -0.004),
          face('round', width, height, 0.03, tones.window),
          [-1, 1].map((side) =>
            group(
              bar(width * 0.46, height * 0.86, 0.02, tones.shutter, side * width * 0.78, 0, 0.004),
              [0.33, 0.66].map((ratio) =>
                bar(
                  width * 0.38,
                  0.006,
                  0.024,
                  shade(tones.shutter, 0.8),
                  side * width * 0.78,
                  height * 0.86 * ratio,
                  0.004,
                ),
              ),
            ),
          ),
        ),
      // 馬蹄拱窗：灰泥的拱框、深色的玻璃與木格的花窗
      horseshoe: (width, height) =>
        group(
          put(
            face('horseshoe', width + 0.03, height + 0.025, 0.024, tones.frame),
            0,
            -0.012,
            -0.004,
          ),
          face('horseshoe', width, height, 0.03, tones.window),
          [-1, 1].map((side) =>
            bar(width * 0.06, height * 0.6, 0.034, tones.paper, side * width * 0.2, 0, 0),
          ),
          [0.22, 0.44].map((ratio) =>
            bar(width * 0.7, height * 0.05, 0.034, tones.paper, 0, height * ratio, 0),
          ),
        ),
      // 上下窗與百葉：白框、中間一道橫檔與一根直櫺，兩旁各一片關著的深色百葉
      shuttered: (width, height) =>
        group(
          pane(width, height),
          bar(width, height * 0.06, 0.034, tones.frame, 0, height * 0.48, 0),
          bar(width * 0.06, height, 0.034, tones.frame),
          [-1, 1].map((side) =>
            bar(
              width * 0.4,
              height + 0.02,
              0.022,
              tones.shutter,
              side * (width * 0.72 + 0.016),
              -0.01,
              0,
            ),
          ),
        ),
      // 格扇：木框、淡色的紙與十字的木條
      lattice: (width, height) =>
        group(
          bar(width, height, 0.03, tones.frame),
          bar(width * 0.76, height * 0.78, 0.034, tones.paper, 0, height * 0.11, 0),
          bar(width * 0.08, height * 0.78, 0.038, tones.window, 0, height * 0.11, 0),
          bar(width * 0.76, height * 0.07, 0.038, tones.window, 0, height * 0.465, 0),
        ),
      // 石框直櫺：石的窗框、深色的窗與三根石的直櫺
      barred: (width, height) =>
        group(
          pane(width, height),
          [-1, 0, 1].map((index) =>
            bar(width * 0.1, height, 0.034, tones.frame, index * width * 0.28, 0, 0),
          ),
        ),
      // 障子：木框裡淡色的紙，一格一格的細木條
      shoji: (width, height) =>
        group(
          bar(width, height, 0.03, tones.frame),
          bar(width * 0.84, height * 0.86, 0.034, tones.paper, 0, height * 0.07, 0),
          [-1, 0, 1].map((index) =>
            bar(
              width * 0.04,
              height * 0.86,
              0.038,
              tones.frame,
              index * width * 0.21,
              height * 0.07,
              0,
            ),
          ),
          [0.36, 0.64].map((ratio) =>
            bar(width * 0.84, height * 0.04, 0.038, tones.frame, 0, height * ratio, 0),
          ),
        ),
      // 百葉：深色的框，裡面一排斜的橫板
      louver: (width, height) =>
        group(
          bar(width + 0.02, height + 0.02, 0.024, tones.frame, 0, -0.01, -0.004),
          bar(width, height, 0.03, tones.window),
          [0.15, 0.35, 0.55, 0.75].map((ratio) => {
            const slat = bar(width, height * 0.1, 0.02, tones.frame, 0, height * ratio, 0.02)
            slat.rotation.x = -0.5
            return slat
          }),
        ),
      // 窗縫：深的砂岩框裡兩道細長的暗縫，上面一道藍色的彩繪帶與外撇的楣
      slit: (width, height) =>
        group(
          bar(width + 0.03, height + 0.03, 0.024, tones.frame, 0, -0.015, -0.004),
          [-1, 1].map((side) =>
            bar(
              width * 0.2,
              height * 0.86,
              0.03,
              tones.window,
              side * width * 0.2,
              height * 0.04,
              0,
            ),
          ),
          bar(width * 0.95, height * 0.1, 0.034, tones.band, 0, height * 0.9, 0),
          standOf(
            `slitcap${cacheKeyOf([width])}`,
            trapezoid(width + 0.04, width + 0.1, 0.04),
            0.04,
            tones.frame,
          ).translateY(height + 0.01),
        ),
      // 三連拱窗：磚色的拱框裡三扇圓拱窗，中間的高，窗與窗之間一根細的石柱
      triple: (width, height) =>
        group(
          put(face('round', width + 0.05, height + 0.03, 0.022, tones.alt), 0, -0.015, -0.006),
          [-1, 0, 1].map((index) =>
            put(
              face('round', width * 0.27, index ? height * 0.78 : height, 0.03, tones.window),
              index * width * 0.33,
              0,
              0,
            ),
          ),
          [-1, 1].map((side) =>
            cylinder(0.008, 0.008, height * 0.7, tones.trim, side * width * 0.165, 0, 0.012, 6),
          ),
          bar(width + 0.04, 0.018, 0.036, tones.trim, 0, -0.018, 0),
        ),
      // 雕花窗框：白色的側板、頂上帽形的雕花楣與底下垂著的小牙板，兩旁藍色的板
      nalichnik: (width, height) =>
        group(
          pane(width, height),
          [-1, 1].map((side) =>
            bar(
              width * 0.14,
              height + 0.04,
              0.036,
              tones.frame,
              side * (width / 2 + width * 0.05),
              -0.02,
              0,
            ),
          ),
          put(face('pointed', width * 1.35, width * 0.55, 0.026, tones.frame), 0, height + 0.01, 0),
          put(
            face('pointed', width * 0.8, width * 0.32, 0.03, tones.shutter),
            0,
            height + 0.025,
            0,
          ),
          bar(width * 1.3, 0.02, 0.036, tones.frame, 0, -0.04, 0),
          spread(width, 4, 0.02).map((x) => ball(0.01, tones.frame, x, -0.05, 0.016, 1)),
          [-1, 1].map((side) =>
            bar(
              width * 0.3,
              height * 0.9,
              0.02,
              tones.shutter,
              side * (width / 2 + width * 0.28),
              0,
              -0.004,
            ),
          ),
        ),
      // 尖拱花格窗：方框的嵌飾帶裡一扇尖拱，裡面白色的花格與一格一格的暗孔
      jali: (width, height) =>
        group(
          bar(width + 0.07, height + 0.05, 0.022, tones.band, 0, -0.02, -0.006),
          bar(width + 0.03, height + 0.02, 0.024, tones.wall, 0, -0.008, -0.004),
          face('pointed', width, height, 0.028, tones.paper),
          [0.22, 0.42, 0.62].flatMap((y) =>
            [-1, 0, 1].map((index) =>
              bar(
                width * 0.16,
                height * 0.12,
                0.032,
                tones.window,
                index * width * 0.27,
                height * y,
                0,
              ),
            ),
          ),
        ),
      // 火焰窗楣：紅色的窗板與金框，頂上一片金色火焰形的高楣
      flame: (width, height) =>
        group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, -0.015, -0.004),
          [-1, 1].map((side) =>
            bar(width / 2 - 0.006, height, 0.03, tones.door, (side * width) / 4, 0, 0),
          ),
          put(
            standOf(
              `flamewin${cacheKeyOf([width, height])}`,
              flameOf(width + 0.06, height * 0.7),
              0.024,
              tones.ornament,
            ),
            0,
            height + 0.012,
            0,
          ),
        ),
      // 梯形窗：黑色往上收的梯形框、木格的窗，上緣三道彩色的窗簾與一排托木
      trapezoid: (width, height) =>
        group(
          put(
            standOf(
              `trapwin${cacheKeyOf([width, height])}`,
              trapezoid(width * 1.6, width * 1.05, height + 0.02),
              0.02,
              tones.frame,
            ),
            0,
            -0.01,
            -0.006,
          ),
          bar(width * 0.8, height * 0.85, 0.03, tones.lintel, 0, 0, 0),
          [-1, 1].map((side) =>
            bar(0.008, height * 0.85, 0.034, tones.bracket, side * width * 0.14, 0, 0),
          ),
          [tones.tile, tones.band, colors.wall].map((hex, index) =>
            bar(width * 1.15, 0.016, 0.034, hex, 0, height + 0.012 + index * 0.016, 0.004),
          ),
          spread(width * 1.1, 5, 0.01).map((x) =>
            bar(0.014, 0.018, 0.03, tones.bracket, x, height + 0.06, 0.008),
          ),
        ),
      // 多格上下窗：白框的上下兩扇，每扇六格，兩旁綠白斜紋的百葉
      sash: (width, height) =>
        group(
          pane(width, height),
          [-1, 1].map((side) => bar(0.008, height, 0.034, tones.frame, (side * width) / 6, 0, 0)),
          [height / 3, height / 2, (height * 2) / 3].map((y) =>
            bar(width, y === height / 2 ? 0.014 : 0.008, 0.034, tones.frame, 0, y, 0),
          ),
          [-1, 1].map((side) =>
            group(
              bar(
                width * 0.36,
                height,
                0.02,
                tones.shutter,
                side * (width / 2 + width * 0.2),
                0,
                -0.004,
              ),
              [0.25, 0.5, 0.75].map((ratio) =>
                slat(
                  [side * (width / 2 + width * 0.04), height * (ratio - 0.12), 0.008],
                  [side * (width / 2 + width * 0.36), height * (ratio + 0.12), 0.008],
                  0.012,
                  tones.trim,
                ),
              ),
            ),
          ),
        ),
      // 直條窗：深色的框裡細長的窗、三道橫的窗櫺，窗下一片金色的人字飾板
      strip: (width, height) =>
        group(
          bar(width * 0.75 + 0.03, height + 0.03, 0.024, tones.frame, 0, -0.015, -0.004),
          bar(width * 0.75, height, 0.03, tones.window),
          [0.25, 0.5, 0.75].map((ratio) =>
            bar(width * 0.75, 0.008, 0.034, tones.frame, 0, height * ratio, 0),
          ),
          bar(width * 0.75 + 0.03, 0.05, 0.028, tones.frame, 0, -0.07, 0),
          [-1, 1].map((side) =>
            slat([side * width * 0.3, -0.03, 0.016], [0, -0.06, 0.016], 0.01, tones.band),
          ),
        ),
      // 回紋窗：方的洞口與窗框，上下各一道彩繪帶，帶上一格一格往上爬的階梯回紋
      fret: (width, height) =>
        group(
          pane(width, height),
          [-0.042, height + 0.014].map((y) =>
            group(
              bar(width + 0.06, 0.028, 0.026, tones.band, 0, y, 0.002),
              spread(width + 0.02, Math.max(3, Math.round(width / 0.035))).map((x) =>
                group(
                  bar(0.012, 0.01, 0.032, tones.tile, x - 0.004, y + 0.004, 0.003),
                  bar(0.008, 0.01, 0.032, tones.tile, x + 0.006, y + 0.014, 0.003),
                ),
              ),
            ),
          ),
        ),
      // 漏窗：白牆上一個方的灰框，框裡深色的底與灰瓦拼成的錢紋花格
      leak: (width, height) => {
        const side = Math.min(width * 1.1, height)
        const [middle, step] = [height / 2, side * 0.25]
        return group(
          bar(side + 0.04, side + 0.04, 0.024, tones.frame, 0, middle - side / 2 - 0.02, -0.004),
          bar(side, side, 0.026, tones.window, 0, middle - side / 2, 0),
          (
            [
              [0, 0],
              [-1, -1],
              [-1, 1],
              [1, -1],
              [1, 1],
            ] as const
          ).map(([dx, dy]) =>
            put(ring(step * 0.95, 0.006, tones.paper), dx * step, middle + dy * step, 0.016),
          ),
          bar(side, 0.008, 0.03, tones.paper, 0, middle - 0.004, 0.004),
          bar(0.008, side, 0.03, tones.paper, 0, middle - side / 2, 0.004),
        )
      },
      // 亞字窗：木框裡白紙的底，木條圍成亞字形的格子
      changho: (width, height) =>
        group(
          bar(width + 0.02, height + 0.02, 0.024, tones.frame, 0, -0.01, -0.004),
          bar(width, height, 0.026, tones.paper),
          [-1, 1].map((side) =>
            group(
              bar(0.008, height * 0.84, 0.032, tones.frame, side * width * 0.2, height * 0.08, 0),
              bar(width * 0.84, 0.008, 0.032, tones.frame, 0, height * (0.5 + side * 0.26), 0),
              bar(width * 0.36, 0.008, 0.032, tones.frame, 0, height * (0.5 + side * 0.12), 0),
              bar(0.008, height * 0.24, 0.032, tones.frame, side * width * 0.38, height * 0.38, 0),
            ),
          ),
        ),
      // 梯形窗洞：深的梯形洞口，沒有窗框，頂上一塊整石的楣
      niche: (width, height) =>
        group(
          standOf(
            `niche${cacheKeyOf([width, height])}`,
            trapezoid(width, width * 0.72, height),
            0.03,
            blend(colors.ink, tones.wall, 0.25),
          ),
          box(width * 1.2, 0.035, 0.05, tones.lintel, 0, height, 0.004),
        ),
      // 凸窗：三面往外凸出的窗，白框的上下推拉窗扇，底下一片窗台，頂上一片小屋頂
      baywindow: (width, height) => {
        const out = width * 0.2
        // 一面窗扇：白框與中間一道橫檔，轉到它朝的方向
        const sash = (wide: number, x: number, z: number, turn: number): Group => {
          const one = put(
            group(
              pane(wide, height),
              bar(wide, height * 0.06, 0.034, tones.frame, 0, height * 0.47, 0),
            ),
            x,
            0,
            z,
          )
          one.rotation.y = turn
          return one
        }
        return group(
          box(width + 0.03, 0.03, out + 0.04, tones.trim, 0, -0.03, out / 2),
          sash(width * 0.6, 0, out, 0),
          [-1, 1].map((side) =>
            sash(Math.hypot(width * 0.2, out), side * width * 0.4, out / 2, (side * Math.PI) / 4),
          ),
          box(width + 0.04, 0.025, out + 0.05, tones.roof, 0, height + 0.01, out / 2),
        )
      },
      // 鞭形窗：彎曲的鐵框，上緣一道植物莖的曲線，莖的一端捲成一圈
      whiplash: (width, height) => {
        const half = width / 2
        // 上緣的曲線：由右往左，一邊高起、一邊低垂，像一根甩出去的莖
        const curve = Array.from({ length: 9 }, (_, index): [number, number] => {
          const t = index / 8
          return [half - width * t, height * (0.78 + 0.22 * Math.sin(Math.PI * t ** 0.8))]
        })
        // 窗的輪廓：底邊之上接那一道曲線，grow 是往外放大多少
        const outline = (grow: number): Array<[number, number]> => [
          [-half - grow, -grow],
          [half + grow, -grow],
          ...curve.map(([x, y]): [number, number] => [x + Math.sign(x) * grow, y + grow]),
        ]
        return group(
          put(
            standOf(`lash${cacheKeyOf([width, height])}`, outline(0.014), 0.024, tones.frame),
            0,
            0,
            -0.004,
          ),
          standOf(`lashpane${cacheKeyOf([width, height])}`, outline(0), 0.03, tones.window),
          tube(
            `lashstem${cacheKeyOf([width, height])}`,
            curve.map(([x, y]): Point3 => [x, y + 0.012, 0.016]),
            0.006,
            tones.frame,
            6,
          ),
          put(
            ring(width * 0.1, 0.005, tones.frame, Math.PI * 1.5),
            -half - 0.01,
            height * 0.86,
            0.016,
          ),
        )
      },
      // 水平帶窗：橫長的一條窗，細的黑框與幾根細的直櫺
      ribbon: (width, height) => {
        const [long, tall] = [width * 2, height * 0.62]
        return group(
          put(
            group(
              bar(long + 0.016, tall + 0.016, 0.024, tones.frame, 0, -0.008, -0.004),
              bar(long, tall, 0.03, tones.window),
              spread(long, 5, long * 0.2).map((x) => bar(0.006, tall, 0.034, tones.frame, x, 0, 0)),
            ),
            0,
            height * 0.2,
            0,
          ),
        )
      },
      // 深格窗：厚牆裡一格一格退進去的窗，四周深的窗框與一道十字的格
      coffer: (width, height) =>
        group(
          bar(width, height, 0.02, tones.window, 0, 0, -0.006),
          [-1, 1].map((side) =>
            group(
              bar(
                0.024,
                height + 0.024,
                0.07,
                tones.wall,
                side * (width / 2 + 0.006),
                -0.012,
                0.02,
              ),
              bar(width + 0.036, 0.024, 0.07, tones.wall, 0, side > 0 ? height : -0.024, 0.02),
            ),
          ),
          bar(0.014, height, 0.05, tones.frame, 0, 0, 0.01),
          bar(width, 0.014, 0.05, tones.frame, 0, height * 0.5, 0.01),
        ),
      // 圓角窗：圓角的大片玻璃，邊緣一圈發光的細線
      pod: (width, height) => {
        // 圓角方形的輪廓，grow 是往外放大多少
        const rounded = (grow: number): Shape => {
          const [half, top, round] = [width / 2 + grow, height + grow, width * 0.3 + grow]
          const form = new Shape()
          form.moveTo(-half + round, -grow)
          form.lineTo(half - round, -grow)
          form.absarc(half - round, round - grow, round, -Math.PI / 2, 0, false)
          form.lineTo(half, top - round)
          form.absarc(half - round, top - round, round, 0, Math.PI / 2, false)
          form.lineTo(-half + round, top)
          form.absarc(-half + round, top - round, round, Math.PI / 2, Math.PI, false)
          form.lineTo(-half, round - grow)
          form.absarc(-half + round, round - grow, round, Math.PI, Math.PI * 1.5, false)
          return form
        }
        return group(
          put(
            glow(
              standOf(`podglow${cacheKeyOf([width, height])}`, rounded(0.01), 0.024, tones.band),
              tones.band,
            ),
            0,
            0,
            -0.004,
          ),
          standOf(`pod${cacheKeyOf([width, height])}`, rounded(0), 0.03, tones.window),
        )
      },
    }

    // 這個風格的窗
    const windowOf = WINDOWS[spec.window]

    // 曲面廡殿：四面坡在正脊交會，坡面下凹、四角起翹，正脊兩端各一個往外翹的脊獸。ROOFS 的廡殿與歇山、TOPS 的出簷共用它
    const hipRoof = (width: number, depth: number, height: number): Group => {
      const thick = height * 0.14
      const run = Math.min(width, depth) / 2

      // 屋面在一點的高：離簷口的距離決定高、下凹，離兩邊都近的角往上翹
      const rise = (x: number, z: number): number => {
        const [ex, ez] = [width / 2 - Math.abs(x), depth / 2 - Math.abs(z)]
        const nearness = Math.max(0, Math.min(1, Math.min(ex, ez) / run))
        const [cx, cz] = [Math.max(0, 1 - ex / (run * 0.9)), Math.max(0, 1 - ez / (run * 0.9))]
        return height * nearness ** 1.6 + height * 0.34 * (cx * cz) ** 2
      }
      const surface = put(
        sheet(
          `hip${cacheKeyOf([width, depth, height])}`,
          width,
          depth,
          thick,
          rise,
          tones.roof,
          [18, 14],
        ),
        0,
        thick,
        0,
      )
      // 屋脊沿長邊，寬不小於深時沿 x，其餘沿 z，脊與脊獸的方向都依它
      const long = width >= depth
      const len = Math.abs(width - depth) + height * 0.3
      const radius = height * 0.09
      const ridge = box(
        long ? len : radius * 2,
        radius * 2,
        long ? radius * 2 : len,
        tones.ridge,
        0,
        height + thick - radius * 0.6,
        0,
      )
      // 脊獸：正脊兩端各一個，往外翹
      const beasts = [-1, 1].map((side) => {
        const beast = put(
          group(box(radius * 1.6, radius * 3, radius * 1.6, tones.ridge)),
          long ? (side * len) / 2 : 0,
          height + thick - radius * 0.4,
          long ? 0 : (side * len) / 2,
        )
        // 沿 x 的屋脊上脊獸繞 z 軸往外翹，沿 z 的繞 x 軸
        if (long) {
          beast.rotation.z = -side * 0.35
        } else {
          beast.rotation.x = side * 0.35
        }
        return beast
      })
      return group(surface, ridge, beasts)
    }

    // 階梯城垛：一道壓頂，上面一圈疊成階梯的方墩，順著每一邊轉。TOPS 的城垛與 ROOFS 的平台共用它
    const merlonRing = (width: number, depth: number): Group =>
      group(
        box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
        around(width, depth, 0.09).map(([x, z, turn]) => {
          const step = put(
            group(
              bar(0.045, 0.035, 0.03, tones.trim, 0, 0.02, 0),
              bar(0.025, 0.025, 0.02, tones.trim, 0, 0.055, 0),
            ),
            x,
            0,
            z,
          )
          step.rotation.y = turn
          return step
        }),
      )

    // 洋蔥頂：鼓座、一圈線腳、洋蔥形的頂與頂上的十字。ROOFS 的洋蔥頂與帳篷頂、俄式的大樓共用它
    const onionOf = (
      radius: number,
      drum: number,
      hex: string,
      x: number = 0,
      y: number = 0,
      z: number = 0,
    ): Group =>
      group(
        cylinder(radius * 0.66, radius * 0.7, drum, tones.wall, x, y, z, 12),
        cylinder(radius * 0.76, radius * 0.76, radius * 0.12, tones.trim, x, y + drum, z, 12),
        turned('onion', radius, radius * 2.2, hex, x, y + drum + radius * 0.1, z),
        bar(
          radius * 0.1,
          radius * 0.7,
          radius * 0.1,
          tones.ornament,
          x,
          y + drum + radius * 2.2,
          z,
        ),
        bar(
          radius * 0.44,
          radius * 0.1,
          radius * 0.1,
          tones.ornament,
          x,
          y + drum + radius * 2.6,
          z,
        ),
      )

    // 唐破風：中間拱起、兩端往下彎的弧形屋面，前緣一道深色的破風板，下面白色的山牆，前緣在 z = 0、屋面往後伸 depth。日式的玄關與天守用它
    const karaOf = (width: number, height: number, depth: number): Group => {
      // 弧的輪廓：中間拱起、兩端下彎的鐘形，由右往左取點
      const curve = Array.from({ length: 13 }, (_, index): [number, number] => {
        const x = width / 2 - (width * index) / 12
        return [x, height * (0.5 + 0.5 * Math.cos((Math.PI * 2 * x) / width))]
      })
      const roof = put(
        profile(`kara${cacheKeyOf([width, height, depth])}`, curve, depth, height, tones.roof),
        0,
        0,
        -depth / 2,
      )
      const gable = put(
        profile(
          `karaface${cacheKeyOf([width, height])}`,
          curve.map(([x, y]): [number, number] => [x * 0.8, y * 0.78]),
          0.02,
          height,
          tones.wall,
        ),
        0,
        0,
        0.004,
      )
      return group(
        roof,
        gable,
        tube(
          `karaedge${cacheKeyOf([width, height])}`,
          curve.map(([x, y]): Point3 => [x, y + height * 0.04, 0.012]),
          height * 0.07,
          tones.ridge,
          6,
        ),
      )
    }

    // 龍頭：從山尖往外伸、往上翹再低頭的一段彎管，北歐的屋頂與木教堂的山尖用它
    const dragonOf = (size: number, x: number, y: number, z: number, turn: number): Group => {
      const head = put(
        group(
          tube(
            `dragon${cacheKeyOf([size])}`,
            [
              [0, 0, 0],
              [0, size * 0.4, size * 0.3],
              [0, size * 0.62, size * 0.7],
              [0, size * 0.46, size],
            ],
            size * 0.12,
            tones.ridge,
            6,
          ),
        ),
        x,
        y,
        z,
      )
      head.rotation.y = turn
      return head
    }

    // 斜屋頂：每一種收到 width 左右、depth 前後與 height 簷口到屋脊，交出屋頂，簷口在 y = 0。寬過 BIG_ROOF 才加山牆的窗與脊飾，寬過 WIDE_ROOF 才加交叉山牆與老虎窗
    const ROOFS: Record<RoofKind, (width: number, depth: number, height: number) => Group> = {
      // 三角山牆：簷口的一圈飾邊與底下一排齒飾、低的三角楣，楣心內凹一層裝飾色，每一個角一個山花飾
      pediment: (width, depth, height) => {
        const band = height * 0.24
        const rise = height - band
        const big = width > BIG_ROOF
        return group(
          box(width + 0.05, band, depth + 0.05, tones.trim),
          spread(width, Math.max(3, Math.round(width / 0.06)), 0.03).map((x) =>
            bar(0.02, 0.024, 0.016, tones.trim, x, -0.024, depth / 2 - 0.004),
          ),
          put(gable(width, depth, rise, tones.roof), 0, band, 0),
          put(
            gable(width * 0.78, 0.02, rise * 0.7, tones.band),
            0,
            band + rise * 0.1,
            depth / 2 + 0.006,
          ),
          big
            ? [
                ball(0.03, tones.ornament, 0, height + 0.02, depth / 2, 2),
                ...[-1, 1].map((side) =>
                  ball(0.022, tones.ornament, (side * width) / 2, band + 0.02, depth / 2, 2),
                ),
              ]
            : undefined,
        )
      },
      // 孟莎屋頂：四面陡的下坡接一片緩的上坡，前坡兩扇牛眼窗，正面一片弧形的山牆，兩側各一個渦卷，頂上一顆金球
      mansard: (width, depth, height) => {
        const thick = height * 0.12
        const run = Math.min(width, depth) / 2
        const edge = run * 0.45
        const steep = height * 0.78
        const big = width > BIG_ROOF

        // 屋面在一點的高
        const rise = (x: number, z: number): number => {
          const near = Math.min(width / 2 - Math.abs(x), depth / 2 - Math.abs(z))
          // 下坡：離簷口 edge 以內陡陡地升到 steep
          if (near < edge) {
            return (steep * near) / edge
          }
          // 上坡：再往裡緩緩升到屋頂的高
          return steep + (height - steep) * Math.min(1, (near - edge) / (run - edge))
        }
        // 牛眼窗：白框的圓窗，順著前坡往後仰
        const eyes = big
          ? [-1, 1].map((side) => {
              const eye = group(
                disc(edge * 0.34, 0.02, tones.trim, 0, 0, 0),
                disc(edge * 0.24, 0.03, tones.window, 0, 0, 0.006),
              )
              eye.position.set(
                side * width * 0.27,
                thick + steep * 0.48,
                depth / 2 - edge * 0.48 + 0.012,
              )
              eye.rotation.x = -Math.atan(edge / steep)
              return eye
            })
          : undefined
        // 弧形山牆：站在正面的簷口上，和牆面中央凸出的開間同一色
        const front = big
          ? put(
              group(
                put(
                  face('round', width * 0.34 + 0.03, width * 0.22 + 0.02, 0.03, tones.trim),
                  0,
                  0,
                  -0.006,
                ),
                face('round', width * 0.34, width * 0.22, 0.036, tones.alt),
                [-1, 1].map((side) =>
                  disc(width * 0.045, 0.04, tones.ornament, side * width * 0.2, width * 0.03, 0),
                ),
                ball(width * 0.03, tones.ornament, 0, width * 0.27, 0, 2),
              ),
              0,
              thick * 0.5,
              depth / 2 + 0.01,
            )
          : undefined
        return group(
          put(
            sheet(
              `ms${cacheKeyOf([width, depth, height])}`,
              width,
              depth,
              thick,
              rise,
              tones.roof,
              [20, 16],
            ),
            0,
            thick,
            0,
          ),
          eyes,
          front,
        )
      },
      // 陡的山牆：屋脊沿前後，山牆面是石牆與一扇玫瑰窗，前角各一根小尖塔，山尖一個十字
      steep: (width, depth, height) => {
        const big = width > BIG_ROOF
        return group(
          gable(width + 0.04, depth + 0.04, height, tones.roof),
          put(gable(width * 0.84, 0.02, height * 0.84, tones.wall), 0, 0, depth / 2 + 0.03),
          big
            ? [
                disc(width * 0.13, 0.02, tones.frame, 0, height * 0.32, depth / 2 + 0.045),
                disc(width * 0.1, 0.024, tones.window, 0, height * 0.32, depth / 2 + 0.05),
              ]
            : undefined,
          big
            ? [-1, 1].map((side) =>
                pinnacle(
                  0.022,
                  height * 0.5,
                  tones.trim,
                  side * (width / 2 + 0.01),
                  0,
                  depth / 2 + 0.01,
                ),
              )
            : undefined,
          bar(0.012, 0.08, 0.012, tones.ornament, 0, height - 0.01, depth / 2 + 0.02),
          bar(0.045, 0.012, 0.012, tones.ornament, 0, height + 0.035, depth / 2 + 0.02),
        )
      },
      // 交叉山牆：屋脊沿著左右的雙坡，右側一面朝前凸出的山牆，山牆面是灰泥與一根中柱、一道橫樑的露明木構
      cross: (width, depth, height) => {
        const span = width * 0.42
        const reach = depth / 2 + 0.06
        const front =
          width > WIDE_ROOF
            ? put(
                group(
                  gable(span, reach, height * 0.96, tones.roof),
                  put(
                    gable(span * 0.82, 0.02, height * 0.96 * 0.82, tones.wall),
                    0,
                    0,
                    reach / 2 + 0.011,
                  ),
                  bar(0.016, height * 0.7, 0.012, tones.timber, 0, 0, reach / 2 + 0.024),
                  bar(span * 0.56, 0.016, 0.012, tones.timber, 0, height * 0.3, reach / 2 + 0.024),
                ),
                width * 0.2,
                0,
                reach / 2,
              )
            : undefined
        return group(ridged(width + 0.06, depth + 0.06, height, tones.roof), front)
      },
      // 鞍形雙坡：屋脊沿著左右、出簷深，兩端的山牆邊各一對白色的封簷板，伸過屋脊在山尖交叉，屋脊一道深色的脊，寬的屋頂每一個山尖一個往外伸的龍頭
      saddle: (width, depth, height) => {
        const [span, reach] = [width + 0.06, depth + 0.1]
        // 封簷板順著坡面伸過屋脊的比例
        const over = 0.24
        return group(
          ridged(span, reach, height, tones.roof),
          [-1, 1].flatMap((end) =>
            [-1, 1].map((side) =>
              slat(
                [end * (span / 2 + 0.006), 0, (side * reach) / 2],
                [end * (span / 2 + 0.006), height * (1 + over), (-side * reach * over) / 2],
                0.022,
                tones.trim,
              ),
            ),
          ),
          bar(span, 0.022, 0.03, tones.ridge, 0, height - 0.008, 0),
          width > BIG_ROOF
            ? [-1, 1].map((end) =>
                dragonOf(
                  height * 0.4,
                  end * (span / 2 + 0.01),
                  height * 0.96,
                  0,
                  (end * Math.PI) / 2,
                ),
              )
            : undefined,
        )
      },
      // 複折的雙坡與老虎窗：屋脊沿著左右，前後各一段陡的下坡接一段緩的上坡，前面的下坡開兩扇有小山牆的老虎窗
      dormer: (width, depth, height) => {
        const [span, reach] = [width + 0.08, depth + 0.08]
        const half = reach / 2
        // 折線：下坡由簷口升到屋頂高的 knee 成、往裡收到 bend 成的位置，上坡再緩緩升到屋脊
        const [knee, bend] = [0.62, 0.6]
        const body = profile(
          `gambrel${cacheKeyOf([span, reach, height])}`,
          [
            [-half, 0],
            [half, 0],
            [half * bend, height * knee],
            [0, height],
            [-half * bend, height * knee],
          ],
          span,
          height,
          tones.roof,
        )
        body.rotation.y = Math.PI / 2
        // 老虎窗站在下坡的正中
        const front = (half * (1 + bend)) / 2
        const sill = (height * knee) / 2
        const dormers =
          width > WIDE_ROOF
            ? [-1, 1].map((side) =>
                put(
                  group(
                    box(0.16, 0.13, 0.18, tones.wall, 0, -0.02, -0.09),
                    put(gable(0.2, 0.2, 0.08, tones.roof), 0, 0.11, -0.08),
                    windowOf(0.08, 0.08),
                  ),
                  side * width * 0.24,
                  sill,
                  front,
                ),
              )
            : undefined
        return group(body, dormers)
      },
      // 筒瓦的緩坡：屋脊沿著左右，坡面一道一道筒瓦的起伏，屋脊一條圓的脊瓦
      tile: (width, depth, height) => {
        const [span, reach] = [width + 0.08, depth + 0.08]
        const thick = height * 0.16
        const count = Math.max(4, Math.round(span / 0.055))

        // 屋面在一點的高：坡往前後降，左右一道一道筒瓦的起伏
        const rise = (x: number, z: number): number =>
          height * (1 - Math.abs(z) / (reach / 2)) +
          thick * 0.5 * Math.abs(Math.sin((Math.PI * count * (x + span / 2)) / span))
        const ridge = cylinder(thick * 0.6, thick * 0.6, span, tones.ridge, 0, 0, 0, 10)
        ridge.rotation.z = Math.PI / 2
        ridge.position.set(0, height + thick * 0.5, 0)
        return group(
          put(
            sheet(`tl${cacheKeyOf([span, reach, height])}`, span, reach, thick, rise, tones.roof, [
              count * 4,
              6,
            ]),
            0,
            thick,
            0,
          ),
          ridge,
        )
      },
      // 平台與攢尖：平的屋面、一圈城垛，正中一座綠瓦的四角攢尖與頂上的金球
      terrace: (width, depth, height) =>
        group(
          box(width + 0.04, 0.04, depth + 0.04, tones.trim),
          put(merlonRing(width, depth), 0, 0.04, 0),
          put(hipped(width * 0.5, depth * 0.5, height * 0.8, 0, tones.roof), 0, 0.04, 0),
          ball(0.02, tones.ornament, 0, 0.06 + height * 0.8, 0, 2),
        ),
      // 出簷深的曲面廡殿：簷口比牆多伸出一段，四面坡在正脊交會，坡面下凹、四角起翹，簷下一圈斗栱，正脊兩端各一個往外翹的脊獸
      hip: (width, depth, height) =>
        group(
          hipRoof(width + 0.16, depth + 0.16, height),
          around(width - 0.04, depth - 0.04, 0.07).map(([x, z, turn]) => {
            const set = put(
              group(
                bar(0.03, 0.02, 0.03, tones.bracket),
                bar(0.05, 0.016, 0.026, tones.bracket, 0, 0.02, 0),
              ),
              x,
              -0.036,
              z,
            )
            set.rotation.y = turn
            return set
          }),
        ),
      // 燕尾脊：雙坡沿長邊，坡面下凹、兩端往上揚，屋脊在兩端分岔翹起，脊上一顆寶珠，屋頂底下填一塊山牆
      swallow: (width, depth, height) => {
        // 深比寬長時轉九十度建，屋脊一樣沿長邊
        if (depth > width) {
          const turned = ROOFS.swallow(depth, width, height)
          turned.rotation.y = Math.PI / 2
          return group(turned)
        }
        const thick = height * 0.13
        const radius = height * 0.075

        // 屋脊在一點往上翹的高，兩端翹得多
        const lift = (x: number): number => height * 0.2 * ((2 * x) / width) ** 2

        // 屋頂上緣在一點的高
        const top = (x: number): number => height + lift(x) + thick
        const surface = put(
          sheet(
            `sw${cacheKeyOf([width, depth, height])}`,
            width,
            depth,
            thick,
            (x, z) => height * Math.max(0, 1 - Math.abs(z) / (depth / 2)) ** 1.3 + lift(x),
            tones.roof,
            [14, 12],
          ),
          0,
          thick,
          0,
        )
        const fill = gable(depth * 0.86, width * 0.9, height * 0.9, tones.wall)
        fill.rotation.y = Math.PI / 2
        // 屋脊沿寬等分的點
        const segments = 8
        const ridge = tube(
          `swr${cacheKeyOf([width, depth, height])}`,
          Array.from({ length: segments + 1 }, (_, index) => {
            const x = -width / 2 + (width * index) / segments
            return [x, top(x) + radius * 0.3, 0]
          }),
          radius,
          tones.ridge,
          6,
        )
        // 兩端的燕尾：屋脊伸出山牆之後往上揚，分岔成前後
        const tails = [-1, 1].flatMap((side) =>
          [-1, 1].map((fork) =>
            tube(
              `swt${cacheKeyOf([width, depth, height, side, fork])}`,
              [
                [side * width * 0.44, top(width * 0.44) + radius * 0.3, 0],
                [
                  side * (width / 2 + radius * 1.2),
                  top(width / 2) + radius * 1.6,
                  fork * radius * 0.4,
                ],
                [
                  side * (width / 2 + radius * 2.8),
                  top(width / 2) + radius * 3.8,
                  fork * radius * 1.4,
                ],
              ],
              radius * 0.7,
              tones.ridge,
              6,
            ),
          ),
        )
        // 剪黏：寬的屋頂在寶珠兩旁各一條彩色的龍，順著屋脊起伏
        const dragons =
          width > BIG_ROOF
            ? [-1, 1].map((side) =>
                tube(
                  `swd${cacheKeyOf([width, depth, height, side])}`,
                  [0.08, 0.15, 0.22, 0.29, 0.36].map((ratio, index) => [
                    side * width * ratio,
                    top(width * ratio) + radius * (index % 2 ? 2.4 : 1.1),
                    0,
                  ]),
                  radius * 0.6,
                  tones.ornament,
                  6,
                ),
              )
            : undefined
        return group(
          surface,
          fill,
          ridge,
          tails,
          dragons,
          ball(radius * 1.3, tones.ornament, 0, top(0) + radius * 1.2, 0, 2),
        )
      },
      // 歇山：下半是出簷深的四面坡，上半是一片小的雙坡山牆，屋脊兩端各一個翹起的鬼瓦
      irimoya: (width, depth, height) => {
        const lower = hipRoof(width + 0.12, depth + 0.12, height * 0.62)
        const long = width >= depth
        const span = (long ? width : depth) * 0.52
        const radius = height * 0.08
        const upper = gable(
          long ? span : depth * 0.5,
          long ? depth * 0.5 : span,
          height * 0.46,
          tones.roof,
        )
        // 深比寬長時上半的山牆轉九十度
        if (!long) {
          upper.rotation.y = Math.PI / 2
        }
        const caps = [-1, 1].map((side) =>
          box(
            radius * 2,
            radius * 2.4,
            radius * 2,
            tones.ridge,
            long ? (side * span) / 2 : 0,
            height * 0.98,
            long ? 0 : (side * span) / 2,
          ),
        )
        return group(
          lower,
          put(group(upper), 0, height * 0.52, 0),
          box(
            long ? span : radius * 2,
            radius * 1.6,
            long ? radius * 2 : span,
            tones.ridge,
            0,
            height * 0.96,
            0,
          ),
          caps,
        )
      },
      // 層疊的茅草頂：下層一圈寬而緩的裙簷，上層陡的四坡，頂上一段收頭
      thatch: (width, depth, height) =>
        group(
          hipped(width + 0.16, depth + 0.16, height * 0.4, 0.45, tones.roof),
          put(
            hipped(width * 0.8, depth * 0.8, height * 1.15, 0, shade(tones.roof, 0.94)),
            0,
            height * 0.26,
            0,
          ),
          cylinder(
            height * 0.06,
            height * 0.09,
            height * 0.26,
            tones.ridge,
            0,
            height * 1.36,
            0,
            8,
          ),
        ),
      // 開窗鼓座的圓頂：平的屋面與飾邊，正中一圈開小窗的鼓座與鉛灰的低圓頂，寬的屋頂左右各多一座小圓頂
      domed: (width, depth, height) => {
        const radius = Math.min(width, depth) * 0.3
        const cupola = (r: number, x: number): Group =>
          group(
            cylinder(r, r * 1.04, height * 0.32, tones.wall, x, 0.03, 0, 18),
            anglesAround(8).map((angle) => {
              const light = bar(
                r * 0.22,
                height * 0.16,
                0.02,
                tones.window,
                x + Math.sin(angle) * r,
                0.03 + height * 0.08,
                Math.cos(angle) * r,
              )
              light.rotation.y = angle
              return light
            }),
            cylinder(r * 1.08, r * 1.08, 0.02, tones.trim, x, 0.03 + height * 0.32, 0, 18),
            hemisphere(r, tones.dome, x, 0.05 + height * 0.32, 0),
            ball(r * 0.12, tones.ridge, x, 0.05 + height * 0.32 + r, 0, 2),
          )
        return group(
          box(width + 0.04, 0.03, depth + 0.04, tones.trim),
          cupola(radius, 0),
          width > WIDE_ROOF
            ? [-1, 1].map((side) => cupola(radius * 0.5, side * width * 0.36))
            : undefined,
        )
      },
      // 洋蔥頂：簷口一圈半圓的山牆、後面一片低的四坡，正中一座鼓座與金色的洋蔥頂，寬的屋頂四角再各一顆彩色的小洋蔥；窄的屋頂是一道剖面像洋蔥的桶形屋頂，頂上一顆小洋蔥
      onion: (width, depth, height) => {
        const [long, short] = [Math.max(width, depth), Math.min(width, depth)]
        // 窄的屋頂：桶形的剖面沿長邊擠出，寬比深長時轉九十度
        if (short < NARROW_ROOF) {
          const half = short / 2
          const side = (
            [
              [half * 1.08, 0.22],
              [half * 0.92, 0.46],
              [half * 0.55, 0.7],
              [half * 0.22, 0.88],
            ] as const
          ).map(([x, y]): [number, number] => [x, height * y])
          const barrel = profile(
            `barrel${cacheKeyOf([short, long, height])}`,
            [[-half, 0], [half, 0], ...side, [0, height], ...mirrored(side)],
            long,
            height,
            tones.roof,
          )
          if (width >= depth) {
            barrel.rotation.y = Math.PI / 2
          }
          return group(barrel, onionOf(short * 0.16, short * 0.1, tones.dome, 0, height * 0.86, 0))
        }
        const radius = short * 0.17
        const arch = short * 0.24
        return group(
          hipped(width + 0.02, depth + 0.02, height * 0.32, 0.4, tones.roof),
          around(width, depth, arch * 1.05).map(([x, z, turn]) => {
            const gablet = put(face('round', arch, arch * 0.75, 0.024, tones.roof), x, 0, z)
            gablet.rotation.y = turn
            return gablet
          }),
          onionOf(radius, height * 0.42, tones.dome, 0, height * 0.22, 0),
          width > BIG_ROOF
            ? [-1, 1].flatMap((dx) =>
                [-1, 1].map((dz) =>
                  onionOf(
                    radius * 0.62,
                    height * 0.3,
                    dx === dz ? tones.tile : tones.roof,
                    dx * width * 0.3,
                    height * 0.12,
                    dz * depth * 0.28,
                  ),
                ),
              )
            : undefined,
        )
      },
      // 凹弧簷口的平頂：平的屋面，四周一圈外撇的凹弧簷口與藍色的圓線腳；寬的屋頂正面兩角各升起一座往上收的塔門，塔頂也是凹弧簷口，兩塔之間一枚金色的日輪與兩片藍色的翼
      gorge: (width, depth) =>
        group(
          box(width - 0.02, 0.04, depth - 0.02, tones.roof),
          put(TOPS.cavetto.make(width, depth), 0, 0.02, 0),
          width > BIG_ROOF
            ? [
                [-1, 1].map((side) =>
                  group(
                    frustum(
                      width * 0.3,
                      0.18,
                      0.2,
                      0.2,
                      tones.wall,
                      side * width * 0.34,
                      0,
                      depth / 2 - 0.1,
                    ),
                    put(
                      TOPS.cavetto.make(width * 0.24, 0.14),
                      side * width * 0.34,
                      0.2,
                      depth / 2 - 0.1,
                    ),
                  ),
                ),
                disc(0.032, 0.016, tones.ornament, 0, 0.05, depth / 2 + 0.06),
                [-1, 1].map((side) => {
                  const wing = bar(
                    0.12,
                    0.016,
                    0.01,
                    tones.band,
                    side * 0.085,
                    0.045,
                    depth / 2 + 0.06,
                  )
                  wing.rotation.z = side * -0.15
                  return wing
                }),
              ]
            : undefined,
        ),
      // 帳篷頂：低的四坡底上一座陡的八角尖頂，接縫一圈帽形的小山牆，頂上一座金色的小洋蔥頂與十字
      tent: (width, depth, height) => {
        const radius = Math.min(width, depth) * 0.36
        const knob = onionOf(radius * 0.2, radius * 0.12, tones.ridge, 0, height * 1.42, 0)
        return group(
          hipped(width + 0.04, depth + 0.04, height * 0.3, 0.5, tones.roof),
          cylinder(radius * 1.02, radius * 1.02, height * 0.16, tones.wall, 0, height * 0.24, 0, 8),
          anglesAround(8, Math.PI / 8).map((angle) => {
            const gablet = put(
              face('pointed', radius * 0.7, height * 0.16, 0.02, tones.trim),
              Math.sin(angle) * radius,
              height * 0.3,
              Math.cos(angle) * radius,
            )
            gablet.rotation.y = angle
            return gablet
          }),
          cylinder(0, radius, height * 1.1, tones.roof, 0, height * 0.4, 0, 8),
          knob,
        )
      },
      // 屋頂的小亭：平的屋面與欄杆，每一個角一座細柱撐起的小圓頂亭，寬的屋頂正中多一座大的
      chhatri: (width, depth, height) => {
        const kiosk = (r: number, x: number, z: number): Group =>
          group(
            anglesAround(4, Math.PI / 4).map((angle) =>
              cylinder(
                r * 0.1,
                r * 0.1,
                height * 0.45,
                tones.pillar,
                x + Math.cos(angle) * r * 0.7,
                0.04,
                z + Math.sin(angle) * r * 0.7,
                6,
              ),
            ),
            box(r * 2.2, 0.025, r * 2.2, tones.trim, x, 0.04 + height * 0.45, z),
            hemisphere(r, tones.dome, x, 0.065 + height * 0.45, z),
            cylinder(0, r * 0.12, r * 0.6, tones.ridge, x, 0.065 + height * 0.45 + r * 0.9, z, 8),
          )
        const r = Math.min(width, depth) * 0.12
        return group(
          box(width + 0.04, 0.04, depth + 0.04, tones.trim),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) => kiosk(r, dx * (width / 2 - r), dz * (depth / 2 - r))),
          ),
          width > BIG_ROOF ? kiosk(r * 1.6, 0, 0) : undefined,
        )
      },
      // 多層的山牆頂：橘色的大山牆上疊一層綠色的小山牆，屋脊與山牆的邊是金色，脊的兩端各一支往上翹的鴟尾
      tiered: (width, depth, height) => {
        const layer = (w: number, d: number, h: number, hex: string, y: number): Group =>
          group(
            put(gable(w, d, h, hex), 0, y, 0),
            bar(0.02, 0.02, d + 0.02, tones.ridge, 0, y + h, 0),
            [-1, 1].map((end) => {
              const horn = put(
                cylinder(0.006, 0.014, h * 0.5, tones.ridge, 0, 0, 0, 6),
                0,
                y + h * 0.92,
                end * (d / 2 + 0.01),
              )
              horn.rotation.x = end * 0.5
              return horn
            }),
          )
        return group(
          layer(width + 0.08, depth + 0.1, height * 0.6, tones.roof, 0),
          layer(width * 0.66, depth * 0.84, height * 0.62, tones.roof2 ?? tones.roof, height * 0.4),
        )
      },
      // 金頂：暗紅的邊瑪牆帶，正中一座金色的四坡小殿，每一個角一支金色的勝利幢
      golden: (width, depth, height) =>
        group(
          box(width + 0.04, 0.06, depth + 0.04, tones.band),
          box(width + 0.06, 0.02, depth + 0.06, colors.wall, 0, 0.06, 0),
          box(width * 0.46, height * 0.18, depth * 0.46, tones.band, 0, 0.08, 0),
          put(
            hipped(width * 0.56, depth * 0.56, height * 0.55, 0, tones.roof),
            0,
            0.08 + height * 0.18,
            0,
          ),
          ball(0.022, tones.roof, 0, 0.08 + height * 0.73, 0, 2),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              group(
                cylinder(
                  0.016,
                  0.02,
                  0.09,
                  tones.roof,
                  (dx * width) / 2,
                  0.08,
                  (dz * depth) / 2,
                  10,
                ),
                ball(0.012, tones.roof, (dx * width) / 2, 0.175, (dz * depth) / 2, 1),
              ),
            ),
          ),
        ),
      // 階梯山牆：屋脊沿前後的陡雙坡，前後兩面各一片磚砌的階梯山牆，每一階一塊白石的壓頂，頂上一根吊貨的白樑
      stepgable: (width, depth, height) => {
        const wall = (end: number): Group => {
          const piece = put(
            standOf(
              `stepgable${cacheKeyOf([width, height])}`,
              stepped(width + 0.02, height * 1.08, 3),
              0.03,
              tones.wall,
            ),
            0,
            0,
            end * (depth / 2 + 0.005),
          )
          if (end < 0) piece.rotation.y = Math.PI
          return piece
        }
        const run = (((width + 0.02) / 2) * 0.82) / 3,
          rise = (height * 1.08) / 4
        return group(
          gable(width, depth, height, tones.roof),
          [-1, 1].map(wall),
          [-1, 1].flatMap((end) =>
            [0, 1, 2].flatMap((index) =>
              [-1, 1].map((side) =>
                bar(
                  run + 0.012,
                  0.014,
                  0.04,
                  tones.trim,
                  side * ((width + 0.02) / 2 - run * (index + 0.5)),
                  rise * (index + 1),
                  end * (depth / 2 + 0.005),
                ),
              ),
            ),
          ),
          [-1, 1].map((end) =>
            bar(
              run * 2 + 0.012,
              0.016,
              0.04,
              tones.trim,
              0,
              height * 1.08,
              end * (depth / 2 + 0.005),
            ),
          ),
          bar(0.016, 0.016, 0.08, tones.trim, 0, height * 0.9, depth / 2 + 0.04),
        )
      },
      // 退縮的階梯頂：一層層往上收的平台，每一層的邊一道金帶
      setback: (width, depth, height) =>
        group(
          [0, 1, 2].map((index) =>
            group(
              box(
                width * (1 - index * 0.24),
                height * 0.24,
                depth * (1 - index * 0.24),
                index % 2 ? tones.alt : tones.roof,
                0,
                height * 0.24 * index,
                0,
              ),
              bar(
                width * (1 - index * 0.24) + 0.012,
                0.014,
                depth * (1 - index * 0.24) + 0.012,
                tones.band,
                0,
                height * 0.24 * (index + 1) - 0.014,
                0,
              ),
            ),
          ),
        ),
      // 草皮頂：低的四坡，四角圓起成一片圓鈍的草丘，簷邊壓一圈扁的石塊，寬的屋頂長著幾叢草
      turf: (width, depth, height) => {
        const thick = height * 0.14
        // 屋面在一點的高：圓角方形的等高線由簷口往正中鼓起，四角最低
        const rise = (x: number, z: number): number => {
          const reach = (Math.abs(x) / (width / 2)) ** 3 + (Math.abs(z) / (depth / 2)) ** 3
          return height * Math.max(0, 1 - Math.cbrt(reach)) ** 0.6
        }
        return group(
          put(
            sheet(
              `turf${cacheKeyOf([width, depth, height])}`,
              width,
              depth,
              thick,
              rise,
              tones.roof,
              [16, 14],
            ),
            0,
            thick,
            0,
          ),
          around(width - 0.02, depth - 0.02, 0.07).map(([x, z, turn]) => {
            const stone = box(0.05, 0.022, 0.036, tones.alt, x, 0, z)
            stone.rotation.y = turn + x * 3
            return stone
          }),
          width > BIG_ROOF
            ? (
                [
                  [-0.2, 0.12],
                  [0.16, -0.14],
                  [0.04, 0.22],
                ] as const
              ).map(([u, v]) =>
                ball(
                  0.03,
                  colors.leaf1,
                  u * width,
                  rise(u * width, v * depth) + thick,
                  v * depth,
                  1,
                ),
              )
            : undefined,
        )
      },
      // 桶形拱頂：長方形的簷座上一道沿著左右的半圓拱頂，兩端各一面馬蹄形的山牆窗，屋脊一排金色的小罐
      shala: (width, depth, height) => {
        const [base, radius, long] = [
          height * 0.2,
          Math.min(depth * 0.34, height * 0.75),
          width * 0.86,
        ]
        // 拱的剖面：半圓往上拉高一點
        const arc = Array.from({ length: 13 }, (_, index): [number, number] => {
          const angle = (Math.PI * index) / 12
          return [Math.cos(angle) * radius, Math.sin(angle) * radius * 1.15]
        })
        const vault = put(
          profile(`shala${cacheKeyOf([radius, long])}`, arc, long, radius, tones.roof),
          0,
          base,
          0,
        )
        vault.rotation.y = Math.PI / 2
        return group(
          box(width + 0.04, base, depth + 0.04, tones.trim),
          bar(width + 0.05, 0.016, depth + 0.05, tones.band, 0, base - 0.016, 0),
          vault,
          [-1, 1].map((side) => {
            const end = put(
              group(
                face('horseshoe', radius * 1.5, radius * 1.3, 0.026, tones.roof2 ?? tones.roof),
                put(
                  face('horseshoe', radius * 0.8, radius * 0.75, 0.032, colors.ink),
                  0,
                  radius * 0.2,
                  0,
                ),
              ),
              (side * long) / 2,
              base,
              0,
            )
            end.rotation.y = (side * Math.PI) / 2
            return end
          }),
          spread(long * 0.8, Math.max(2, Math.round(long / 0.12))).map((x) =>
            group(
              ball(0.018, tones.ridge, x, base + radius * 1.15 + 0.012, 0, 1),
              cylinder(0, 0.008, 0.03, tones.ridge, x, base + radius * 1.15 + 0.026, 0, 6),
            ),
          ),
        )
      },
      // 泥柱的平頂：平的屋面，正面一排高低相間的錐形泥柱，柱頂各一顆白色的蛋，後面的兩角各一根矮的
      mudspire: (width, depth, height) => {
        const slab = height * 0.16
        const front = depth / 2 - 0.025
        return group(
          box(width + 0.03, slab, depth + 0.03, tones.roof),
          spread(width, Math.max(2, Math.round(width / 0.14)) + 1, 0.025).map((x, index) => {
            const tall = height * (index % 2 ? 0.6 : 0.9)
            return group(
              cylinder(0.01, 0.03, tall, tones.ridge, x, slab * 0.5, front, 8),
              ball(0.018, tones.ornament, x, slab * 0.5 + tall + 0.008, front, 1),
            )
          }),
          [-1, 1].map((side) =>
            cylinder(
              0.01,
              0.026,
              height * 0.5,
              tones.ridge,
              side * (width / 2 - 0.025),
              slab * 0.5,
              -front,
              8,
            ),
          ),
        )
      },
      // 頂冠：平的屋面，正面立一道高的頂冠，頂冠中段一道青綠的彩繪帶，頂上一排白色貝殼形的雉堞
      crest: (width, depth, height) => {
        const [slab, comb, z] = [height * 0.14, height * 0.7, depth * 0.16]
        return group(
          box(width + 0.04, slab, depth + 0.04, tones.trim),
          box(width * 0.9, comb, 0.05, tones.roof, 0, slab, z),
          bar(width * 0.9 + 0.006, comb * 0.2, 0.058, tones.band, 0, slab + comb * 0.42, z),
          spread(width * 0.86, Math.max(3, Math.round(width / 0.08))).map((x) =>
            put(face('round', 0.05, 0.05, 0.03, colors.wall), x, slab + comb, z),
          ),
        )
      },
      // 馬頭牆：黑瓦的雙坡沿著左右，兩端的山牆高出屋面，疊成一階一階往下的白牆，每一階頂上一道黑瓦的牆帽，外端的瓦頭往上翹
      horsehead: (width, depth, height) => {
        const steps = width > BIG_ROOF ? 3 : 2
        const [span, tall] = [depth + 0.08, height * 1.45]
        const [half, rise] = [span / 2, tall / (steps + 1)]
        const run = (half * 0.82) / steps
        // 每一階的牆帽：中心離山牆正中多遠、高與長，最上面一段在正中
        const caps: Array<[number, number, number]> = [
          ...Array.from({ length: steps }, (_, index): [number, number, number] => [
            half - run * (index + 0.5),
            rise * (index + 1),
            run,
          ]),
          [0, tall, (half - run * steps) * 2],
        ]
        // 一端的山牆：白牆與每一階的牆帽，轉到朝左右
        const end = (side: number): Group => {
          const one = put(
            group(
              standOf(
                `horse${cacheKeyOf([span, tall, steps])}`,
                stepped(span, tall, steps),
                0.04,
                tones.wall,
              ),
              caps.flatMap(([x, y, long]) =>
                (x ? [-1, 1] : [0]).map((sign) =>
                  group(
                    bar(long + 0.03, 0.022, 0.07, tones.trim, sign * x, y, 0),
                    x
                      ? slat(
                          [sign * (x + long / 2), y + 0.012, 0],
                          [sign * (x + long / 2 + 0.026), y + 0.046, 0],
                          0.016,
                          tones.trim,
                        )
                      : undefined,
                  ),
                ),
              ),
            ),
            (side * width) / 2,
            0,
            0,
          )
          one.rotation.y = Math.PI / 2
          return one
        }
        return group(
          ridged(width, depth + 0.06, height, tones.roof),
          bar(width, 0.03, 0.04, tones.ridge, 0, height - 0.012, 0),
          [-1, 1].map(end),
        )
      },
      // 八作屋頂：下半是出簷深、曲線深的四面坡，四角高高翹起，上半一片小山牆，屋脊抹一道白灰，兩端各一個往上翹的鷲頭
      paljak: (width, depth, height) => {
        const [wide, deep] = [width + 0.16, depth + 0.16]
        const [low, thick, run] = [height * 0.6, height * 0.12, Math.min(wide, deep) / 2]
        // 下半的屋面：離簷口愈遠愈高、深深下凹，離兩邊都近的角翹得比廡殿高
        const rise = (x: number, z: number): number => {
          const [ex, ez] = [wide / 2 - Math.abs(x), deep / 2 - Math.abs(z)]
          const nearness = Math.max(0, Math.min(1, Math.min(ex, ez) / run))
          const [cx, cz] = [Math.max(0, 1 - ex / (run * 0.8)), Math.max(0, 1 - ez / (run * 0.8))]
          return low * nearness ** 2.2 + low * 0.62 * (cx * cz) ** 1.6
        }
        // 上半的小山牆：屋脊順著長的一邊，山牆面朝兩端，牆面一片白灰的三角
        const long = width >= depth
        const [span, base, tall] = [
          (long ? width : depth) * 0.56,
          (long ? depth : width) * 0.5,
          height * 0.46,
        ]
        const upper = group(
          gable(base, span, tall, tones.roof),
          [-1, 1].map((side) =>
            put(gable(base * 0.8, 0.012, tall * 0.8, tones.wall), 0, 0, (side * span) / 2),
          ),
        )
        if (long) upper.rotation.y = Math.PI / 2
        const [radius, top] = [height * 0.08, low * 0.8 + tall]
        return group(
          put(
            sheet(
              `paljak${cacheKeyOf([wide, deep, low])}`,
              wide,
              deep,
              thick,
              rise,
              tones.roof,
              [20, 16],
            ),
            0,
            thick,
            0,
          ),
          put(upper, 0, low * 0.8, 0),
          box(
            long ? span + radius : radius * 2.2,
            radius * 1.6,
            long ? radius * 2.2 : span + radius,
            tones.ridge,
            0,
            top - radius * 0.9,
            0,
          ),
          [-1, 1].map((side) => {
            const head = put(
              group(box(radius * 1.4, radius * 3, radius * 1.4, shade(tones.roof, 0.8))),
              long ? (side * (span + radius)) / 2 : 0,
              top - radius,
              long ? 0 : (side * (span + radius)) / 2,
            )
            if (long) head.rotation.z = -side * 0.4
            else head.rotation.x = side * 0.4
            return head
          }),
        )
      },
      // 伊丘草的陡雙坡：茅草的雙坡沿著左右、往前後出簷，兩端是石砌的三角山牆，山牆的兩道斜邊一排綁屋頂的石樁
      ichu: (width, depth, height) => {
        const half = depth / 2
        // 一端的石山牆：三角形的石牆，斜邊上的石樁往外伸出
        const end = (side: number): Group => {
          const wall = put(
            standOf(
              `ichu${cacheKeyOf([depth, height])}`,
              [
                [-half, 0],
                [half, 0],
                [0, height],
              ],
              0.05,
              tones.wall,
            ),
            side * (width / 2 + 0.01),
            0,
            0,
          )
          wall.rotation.y = Math.PI / 2
          const pegs = [-1, 1].flatMap((sign) =>
            [0.3, 0.55, 0.8].map((t) => {
              const peg = cylinder(0.008, 0.008, 0.07, tones.trim, 0, 0, 0, 6)
              peg.rotation.z = Math.PI / 2
              return put(group(peg), side * (width / 2 + 0.03), height * t, sign * half * (1 - t))
            }),
          )
          return group(wall, pegs)
        }
        return group(
          ridged(width - 0.02, depth + 0.1, height * 0.97, tones.roof),
          bar(width - 0.02, 0.03, 0.05, tones.ridge, 0, height * 0.97 - 0.012, 0),
          [-1, 1].map(end),
        )
      },
      // 安妮女王式的屋頂：陡的雙坡沿著左右，坡面灰藍與裝飾色一道一道相間的魚鱗瓦，屋脊一道黑色鑄鐵的脊飾，寬的屋頂右前角一座圓的角塔
      queenanne: (width, depth, height) => {
        const half = (depth + 0.06) / 2
        const slope = Math.atan(height / half)
        const length = Math.hypot(height, half)
        // 右前角的角塔：圓的塔身站在牆角上，頂上裝飾色的圓錐尖頂與一根鐵尖
        const turretOf = (x: number, z: number): Group =>
          group(
            cylinder(0.08, 0.08, height * 0.8, tones.wall, x, 0, z, 16),
            cylinder(0.088, 0.088, 0.018, tones.trim, x, height * 0.8, z, 16),
            cylinder(0, 0.1, height * 0.75, tones.roof2 ?? tones.roof, x, height * 0.818, z, 16),
            cylinder(0.004, 0.004, 0.08, tones.ridge, x, height * 1.55, z, 6),
          )
        // 坡面上的一道魚鱗瓦：沿著左右的細條，貼著前坡或後坡、順著坡的斜度
        const course = (t: number, side: number): Mesh => {
          const band = bar(width + 0.04, length * 0.1, 0.008, tones.roof2 ?? tones.roof, 0, 0, 0)
          band.position.set(0, height * t + 0.006, side * half * (1 - t) + side * 0.004)
          band.rotation.x = side * (slope - Math.PI / 2)
          return band
        }
        return group(
          ridged(width + 0.04, depth + 0.06, height, tones.roof),
          [-1, 1].flatMap((side) => [0.22, 0.52].map((t) => course(t, side))),
          bar(width, 0.016, 0.016, tones.ridge, 0, height, 0),
          spread(width, Math.max(3, Math.round(width / 0.06))).map((x) =>
            bar(0.006, 0.04, 0.006, tones.ridge, x, height, 0),
          ),
          width > WIDE_ROOF ? turretOf(width / 2 - 0.12, depth / 2 - 0.1) : undefined,
        )
      },
      // 龍背屋頂：屋脊沿著左右拱起又彎下，像龍的背，屋面下段綠、近屋脊一段藍的魚鱗瓦，屋脊上一排粉紅的圓脊瓦
      dragon: (width, depth, height) => {
        const thick = height * 0.12
        // 屋脊在 x 的高：中間偏右拱起，兩端低下去
        const ridgeAt = (x: number): number =>
          height * (0.72 + 0.28 * Math.cos(Math.PI * (x / width - 0.12)) ** 2)
        // 屋面在一點的高：離屋脊愈遠愈低，鼓起的弧
        const rise = (x: number, z: number): number =>
          ridgeAt(x) * Math.max(0, 1 - (Math.abs(z) / (depth / 2)) ** 1.4)
        const top = depth * 0.5
        return group(
          put(
            sheet(
              `dragon${cacheKeyOf([width, depth, height])}`,
              width,
              depth,
              thick,
              rise,
              tones.roof,
              [18, 14],
            ),
            0,
            thick,
            0,
          ),
          put(
            sheet(
              `dragontop${cacheKeyOf([width, depth, height])}`,
              width * 0.96,
              top,
              thick,
              (x, z) => rise(x, z) + thick * 0.7,
              tones.roof2 ?? tones.roof,
              [18, 8],
            ),
            0,
            thick,
            0,
          ),
          tube(
            `dragonspine${cacheKeyOf([width, depth, height])}`,
            spread(width * 0.94, 9).map((x): Point3 => [x, ridgeAt(x) + thick * 2, 0]),
            height * 0.07,
            tones.ridge,
            8,
          ),
          spread(width * 0.86, Math.max(3, Math.round(width / 0.1))).map((x) =>
            ball(height * 0.09, tones.ridge, x, ridgeAt(x) + thick * 2.2, 0, 1),
          ),
        )
      },
      // 屋頂平台：平的屋面，四周細的鋼管欄杆，一角一個種著灌木的小花台
      rooftop: (width, depth) => {
        const [x, z] = [width / 2 - 0.08, -depth / 2 + 0.07]
        return group(
          box(width + 0.02, 0.03, depth + 0.02, tones.roof),
          around(width - 0.02, depth - 0.02, 0.09).map(([px, pz]) =>
            cylinder(0.004, 0.004, 0.07, colors.metal, px, 0.03, pz, 6),
          ),
          [-1, 1].flatMap((side) => [
            bar(width - 0.02, 0.008, 0.008, colors.metal, 0, 0.096, (side * (depth - 0.02)) / 2),
            bar(0.008, 0.008, depth - 0.02, colors.metal, (side * (width - 0.02)) / 2, 0.096, 0),
          ]),
          box(0.12, 0.04, 0.08, tones.trim, x, 0.03, z),
          [-0.03, 0.03].map((dx) => ball(0.032, colors.leaf2, x + dx, 0.09, z, 1)),
        )
      },
      // 折板屋頂：一片片清水混凝土的 V 形折板沿著左右排成鋸齒，前後各一道厚的簷板
      folded: (width, depth, height) => {
        const count = Math.max(2, Math.round(width / 0.16))
        const piece = width / count
        return group(
          spread(width - piece, count).map((x) =>
            put(gable(piece, depth + 0.06, height * 0.5, tones.roof), x, 0, 0),
          ),
          [-1, 1].map((side) =>
            bar(width + 0.02, 0.03, 0.02, tones.ridge, 0, 0, (side * (depth + 0.06)) / 2),
          ),
        )
      },
      // 太陽能屋面：前低後高的單坡，鋪滿深藍的太陽能板與一格一格的金屬框，屋脊一排直立軸的小風力機
      solar: (width, depth, height) => {
        const thick = height * 0.12
        const lift = height * 0.7
        // 屋面在一點的高：由前緣往後緣直直升高
        const rise = (_x: number, z: number): number => lift * (0.5 - z / depth)
        const slope = Math.atan(lift / depth)
        const length = Math.hypot(lift, depth)
        return group(
          box(width + 0.02, 0.02, depth + 0.02, tones.trim),
          put(
            sheet(
              `solar${cacheKeyOf([width, depth, lift])}`,
              width,
              depth,
              thick,
              rise,
              tones.roof,
              [4, 6],
            ),
            0,
            thick + 0.02,
            0,
          ),
          spread(width, Math.max(3, Math.round(width / 0.12)) + 1).map((x) => {
            const rail = bar(0.006, 0.006, length, tones.ridge, x, 0, 0)
            rail.position.set(x, lift / 2 + thick + 0.024, 0)
            rail.rotation.x = slope
            return rail
          }),
          spread(width * 0.8, Math.max(2, Math.round(width / 0.2))).map((x) =>
            group(
              cylinder(
                0.003,
                0.003,
                0.08,
                tones.ridge,
                x,
                lift + thick + 0.02,
                -depth / 2 + 0.02,
                6,
              ),
              [-1, 1].map((sign) =>
                bar(
                  0.03,
                  0.05,
                  0.003,
                  colors.wall,
                  x + sign * 0.012,
                  lift + thick + 0.05,
                  -depth / 2 + 0.02,
                ),
              ),
            ),
          ),
        )
      },
    }

    // 這個風格的屋頂，屋頂的高乘上風格的陡度
    const roofOf = (width: number, depth: number, height: number): Group =>
      ROOFS[spec.roof](width, depth, height * spec.pitch)

    // 平頂的收邊：rise 是收邊高出頂面多少，頂飾與招牌站在它上面，make 收到頂面的 width 與 depth，交出收邊，底在 y = 0
    const TOPS: Record<TopKind, { rise: number; make: (width: number, depth: number) => Group }> = {
      // 齒飾簷口：一圈出挑的飾邊、上面一層牆色的頂，底下四邊一排齒飾
      cornice: {
        rise: 0.065,
        make: (width, depth) =>
          group(
            box(width + 0.06, 0.035, depth + 0.06, tones.trim, 0, -0.02, 0),
            box(width + 0.01, 0.05, depth + 0.01, tones.wall, 0, 0.015, 0),
            around(width + 0.03, depth + 0.03, 0.05).map(([x, z, turn]) => {
              const dentil = bar(0.018, 0.02, 0.02, tones.trim, x, -0.04, z)
              dentil.rotation.y = turn
              return dentil
            }),
          ),
      },
      // 欄杆：上下的扶手、等距的短柱，每一個角一個寶瓶
      balustrade: {
        rise: 0.08,
        make: (width, depth) =>
          group(
            box(width + 0.04, 0.025, depth + 0.04, tones.trim, 0, -0.01, 0),
            box(width + 0.04, 0.02, depth + 0.04, tones.trim, 0, 0.06, 0),
            around(width + 0.02, depth + 0.02, 0.07).map(([x, z]) =>
              cylinder(0.01, 0.014, 0.05, tones.trim, x, 0.012, z, 8),
            ),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                group(
                  cylinder(
                    0.012,
                    0.016,
                    0.02,
                    tones.trim,
                    (dx * width) / 2,
                    0.08,
                    (dz * depth) / 2,
                    8,
                  ),
                  ball(0.02, tones.ornament, (dx * width) / 2, 0.115, (dz * depth) / 2, 1),
                ),
              ),
            ),
          ),
      },
      // 小尖塔的女兒牆：一道壓頂，每一個角與前後的正中各一根小尖塔
      pinnacle: {
        rise: 0.04,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.04, depth + 0.03, tones.trim, 0, -0.01, 0),
            (
              [
                [-1, -1],
                [-1, 1],
                [1, -1],
                [1, 1],
                [0, 1],
                [0, -1],
              ] as const
            ).map(([dx, dz]) =>
              pinnacle(0.018, 0.13, tones.trim, (dx * width) / 2, 0.02, (dz * depth) / 2),
            ),
          ),
      },
      // 城垛：一道壓頂，上面一圈等距的方墩
      battlement: {
        rise: 0.06,
        make: (width, depth) =>
          group(
            box(width + 0.04, 0.03, depth + 0.04, tones.trim, 0, -0.01, 0),
            around(width + 0.02, depth + 0.02, 0.1).map(([x, z]) =>
              bar(0.045, 0.05, 0.045, tones.trim, x, 0.02, z),
            ),
          ),
      },
      // 壓頂：一圈飾邊，上面一層屋頂色的壓頂
      coping: {
        rise: 0.055,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            box(width + 0.06, 0.035, depth + 0.06, tones.roof, 0, 0.02, 0),
          ),
      },
      // 圓潤的女兒牆：一圈厚而圓的灰泥矮牆
      rounded: {
        rise: 0.05,
        make: (width, depth) =>
          group(box(width + 0.03, 0.075, depth + 0.03, tones.trim, 0, -0.025, 0)),
      },
      // 女兒牆：一圈薄的收邊
      parapet: {
        rise: 0.02,
        make: (width, depth) =>
          group(box(width + 0.04, 0.04, depth + 0.04, tones.band, 0, -0.02, 0)),
      },
      // 階梯城垛：一道壓頂，上面一圈疊成階梯的方墩，順著每一邊轉
      merlon: { rise: 0.07, make: merlonRing },
      // 出簷：一圈起翹的四坡簷
      eave: {
        rise: 0.12,
        make: (width, depth) => put(hipRoof(width + 0.24, depth + 0.24, 0.12), 0, -0.035, 0),
      },
      // 凹弧簷口：底下一道藍色的圓線腳，上面一圈外撇的砂岩簷口與彩繪的直紋
      cavetto: {
        rise: 0.06,
        make: (width, depth) =>
          group(
            box(width + 0.02, 0.018, depth + 0.02, tones.band, 0, -0.008, 0),
            put(hipped(width + 0.1, depth + 0.1, 0.05, 0.86, tones.trim), 0, 0.005, 0),
            around(width + 0.06, depth + 0.06, 0.05).map(([x, z, turn]) => {
              const rib = bar(0.008, 0.03, 0.008, tones.band, x, 0.012, z)
              rib.rotation.y = turn
              return rib
            }),
          ),
      },
      // 盲拱的簷帶：一圈磚色的小圓拱，上面一道石的壓頂
      arcade: {
        rise: 0.07,
        make: (width, depth) =>
          group(
            box(width + 0.012, 0.012, depth + 0.012, tones.trim, 0, -0.006, 0),
            around(width + 0.006, depth + 0.006, 0.06).map(([x, z, turn]) => {
              const arch = put(face('round', 0.04, 0.045, 0.012, tones.alt), x, 0.006, z)
              arch.rotation.y = turn
              return arch
            }),
            box(width + 0.03, 0.02, depth + 0.03, tones.trim, 0, 0.052, 0),
          ),
      },
      // 帽形的山牆帶：每一邊一排尖拱形的小山牆，底下一道白的壓頂
      kokoshnik: {
        rise: 0.03,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            around(width, depth, 0.13).map(([x, z, turn]) => {
              const gablet = put(face('pointed', 0.1, 0.1, 0.016, tones.band), x, 0.02, z)
              gablet.rotation.y = turn
              return gablet
            }),
          ),
      },
      // 小亭的女兒牆：一圈葉形的小尖墩，每一個角一座細柱撐起的小圓頂
      kiosk: {
        rise: 0.05,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            around(width, depth, 0.06).map(([x, z, turn]) => {
              const leaf = put(face('pointed', 0.035, 0.04, 0.012, tones.trim), x, 0.02, z)
              leaf.rotation.y = turn
              return leaf
            }),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                group(
                  cylinder(
                    0.008,
                    0.008,
                    0.06,
                    tones.pillar,
                    (dx * width) / 2,
                    0.02,
                    (dz * depth) / 2,
                    6,
                  ),
                  hemisphere(0.035, tones.dome, (dx * width) / 2, 0.08, (dz * depth) / 2),
                  ball(0.008, tones.ornament, (dx * width) / 2, 0.118, (dz * depth) / 2, 1),
                ),
              ),
            ),
          ),
      },
      // 金邊的出簷：一圈出挑的屋簷、金色的封簷，每一個角往上翹的金鉤
      naga: {
        rise: 0.04,
        make: (width, depth) =>
          group(
            put(hipped(width + 0.12, depth + 0.12, 0.035, 0.8, tones.roof), 0, 0, 0),
            box(width + 0.13, 0.012, depth + 0.13, tones.ornament, 0, -0.004, 0),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) => {
                const hook = put(
                  cylinder(0.004, 0.012, 0.06, tones.ornament, 0, 0, 0, 6),
                  (dx * (width + 0.12)) / 2,
                  0.01,
                  (dz * (depth + 0.12)) / 2,
                )
                hook.rotation.set(dz * -0.6, 0, dx * 0.6)
                return hook
              }),
            ),
          ),
      },
      // 邊瑪牆帶：白的壓頂下一道厚的暗紅帶，前後各一排金色的圓飾
      penbe: {
        rise: 0.1,
        make: (width, depth) =>
          group(
            box(width + 0.012, 0.075, depth + 0.012, tones.band, 0, 0, 0),
            box(width + 0.03, 0.022, depth + 0.03, colors.wall, 0, 0.075, 0),
            [-1, 1].flatMap((end) =>
              spread(width * 0.7, 3).map((x) =>
                disc(0.018, 0.012, tones.sign, x, 0.038, end * (depth / 2 + 0.008)),
              ),
            ),
          ),
      },
      // 階梯山牆的女兒牆：一圈白的壓頂，前後的正中各一片磚砌的階梯山牆
      stepped: {
        rise: 0.03,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            [-1, 1].map((end) => {
              const piece = put(
                standOf(
                  `steptop${cacheKeyOf([width])}`,
                  stepped(width * 0.55, 0.14, 2),
                  0.026,
                  tones.wall,
                ),
                0,
                0.02,
                end * (depth / 2),
              )
              if (end < 0) piece.rotation.y = Math.PI
              return piece
            }),
          ),
      },
      // 鋸齒的女兒牆：一道金帶上一圈兩階的方墩，頂上一道深色的壓頂
      zigzag: {
        rise: 0.08,
        make: (width, depth) =>
          group(
            box(width + 0.01, 0.014, depth + 0.01, tones.band, 0, -0.004, 0),
            box(width + 0.02, 0.03, depth + 0.02, tones.trim, 0, 0.01, 0),
            around(width, depth, 0.1).map(([x, z, turn]) => {
              const tooth = put(
                group(
                  bar(0.05, 0.03, 0.03, tones.wall, 0, 0.04, 0),
                  bar(0.026, 0.025, 0.02, tones.wall, 0, 0.07, 0),
                ),
                x,
                0,
                z,
              )
              tooth.rotation.y = turn
              return tooth
            }),
          ),
      },
      // 乾砌的扁石：一道深色的石底，上面一圈高低不齊、轉得歪歪的扁石
      rubble: {
        rise: 0.045,
        make: (width, depth) =>
          group(
            box(width + 0.02, 0.02, depth + 0.02, tones.alt, 0, -0.01, 0),
            around(width, depth, 0.06).map(([x, z, turn], index) => {
              const stone = box(
                0.052,
                0.03 + 0.008 * ((index * 7) % 3),
                0.04,
                tones.trim,
                x,
                0.006,
                z,
              )
              stone.rotation.y = turn + (index % 2 ? 0.22 : -0.16)
              return stone
            }),
          ),
      },
      // 小拱窗的收邊：一道壓頂，每一邊一排馬蹄形的小拱窗，每一個角一座方的小亭，亭頂一顆金罐
      kudu: {
        rise: 0.06,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.025, depth + 0.03, tones.trim, 0, -0.01, 0),
            around(width - 0.04, depth - 0.04, 0.07).map(([x, z, turn]) => {
              const arch = put(face('horseshoe', 0.032, 0.05, 0.02, tones.alt), x, 0.015, z)
              arch.rotation.y = turn
              return arch
            }),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) => {
                const [x, z] = [(dx * width) / 2, (dz * depth) / 2]
                return group(
                  box(0.06, 0.06, 0.06, tones.trim, x, 0.01, z),
                  pyramid(0.08, 0.04, tones.roof, x, 0.07, z),
                  ball(0.012, tones.ornament, x, 0.115, z, 1),
                )
              }),
            ),
          ),
      },
      // 泥錐墩：一道泥色的壓頂，上面一圈圓鈍的錐形泥墩
      cones: {
        rise: 0.05,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            around(width, depth, 0.08).map(([x, z]) =>
              group(
                cylinder(0.008, 0.026, 0.07, tones.trim, x, 0.015, z, 8),
                ball(0.009, tones.trim, x, 0.085, z, 1),
              ),
            ),
          ),
      },
      // 貝殼形的雉堞：一道青綠的帶，上面一圈白色貝殼形的雉堞，順著每一邊轉
      almena: {
        rise: 0.05,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.band, 0, -0.01, 0),
            around(width, depth, 0.07).map(([x, z, turn]) => {
              const shell = put(face('round', 0.046, 0.05, 0.022, colors.wall), x, 0.02, z)
              shell.rotation.y = turn
              return shell
            }),
          ),
      },
      // 鑄鐵花飾欄：一道奶黃的壓頂，上面一圈黑色鑄鐵的細柱、扶手與尖頂，柱與柱之間一個小圓環
      cresting: {
        rise: 0.05,
        make: (width, depth) =>
          group(
            box(width + 0.03, 0.03, depth + 0.03, tones.trim, 0, -0.01, 0),
            around(width, depth, 0.05).map(([x, z]) =>
              group(
                cylinder(0.003, 0.003, 0.06, tones.ridge, x, 0.02, z, 5),
                cylinder(0, 0.007, 0.018, tones.ridge, x, 0.08, z, 5),
              ),
            ),
            [-1, 1].flatMap((side) => [
              bar(width, 0.005, 0.005, tones.ridge, 0, 0.065, (side * depth) / 2),
              bar(0.005, 0.005, depth, tones.ridge, (side * width) / 2, 0.065, 0),
            ]),
            around(width, depth, 0.05).map(([x, z, turn]) => {
              const loop = put(
                ring(0.012, 0.0025, tones.ridge),
                x + Math.cos(turn) * 0.025,
                0.045,
                z + Math.sin(turn) * 0.025,
              )
              loop.rotation.y = turn
              return loop
            }),
          ),
      },
      // 波浪的牆頂：一圈白石的矮牆，牆頂一起一伏，轉角處圓起
      wave: {
        rise: 0.05,
        make: (width, depth) => {
          // 一邊的波浪牆：牆頂照長短起伏幾次
          const edge = (long: number): Group => {
            const waves = Math.max(2, Math.round(long / 0.14))
            return standOf(
              `wave${cacheKeyOf([long])}`,
              [
                [-long / 2, 0],
                [long / 2, 0],
                ...Array.from({ length: waves * 6 + 1 }, (_, index): [number, number] => {
                  const t = index / (waves * 6)
                  return [long / 2 - long * t, 0.05 + 0.022 * Math.cos(Math.PI * 2 * waves * t)]
                }),
              ],
              0.03,
              tones.trim,
            )
          }
          return group(
            box(width + 0.03, 0.02, depth + 0.03, tones.trim, 0, -0.01, 0),
            [-1, 1].flatMap((side) => {
              const [front, flank] = [edge(width), edge(depth)]
              front.position.z = (side * depth) / 2
              flank.position.x = (side * width) / 2
              flank.rotation.y = Math.PI / 2
              return [front, flank]
            }),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                ball(0.026, tones.trim, (dx * width) / 2, 0.05, (dz * depth) / 2, 1),
              ),
            ),
          )
        },
      },
      // 伸出的梁頭：一道厚的混凝土壓頂，四邊一排粗的梁頭往外伸出牆外
      beamend: {
        rise: 0.05,
        make: (width, depth) =>
          group(
            box(width + 0.02, 0.06, depth + 0.02, tones.trim, 0, -0.01, 0),
            around(width, depth, 0.1).map(([x, z, turn]) => {
              const end = put(group(box(0.036, 0.04, 0.09, tones.trim, 0, 0, 0)), x, -0.045, z)
              end.rotation.y = turn
              return end
            }),
          ),
      },
      // 花台：一圈白色的矮花槽沿著四邊，槽裡種滿深淺不一的灌木
      planter: {
        rise: 0.06,
        make: (width, depth) =>
          group(
            [-1, 1].flatMap((side) => [
              box(width + 0.04, 0.05, 0.05, tones.trim, 0, -0.01, (side * (depth - 0.01)) / 2),
              box(0.05, 0.05, depth, tones.trim, (side * (width - 0.01)) / 2, -0.01, 0),
            ]),
            around(width - 0.01, depth - 0.01, 0.06).map(([x, z], index) =>
              ball(
                0.024 + 0.006 * (index % 2),
                [colors.leaf1, colors.leaf2, colors.leaf3][index % 3] ?? colors.leaf1,
                x,
                0.05,
                z,
                1,
              ),
            ),
          ),
      },
    }

    // 這個風格的平頂收邊
    const topOf = TOPS[spec.top]

    // 牆面的飾：每一種收到一面牆的寬 span 與高 height，交出牆上的飾，牆面在 z = 0、飾往 +z 凸出，底在 y = 0。會壓到窗的帶與線凸出不超過窗的一半厚，角上的柱與板可以更厚
    const WALLS: Record<WallKind, (span: number, height: number) => Group> = {
      // 壁柱：下段粗石的基座刻兩道橫縫、上緣一道腰線，兩端各一根扁的壁柱與柱頭
      pilaster: (span, height) =>
        group(
          bar(span, height * 0.24, 0.012, tones.alt, 0, 0, 0.003),
          [0.08, 0.16].map((ratio) =>
            bar(span, 0.006, 0.014, shade(tones.alt, 0.86), 0, height * ratio, 0.003),
          ),
          bar(span + 0.01, 0.02, 0.02, tones.trim, 0, height * 0.24, 0.006),
          [-1, 1].map((side) =>
            group(
              bar(
                0.05,
                height * 0.76,
                0.02,
                tones.trim,
                side * (span / 2 - 0.025),
                height * 0.24,
                0.008,
              ),
              bar(0.07, 0.026, 0.03, tones.trim, side * (span / 2 - 0.025), height - 0.026, 0.01),
            ),
          ),
        ),
      // 中央開間：正中一片凸出的深一階牆面，開間的兩邊與牆的兩端各一根壁柱，上緣一道簷下的線腳
      bay: (span, height) =>
        group(
          bar(span * 0.36, height, 0.012, tones.alt, 0, 0, 0.003),
          [-1, 1].flatMap((side) =>
            [span * 0.18 + 0.012, span / 2 - 0.022].map((x) =>
              bar(0.03, height, 0.016, tones.trim, side * x, 0, 0.005),
            ),
          ),
          bar(span + 0.01, 0.022, 0.018, tones.trim, 0, height - 0.03, 0.006),
        ),
      // 扶壁：底下一道石的勒腳，牆的兩端各一座往上收的扶壁，上下疊起的石墩、斜的頂
      buttress: (span, height) =>
        group(
          bar(span, 0.04, 0.012, tones.trim, 0, 0, 0.003),
          [-1, 1].map((side) => {
            const x = side * (span / 2 - 0.02)
            return group(
              bar(0.05, height * 0.55, 0.07, tones.trim, x, 0, 0.035),
              bar(0.04, height * 0.4, 0.045, tones.trim, x, height * 0.55, 0.022),
              pyramid(0.05, 0.06, tones.trim, x, height * 0.95, 0.022),
            )
          }),
        ),
      // 露明木構：兩端的角柱、門窗之間各一根立柱、地檻、樓板樑與簷檻，兩端的下格各一支斜撐
      timber: (span, height) =>
        group(
          [-1, 1].map((side) =>
            bar(0.03, height, 0.016, tones.timber, side * (span / 2 - 0.015), 0, 0.004),
          ),
          [-1, 1].map((side) =>
            bar(0.024, height, 0.012, tones.timber, side * span * 0.19, 0, 0.002),
          ),
          [0, height * 0.5, height - 0.028].map((y) =>
            bar(span, 0.028, 0.012, tones.timber, 0, y, 0.002),
          ),
          [-1, 1].map((side) =>
            slat(
              [side * (span / 2 - 0.03), 0.028, 0.002],
              [side * (span / 2 - 0.03 - height * 0.3), height * 0.5, 0.002],
              0.018,
              tones.timber,
            ),
          ),
        ),
      // 直板：一道一道的壓條，兩端白色的轉角板，上緣一道白色的帶
      boards: (span, height) =>
        group(
          spread(span, Math.max(3, Math.round(span / 0.06)), 0.05).map((x) =>
            bar(0.008, height, 0.01, tones.timber, x, 0, 0.002),
          ),
          [-1, 1].map((side) =>
            bar(0.035, height, 0.016, tones.trim, side * (span / 2 - 0.017), 0, 0.006),
          ),
          bar(span, 0.03, 0.014, tones.trim, 0, height - 0.03, 0.004),
        ),
      // 雨淋板：一道一道橫的板縫，兩端白色的轉角板，上緣一道白色的帶
      clapboard: (span, height) =>
        group(
          Array.from({ length: Math.floor((height - 0.04) / 0.04) }, (_, index) =>
            bar(span, 0.006, 0.01, tones.timber, 0, 0.03 + index * 0.04, 0.002),
          ),
          [-1, 1].map((side) =>
            bar(0.035, height, 0.016, tones.trim, side * (span / 2 - 0.017), 0, 0.006),
          ),
          bar(span, 0.035, 0.014, tones.trim, 0, height - 0.035, 0.004),
        ),
      // 勒腳與九重葛：底下一道藍色的勒腳，一端的上角垂著一叢裝飾色的花與葉
      bougainvillea: (span, height) =>
        group(
          bar(span, 0.05, 0.012, tones.band, 0, 0, 0.003),
          (
            [
              [0, 0, 0.034],
              [0.04, -0.03, 0.028],
              [-0.035, -0.04, 0.026],
              [0.01, -0.07, 0.024],
              [0.05, -0.08, 0.02],
            ] as const
          ).map(([dx, dy, radius], index) =>
            ball(
              radius,
              index % 2 ? colors.leaf3 : tones.flower,
              span / 2 - 0.07 + dx,
              height - 0.03 + dy,
              0.02,
              1,
            ),
          ),
        ),
      // 彩磚的牆裙：底下一段青綠的牆裙，裡面一排裝飾色的菱形磚，上緣一道細的裝飾色帶
      zellige: (span, height) =>
        group(
          bar(span, height * 0.2, 0.01, tones.band, 0, 0, 0.002),
          spread(span, Math.max(3, Math.round(span / 0.07)), 0.035).map((x) => {
            const tile = bar(0.026, 0.026, 0.012, tones.tile, x, height * 0.1 - 0.013, 0.004)
            tile.rotation.z = Math.PI / 4
            return tile
          }),
          bar(span, 0.014, 0.012, tones.tile, 0, height * 0.2, 0.003),
        ),
      // 柱與額枋：兩端與門窗之間的紅柱，上緣一道額枋，下段一道檻牆
      frame: (span, height) =>
        group(
          [-1, -0.38, 0.38, 1].map((ratio) =>
            cylinder(0.022, 0.022, height, tones.pillar, ratio * (span / 2 - 0.022), 0, 0.006, 12),
          ),
          bar(span + 0.02, 0.045, 0.02, tones.lintel, 0, height - 0.045, 0.006),
          bar(span, height * 0.18, 0.012, tones.alt, 0, 0, 0.003),
        ),
      // 裙堵與水車堵：下段一片花崗石的裙堵，上緣一道裝飾色的水車堵，兩端花崗石的角
      brick: (span, height) =>
        group(
          bar(span, height * 0.28, 0.012, tones.base, 0, 0, 0.003),
          bar(span, 0.035, 0.012, tones.tile, 0, height * 0.84, 0.003),
          [-1, 1].map((side) =>
            bar(0.04, height, 0.016, tones.base, side * (span / 2 - 0.02), 0, 0.006),
          ),
        ),
      // 腰板與長押：下段深色的腰板，兩端的木柱，上段一道長押
      wainscot: (span, height) =>
        group(
          bar(span, height * 0.3, 0.012, tones.timber, 0, 0, 0.003),
          [-1, 1].map((side) =>
            bar(0.03, height, 0.016, tones.pillar, side * (span / 2 - 0.015), 0, 0.006),
          ),
          bar(span, 0.022, 0.014, tones.timber, 0, height * 0.78, 0.004),
        ),
      // 編竹：兩端深色的圓木角柱，牆面幾道橫的竹編帶
      weave: (span, height) =>
        group(
          [-1, 1].map((side) =>
            cylinder(0.018, 0.02, height, tones.post, side * (span / 2 - 0.018), 0, 0.006, 10),
          ),
          Array.from({ length: Math.max(2, Math.floor(height / 0.09)) }, (_, index) =>
            bar(span, 0.012, 0.01, tones.timber, 0, 0.05 + index * 0.09, 0.002),
          ),
        ),
      // 浮雕的牆：下段深一階的牆裙，上緣一道藍色的彩繪帶，兩端圓的轉角線腳，開間裡兩列刻字的短條
      relief: (span, height) =>
        group(
          bar(span, height * 0.16, 0.012, tones.alt, 0, 0, 0.003),
          bar(span, height * 0.08, 0.014, tones.band, 0, height * 0.86, 0.003),
          [-1, 1].map((side) =>
            cylinder(0.014, 0.014, height, tones.trim, side * (span / 2 - 0.01), 0, 0.006, 8),
          ),
          [-1, 1].flatMap((side) =>
            [0.3, 0.4, 0.5, 0.6, 0.7].map((ratio) =>
              bar(0.02, 0.012, 0.014, tones.band, side * span * 0.36, height * ratio, 0.004),
            ),
          ),
        ),
      // 磚石相間：一道一道磚色的橫帶，兩端磚砌的轉角
      banded: (span, height) =>
        group(
          Array.from({ length: Math.max(3, Math.round(height / 0.08)) }, (_, index) =>
            bar(span, 0.022, 0.012, tones.alt, 0, 0.04 + index * 0.08, 0.002),
          ),
          [-1, 1].map((side) =>
            bar(0.04, height, 0.016, tones.alt, side * (span / 2 - 0.02), 0, 0.005),
          ),
        ),
      // 原木牆：一根一根橫的原木，深淺的木色交錯，每一根比牆寬、兩端伸出轉角，四面的原木在轉角交叉
      logs: (span, height) =>
        group(
          Array.from({ length: Math.max(3, Math.floor(height / 0.05)) }, (_, index) => {
            const log = put(
              cylinder(0.022, 0.022, span + 0.08, index % 2 ? tones.alt : tones.wall, 0, 0, 0, 8),
              0,
              0.025 + index * 0.05,
              0.004,
            )
            log.rotation.z = Math.PI / 2
            return log
          }),
        ),
      // 嵌飾的牆：每一開間一片內凹的鑲板與嵌飾色的框線，兩端八角的細柱與頂上的小圓頂
      inlay: (span, height) =>
        group(
          spread(span * 0.82, Math.max(2, Math.round(span / 0.3))).map((x) => {
            const w = Math.min(0.2, (span * 0.82) / Math.max(2, Math.round(span / 0.3)) - 0.04)
            return group(
              bar(w, height * 0.7, 0.006, shade(tones.wall, 0.94), x, height * 0.15, 0.002),
              [0, 1].map((top) =>
                bar(
                  w + 0.012,
                  0.008,
                  0.012,
                  tones.band,
                  x,
                  height * (0.15 + 0.7 * top) - 0.004,
                  0.004,
                ),
              ),
              [-1, 1].map((side) =>
                bar(
                  0.008,
                  height * 0.7,
                  0.012,
                  tones.band,
                  x + (side * w) / 2,
                  height * 0.15,
                  0.004,
                ),
              ),
            )
          }),
          [-1, 1].map((side) =>
            group(
              cylinder(0.018, 0.02, height, tones.trim, side * (span / 2 - 0.012), 0, 0.01, 8),
              hemisphere(0.022, tones.dome, side * (span / 2 - 0.012), height, 0.01),
            ),
          ),
        ),
      // 金飾的牆：下段紅色的牆裙與金線，上緣一道金帶，兩端白色的轉角柱與金色的柱腳
      gilded: (span, height) =>
        group(
          bar(span, height * 0.22, 0.012, tones.alt, 0, 0, 0.003),
          bar(span + 0.004, 0.012, 0.016, tones.band, 0, height * 0.22, 0.004),
          bar(span + 0.004, 0.02, 0.016, tones.band, 0, height - 0.04, 0.004),
          [-1, 1].map((side) =>
            group(
              bar(0.04, height, 0.02, tones.pillar, side * (span / 2 - 0.02), 0, 0.007),
              bar(0.05, 0.04, 0.026, tones.band, side * (span / 2 - 0.02), 0, 0.009),
            ),
          ),
        ),
      // 收分的白牆：下段一道深色的石砌，兩端往上收的牆角，樓板高一道暗紅的線
      battered: (span, height) =>
        group(
          bar(span + 0.01, height * 0.12, 0.016, tones.base, 0, 0, 0.004),
          [-1, 1].map((side) => {
            const wedge = put(
              standOf(
                `batter${cacheKeyOf([height])}`,
                [
                  [0, 0],
                  [0.05, 0],
                  [0.005, height],
                  [0, height],
                ],
                0.02,
                tones.wall,
              ),
              side * (span / 2),
              0,
              0.008,
            )
            if (side < 0) wedge.scale.x = -1
            return wedge
          }),
          bar(span, 0.014, 0.012, tones.band, 0, height * 0.55, 0.003),
        ),
      // 磚牆與白石帶：兩道白色的石帶，兩端一長一短交錯的白色轉角石
      quoined: (span, height) =>
        group(
          [0.32, 0.66].map((ratio) =>
            bar(span + 0.004, 0.02, 0.014, tones.band, 0, height * ratio, 0.003),
          ),
          [-1, 1].flatMap((side) =>
            Array.from({ length: Math.max(3, Math.floor(height / 0.07)) }, (_, index) =>
              bar(
                index % 2 ? 0.04 : 0.065,
                0.05,
                0.018,
                tones.trim,
                side * (span / 2 - (index % 2 ? 0.02 : 0.0325)),
                0.01 + index * 0.07,
                0.006,
              ),
            ),
          ),
        ),
      // 通高的直紋：一排細的直條，上緣一道深色的帶與金色的人字紋，底下一道深色的勒腳
      fluted: (span, height) =>
        group(
          spread(span, Math.max(3, Math.round(span / 0.09)), 0.03).map((x) =>
            bar(0.018, height * 0.86, 0.012, tones.alt, x, height * 0.06, 0.003),
          ),
          bar(span, height * 0.06, 0.014, tones.trim, 0, 0, 0.004),
          bar(span, 0.04, 0.014, tones.trim, 0, height - 0.06, 0.004),
          spread(span, Math.max(2, Math.round(span / 0.12)), 0.04).flatMap((x) =>
            [-1, 1].map((side) =>
              slat(
                [x - side * 0.03, height - 0.055, 0.014],
                [x, height - 0.025, 0.014],
                0.008,
                tones.band,
              ),
            ),
          ),
        ),
      // 乾砌石牆：一層層扁石的橫縫，上下相鄰的直縫錯開，兩端圓鈍的轉角，牆腳幾塊大石
      drystone: (span, height) =>
        group(
          Array.from({ length: Math.max(3, Math.floor(height / 0.045)) }, (_, index) =>
            group(
              bar(span, 0.006, 0.01, tones.alt, 0, 0.04 + index * 0.045, 0.002),
              spread(span, Math.max(2, Math.round(span / 0.09)), index % 2 ? 0.07 : 0.03).map((x) =>
                bar(0.006, 0.04, 0.01, tones.alt, x, 0.04 + index * 0.045 - 0.04, 0.002),
              ),
            ),
          ),
          [-1, 1].map((side) =>
            cylinder(0.024, 0.026, height, tones.wall, side * (span / 2 - 0.012), 0, 0.006, 10),
          ),
          spread(span, Math.max(2, Math.round(span / 0.2)), 0.08).map((x, index) => {
            const boulder = box(0.07, 0.05, 0.04, tones.alt, x, 0, 0.012)
            boulder.rotation.z = index % 2 ? 0.08 : -0.06
            return boulder
          }),
        ),
      // 壁龕的牆：牆腳一道雕花的線腳，每一開間一座有小屋頂的淺壁龕，壁龕兩旁各一根細壁柱
      koshta: (span, height) =>
        group(
          bar(span, height * 0.12, 0.014, tones.alt, 0, 0, 0.003),
          spread(span, Math.max(3, Math.round(span / 0.05)), 0.02).map((x) =>
            bar(0.016, height * 0.05, 0.02, tones.trim, x, height * 0.035, 0.006),
          ),
          spread(span, Math.max(2, Math.round(span / 0.28)), 0.05).map((x) =>
            group(
              bar(0.05, height * 0.42, 0.006, shade(tones.wall, 0.86), x, height * 0.3, 0.002),
              [-1, 1].map((side) =>
                bar(0.01, height * 0.5, 0.014, tones.trim, x + side * 0.034, height * 0.26, 0.005),
              ),
              put(gable(0.08, 0.02, 0.03, tones.trim), x, height * 0.76, 0.01),
            ),
          ),
          bar(span + 0.01, 0.018, 0.018, tones.trim, 0, height - 0.03, 0.006),
        ),
      // 泥磚牆與托木：圓潤的泥磚牆，一排排棕櫚木的木樁伸出牆面，兩端圓鈍的牆角
      toron: (span, height) =>
        group(
          [0.38, 0.72].flatMap((ratio) =>
            spread(span, Math.max(2, Math.round(span / 0.09)), 0.05).map((x) => {
              const stake = cylinder(0.007, 0.007, 0.05, tones.timber, 0, 0, 0, 6)
              stake.rotation.x = Math.PI / 2
              return put(group(stake), x, height * ratio, 0.02)
            }),
          ),
          [-1, 1].map((side) =>
            cylinder(0.026, 0.032, height, tones.wall, side * (span / 2 - 0.01), 0, 0.006, 10),
          ),
          bar(span, height * 0.08, 0.012, tones.alt, 0, 0, 0.003),
        ),
      // 坡牆與鑲板：下段往外斜的坡牆，上段一圈方框的鑲板，鑲板裡朱紅的底與白的彩繪
      talud: (span, height) => {
        const slope = put(
          profile(
            `talud${cacheKeyOf([span, height])}`,
            [
              [0, 0],
              [0.04, 0],
              [0, height * 0.34],
            ],
            span,
            0.02,
            tones.trim,
          ),
          0,
          0,
          0,
        )
        slope.rotation.y = -Math.PI / 2
        return group(
          slope,
          bar(span, 0.016, 0.022, tones.trim, 0, height * 0.4, 0.006),
          bar(span, 0.016, 0.022, tones.trim, 0, height * 0.9, 0.006),
          bar(span - 0.02, height * 0.48, 0.006, tones.alt, 0, height * 0.42, 0.002),
          spread(span, Math.max(2, Math.round(span / 0.12)), 0.05).map((x) =>
            group(
              bar(0.03, 0.012, 0.012, colors.wall, x, height * 0.6, 0.004),
              bar(0.012, 0.012, 0.012, tones.tile, x, height * 0.72, 0.004),
            ),
          ),
        )
      },
      // 粉牆：白牆的牆腳一道灰色的石勒腳，牆面上緣垂下幾道淡淡的水痕
      whitewash: (span, height) =>
        group(
          bar(span, height * 0.14, 0.014, tones.band, 0, 0, 0.003),
          bar(span + 0.004, 0.01, 0.018, shade(tones.band, 0.86), 0, height * 0.14, 0.004),
          spread(span, Math.max(2, Math.round(span / 0.2)), 0.06).map((x, index) =>
            bar(
              0.022,
              height * (0.22 + 0.1 * (index % 3)),
              0.004,
              tones.alt,
              x + 0.02,
              height * (0.78 - 0.1 * (index % 3)),
              0.002,
            ),
          ),
        ),
      // 丹青的牆：下段石砌的牆裙，兩端與中間紅褐的圓柱，柱頭以上一道青綠為底、紅白花紋的丹青帶
      dancheong: (span, height) =>
        group(
          bar(span, height * 0.28, 0.012, tones.alt, 0, 0, 0.003),
          spread(span, Math.max(2, Math.round(span / 0.1)), 0.04).map((x, index) =>
            bar(
              0.006,
              height * 0.28,
              0.014,
              shade(tones.alt, 0.86),
              x + (index % 2) * 0.02,
              0,
              0.003,
            ),
          ),
          [-1, -0.38, 0.38, 1].map((ratio) =>
            cylinder(
              0.02,
              0.02,
              height * 0.86,
              tones.pillar,
              ratio * (span / 2 - 0.02),
              0,
              0.006,
              12,
            ),
          ),
          bar(span + 0.01, height * 0.14, 0.02, tones.band, 0, height * 0.86, 0.006),
          spread(span, Math.max(3, Math.round(span / 0.06)), 0.03).map((x, index) =>
            bar(0.018, 0.018, 0.024, index % 2 ? colors.wall : tones.trim, x, height * 0.9, 0.006),
          ),
          spread(span, Math.max(2, Math.round(span / 0.12)), 0.06).map((x) =>
            bar(0.01, 0.01, 0.026, tones.tile, x, height * 0.96, 0.006),
          ),
        ),
      // 多邊形石砌：大小不一的石塊緊密接合，石縫斜斜地交錯，兩端往上收的牆角，牆面中段一排梯形的淺壁龕
      ashlar: (span, height) =>
        group(
          Array.from({ length: Math.max(3, Math.floor(height / 0.07)) }, (_, row) => {
            const y = 0.06 + row * 0.07
            return group(
              bar(span, 0.006, 0.01, tones.alt, 0, y, 0.002),
              spread(span, Math.max(2, Math.round(span / 0.11)), 0.03 + (row % 3) * 0.02).map(
                (x, index) =>
                  slat(
                    [x, y - 0.066, 0.002],
                    [x + (index % 2 ? 0.014 : -0.012), y, 0.002],
                    0.006,
                    tones.alt,
                  ),
              ),
            )
          }),
          [-1, 1].map((side) => {
            const wedge = put(
              standOf(
                `ashlar${cacheKeyOf([height])}`,
                [
                  [0, 0],
                  [0.05, 0],
                  [0.008, height],
                  [0, height],
                ],
                0.02,
                tones.wall,
              ),
              side * (span / 2),
              0,
              0.008,
            )
            if (side < 0) wedge.scale.x = -1
            return wedge
          }),
          spread(span * 0.8, Math.max(2, Math.round(span / 0.22))).map((x) =>
            put(
              standOf(
                `ashlarniche${cacheKeyOf([height])}`,
                trapezoid(0.05, 0.036, height * 0.26),
                0.008,
                shade(tones.wall, 0.78),
              ),
              x,
              height * 0.36,
              0.003,
            ),
          ),
        ),
      // 彩色磚牆：紅磚牆上幾道奶黃磚的橫帶，簷下一排紅黃相間的磚，兩端奶黃的轉角石
      polychrome: (span, height) =>
        group(
          [0.12, 0.42, 0.72].map((ratio) =>
            bar(span + 0.004, 0.02, 0.012, tones.band, 0, height * ratio, 0.003),
          ),
          spread(span, Math.max(3, Math.round(span / 0.03)), 0.015).map((x, index) =>
            bar(
              0.026,
              0.026,
              0.016,
              index % 2 ? tones.band : shade(tones.wall, 0.86),
              x,
              height - 0.04,
              0.004,
            ),
          ),
          [-1, 1].flatMap((side) =>
            Array.from({ length: Math.max(3, Math.floor(height / 0.07)) }, (_, index) =>
              bar(
                index % 2 ? 0.04 : 0.06,
                0.046,
                0.018,
                tones.trim,
                side * (span / 2 - (index % 2 ? 0.02 : 0.03)),
                0.01 + index * 0.07,
                0.006,
              ),
            ),
          ),
        ),
      // 碎瓷的牆：上段嵌滿彩色的碎瓷片，下段光面的牆，兩端與中間一根根中段鼓起的骨形細柱
      trencadis: (span, height) =>
        group(
          spread(span - 0.04, Math.max(3, Math.round(span / 0.06))).flatMap((x, column) =>
            [0.66, 0.78, 0.9].map((ratio, row) => {
              const chip = bar(
                0.026,
                0.02,
                0.008,
                [tones.tile, tones.alt, tones.band, tones.roof][(column + row * 3) % 4] ??
                  tones.tile,
                x + (row % 2) * 0.012,
                height * ratio - 0.01,
                0.002,
              )
              chip.rotation.z = ((column * 5 + row * 3) % 7) * 0.3
              return chip
            }),
          ),
          spread(span, Math.max(2, Math.round(span / 0.3)) + 1, 0.014).map((x) => {
            const knee = ball(0.016, tones.pillar, x, height * 0.5, 0.012, 1)
            knee.scale.set(1, 2.2, 1)
            return group(cylinder(0.009, 0.012, height * 0.96, tones.pillar, x, 0, 0.012, 8), knee)
          }),
        ),
      // 玻璃帷幕的轉角：白色光面的牆，兩端的轉角整片玻璃，玻璃上一道道黑色的細框
      curtain: (span, height) =>
        group(
          [-1, 1].map((side) =>
            group(
              bar(0.1, height - 0.02, 0.012, tones.window, side * (span / 2 - 0.05), 0.01, 0.004),
              [0.25, 0.5, 0.75].map((ratio) =>
                bar(
                  0.1,
                  0.006,
                  0.016,
                  tones.frame,
                  side * (span / 2 - 0.05),
                  height * ratio,
                  0.005,
                ),
              ),
              bar(0.006, height - 0.02, 0.016, tones.frame, side * (span / 2 - 0.1), 0.01, 0.005),
            ),
          ),
          bar(span, 0.012, 0.012, tones.trim, 0, 0, 0.003),
        ),
      // 留著模板的混凝土牆：一道道橫的模板木紋，一排排小小的繫結孔，牆腳一道深一階的混凝土
      boardmarked: (span, height) =>
        group(
          Array.from({ length: Math.max(3, Math.floor(height / 0.03)) }, (_, index) =>
            bar(span, 0.004, 0.008, tones.alt, 0, 0.03 + index * 0.03, 0.002),
          ),
          [0.3, 0.6, 0.9].flatMap((ratio) =>
            spread(span, Math.max(2, Math.round(span / 0.1)), 0.05).map((x) =>
              bar(0.01, 0.01, 0.01, shade(tones.wall, 0.6), x, height * ratio - 0.005, 0.003),
            ),
          ),
          bar(span, height * 0.08, 0.012, tones.base, 0, 0, 0.003),
        ),
      // 斜格網：牆面一層玻璃，外面一道道白色的斜條交錯成菱形的格網
      diagrid: (span, height) => {
        const [half, lean] = [span / 2, 0.6]
        // 一道斜條：x = start + sign × lean × y，裁到牆面之內
        const strand = (start: number, sign: number): Group | undefined => {
          const [a, b] = [(-half - start) / (sign * lean), (half - start) / (sign * lean)]
          const [low, high] = [Math.max(0, Math.min(a, b)), Math.min(height, Math.max(a, b))]
          return high - low > 0.02
            ? slat(
                [start + sign * lean * low, low, 0.006],
                [start + sign * lean * high, high, 0.006],
                0.012,
                tones.trim,
              )
            : undefined
        }
        const every = 0.14
        const count = Math.ceil((span + height * lean) / every)
        return group(
          bar(span, height, 0.006, tones.alt, 0, 0, 0.002),
          Array.from(
            { length: count + 1 },
            (_, index) => -half - height * lean + index * every,
          ).flatMap((start) => [strand(start, 1), strand(-start, -1)]),
          bar(span, 0.014, 0.014, tones.trim, 0, 0, 0.005),
          bar(span, 0.014, 0.014, tones.trim, 0, height - 0.014, 0.005),
        )
      },
    }

    // 柱：每一種收到高 height 與半徑 radius，交出一根柱，底在 y = 0
    const COLUMNS: Record<ColumnKind, (height: number, radius: number) => Group> = {
      // 愛奧尼柱：柱礎、微收的柱身、柱頭兩側的渦卷與柱頂板
      ionic: (height, radius) =>
        group(
          box(radius * 2.6, 0.03, radius * 2.6, tones.trim),
          cylinder(radius * 0.88, radius, height - 0.07, tones.pillar, 0, 0.03, 0, 16),
          [-1, 1].map((side) =>
            disc(radius * 0.5, radius * 1.6, tones.bracket, side * radius * 1.05, height - 0.05, 0),
          ),
          box(radius * 2.8, 0.022, radius * 2.4, tones.trim, 0, height - 0.022, 0),
        ),
      // 成對的柱：共用的柱礎上兩根細柱，柱頭鍍金，頂上共用一塊柱頂板
      paired: (height, radius) =>
        group(
          box(radius * 3.8, 0.035, radius * 2.2, tones.trim),
          [-1, 1].map((side) =>
            cylinder(
              radius * 0.55,
              radius * 0.62,
              height - 0.075,
              tones.pillar,
              side * radius * 0.95,
              0.035,
              0,
              14,
            ),
          ),
          [-1, 1].map((side) =>
            cylinder(
              radius * 0.8,
              radius * 0.62,
              0.03,
              tones.bracket,
              side * radius * 0.95,
              height - 0.07,
              0,
              14,
            ),
          ),
          box(radius * 4, 0.03, radius * 2.4, tones.trim, 0, height - 0.04, 0),
        ),
      // 束柱：柱心外面圍著四根細柱，八角的柱礎與柱頭
      cluster: (height, radius) =>
        group(
          cylinder(radius * 1.3, radius * 1.4, 0.04, tones.trim, 0, 0, 0, 8),
          cylinder(radius * 0.72, radius * 0.72, height - 0.08, tones.pillar, 0, 0.04, 0, 12),
          anglesAround(4, Math.PI / 4).map((angle) => {
            return cylinder(
              radius * 0.3,
              radius * 0.3,
              height - 0.08,
              tones.pillar,
              Math.cos(angle) * radius * 0.78,
              0.04,
              Math.sin(angle) * radius * 0.78,
              8,
            )
          }),
          cylinder(radius * 1.4, radius * 1.1, 0.04, tones.trim, 0, height - 0.04, 0, 8),
        ),
      // 木柱與斜撐：方的木柱，頂上左右的斜撐伸到橫樑
      post: (height, radius) =>
        group(
          box(radius * 1.6, height, radius * 1.6, tones.pillar),
          [-1, 1].map((side) =>
            slat(
              [side * radius * 0.6, height - 0.12, 0],
              [side * 0.08, height, 0],
              0.014,
              tones.pillar,
            ),
          ),
        ),
      // 方柱：一根方的柱
      pier: (height, radius) => group(box(radius * 1.8, height, radius * 1.8, tones.pillar)),
      // 圓柱：粗而微收的灰泥圓柱，頂上一塊方的柱頭
      round: (height, radius) =>
        group(
          cylinder(radius * 1.05, radius * 1.25, height - 0.035, tones.pillar, 0, 0, 0, 16),
          box(radius * 2.8, 0.035, radius * 2.8, tones.bracket, 0, height - 0.035, 0),
        ),
      // 細柱：細的柱身、柱礎、一道柱環與方的柱頭，頂上一塊托石
      slender: (height, radius) =>
        group(
          cylinder(radius * 0.95, radius * 1.05, 0.025, tones.trim),
          cylinder(radius * 0.55, radius * 0.6, height - 0.09, tones.pillar, 0, 0.025, 0, 12),
          cylinder(radius * 0.72, radius * 0.72, 0.012, tones.trim, 0, height - 0.09, 0, 12),
          box(radius * 1.6, 0.04, radius * 1.6, tones.bracket, 0, height - 0.075, 0),
          box(radius * 2.4, 0.035, radius * 2.2, tones.trim, 0, height - 0.035, 0),
        ),
      // 多立克柱：方的柱礎與柱頭、圓的柱身
      doric: (height, radius) =>
        group(
          box(radius * 2.6, 0.03, radius * 2.6, tones.trim),
          cylinder(radius * 0.92, radius, height - 0.06, tones.pillar, 0, 0.03, 0, 16),
          box(radius * 2.6, 0.03, radius * 2.6, tones.trim, 0, height - 0.03, 0),
        ),
      // 圓柱與斗拱：圓的柱礎、圓柱，頂上疊起的斗拱
      pillar: (height, radius) =>
        group(
          cylinder(radius * 1.45, radius * 1.55, 0.03, tones.base, 0, 0, 0, 16),
          cylinder(radius, radius, height - 0.08, tones.pillar, 0, 0.03, 0, 16),
          box(radius * 2.4, 0.025, radius * 2.4, tones.bracket, 0, height - 0.05, 0),
          box(radius * 3.6, 0.025, radius * 2, tones.bracket, 0, height - 0.025, 0),
        ),
      // 石柱：方的石柱，上下各一塊收邊
      stone: (height, radius) =>
        group(
          box(radius * 2.4, 0.035, radius * 2.4, tones.trim),
          box(radius * 1.7, height - 0.07, radius * 1.7, tones.pillar, 0, 0.035, 0),
          box(radius * 2.4, 0.035, radius * 2.4, tones.trim, 0, height - 0.035, 0),
        ),
      // 細木柱：細的圓木與頂上的托木
      stilt: (height, radius) =>
        group(
          cylinder(radius * 0.7, radius * 0.8, height - 0.02, tones.pillar, 0, 0, 0, 10),
          box(radius * 2.2, 0.02, radius * 1.4, tones.bracket, 0, height - 0.02, 0),
        ),
      // 紙莎草柱：圓的柱礎、帶三道彩繪環的柱身，頂上往外張開的鐘形柱頭與方的柱頂板
      papyrus: (height, radius) =>
        group(
          cylinder(radius * 1.5, radius * 1.6, 0.03, tones.trim, 0, 0, 0, 16),
          cylinder(radius * 0.92, radius * 1.05, height - 0.12, tones.pillar, 0, 0.03, 0, 16),
          [0.62, 0.68, 0.74].map((ratio) =>
            cylinder(radius * 0.97, radius * 0.97, 0.01, tones.bracket, 0, height * ratio, 0, 16),
          ),
          cylinder(radius * 1.75, radius * 0.92, 0.07, tones.bracket, 0, height - 0.095, 0, 16),
          box(radius * 2.2, 0.025, radius * 2.2, tones.trim, 0, height - 0.025, 0),
        ),
      // 籃形柱頭：圓的柱礎、光滑的石柱身，金色的籃形柱頭上一塊往外撇的墊石
      impost: (height, radius) =>
        group(
          box(radius * 2.2, 0.03, radius * 2.2, tones.trim),
          cylinder(radius * 0.8, radius * 0.86, height - 0.11, tones.pillar, 0, 0.03, 0, 14),
          cylinder(radius * 1.25, radius * 0.84, 0.05, tones.bracket, 0, height - 0.08, 0, 14),
          put(hipped(radius * 2.8, radius * 2.8, 0.03, 0.6, tones.trim), 0, height - 0.03, 0),
        ),
      // 壺形的柱：下段鼓起的壺腹，細的柱頸，上下各兩道收邊
      jug: (height, radius) => {
        const belly = ball(radius * 1.5, tones.pillar, 0, height * 0.32, 0, 3)
        belly.scale.set(1, 1.5, 1)
        return group(
          box(radius * 2.2, 0.03, radius * 2.2, tones.trim),
          cylinder(radius * 0.7, radius * 0.9, height * 0.2, tones.pillar, 0, 0.03, 0, 12),
          belly,
          cylinder(
            radius * 0.65,
            radius * 0.75,
            height * 0.42,
            tones.pillar,
            0,
            height * 0.5,
            0,
            12,
          ),
          box(radius * 1.8, 0.025, radius * 1.8, tones.trim, 0, height - 0.06, 0),
          box(radius * 2.3, 0.03, radius * 2.3, tones.trim, 0, height - 0.03, 0),
        )
      },
      // 瓶形的柱：下段一個瓶腹，細長的柱身與兩道環，頂上蓮花形的柱頭與托石
      baluster: (height, radius) => {
        const vase = ball(radius * 1.25, tones.pillar, 0, height * 0.14, 0, 3)
        vase.scale.set(1, 1.2, 1)
        return group(
          cylinder(radius * 1.3, radius * 1.4, 0.03, tones.trim, 0, 0, 0, 8),
          vase,
          cylinder(
            radius * 0.55,
            radius * 0.65,
            height * 0.68,
            tones.pillar,
            0,
            height * 0.22,
            0,
            8,
          ),
          [0.42, 0.66].map((ratio) =>
            cylinder(radius * 0.72, radius * 0.72, 0.012, tones.trim, 0, height * ratio, 0, 8),
          ),
          cylinder(radius * 1.35, radius * 0.6, 0.06, tones.trim, 0, height - 0.09, 0, 8),
          box(radius * 2.2, 0.03, radius * 2.2, tones.trim, 0, height - 0.03, 0),
        )
      },
      // 蓮花柱：白色的八角柱身，金色的柱腳與往外張開的蓮花柱頭
      lotus: (height, radius) =>
        group(
          cylinder(radius * 1.15, radius * 1.25, 0.05, tones.bracket, 0, 0, 0, 8),
          cylinder(radius * 0.85, radius * 0.92, height - 0.12, tones.pillar, 0, 0.05, 0, 8),
          cylinder(radius * 1.5, radius * 0.88, 0.05, tones.bracket, 0, height - 0.07, 0, 8),
          anglesAround(8, Math.PI / 8).map((angle) => {
            const petal = put(
              cylinder(0, radius * 0.3, 0.04, tones.bracket, 0, 0, 0, 4),
              Math.cos(angle) * radius * 1.2,
              height - 0.04,
              Math.sin(angle) * radius * 1.2,
            )
            petal.rotation.set(Math.sin(angle) * 0.5, 0, -Math.cos(angle) * 0.5)
            return petal
          }),
        ),
      // 多層托木的方柱：紅色的方柱、石的柱礎，頂上一層層往外伸的彩色托木
      bracket: (height, radius) =>
        group(
          box(radius * 2.2, 0.03, radius * 2.2, tones.base),
          box(radius * 1.5, height - 0.12, radius * 1.5, tones.pillar, 0, 0.03, 0),
          box(radius * 2.0, 0.03, radius * 1.7, tones.bracket, 0, height - 0.09, 0),
          box(radius * 2.8, 0.03, radius * 1.8, tones.band, 0, height - 0.06, 0),
          box(radius * 3.6, 0.03, radius * 1.9, tones.bracket, 0, height - 0.03, 0),
        ),
      // 磚柱：方的磚柱，一高一低交錯的白色石塊，頂上一塊白石
      brickpier: (height, radius) =>
        group(
          box(radius * 1.8, height, radius * 1.8, tones.wall),
          Array.from({ length: Math.max(2, Math.floor(height / 0.08)) }, (_, index) =>
            box(
              radius * (index % 2 ? 1.9 : 2.05),
              0.035,
              radius * (index % 2 ? 1.9 : 2.05),
              tones.trim,
              0,
              0.02 + index * 0.08,
              0,
            ),
          ),
          box(radius * 2.3, 0.03, radius * 2.3, tones.trim, 0, height - 0.03, 0),
        ),
      // 溝紋方柱：深色的柱腳、方的柱身每一面三道直溝，頂上兩階往外的金色柱頭
      reeded: (height, radius) =>
        group(
          box(radius * 2.2, 0.04, radius * 2.2, tones.trim),
          box(radius * 1.7, height - 0.1, radius * 1.7, tones.pillar, 0, 0.04, 0),
          anglesAround(4).flatMap((angle) =>
            [-1, 0, 1].map((index) => {
              const groove = bar(radius * 0.18, height - 0.14, 0.01, tones.alt, 0, 0, 0)
              groove.position.set(
                Math.cos(angle) * radius * 0.86 + Math.sin(angle) * index * radius * 0.5,
                0.06,
                Math.sin(angle) * radius * 0.86 + Math.cos(angle) * index * radius * 0.5,
              )
              groove.rotation.y = -angle + Math.PI / 2
              return groove
            }),
          ),
          box(radius * 2.0, 0.03, radius * 2.0, tones.bracket, 0, height - 0.06, 0),
          box(radius * 2.4, 0.03, radius * 2.4, tones.bracket, 0, height - 0.03, 0),
        ),
      // 立石：往上收的粗糙六角石柱，頂上圓鈍，正面刻一組裝飾色的三螺旋紋
      menhir: (height, radius) => {
        const shaft = cylinder(
          radius * 0.8,
          radius * 1.3,
          height - radius * 0.4,
          tones.pillar,
          0,
          0,
          0,
          6,
        )
        shaft.rotation.y = Math.PI / 6
        const cap = ball(radius * 0.86, tones.pillar, 0, height - radius * 0.5, 0, 1)
        cap.scale.set(1, 0.6, 1)
        return group(
          shaft,
          cap,
          anglesAround(3, Math.PI / 2).map((angle) =>
            put(
              ring(radius * 0.26, radius * 0.05, tones.tile, Math.PI * 1.6),
              Math.cos(angle) * radius * 0.3,
              height * 0.55 + Math.sin(angle) * radius * 0.3,
              radius * 0.92,
            ),
          ),
        )
      },
      // 神獸柱：方柱的正面雕一隻立起的神獸，舉起前腳、昂著頭，柱頭往外伸出兩階托架與垂下的花苞
      yali: (height, radius) =>
        group(
          box(radius * 2.2, 0.03, radius * 2.2, tones.trim),
          box(radius * 1.7, height - 0.09, radius * 1.7, tones.pillar, 0, 0.03, 0),
          box(
            radius * 1.2,
            height * 0.34,
            radius * 0.9,
            tones.bracket,
            0,
            height * 0.22,
            radius * 1.1,
          ),
          ball(radius * 0.55, tones.bracket, 0, height * 0.6, radius * 1.4, 1),
          [-1, 1].map((side) =>
            slat(
              [side * radius * 0.4, height * 0.5, radius * 1.3],
              [side * radius * 0.5, height * 0.66, radius * 1.9],
              radius * 0.24,
              tones.bracket,
            ),
          ),
          box(radius * 2.6, 0.03, radius * 2.2, tones.trim, 0, height - 0.06, 0),
          box(radius * 3.4, 0.03, radius * 2.4, tones.bracket, 0, height - 0.03, 0),
          [-1, 1].map((side) =>
            cylinder(
              radius * 0.18,
              radius * 0.24,
              0.03,
              tones.bracket,
              side * radius * 1.3,
              height - 0.09,
              0,
              8,
            ),
          ),
        ),
      // 羽蛇柱：柱腳是一顆朝前張口的蛇頭，上下顎之間深色的口與白色的獠牙，柱身一道道青綠的羽紋，頂上一塊方的柱頂板
      serpent: (height, radius) =>
        group(
          box(radius * 2, height * 0.05, radius * 2.6, tones.alt, 0, 0, radius * 0.4),
          box(
            radius * 1.6,
            height * 0.04,
            radius * 1.8,
            colors.ink,
            0,
            height * 0.05,
            radius * 0.6,
          ),
          box(radius * 2, height * 0.08, radius * 2.6, tones.alt, 0, height * 0.09, radius * 0.4),
          [-1, 1].map((side) =>
            group(
              bar(
                radius * 0.3,
                height * 0.03,
                radius * 0.3,
                colors.wall,
                side * radius * 0.55,
                height * 0.06,
                radius * 1.45,
              ),
              ball(radius * 0.26, colors.ink, side * radius * 0.6, height * 0.17, radius * 1.1, 1),
            ),
          ),
          cylinder(
            radius * 0.82,
            radius * 0.92,
            height * 0.76,
            tones.pillar,
            0,
            height * 0.17,
            0,
            12,
          ),
          [0.32, 0.48, 0.64, 0.8].map((ratio) =>
            cylinder(radius * 0.96, radius * 0.88, 0.022, tones.band, 0, height * ratio, 0, 12),
          ),
          box(radius * 2.4, 0.03, radius * 2.4, tones.trim, 0, height - 0.03, 0),
        ),
      // 鑄鐵柱：細的黑色鑄鐵柱，柱腳一個方座、柱身中段一圈環，柱頭一圈往外張的葉形托架
      castiron: (height, radius) =>
        group(
          box(radius * 1.6, 0.04, radius * 1.6, tones.pillar),
          cylinder(radius * 0.42, radius * 0.5, height - 0.08, tones.pillar, 0, 0.04, 0, 10),
          cylinder(radius * 0.7, radius * 0.7, 0.012, tones.pillar, 0, height * 0.45, 0, 10),
          anglesAround(6).map((angle) => {
            const leaf = put(
              cylinder(0, radius * 0.28, 0.05, tones.bracket, 0, 0, 0, 4),
              Math.cos(angle) * radius * 0.8,
              height - 0.06,
              Math.sin(angle) * radius * 0.8,
            )
            leaf.rotation.set(Math.sin(angle) * 0.7, 0, -Math.cos(angle) * 0.7)
            return leaf
          }),
          box(radius * 2, 0.02, radius * 2, tones.pillar, 0, height - 0.02, 0),
        ),
      // 骨形柱：白色的細柱，中段與兩端各鼓起一節，像骨頭的關節
      bone: (height, radius) => {
        // 一節鼓起的關節：拉長的球
        const knob = (y: number, size: number): Mesh => {
          const joint = ball(radius * size, tones.pillar, 0, y, 0, 2)
          joint.scale.set(1, 1.8, 1)
          return joint
        }
        return group(
          cylinder(radius * 0.55, radius * 0.7, height, tones.pillar, 0, 0, 0, 10),
          knob(height * 0.48, 1.05),
          knob(height * 0.08, 0.9),
          knob(height - radius * 0.9, 0.85),
        )
      },
      // 細圓柱：細而直的白色圓柱，撐起上面的樓，頂上一片薄的柱帽
      pilotis: (height, radius) =>
        group(
          cylinder(radius * 0.55, radius * 0.55, height - 0.012, tones.pillar, 0, 0, 0, 12),
          cylinder(radius * 0.8, radius * 0.8, 0.012, tones.trim, 0, height - 0.012, 0, 12),
        ),
      // V 形柱：一塊混凝土的柱腳上兩根往外斜的粗方柱，頂上一道橫的柱帽
      vpier: (height, radius) =>
        group(
          box(radius * 1.8, 0.04, radius * 1.6, tones.pillar),
          [-1, 1].map((side) =>
            strut(
              [side * radius * 0.4, 0.02, 0],
              [side * radius * 1.6, height - 0.03, 0],
              radius * 0.9,
              tones.pillar,
            ),
          ),
          box(radius * 4.2, 0.04, radius * 1.6, tones.pillar, 0, height - 0.04, 0),
        ),
      // 樹形柱：白色的柱身往上分叉成枝狀，每一根枝斜斜地撐到柱頂的一片薄板
      branch: (height, radius) =>
        group(
          cylinder(radius * 0.5, radius * 0.6, height * 0.55, tones.pillar, 0, 0, 0, 10),
          anglesAround(4, Math.PI / 4).map((angle) =>
            strut(
              [0, height * 0.54, 0],
              [Math.cos(angle) * radius * 1.8, height - 0.012, Math.sin(angle) * radius * 1.8],
              radius * 0.4,
              tones.pillar,
            ),
          ),
          box(radius * 4.2, 0.012, radius * 4.2, tones.trim, 0, height - 0.012, 0),
        ),
    }

    // 這個風格的柱
    const columnOf = COLUMNS[spec.column]

    // 門：每一種收到寬 width 與高 height，交出一扇門，底在 y = 0，正面貼在 z = 0
    const DOORS: Record<DoorKind, (width: number, height: number) => Group> = {
      // 三角楣門：門框、兩旁的壁柱、門楣與頂上一片三角楣
      pedimented: (width, height) =>
        group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          [-1, 1].map((side) =>
            bar(0.03, height + 0.03, 0.036, tones.trim, side * (width / 2 + 0.025), 0, 0),
          ),
          bar(width + 0.12, 0.03, 0.044, tones.trim, 0, height + 0.03, 0),
          put(gable(width + 0.12, 0.044, height * 0.22, tones.trim), 0, height + 0.06, 0),
        ),
      // 拱門：圓拱的框、門板與拱心石
      arched: (width, height) =>
        group(
          put(face('round', width + 0.05, height + 0.025, 0.024, tones.frame), 0, 0, -0.005),
          face('round', width, height, 0.03, tones.door),
          bar(width * 0.22, 0.04, 0.044, tones.bracket, 0, height - 0.012, 0.004),
        ),
      // 尖拱門：深色的石框、木門板與兩道鐵的鉸鍊
      pointed: (width, height) =>
        group(
          put(face('pointed', width + 0.05, height + 0.03, 0.024, tones.frame), 0, 0, -0.005),
          face('pointed', width, height, 0.03, tones.door),
          [0.25, 0.6].map((ratio) =>
            bar(width * 0.8, 0.012, 0.034, colors.ink, 0, height * ratio, 0),
          ),
        ),
      // 四心扁拱門：石框、直拼的木板與門釘
      tudor: (width, height) =>
        group(
          put(face('tudor', width + 0.05, height + 0.03, 0.024, tones.frame), 0, 0, -0.005),
          face('tudor', width, height, 0.03, tones.door),
          [-1, 0, 1].map((index) =>
            bar(0.006, height * 0.8, 0.034, shade(tones.door, 0.8), index * width * 0.25, 0, 0),
          ),
          [0.3, 0.55].flatMap((ratio) =>
            [-1, 1].map((side) =>
              ball(0.008, colors.metal, side * width * 0.36, height * ratio, 0.018, 1),
            ),
          ),
        ),
      // 馬蹄拱門：外面一圈彩磚的方框、灰泥的拱框與木門
      horseshoe: (width, height) =>
        group(
          bar(width + 0.1, height + 0.07, 0.02, tones.band, 0, 0, -0.008),
          put(face('horseshoe', width + 0.04, height + 0.03, 0.024, tones.frame), 0, 0, -0.003),
          face('horseshoe', width, height, 0.03, tones.door),
        ),
      // 鑲板門：白框、門板、兩旁的側窗與頂上半圓的扇窗
      paneled: (width, height) =>
        group(
          bar(width + 0.1, height + 0.04, 0.024, tones.frame, 0, 0, -0.005),
          bar(width * 0.62, height, 0.03, tones.door),
          [-1, 1].map((side) =>
            bar(
              width * 0.13,
              height * 0.8,
              0.03,
              tones.window,
              side * width * 0.4,
              height * 0.1,
              0,
            ),
          ),
          put(
            face('round', width * 0.7, width * 0.42, 0.024, tones.frame),
            0,
            height - 0.01,
            -0.004,
          ),
          put(face('round', width * 0.56, width * 0.34, 0.03, tones.window), 0, height, 0),
        ),
      // 平門：門框與門板
      plain: (width, height) =>
        group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
        ),
      // 門釘大門：門框、門板、中縫與兩排金色的門釘
      studded: (width, height) =>
        group(
          bar(width + 0.05, height + 0.04, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          bar(0.008, height, 0.034, tones.frame),
          [0.32, 0.62].flatMap((y) =>
            [-1, 1].map((side) =>
              ball(0.009, colors.gold, side * width * 0.25, height * y, 0.018, 1),
            ),
          ),
        ),
      // 石框門：門框、門板與頂上一道出挑的門楣
      framed: (width, height) =>
        group(
          bar(width + 0.06, height + 0.04, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          bar(width + 0.12, 0.03, 0.044, tones.frame, 0, height + 0.04, 0),
        ),
      // 拉門：兩片紙門，中間與上下是木框
      sliding: (width, height) =>
        group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          [-1, 1].map((side) =>
            bar(width / 2 - 0.01, height, 0.03, tones.door, (side * width) / 4, 0, 0),
          ),
          bar(0.012, height, 0.034, tones.frame),
          bar(width, 0.012, 0.034, tones.frame, 0, height * 0.6, 0),
        ),
      // 塔門：疊起的砂岩門框、外撇的門楣，頂上一枚金色的日輪與左右藍色的翼
      pylon: (width, height) =>
        group(
          bar(width + 0.1, height + 0.06, 0.02, tones.frame, 0, 0, -0.008),
          bar(width + 0.05, height + 0.03, 0.024, tones.trim, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          standOf(
            `pyloncap${cacheKeyOf([width])}`,
            trapezoid(width + 0.1, width + 0.18, 0.04),
            0.04,
            tones.frame,
          ).translateY(height + 0.06),
          disc(0.024, 0.014, tones.ornament, 0, height + 0.085, 0.022),
          [-1, 1].map((side) => {
            const wing = bar(
              width * 0.42,
              0.014,
              0.01,
              tones.band,
              side * width * 0.26,
              height + 0.078,
              0.022,
            )
            wing.rotation.z = side * -0.12
            return wing
          }),
        ),
      // 鑲嵌的拱門：磚色的圓拱框，門楣的半圓是金色的鑲嵌，下面兩片木門
      mosaic: (width, height) =>
        group(
          put(face('round', width + 0.06, height + 0.035, 0.024, tones.alt), 0, 0, -0.006),
          face('round', width, height, 0.028, tones.tile),
          bar(width, Math.max(height * 0.4, height - width / 2), 0.032, tones.door),
          bar(0.006, Math.max(height * 0.4, height - width / 2), 0.036, shade(tones.door, 0.8)),
        ),
      // 雕花的門：白色帽形的雕花框、紅色的木門與直拼的板縫，頂上一片小雙坡的雨遮
      carved: (width, height) =>
        group(
          put(face('pointed', width + 0.07, height + 0.08, 0.024, tones.frame), 0, 0, -0.006),
          face('round', width, height, 0.03, tones.door),
          [-1, 1].map((side) =>
            bar(0.006, height * 0.7, 0.034, shade(tones.door, 0.78), (side * width) / 4, 0, 0),
          ),
          put(gable(width + 0.12, 0.1, 0.07, tones.roof), 0, height + 0.085, 0.04),
        ),
      // 大拱門：嵌飾色的方框、白色的底，深的尖拱裡一扇小的尖拱門
      iwan: (width, height) =>
        group(
          bar(width + 0.12, height + 0.12, 0.02, tones.band, 0, 0, -0.008),
          bar(width + 0.08, height + 0.09, 0.024, colors.wall, 0, 0, -0.005),
          face('pointed', width, height, 0.026, shade(tones.wall, 0.8)),
          put(face('pointed', width * 0.56, height * 0.62, 0.03, tones.door), 0, 0, 0.002),
        ),
      // 火焰門楣：金框裡兩片紅門，頂上一片金色火焰形的高楣
      flamed: (width, height) =>
        group(
          bar(width + 0.05, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          [-1, 1].map((side) =>
            bar(width / 2 - 0.006, height, 0.03, tones.door, (side * width) / 4, 0, 0),
          ),
          put(
            standOf(
              `flamedoor${cacheKeyOf([width, height])}`,
              flameOf(width + 0.1, height * 0.75),
              0.024,
              tones.ornament,
            ),
            0,
            height + 0.02,
            0,
          ),
        ),
      // 垂簾的門：黑色往上收的梯形框、紅色的門，上緣一排彩色的門簾與疊起的托木
      valance: (width, height) =>
        group(
          put(
            standOf(
              `trapdoor${cacheKeyOf([width, height])}`,
              trapezoid(width * 1.5, width * 1.15, height + 0.02),
              0.02,
              tones.frame,
            ),
            0,
            0,
            -0.006,
          ),
          bar(width, height, 0.03, tones.door),
          [tones.tile, tones.band, colors.wall].map((hex, index) =>
            bar(width * 1.25, 0.018, 0.034, hex, 0, height + 0.012 + index * 0.018, 0.004),
          ),
          [0, 1].map((index) =>
            bar(
              width * (1.3 + index * 0.15),
              0.016,
              0.03 + index * 0.012,
              tones.bracket,
              0,
              height + 0.068 + index * 0.016,
              0.006,
            ),
          ),
        ),
      // 台階上的門：白框、綠色的門與中間一道橫檔，頂上白框的格子門楣窗，門前兩階石階
      stoop: (width, height) =>
        group(
          bar(width + 0.05, height + 0.1, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height * 0.82, 0.03, tones.door),
          bar(width, 0.01, 0.034, shade(tones.door, 0.8), 0, height * 0.42, 0),
          bar(width, height * 0.14, 0.03, tones.window, 0, height * 0.84, 0),
          [-1, 1].map((side) =>
            bar(0.006, height * 0.14, 0.034, tones.frame, (side * width) / 4, height * 0.84, 0),
          ),
          [0, 1].map((index) =>
            box(
              width + 0.1 - index * 0.04,
              0.025,
              0.05 - index * 0.022,
              tones.base,
              0,
              index * 0.025,
              0.03 - index * 0.011,
            ),
          ),
        ),
      // 旭日門：一層層退縮的門框、深色的門，頂上一片金色的半圓與放射的直線
      sunburst: (width, height) =>
        group(
          bar(width + 0.09, height + 0.05, 0.02, tones.trim, 0, 0, -0.008),
          bar(width + 0.05, height + 0.02, 0.024, tones.band, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          put(face('round', width, width * 0.5, 0.026, tones.band), 0, height + 0.05, 0),
          [-0.9, -0.45, 0, 0.45, 0.9].map((angle) => {
            const ray = put(
              bar(0.008, width * 0.36, 0.03, tones.trim, 0, 0, 0),
              Math.sin(angle) * 0.01,
              height + 0.05 + width * 0.2,
              0.003,
            )
            ray.rotation.z = -angle
            return ray
          }),
        ),
      // 三石門：深色的洞口，兩旁各一塊略斜的立石，頂上橫架一塊大石
      trilithon: (width, height) =>
        group(
          bar(width, height, 0.02, tones.door, 0, 0, -0.004),
          [-1, 1].map((side) => {
            const stone = box(
              width * 0.38,
              height + 0.012,
              0.06,
              tones.pillar,
              side * (width * 0.66),
              0,
              0.012,
            )
            stone.rotation.z = side * 0.04
            return stone
          }),
          box(width * 1.9, height * 0.22, 0.07, tones.lintel, 0, height, 0.014),
        ),
      // 守門神的門：一層層退進去的雕花門框、深色的木門，兩旁各一座台座上立著裝飾色的守門神
      dvara: (width, height) =>
        group(
          [0, 1, 2].map((step) =>
            bar(
              width + 0.1 - step * 0.035,
              height + 0.06 - step * 0.02,
              0.02,
              step % 2 ? tones.trim : tones.frame,
              0,
              0,
              -0.014 + step * 0.004,
            ),
          ),
          bar(width, height, 0.03, tones.door),
          bar(width + 0.12, 0.02, 0.04, tones.trim, 0, height + 0.06, 0.004),
          [-1, 1].map((side) => {
            const x = side * (width / 2 + 0.075)
            return group(
              box(0.05, 0.03, 0.04, tones.trim, x, 0, 0.012),
              cylinder(0.014, 0.018, height * 0.6, tones.tile, x, 0.03, 0.014, 8),
              ball(0.014, tones.tile, x, 0.03 + height * 0.6 + 0.01, 0.014, 1),
              cylinder(0, 0.012, 0.024, tones.ornament, x, 0.03 + height * 0.6 + 0.02, 0.014, 6),
            )
          }),
        ),
      // 蛇口的門：深色的洞口，外框是一張張開的朱紅蛇口，上顎垂下、下顎翹起兩排白色的獠牙，上顎頂上一對眼睛
      maw: (width, height) =>
        group(
          bar(width, height, 0.02, tones.door, 0, 0, -0.004),
          [-1, 1].map((side) =>
            bar(0.03, height, 0.04, tones.frame, side * (width / 2 + 0.015), 0, 0.004),
          ),
          box(width + 0.08, 0.06, 0.06, tones.frame, 0, height, 0.012),
          box(width + 0.06, 0.02, 0.07, tones.frame, 0, 0, 0.016),
          spread(width, Math.max(3, Math.round(width / 0.03)), 0.012).flatMap((x) => [
            cylinder(0, 0.008, 0.03, colors.wall, x, height - 0.03, 0.03, 4).rotateX(Math.PI),
            cylinder(0, 0.007, 0.024, colors.wall, x, 0.02, 0.034, 4),
          ]),
          [-1, 1].map((side) =>
            group(
              ball(0.016, colors.wall, side * width * 0.3, height + 0.06, 0.03, 1),
              ball(0.008, colors.ink, side * width * 0.3, height + 0.064, 0.042, 1),
            ),
          ),
        ),
      // 磚雕的門樓：石框的門、深色的木門，門上一片灰色的磚雕與裝飾色的花飾，頂上一片兩端翹起的黑瓦小簷
      mentou: (width, height) =>
        group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          bar(width + 0.1, height * 0.3, 0.03, tones.band, 0, height + 0.03, 0.002),
          spread(width, 3).map((x) =>
            bar(0.02, 0.02, 0.036, tones.tile, x, height + 0.05 + height * 0.06, 0.003),
          ),
          put(
            hipped(width + 0.2, 0.08, 0.05, 0.2, tones.roof),
            0,
            height + 0.03 + height * 0.3,
            0.02,
          ),
          [-1, 1].map((side) => {
            const tip = put(
              group(bar(0.014, 0.04, 0.014, tones.roof)),
              side * (width / 2 + 0.1),
              height + 0.03 + height * 0.3,
              0.05,
            )
            tip.rotation.z = -side * 0.6
            return tip
          }),
        ),
      // 太極門：木框裡兩片木板門與中縫，門上一面紅藍相疊的太極
      taegeuk: (width, height) => {
        const radius = width * 0.22
        // 半個圓：太極的紅與藍各一片，朝上或朝下
        const halfDisc = (hex: string, up: boolean): Group =>
          put(
            standOf(
              `taegeuk${cacheKeyOf([radius])}`,
              Array.from({ length: 13 }, (_, index): [number, number] => {
                const angle = (Math.PI * index) / 12
                return [Math.cos(angle) * radius, Math.sin(angle) * radius]
              }),
              0.01,
              hex,
            ),
            0,
            height * 0.55,
            0.02,
          ).rotateZ(up ? 0.3 : Math.PI + 0.3)
        return group(
          bar(width + 0.04, height + 0.03, 0.024, tones.frame, 0, 0, -0.005),
          bar(width, height, 0.03, tones.door),
          bar(0.008, height, 0.034, tones.frame),
          bar(width, 0.012, 0.034, tones.frame, 0, height * 0.3, 0),
          halfDisc(blend(colors.coral, colors.brick, 0.4), true),
          halfDisc(colors.blue, false),
        )
      },
      // 雙重的梯形門：梯形的深色門洞，外面一圈退進去的梯形門框，頂上一塊整石的楣與裝飾色的金飾
      doublejamb: (width, height) =>
        group(
          put(
            standOf(
              `jambout${cacheKeyOf([width, height])}`,
              trapezoid(width * 1.7, width * 1.25, height + 0.05),
              0.02,
              tones.trim,
            ),
            0,
            0,
            -0.008,
          ),
          put(
            standOf(
              `jambin${cacheKeyOf([width, height])}`,
              trapezoid(width * 1.3, width * 0.95, height + 0.02),
              0.02,
              shade(tones.wall, 0.9),
            ),
            0,
            0,
            -0.002,
          ),
          standOf(
            `jambdoor${cacheKeyOf([width, height])}`,
            trapezoid(width, width * 0.7, height),
            0.026,
            tones.door,
          ),
          box(width * 1.9, 0.04, 0.05, tones.lintel, 0, height + 0.05, 0.006),
          bar(width * 0.4, 0.02, 0.012, tones.tile, 0, height + 0.06, 0.034),
        ),
      // 植物莖的門：深色的玻璃門，兩旁綠色鑄鐵的植物莖往上彎成門框，莖頂往外垂，各吊一盞花苞形的燈
      guimard: (width, height) => {
        const half = width / 2 + 0.02
        // 一側的莖：由地面直直往上，到門頂往外彎下來
        const stem = (side: number): Point3[] => [
          [side * half, 0, 0.012],
          [side * half, height * 0.7, 0.012],
          [side * (half + 0.006), height + 0.05, 0.012],
          [side * (half + 0.04), height + 0.09, 0.012],
          [side * (half + 0.07), height + 0.07, 0.012],
        ]
        return group(
          bar(width, height, 0.02, tones.window, 0, 0, -0.004),
          bar(0.008, height, 0.03, tones.frame),
          [-1, 1].map((side) =>
            group(
              tube(
                `guimard${cacheKeyOf([width, height, side])}`,
                stem(side),
                0.008,
                tones.frame,
                6,
              ),
              glow(
                ball(0.018, tones.ornament, side * (half + 0.07), height + 0.04, 0.012, 1),
                colors.amber,
              ),
            ),
          ),
          bar(width + 0.04, 0.012, 0.03, tones.frame, 0, height + 0.02, 0.006),
        )
      },
      // 自動拉門：白框裡兩片玻璃門與中縫，門頂一道裝飾色的光帶
      glide: (width, height) =>
        group(
          bar(width + 0.04, height + 0.04, 0.024, tones.frame, 0, 0, -0.005),
          [-1, 1].map((side) =>
            bar(width / 2 - 0.004, height, 0.03, tones.door, (side * width) / 4, 0, 0),
          ),
          glow(bar(width + 0.03, 0.014, 0.034, tones.tile, 0, height + 0.012, 0.002), tones.tile),
        ),
    }

    // 這個風格的門
    const doorOf = DOORS[spec.door]

    // 台基：tall 乘上建築類型給的高是實際的高，高腳撐得比一般的台基高，高台比一般的高一點，make 收到 width、depth 與實際的高 height，交出台基，頂在 y = height
    const BASES: Record<
      BaseKind,
      { tall: number; make: (width: number, depth: number, height: number) => Group }
    > = {
      // 平台：一層台基色的底，上面一層內縮的牆色
      slab: {
        tall: 1,
        make: (width, depth, height) =>
          group(
            box(width, height / 2, depth, tones.base),
            box(width - 0.08, height / 2, depth - 0.08, tones.wall, 0, height / 2, 0),
          ),
      },
      // 台階：一階階往上內縮的台階，深淺交錯
      steps: {
        tall: 1,
        make: (width, depth, height) =>
          group(
            Array.from({ length: STEP_COUNT }, (_, index) =>
              box(
                width - index * 0.07,
                height / STEP_COUNT,
                depth - index * 0.07,
                index % 2 ? tones.wall : tones.base,
                0,
                (index * height) / STEP_COUNT,
                0,
              ),
            ),
          ),
      },
      // 高台：厚的台基、頂上一圈深一階的壓沿，正面一段踏步
      platform: {
        tall: 1.3,
        make: (width, depth, height) =>
          group(
            box(width, height * 0.75, depth, tones.base),
            box(
              width + 0.02,
              height * 0.25,
              depth + 0.02,
              shade(tones.base, 0.92),
              0,
              height * 0.75,
              0,
            ),
            box(width * 0.3, height * 0.5, 0.1, tones.base, 0, 0, depth / 2 + 0.03),
          ),
      },
      // 石砌：底下一圈深色的石，上面一層台基
      granite: {
        tall: 1,
        make: (width, depth, height) =>
          group(
            box(width + 0.02, height * 0.35, depth + 0.02, shade(tones.base, 0.88)),
            box(width, height * 0.65, depth, tones.base, 0, height * 0.35, 0),
          ),
      },
      // 高腳：一排一排的木柱撐起一片薄的木板地
      stilts: {
        tall: 3,
        make: (width, depth, height) =>
          group(
            [-1, -1 / 3, 1 / 3, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                cylinder(
                  0.022,
                  0.026,
                  height - 0.04,
                  tones.post,
                  (dx * (width - 0.08)) / 2,
                  0,
                  (dz * (depth - 0.08)) / 2,
                  8,
                ),
              ),
            ),
            box(width, 0.04, depth, tones.base, 0, height - 0.04, 0),
          ),
      },
      // 梯田：一層層往上內縮的石砌台地，每一層頂上一道草
      andenes: {
        tall: 1.4,
        make: (width, depth, height) =>
          group(
            Array.from({ length: STEP_COUNT }, (_, index) => {
              const [wide, deep] = [width - index * 0.07, depth - index * 0.07]
              const [y, tall] = [(index * height) / STEP_COUNT, height / STEP_COUNT]
              return group(
                box(wide, tall, deep, index % 2 ? shade(tones.base, 0.92) : tones.base, 0, y, 0),
                box(wide + 0.006, 0.012, deep + 0.006, colors.leaf2, 0, y + tall - 0.008, 0),
              )
            }),
          ),
      },
    }

    // 這個風格的台基
    const baseSpec = BASES[spec.base]

    // 這個風格的台基，高是建築類型給的高乘上台基的 tall
    const baseOf = (width: number, depth: number, height: number): Group =>
      baseSpec.make(width, depth, height * baseSpec.tall)

    // 這個風格的台基實際的高
    const liftOf = (height: number): number => height * baseSpec.tall

    // 頂飾：每一種收到大小 radius，交出頂飾，底在 y = 0
    const CROWNS: Record<CrownKind, (radius: number) => Group> = {
      // 圓頂：鼓座外一圈柱、出挑的簷口、銅綠的圓頂，頂上的採光亭與金球
      rotunda: (radius) =>
        group(
          cylinder(radius, radius, radius * 0.55, tones.wall),
          anglesAround(10).map((angle) => {
            return cylinder(
              radius * 0.06,
              radius * 0.06,
              radius * 0.55,
              tones.pillar,
              Math.cos(angle) * radius * 1.08,
              0,
              Math.sin(angle) * radius * 1.08,
              8,
            )
          }),
          cylinder(radius * 1.2, radius * 1.2, radius * 0.1, tones.trim, 0, radius * 0.55, 0),
          hemisphere(radius * 0.95, tones.dome, 0, radius * 0.65, 0),
          cylinder(radius * 0.18, radius * 0.2, radius * 0.3, tones.wall, 0, radius * 1.56, 0, 12),
          hemisphere(radius * 0.2, tones.dome, 0, radius * 1.86, 0),
          ball(radius * 0.08, tones.ornament, 0, radius * 2.1, 0, 2),
        ),
      // 洋蔥頂：鼓座上一顆大的洋蔥頂，細頸上一顆小的，頂上金色的尖
      onion: (radius) => {
        const bulb = ball(radius * 0.8, tones.dome, 0, radius * 0.95, 0, 3)
        const lantern = ball(radius * 0.36, tones.dome, 0, radius * 2.05, 0, 3)
        bulb.scale.set(1, 1.15, 1)
        lantern.scale.set(1, 1.25, 1)
        return group(
          cylinder(radius * 0.7, radius * 0.75, radius * 0.5, tones.wall),
          cylinder(radius * 0.78, radius * 0.78, radius * 0.08, tones.trim, 0, radius * 0.5, 0),
          bulb,
          cylinder(
            radius * 0.14,
            radius * 0.18,
            radius * 0.3,
            tones.ornament,
            0,
            radius * 1.75,
            0,
            10,
          ),
          lantern,
          cylinder(0, radius * 0.1, radius * 0.5, tones.ornament, 0, radius * 2.42, 0, 10),
        )
      },
      // 尖塔：八角的塔身與一圈簷口、四角的小尖塔與細長的八角尖頂，頂上一顆金球
      steeple: (radius) =>
        group(
          cylinder(radius * 0.62, radius * 0.66, radius * 0.7, tones.wall, 0, 0, 0, 8),
          cylinder(radius * 0.72, radius * 0.72, radius * 0.08, tones.trim, 0, radius * 0.7, 0, 8),
          cylinder(0, radius * 0.6, radius * 2.6, tones.roof, 0, radius * 0.78, 0, 8),
          anglesAround(4, Math.PI / 4).map((angle) => {
            return pinnacle(
              radius * 0.09,
              radius * 0.5,
              tones.trim,
              Math.cos(angle) * radius * 0.62,
              radius * 0.78,
              Math.sin(angle) * radius * 0.62,
            )
          }),
          ball(radius * 0.08, tones.ornament, 0, radius * 3.42, 0, 2),
        ),
      // 角樓：八角的塔身與一扇窄窗、一圈城垛與八角的尖頂
      turret: (radius) =>
        group(
          cylinder(radius * 0.6, radius * 0.6, radius, tones.wall, 0, 0, 0, 8),
          bar(radius * 0.14, radius * 0.35, 0.02, tones.window, 0, radius * 0.4, radius * 0.6),
          anglesAround(8).map((angle) => {
            return bar(
              radius * 0.16,
              radius * 0.16,
              radius * 0.16,
              tones.trim,
              Math.cos(angle) * radius * 0.62,
              radius,
              Math.sin(angle) * radius * 0.62,
            )
          }),
          cylinder(0, radius * 0.62, radius * 0.9, tones.roof, 0, radius * 1.05, 0, 8),
          ball(radius * 0.07, tones.ornament, 0, radius * 1.98, 0, 2),
        ),
      // 尖頂與風向標：白色的方座、深色的高尖頂，頂上一支細桿與箭
      vane: (radius) =>
        group(
          box(radius * 0.8, radius * 0.55, radius * 0.8, tones.trim),
          pyramid(radius * 0.88, radius * 1.6, tones.roof, 0, radius * 0.55, 0),
          cylinder(radius * 0.025, radius * 0.025, radius * 0.5, colors.ink, 0, radius * 2.1, 0, 6),
          bar(radius * 0.5, radius * 0.04, radius * 0.04, colors.ink, 0, radius * 2.45, 0),
        ),
      // 小亭：屋頂色的座、白色的八角亭身與四面的小窗、小圓頂，頂上一支風向標
      cupola: (radius) =>
        group(
          box(radius * 0.9, radius * 0.3, radius * 0.9, tones.roof),
          cylinder(radius * 0.42, radius * 0.42, radius * 0.55, tones.trim, 0, radius * 0.3, 0, 8),
          anglesAround(4).map((angle) => {
            const pane = bar(
              radius * 0.16,
              radius * 0.3,
              0.02,
              tones.window,
              Math.sin(angle) * radius * 0.4,
              radius * 0.4,
              Math.cos(angle) * radius * 0.4,
            )
            pane.rotation.y = angle
            return pane
          }),
          cylinder(radius * 0.5, radius * 0.5, radius * 0.06, tones.trim, 0, radius * 0.85, 0, 8),
          hemisphere(radius * 0.42, tones.roof, 0, radius * 0.91, 0),
          cylinder(
            radius * 0.025,
            radius * 0.025,
            radius * 0.45,
            colors.ink,
            0,
            radius * 1.3,
            0,
            6,
          ),
          bar(radius * 0.5, radius * 0.04, radius * 0.04, colors.ink, 0, radius * 1.62, 0),
        ),
      // 圓頂：白色的鼓座與一圈飾邊、藍色的圓頂，頂上白色的十字
      dome: (radius) =>
        group(
          cylinder(radius * 0.95, radius * 0.95, radius * 0.4, tones.wall),
          cylinder(radius * 1.02, radius * 1.02, radius * 0.07, tones.trim, 0, radius * 0.4, 0),
          hemisphere(radius * 0.92, tones.dome, 0, radius * 0.47, 0),
          bar(radius * 0.05, radius * 0.4, radius * 0.05, tones.ornament, 0, radius * 1.36, 0),
          bar(radius * 0.24, radius * 0.05, radius * 0.05, tones.ornament, 0, radius * 1.6, 0),
        ),
      // 叫拜塔：方的塔身、一道彩磚的帶、城垛的陽台，上一段小的方塔、綠瓦的尖頂與一串三顆的金球
      minaret: (radius) =>
        group(
          box(radius * 0.9, radius * 1.6, radius * 0.9, tones.wall),
          bar(radius * 0.92, radius * 0.22, radius * 0.92, tones.tile, 0, radius * 1.1, 0),
          box(radius * 1.1, radius * 0.08, radius * 1.1, tones.trim, 0, radius * 1.6, 0),
          around(radius, radius, radius * 0.3).map(([x, z]) =>
            bar(radius * 0.1, radius * 0.12, radius * 0.1, tones.trim, x, radius * 1.68, z),
          ),
          box(radius * 0.55, radius * 0.5, radius * 0.55, tones.wall, 0, radius * 1.68, 0),
          pyramid(radius * 0.64, radius * 0.5, tones.roof, 0, radius * 2.18, 0),
          cylinder(
            radius * 0.02,
            radius * 0.02,
            radius * 0.4,
            tones.ornament,
            0,
            radius * 2.6,
            0,
            6,
          ),
          [0, 1, 2].map((index) =>
            ball(
              radius * (0.07 - index * 0.015),
              tones.ornament,
              0,
              radius * (2.7 + index * 0.12),
              0,
              1,
            ),
          ),
        ),
      // 相輪：方座上一圈一圈的金環與一根細桿，頂上一顆寶珠
      rings: (radius) =>
        group(
          cylinder(radius * 0.45, radius * 0.55, radius * 0.3, tones.roof),
          [0, 1, 2, 3].map((index) =>
            cylinder(
              radius * (0.38 - index * 0.06),
              radius * (0.38 - index * 0.06),
              radius * 0.09,
              colors.gold,
              0,
              radius * (0.42 + index * 0.22),
              0,
            ),
          ),
          cylinder(radius * 0.05, radius * 0.05, radius * 1.4, colors.gold, 0, radius * 0.3, 0, 8),
          ball(radius * 0.14, colors.gold, 0, radius * 1.75, 0, 2),
        ),
      // 脊上的小亭：牆色的亭身與一片燕尾脊的屋頂
      ridge: (radius) =>
        group(
          box(radius * 1.4, radius * 0.7, radius * 1.2, tones.wall),
          put(ROOFS.swallow(radius * 2, radius * 1.7, radius * 0.75), 0, radius * 0.7, 0),
        ),
      // 寶珠：方座上一顆寶珠
      finial: (radius) =>
        group(
          box(radius * 0.7, radius * 0.25, radius * 0.7, tones.ridge),
          cylinder(radius * 0.2, radius * 0.28, radius * 0.4, tones.ridge, 0, radius * 0.25, 0, 10),
          ball(radius * 0.26, tones.ornament, 0, radius * 0.85, 0, 2),
        ),
      // 層疊的尖頂：小的台座上一層層愈往上愈小的四坡頂，頂上一根金色的尖
      tiers: (radius) =>
        group(
          box(radius * 0.8, radius * 0.3, radius * 0.8, tones.wall),
          [0, 1, 2].map((index) =>
            pyramid(
              radius * (1.3 - index * 0.34),
              radius * 0.45,
              tones.roof,
              0,
              radius * (0.3 + index * 0.36),
              0,
            ),
          ),
          cylinder(0, radius * 0.06, radius * 0.6, tones.ornament, 0, radius * 1.3, 0, 8),
        ),
      // 方尖碑：方的底座、往上收的四方碑身，頂上一個金色的尖
      obelisk: (radius) => {
        const shaft = cylinder(
          radius * 0.2,
          radius * 0.34,
          radius * 2.6,
          tones.wall,
          0,
          radius * 0.3,
          0,
          4,
        )
        shaft.rotation.y = Math.PI / 4
        return group(
          box(radius * 0.9, radius * 0.3, radius * 0.9, tones.trim),
          shaft,
          pyramid(radius * 0.29, radius * 0.4, tones.dome, 0, radius * 2.9, 0),
        )
      },
      // 開窗鼓座的大圓頂：鼓座繞一圈小窗與一道簷，鉛灰的圓頂與肋，頂上一顆金球
      ribdome: (radius) =>
        group(
          cylinder(radius * 0.9, radius * 0.95, radius * 0.55, tones.wall, 0, 0, 0, 20),
          anglesAround(10).map((angle) => {
            const light = put(
              face('round', radius * 0.18, radius * 0.32, 0.02, tones.window),
              Math.sin(angle) * radius * 0.9,
              radius * 0.1,
              Math.cos(angle) * radius * 0.9,
            )
            light.rotation.y = angle
            return light
          }),
          cylinder(radius * 1.0, radius * 1.0, radius * 0.08, tones.trim, 0, radius * 0.55, 0, 20),
          hemisphere(radius * 0.92, tones.dome, 0, radius * 0.63, 0),
          [0, 45, 90, 135].map((deg) => {
            const rib = put(
              ring(radius * 0.925, radius * 0.025, tones.trim, Math.PI),
              0,
              radius * 0.63,
              0,
            )
            rib.rotation.y = MathUtils.degToRad(deg)
            return rib
          }),
          cylinder(
            radius * 0.06,
            radius * 0.08,
            radius * 0.25,
            tones.ornament,
            0,
            radius * 1.52,
            0,
            8,
          ),
          ball(radius * 0.12, tones.ornament, 0, radius * 1.82, 0, 2),
        ),
      // 一大四小的洋蔥頂：正中的高鼓座與金色的大洋蔥，每一個角較矮的鼓座上一顆彩色的小洋蔥，每一顆頂上一個十字
      kremlin: (radius) =>
        group(
          onionOf(radius * 0.62, radius * 0.9, tones.ornament),
          [tones.tile, tones.roof, tones.roof, tones.tile].map((hex, index) => {
            const angle = Math.PI / 4 + (index * Math.PI) / 2
            return onionOf(
              radius * 0.34,
              radius * 0.45,
              hex,
              Math.cos(angle) * radius * 0.75,
              0,
              Math.sin(angle) * radius * 0.75,
            )
          }),
        ),
      // 球根圓頂：蓮花瓣的座、鼓起的白色球根圓頂、收頸的一圈與蓮花頂，最上面一根金色的頂尖
      bulb: (radius) => {
        const dome = turned('bulb', radius * 0.82, radius * 1.45, tones.dome, 0, radius * 0.4, 0)
        return group(
          cylinder(radius * 0.72, radius * 0.78, radius * 0.4, tones.wall, 0, 0, 0, 16),
          anglesAround(12).map((angle) => {
            const petal = put(
              cylinder(0, radius * 0.12, radius * 0.18, tones.trim, 0, 0, 0, 4),
              Math.cos(angle) * radius * 0.74,
              radius * 0.4,
              Math.sin(angle) * radius * 0.74,
            )
            return petal
          }),
          dome,
          cylinder(radius * 0.18, radius * 0.3, radius * 0.12, tones.trim, 0, radius * 1.82, 0, 12),
          cylinder(0, radius * 0.06, radius * 0.7, tones.ornament, 0, radius * 1.94, 0, 8),
          ball(radius * 0.07, tones.ornament, 0, radius * 2.3, 0, 1),
        )
      },
      // 鐘形塔：疊起的方台座、金色的鐘形塔身，上面一圈一圈往上收的環與細長的尖
      chedi: (radius) => {
        const bell = ball(radius * 0.62, tones.dome, 0, radius * 0.72, 0, 3)
        bell.scale.set(1, 1.1, 1)
        return group(
          box(radius * 1.5, radius * 0.18, radius * 1.5, tones.wall),
          box(radius * 1.15, radius * 0.16, radius * 1.15, tones.trim, 0, radius * 0.18, 0),
          bell,
          [0, 1, 2, 3, 4].map((index) =>
            cylinder(
              radius * (0.3 - index * 0.045),
              radius * (0.32 - index * 0.045),
              radius * 0.1,
              tones.dome,
              0,
              radius * (1.3 + index * 0.12),
              0,
              12,
            ),
          ),
          cylinder(0, radius * 0.08, radius * 1.3, tones.dome, 0, radius * 1.9, 0, 8),
          ball(radius * 0.06, tones.ornament, 0, radius * 3.2, 0, 1),
        )
      },
      // 勝利幢與經幡：白色的方座、金色的勝利幢與傘頂，兩旁繫著五色布條的旗桿
      banner: (radius) => {
        const colours = [colors.blue, colors.wall, colors.coral, colors.verdigris, colors.amber]
        return group(
          box(radius * 0.9, radius * 0.3, radius * 0.9, colors.wall),
          cylinder(radius * 0.08, radius * 0.08, radius * 1.8, tones.dome, 0, radius * 0.3, 0, 8),
          cylinder(
            radius * 0.34,
            radius * 0.38,
            radius * 0.75,
            tones.dome,
            0,
            radius * 0.75,
            0,
            12,
          ),
          cylinder(
            radius * 0.42,
            radius * 0.42,
            radius * 0.08,
            tones.band,
            0,
            radius * 0.75,
            0,
            12,
          ),
          cylinder(radius * 0.46, radius * 0.1, radius * 0.18, tones.dome, 0, radius * 1.5, 0, 12),
          ball(radius * 0.1, tones.dome, 0, radius * 2.15, 0, 2),
          [-1, 1].map((side) =>
            group(
              cylinder(
                radius * 0.03,
                radius * 0.03,
                radius * 2.2,
                tones.post,
                side * radius * 0.9,
                0,
                0,
                6,
              ),
              colours.map((hex, index) =>
                bar(
                  radius * 0.06,
                  radius * 0.38,
                  radius * 0.18,
                  hex,
                  side * radius * 0.9,
                  radius * (1.7 - index * 0.32),
                  radius * 0.1,
                ),
              ),
            ),
          ),
        )
      },
      // 風車：往上收的八角磚塔身、一圈平台，深色的頂罩與四片格子的風帆
      windmill: (radius) => {
        const sails = put(
          group(
            anglesAround(4, Math.PI / 4).map((angle) => {
              const arm = group(
                bar(radius * 0.05, radius * 1.6, radius * 0.05, tones.frame, 0, 0, 0),
                bar(
                  radius * 0.36,
                  radius * 1.15,
                  radius * 0.02,
                  tones.trim,
                  radius * 0.2,
                  radius * 0.42,
                  0,
                ),
                [0.6, 0.95, 1.3].map((y) =>
                  bar(
                    radius * 0.4,
                    radius * 0.03,
                    radius * 0.03,
                    tones.frame,
                    radius * 0.2,
                    radius * y,
                    0.004,
                  ),
                ),
              )
              arm.rotation.z = angle
              return arm
            }),
            ball(radius * 0.09, tones.frame, 0, 0, 0, 1),
          ),
          0,
          radius * 1.55,
          radius * 0.5,
        )
        return group(
          cylinder(radius * 0.36, radius * 0.56, radius * 1.4, tones.alt, 0, 0, 0, 8),
          cylinder(radius * 0.7, radius * 0.7, radius * 0.05, tones.trim, 0, radius * 0.5, 0, 8),
          hemisphere(radius * 0.42, tones.roof, 0, radius * 1.38, 0),
          sails,
        )
      },
      // 旭日拱的尖塔：一段段往上收的方塔，每一段四面一片金色的半圓拱，最上面一根細長的金屬尖
      spire: (radius) =>
        group(
          [0, 1, 2].map((index) => {
            const w = radius * (1.2 - index * 0.3),
              y = index * radius * 0.5
            return group(
              box(w, radius * 0.5, w, tones.wall, 0, y, 0),
              anglesAround(4).map((angle) => {
                const arch = put(
                  face('round', w * 0.8, radius * 0.4, 0.02, tones.band),
                  Math.sin(angle) * (w / 2 + 0.002),
                  y + radius * 0.08,
                  Math.cos(angle) * (w / 2 + 0.002),
                )
                arch.rotation.y = angle
                return arch
              }),
            )
          }),
          cylinder(0, radius * 0.16, radius * 1.8, tones.dome, 0, radius * 1.5, 0, 8),
        ),
      // 支石墓：三塊略斜的立石，頂上斜放一塊大石板
      dolmen: (radius) => {
        const slab = box(radius * 1.7, radius * 0.2, radius * 1.3, tones.lintel, 0, radius * 0.8, 0)
        slab.rotation.set(-0.08, 0.3, 0.14)
        return group(
          (
            [
              [-0.5, 0.32, 0.95, 0.6],
              [0.5, 0.32, 0.82, -0.5],
              [0, -0.45, 0.9, 0],
            ] as const
          ).map(([x, z, tall, turn]) => {
            const stone = box(
              radius * 0.46,
              radius * tall,
              radius * 0.3,
              tones.pillar,
              x * radius,
              0,
              z * radius,
            )
            stone.rotation.y = turn
            return stone
          }),
          slab,
        )
      },
      // 金罐：方座上一個圓胖的金罐、細頸與一圈口緣，頂上一根尖
      kalasha: (radius) => {
        const pot = ball(radius * 0.5, tones.ornament, 0, radius * 0.6, 0, 2)
        pot.scale.set(1, 0.85, 1)
        return group(
          box(radius * 0.9, radius * 0.16, radius * 0.9, tones.trim),
          cylinder(
            radius * 0.3,
            radius * 0.36,
            radius * 0.16,
            tones.ornament,
            0,
            radius * 0.16,
            0,
            12,
          ),
          pot,
          cylinder(
            radius * 0.18,
            radius * 0.24,
            radius * 0.22,
            tones.ornament,
            0,
            radius * 0.98,
            0,
            12,
          ),
          cylinder(
            radius * 0.3,
            radius * 0.3,
            radius * 0.06,
            tones.ornament,
            0,
            radius * 1.2,
            0,
            12,
          ),
          cylinder(0, radius * 0.1, radius * 0.6, tones.ornament, 0, radius * 1.26, 0, 8),
        )
      },
      // 頂著蛋的泥柱：圓鈍往上收的錐形泥柱，頂上一顆白色的鴕鳥蛋
      egg: (radius) => {
        const egg = ball(radius * 0.26, tones.ornament, 0, radius * 2.1, 0, 2)
        egg.scale.set(1, 1.35, 1)
        return group(
          cylinder(radius * 0.12, radius * 0.4, radius * 1.9, tones.trim, 0, 0, 0, 10),
          cylinder(radius * 0.5, radius * 0.56, radius * 0.2, tones.trim, 0, 0, 0, 10),
          egg,
        )
      },
      // 火盆：方座上一個往上張開的圓石盆，盆裡亮著火
      brazier: (radius) =>
        group(
          box(radius * 1.1, radius * 0.5, radius * 1.1, tones.trim),
          cylinder(radius * 0.7, radius * 0.45, radius * 0.4, tones.pillar, 0, radius * 0.5, 0, 12),
          glow(
            cylinder(0, radius * 0.5, radius * 0.7, colors.amber, 0, radius * 0.75, 0, 7),
            colors.amber,
          ),
          glow(
            cylinder(
              0,
              radius * 0.28,
              radius * 0.5,
              colors.coral,
              radius * 0.12,
              radius * 0.78,
              0.05 * radius,
              6,
            ),
            colors.coral,
          ),
        ),
      // 小石塔：方座上一層層薄的石簷疊起，石簷之間方的塔身，往上愈小，頂上一顆寶珠
      stonepagoda: (radius) => {
        let y = radius * 0.3
        // 每一層：一段塔身與一片薄的石簷，往上愈小
        const storeys = Array.from({ length: 4 }, (_, index) => {
          const scale = 1 - index * 0.16
          const at = y
          y += radius * 0.42 * scale
          return group(
            box(
              radius * 0.5 * scale,
              radius * 0.3 * scale,
              radius * 0.5 * scale,
              tones.ornament,
              0,
              at,
              0,
            ),
            box(
              radius * 1.05 * scale,
              radius * 0.09,
              radius * 1.05 * scale,
              shade(tones.ornament, 0.9),
              0,
              at + radius * 0.3 * scale,
              0,
            ),
          )
        })
        return group(
          box(radius * 1.1, radius * 0.15, radius * 1.1, tones.base),
          box(radius * 0.8, radius * 0.15, radius * 0.8, tones.ornament, 0, radius * 0.15, 0),
          storeys,
          ball(radius * 0.12, tones.ornament, 0, y + radius * 0.1, 0, 1),
        )
      },
      // 拴日石：一塊歪斜的整石，頂上刻出一根直立的短方柱
      intihuatana: (radius) => {
        const rock = box(radius * 1.2, radius * 0.5, radius * 0.9, tones.pillar, 0, 0, 0)
        rock.rotation.y = 0.4
        const step = box(
          radius * 0.6,
          radius * 0.2,
          radius * 0.5,
          tones.pillar,
          -radius * 0.2,
          radius * 0.5,
          0.06 * radius,
        )
        step.rotation.y = 0.4
        const post = box(
          radius * 0.26,
          radius * 0.6,
          radius * 0.22,
          tones.pillar,
          radius * 0.18,
          radius * 0.5,
          -0.04 * radius,
        )
        post.rotation.set(0, 0.4, -0.08)
        return group(rock, step, post)
      },
      // 鐘塔：方的小塔身與一圈飾帶，四面各一面白色的鐘與黑色的指針，頂上陡的四角尖頂與一根尖
      clock: (radius) =>
        group(
          box(radius * 0.9, radius * 0.8, radius * 0.9, tones.alt),
          box(radius * 1, radius * 0.12, radius * 1, tones.trim, 0, radius * 0.8, 0),
          anglesAround(4).map((angle) => {
            const face = group(
              disc(radius * 0.28, radius * 0.06, colors.wall, 0, 0, 0),
              bar(radius * 0.04, radius * 0.2, radius * 0.08, colors.ink, 0, 0, radius * 0.02),
              bar(
                radius * 0.14,
                radius * 0.04,
                radius * 0.08,
                colors.ink,
                radius * 0.07,
                0,
                radius * 0.02,
              ),
            )
            face.position.set(
              Math.sin(angle) * radius * 0.46,
              radius * 0.42,
              Math.cos(angle) * radius * 0.46,
            )
            face.rotation.y = angle
            return face
          }),
          pyramid(radius * 1.05, radius * 1.4, tones.roof, 0, radius * 0.92, 0),
          cylinder(0.004, 0.004, radius * 0.4, tones.ornament, 0, radius * 2.3, 0, 6),
        ),
      // 碎瓷的尖頂：圓的座上一段段相間的彩色碎瓷尖頂，頂上一個金色的立體十字
      mosaicspire: (radius) => {
        const colours = [tones.tile, tones.alt, tones.band, tones.roof]
        return group(
          cylinder(radius * 0.4, radius * 0.46, radius * 0.24, tones.trim, 0, 0, 0, 12),
          Array.from({ length: 5 }, (_, index) => {
            const [bottom, top] = [
              radius * 0.4 * (1 - index / 5),
              radius * 0.4 * (1 - (index + 1) / 5),
            ]
            return cylinder(
              top,
              bottom,
              radius * 0.4,
              colours[index % colours.length] ?? tones.tile,
              0,
              radius * (0.24 + index * 0.4),
              0,
              10,
            )
          }),
          bar(radius * 0.08, radius * 0.5, radius * 0.08, tones.ornament, 0, radius * 2.2, 0),
          bar(radius * 0.36, radius * 0.08, radius * 0.08, tones.ornament, 0, radius * 2.42, 0),
          bar(radius * 0.08, radius * 0.08, radius * 0.36, tones.ornament, 0, radius * 2.42, 0),
        )
      },
      // 方塊亭：屋頂上一個白色的小方塊，正面一道黑框的帶窗，頂上一片薄的平板
      cube: (radius) =>
        group(
          box(radius * 1, radius * 0.8, radius * 1, tones.wall),
          bar(radius * 0.7, radius * 0.2, 0.012, tones.window, 0, radius * 0.42, radius * 0.5),
          bar(radius * 0.74, radius * 0.24, 0.008, tones.frame, 0, radius * 0.4, radius * 0.495),
          box(radius * 1.15, radius * 0.06, radius * 1.15, tones.trim, 0, radius * 0.8, 0),
        ),
      // 通風塔：屋頂上一座粗的混凝土方塔，頂上往前斜切，斜面上一片深色的百葉
      ventilator: (radius) => {
        const [half, low, high] = [radius * 0.45, radius * 0.9, radius * 1.4]
        const cut = put(
          profile(
            `vent${cacheKeyOf([radius])}`,
            [
              [-half, 0],
              [half, 0],
              [half, low],
              [-half, high],
            ],
            radius * 0.9,
            radius * 0.4,
            tones.wall,
          ),
          0,
          0,
          0,
        )
        cut.rotation.y = -Math.PI / 2
        // 斜面上的百葉：由斜面的中點往下坡退半片，貼著斜面往上鋪
        const [slope, length] = [
          Math.atan((high - low) / (half * 2)),
          Math.hypot(high - low, half * 2),
        ]
        const louver = bar(radius * 0.6, length * 0.7, 0.01, colors.ink, 0, 0, 0)
        louver.position.set(
          0,
          (low + high) / 2 - length * 0.35 * Math.sin(slope) + 0.006,
          length * 0.35 * Math.cos(slope),
        )
        louver.rotation.x = slope - Math.PI / 2
        return group(cut, louver)
      },
      // 螺旋的風力機：細的立軸，兩片白色的葉片繞著立軸扭轉往上，上下各一圈小盤
      turbine: (radius) => {
        const tall = radius * 2
        // 一片葉片：繞著立軸轉半圈往上的細管
        const blade = (turn: number): Mesh =>
          tube(
            `turbine${cacheKeyOf([radius, turn])}`,
            Array.from({ length: 9 }, (_, index): Point3 => {
              const angle = turn + (Math.PI * index) / 8
              return [
                Math.cos(angle) * radius * 0.3,
                radius * 0.3 + (tall * index) / 8,
                Math.sin(angle) * radius * 0.3,
              ]
            }),
            radius * 0.05,
            tones.trim,
            6,
          )
        return group(
          cylinder(radius * 0.05, radius * 0.06, tall + radius * 0.5, tones.ridge, 0, 0, 0, 6),
          [0, Math.PI].map(blade),
          [radius * 0.3, radius * 0.3 + tall].map((y) =>
            cylinder(radius * 0.32, radius * 0.32, radius * 0.04, tones.ridge, 0, y, 0, 12),
          ),
        )
      },
    }

    // 門廊前緣的兩根柱
    const frontPosts = (width: number, depth: number, height: number): Group[] =>
      [-1, 1].map((side) => put(columnOf(height, 0.02), side * width * 0.38, 0, depth * 0.38))

    // 門廊：每一種收到寬 width、深 depth 與高 height，交出門廊，柱站在前緣
    const PORCHES: Record<PorchKind, (width: number, depth: number, height: number) => Group> = {
      // 柱廊：前緣兩根柱，頂上一片這個風格的屋頂
      portico: (width, depth, height) =>
        group(
          frontPosts(width, depth, height),
          put(roofOf(width + 0.06, depth + 0.06, height * 0.45), 0, height, 0),
        ),
      // 花架：前緣兩根柱與一道橫樑，頂上幾根木樑往前伸出
      pergola: (width, depth, height) =>
        group(
          frontPosts(width, depth, height),
          bar(width, 0.025, 0.03, tones.beam, 0, height, depth * 0.38),
          spread(width, 5, 0.03).map((x) =>
            bar(0.02, 0.02, depth + 0.08, tones.beam, x, height + 0.025, 0.02),
          ),
        ),
      // 前廊：前緣一排四根柱、兩邊的矮欄杆與平的屋頂和封簷板
      veranda: (width, depth, height) =>
        group(
          spread(width * 0.9, 4).map((x) => put(columnOf(height, 0.018), x, 0, depth * 0.4)),
          [-1, 1].map((side) =>
            bar(
              width * 0.3,
              0.02,
              0.012,
              tones.trim,
              side * width * 0.3,
              height * 0.3,
              depth * 0.4,
            ),
          ),
          box(width + 0.04, 0.035, depth + 0.04, tones.roof, 0, height, 0),
          bar(width + 0.05, 0.02, depth + 0.05, tones.trim, 0, height - 0.012, 0),
        ),
      // 雨遮：沒有柱，貼著牆往外伸的一片平板與金色的邊，兩側各一片直的翼板
      canopy: (width, depth, height) =>
        group(
          box(width + 0.06, 0.035, depth + 0.04, tones.trim, 0, height, 0),
          bar(width + 0.07, 0.014, depth + 0.05, tones.band, 0, height + 0.035, 0),
          [-1, 1].map((side) =>
            box(
              0.02,
              height * 0.4,
              depth,
              tones.band,
              (side * (width + 0.04)) / 2,
              height * 0.62,
              0,
            ),
          ),
        ),
      // 塔門：門的兩旁各一座往上收的砂岩塔，塔頂外撇的凹弧簷口與藍色的線腳，兩塔之間一道橫的門楣與金色的日輪
      pylon: (width, depth, height) =>
        group(
          [-1, 1].map((side) =>
            group(
              frustum(
                width * 0.32,
                depth,
                height * 1.15,
                0.2,
                tones.wall,
                side * width * 0.36,
                0,
                0,
              ),
              bar(
                width * 0.28,
                0.02,
                depth * 0.86,
                tones.band,
                side * width * 0.36,
                height * 1.15,
                0,
              ),
              box(
                width * 0.32,
                0.03,
                depth + 0.02,
                tones.trim,
                side * width * 0.36,
                height * 1.15 + 0.02,
                0,
              ),
            ),
          ),
          bar(width * 0.48, 0.04, depth * 0.5, tones.trim, 0, height * 0.8, 0),
          disc(0.02, 0.012, tones.ornament, 0, height * 0.8 + 0.02, depth * 0.25 + 0.006),
        ),
      // 唐破風的玄關：前緣兩根柱，頂上一片中間拱起、兩端下彎的唐破風
      karahafu: (width, depth, height) =>
        group(
          frontPosts(width, depth, height),
          put(karaOf(width + 0.06, height * 0.42, depth + 0.06), 0, height, depth / 2 + 0.03),
        ),
      // 玻璃雨棚：沒有柱，牆上伸出一對彎的鑄鐵托架，托著一片扇形的玻璃，玻璃的外緣一道鐵框
      marquise: (width, depth, height) => {
        // 扇形的輪廓：俯看是貼著牆的半個橢圓，往前伸到前緣
        const fan = Array.from({ length: 13 }, (_, index): [number, number] => {
          const angle = (Math.PI * index) / 12
          return [(Math.cos(angle) * (width + 0.06)) / 2, depth / 2 - Math.sin(angle) * depth]
        })
        return group(
          put(
            extrude(`marquise${cacheKeyOf([width, depth])}`, fan, 0.014, colors.glass),
            0,
            height,
            0,
          ),
          tube(
            `marquiseedge${cacheKeyOf([width, depth, height])}`,
            fan.map(([x, y]): Point3 => [x, height + 0.016, -y]),
            0.006,
            tones.frame,
            6,
          ),
          [-1, 1].map((side) =>
            tube(
              `marquisearm${cacheKeyOf([width, depth, height, side])}`,
              [
                [side * width * 0.3, height - 0.1, -depth / 2],
                [side * width * 0.3, height - 0.03, -depth * 0.1],
                [side * width * 0.32, height, depth * 0.25],
              ],
              0.007,
              tones.frame,
              6,
            ),
          ),
        )
      },
      // 混凝土懸挑：一片厚的混凝土板往前伸，底下前緣兩根粗的方柱
      slabhood: (width, depth, height) =>
        group(
          box(width + 0.08, 0.06, depth + 0.06, tones.trim, 0, height, 0),
          [-1, 1].map((side) =>
            box(0.05, height, 0.05, tones.pillar, side * width * 0.36, 0, depth * 0.36),
          ),
        ),
      // 薄殼雨棚：沒有柱，一片白色的薄殼由牆往前伸出，前緣往上揚、兩端往下彎
      shell: (width, depth, height) => {
        const [wide, deep] = [width + 0.1, depth + 0.04]
        // 殼面在一點的高：兩端往下彎，往前緣升高
        const rise = (x: number, z: number): number =>
          0.05 * (1 - ((2 * x) / wide) ** 2) + 0.05 * (z / deep + 0.5)
        return put(
          group(
            sheet(`shell${cacheKeyOf([wide, deep])}`, wide, deep, 0.012, rise, tones.trim, [12, 6]),
          ),
          0,
          height - 0.04,
          0,
        )
      },
    }

    // 煙囪：每一種收到站的位置 x、y、z 與高 height，交出煙囪
    const CHIMNEYS: Record<
      ChimneyKind,
      (x: number, y: number, z: number, height: number) => Group
    > = {
      // 一根方的煙囪，頂上一圈收邊
      plain: (x, y, z, height) =>
        group(
          box(0.1, height, 0.1, tones.chimney, x, y, z),
          box(0.13, 0.03, 0.13, shade(tones.chimney, 0.85), x, y + height, z),
        ),
      // 成束的高煙囪：一個座上兩根圓的煙管，頂上各一圈收邊
      stack: (x, y, z, height) =>
        group(
          box(0.16, height * 0.7, 0.1, tones.chimney, x, y, z),
          [-1, 1].map((side) =>
            group(
              cylinder(
                0.028,
                0.032,
                height * 0.6,
                tones.chimney,
                x + side * 0.04,
                y + height * 0.7,
                z,
                10,
              ),
              cylinder(
                0.04,
                0.04,
                0.03,
                shade(tones.chimney, 0.85),
                x + side * 0.04,
                y + height * 1.3,
                z,
                10,
              ),
            ),
          ),
        ),
      // 溫突的煙囪：磚砌的方柱，頂上一片小的瓦頂
      ondol: (x, y, z, height) =>
        group(
          box(0.08, height, 0.08, tones.chimney, x, y, z),
          bar(0.09, 0.012, 0.09, shade(tones.chimney, 0.85), x, y + height * 0.5, z),
          put(hipped(0.14, 0.14, 0.05, 0.1, tones.roof), x, y + height + 0.02, z),
          cylinder(0.02, 0.02, 0.02, tones.chimney, x, y + height, z, 8),
        ),
      // 扭轉的碎瓷煙囪：一段段疊起、每一段多轉一點的方柱，顏色相間，頂上一頂圓帽
      twist: (x, y, z, height) =>
        group(
          Array.from({ length: 6 }, (_, index) => {
            const piece = box(
              0.09,
              height / 6 + 0.004,
              0.09,
              [tones.tile, tones.band, tones.chimney][index % 3] ?? tones.chimney,
              x,
              y + (height * index) / 6,
              z,
            )
            piece.rotation.y = index * 0.22
            return piece
          }),
          cylinder(0.03, 0.065, 0.05, tones.trim, x, y + height, z, 10),
        ),
    }

    // 依風格的柱建一排，每一根擺到它的 x
    const columnsAt = (
      xs: readonly number[],
      z: number,
      y: number,
      height: number,
      radius: number,
    ): Group[] => xs.map((x) => put(columnOf(height, radius), x, y, z))

    // 依風格的門建一扇，擺到 (x, y, z)
    const doorAt = (
      width: number,
      height: number,
      z: number,
      y: number = 0,
      x: number = 0,
    ): Group => put(doorOf(width, height), x, y, z)

    // 正面的一排窗，一列一列由下往上排
    const windowsAt = (
      columns: number,
      rows: number,
      width: number,
      height: number,
      z: number,
      bottom: number,
      gapX: number,
      gapY: number,
      x: number = 0,
    ): Group[] =>
      paneSpots(columns, rows, gapX, gapY).map(([across, up]) =>
        put(windowOf(width, height), x + across, bottom + up, z),
      )

    // 側面的一排窗，貼在 x 的那一面上，x 是正的時朝 +x、負的時朝 -x
    const sideWindowsAt = (
      columns: number,
      rows: number,
      width: number,
      height: number,
      x: number,
      bottom: number,
      gapZ: number,
      gapY: number,
      z: number = 0,
    ): Group[] =>
      paneSpots(columns, rows, gapZ, gapY).map(([across, up]) => {
        const pane = put(windowOf(width, height), x, bottom + up, z + across)
        pane.rotation.y = (Math.sign(x) * Math.PI) / 2
        return pane
      })

    // 牆面的飾，貼在一塊牆的四面
    const wallOf = (
      width: number,
      height: number,
      depth: number,
      x: number = 0,
      y: number = 0,
      z: number = 0,
    ): Group[] =>
      (
        [
          [0, width, 0, depth / 2],
          [Math.PI, width, 0, -depth / 2],
          [Math.PI / 2, depth, width / 2, 0],
          [-Math.PI / 2, depth, -width / 2, 0],
        ] as const
      ).map(([turn, span, dx, dz]) => {
        const side = put(WALLS[spec.wall](span, height), x + dx, y, z + dz)
        side.rotation.y = turn
        return side
      })

    // 一塊樓：方塊、四面這個風格的牆飾，正面與兩側各一排這個風格的窗，窗一列一列平均分在 floor 以上的高裡。高樓與大樓的每一段用它
    const massOf = (
      width: number,
      height: number,
      depth: number,
      {
        x = 0,
        y = 0,
        z = 0,
        hex = tones.wall,
        rows = 1,
        columns = 2,
        sides = columns,
        pane = [0.09, 0.13],
        floor = 0,
      }: MassOptions = {},
    ): Group => {
      const [across, tall] = pane
      // 每一列佔的高與第一列窗的底
      const band = (height - floor) / Math.max(1, rows)
      const bottom = y + floor + (band - tall) / 2
      return group(
        box(width, height, depth, hex, x, y, z),
        wallOf(width, height, depth, x, y, z),
        rows && columns
          ? windowsAt(columns, rows, across, tall, z + depth / 2, bottom, width / columns, band, x)
          : undefined,
        rows && sides
          ? [-1, 1].map((side) =>
              sideWindowsAt(
                sides,
                rows,
                across,
                tall,
                x + (side * width) / 2,
                bottom,
                depth / sides,
                band,
                z,
              ),
            )
          : undefined,
      )
    }

    // 牆上一圈開口：四面各一片深色的拱，正面朝外，鐘室、塔的龕與城門洞用它
    const openingsOf = (width: number, hole: number, height: number, y: number): Group[] =>
      anglesAround(4).map((angle) => {
        const opening = put(
          face('round', hole, height, 0.02, colors.ink),
          Math.sin(angle) * (width / 2 + 0.002),
          y,
          Math.cos(angle) * (width / 2 + 0.002),
        )
        opening.rotation.y = angle
        return opening
      })

    // 輪廓在某個高的半徑：PROFILES 的一種，相鄰兩點之間線性內插
    const girthOf = (kind: ProfileKind, ratio: number): number => {
      const points = PROFILES[kind]
      const index = Math.max(
        1,
        points.findIndex(([, height]) => height >= ratio),
      )
      const [[r0, h0], [r1, h1]] = [points[index - 1] ?? [0, 0], points[index] ?? [0, 0]]
      return r0 + ((r1 - r0) * (ratio - h0)) / Math.max(1e-6, h1 - h0)
    }

    // 高樓的輪廓：每一種收到規模 rank，照那一種風格真的塔長出一座，規模每大一種更高或多出部位，底在 y = 0，正面朝 +z
    const TOWERS: Record<TowerKind, (rank: Rank) => Group> = {
      // 國會圓頂：台基上的方樓與齒飾簷口，頂上一圈柱廊的鼓座、銅綠的圓頂與採光亭；中規模起正面一座三角楣的柱廊，大規模的鼓座底下多一段
      capitol: (rank) => {
        // 台基的高、方樓的高與圓頂的大小，依規模
        const lift = liftOf(0.06)
        const tall = ([0.34, 0.46, 0.58] as const)[rank]
        const radius = ([0.28, 0.3, 0.32] as const)[rank]
        // 鼓座的底：方樓的收邊之上，大規模多一段牆
        const drum = lift + tall + topOf.rise
        const extra = rank === 2 ? 0.14 : 0
        return group(
          baseOf(0.9, 0.9, 0.06),
          massOf(0.78, tall, 0.78, {
            y: lift,
            rows: rank + 1,
            columns: 3,
            floor: rank ? 0 : 0.2,
          }),
          put(topOf.make(0.78, 0.78), 0, lift + tall, 0),
          doorAt(0.14, 0.2, 0.39, lift),
          rank
            ? [
                columnsAt(spread(0.46, 4), 0.5, lift, tall * 0.8, 0.026),
                put(ROOFS.pediment(0.56, 0.26, 0.14), 0, lift + tall * 0.8, 0.45),
              ]
            : undefined,
          extra
            ? [
                cylinder(radius * 1.1, radius * 1.14, extra, tones.wall, 0, drum, 0, 24),
                cylinder(
                  radius * 1.18,
                  radius * 1.18,
                  0.02,
                  tones.trim,
                  0,
                  drum + extra - 0.02,
                  0,
                  24,
                ),
              ]
            : undefined,
          put(CROWNS.rotunda(radius), 0, drum + extra, 0),
        )
      },
      // 巴洛克的鐘樓：一段一段往上收的方塔，每一段凸出的中央開間與欄杆，最上段正面一面金色的鐘，頂上銅綠的鐘形頂與洋蔥頂的採光亭
      helm: (rank) => {
        // 台基的高與每一段的寬與高，規模每大一種多一段
        const lift = liftOf(0.06)
        const stages = (
          [
            [0.56, 0.44],
            [0.46, 0.34],
            [0.38, 0.3],
          ] as const
        ).slice(0, rank + 1)
        let y = lift
        // 每一段疊在上一段的欄杆上，最上段不開窗、留給鐘
        const body = stages.map(([width, height], index) => {
          const at = y
          y += height + topOf.rise
          return group(
            massOf(width, height, width, {
              y: at,
              hex: index % 2 ? tones.alt : tones.wall,
              rows: index && index === rank ? 0 : 1,
              columns: index ? 1 : 2,
              pane: [0.09, 0.15],
              floor: index ? 0 : 0.22,
            }),
            put(topOf.make(width, width), 0, at + height, 0),
          )
        })
        const [width, height] = stages[rank] ?? [0, 0]
        return group(
          baseOf(0.7, 0.7, 0.06),
          body,
          doorAt(0.14, 0.2, 0.28, lift),
          disc(
            0.045,
            0.02,
            tones.ornament,
            0,
            y - topOf.rise - (rank ? height / 2 : 0.07),
            width / 2 + 0.012,
          ),
          turned('bell', width * 0.46, width * 0.66, tones.dome, 0, y - 0.02, 0),
          put(CROWNS.onion(width * 0.3), 0, y + width * 0.56, 0),
        )
      },
      // 哥德的尖塔：灰石的方塔、角上的扶壁、一列一列的尖拱窗，頂上小尖塔的女兒牆與八角的高尖塔
      spire: (rank) => {
        // 台基的高與方塔的高，依規模
        const lift = liftOf(0.06)
        const tall = ([0.5, 0.72, 0.94] as const)[rank]
        return group(
          baseOf(0.64, 0.64, 0.06),
          massOf(0.5, tall, 0.5, {
            y: lift,
            rows: rank + 1,
            columns: 1,
            pane: [0.09, 0.2],
            floor: 0.28,
          }),
          put(topOf.make(0.5, 0.5), 0, lift + tall, 0),
          doorAt(0.14, 0.24, 0.25, lift),
          put(CROWNS.steeple(([0.26, 0.29, 0.32] as const)[rank]), 0, lift + tall + topOf.rise, 0),
        )
      },
      // 都鐸的門樓：紅磚的門樓與石的腰線、四心扁拱的大門，頂上城垛；兩旁各一座八角的角樓，角樓頂上城垛與尖頂；中規模起大門上一扇石框的凸窗，大規模門樓上多一束高煙囪
      gatehouse: (rank) => {
        // 門樓的高與紅磚的顏色
        const tall = ([0.46, 0.58, 0.7] as const)[rank]
        const brick = blend(colors.brick, colors.terracotta, 0.3)

        // 一座角樓：八角的磚塔身與兩扇窄窗，頂上一座這個風格的角樓頂
        const turret = (side: number): Group => {
          const x = side * 0.29
          const height = tall + 0.16
          const shaft = cylinder(0.12, 0.12, height, brick, x, 0, 0.1, 8)
          shaft.rotation.y = Math.PI / 8
          return group(
            shaft,
            [0.3, 0.6].map((ratio) =>
              bar(0.035, 0.08, 0.02, tones.window, x, height * ratio, 0.211),
            ),
            put(CROWNS.turret(0.2), x, height, 0.1),
          )
        }
        return group(
          box(0.5, tall, 0.36, brick),
          [0.34, 0.68].map((ratio) => bar(0.506, 0.016, 0.366, tones.trim, 0, tall * ratio, 0)),
          put(topOf.make(0.5, 0.36), 0, tall, 0),
          doorAt(0.2, 0.26, 0.18, 0),
          rank
            ? group(
                box(0.2, 0.15, 0.07, tones.trim, 0, tall * 0.52, 0.2),
                windowsAt(1, 1, 0.14, 0.1, 0.235, tall * 0.52 + 0.025, 0, 0),
              )
            : undefined,
          [-1, 1].map(turret),
          rank === 2 ? CHIMNEYS.stack(0, tall + 0.03, -0.08, 0.22) : undefined,
        )
      },
      // 木板教堂：石砌的基礎與一圈低的廊簷，往上一層一層收小的牆身，每一層一座十字交叉的陡雙坡，每一個山尖伸出龍頭，頂上的尖塔與風向標
      stave: (rank) => {
        // 台基的高與每一層牆身的寬與高，規模每大一種多一層
        const lift = liftOf(0.06)
        const levels = (
          [
            [0.5, 0.2],
            [0.36, 0.17],
            [0.26, 0.14],
            [0.18, 0.12],
          ] as const
        ).slice(0, rank + 2)
        let y = lift + 0.16
        // 每一層從下一層的屋頂裡長出來
        const tiers = levels.map(([width, height]) => {
          const at = y
          const pitch = width * 0.62
          y = at + height + pitch * 0.4
          return group(
            box(width, height, width, tones.wall, 0, at, 0),
            wallOf(width, height, width, 0, at, 0),
            [0, Math.PI / 2].map((turn) => {
              const roof = put(
                gable(width + 0.08, width + 0.08, pitch, tones.roof),
                0,
                at + height,
                0,
              )
              roof.rotation.y = turn
              return roof
            }),
            anglesAround(4).map((angle) =>
              dragonOf(
                pitch * 0.3,
                Math.sin(angle) * (width / 2 + 0.04),
                at + height + pitch * 0.9,
                Math.cos(angle) * (width / 2 + 0.04),
                angle,
              ),
            ),
          )
        })
        return group(
          baseOf(0.78, 0.78, 0.06),
          box(0.64, 0.16, 0.64, tones.alt, 0, lift, 0),
          put(hipped(0.8, 0.8, 0.1, 0.45, tones.roof), 0, lift + 0.12, 0),
          doorAt(0.1, 0.12, 0.32, lift),
          tiers,
          put(CROWNS.vane(0.18), 0, y, 0),
        )
      },
      // 殖民地的尖塔：雨淋板的方塔與白色的轉角板、正面的門與圓鐘，上面白色的鐘室、四面百葉的圓拱與欄杆，再上面八角的燈籠亭與白色的細尖頂
      steeple: (rank) => {
        // 台基與方塔的高、鐘室與燈籠亭的底、尖頂的高
        const lift = liftOf(0.06)
        const tall = ([0.42, 0.56, 0.7] as const)[rank]
        const belfry = lift + tall + topOf.rise
        const lantern = belfry + 0.23
        const point = ([0.4, 0.48, 0.56] as const)[rank]
        return group(
          baseOf(0.52, 0.52, 0.06),
          massOf(0.4, tall, 0.4, {
            y: lift,
            rows: rank,
            columns: 1,
            floor: 0.22,
          }),
          put(topOf.make(0.4, 0.4), 0, lift + tall, 0),
          doorAt(0.12, 0.18, 0.2, lift),
          disc(0.06, 0.012, colors.ink, 0, lift + tall - 0.08, 0.206),
          disc(0.05, 0.016, colors.wall, 0, lift + tall - 0.08, 0.21),
          box(0.3, 0.2, 0.3, tones.trim, 0, belfry, 0),
          anglesAround(4).map((angle) => {
            const louver = put(
              face('round', 0.12, 0.15, 0.02, tones.shutter),
              Math.sin(angle) * 0.152,
              belfry + 0.02,
              Math.cos(angle) * 0.152,
            )
            louver.rotation.y = angle
            return louver
          }),
          put(TOPS.balustrade.make(0.3, 0.3), 0, belfry + 0.2, 0),
          cylinder(0.11, 0.11, 0.15, tones.trim, 0, lantern, 0, 8),
          cylinder(0.13, 0.13, 0.025, tones.trim, 0, lantern + 0.15, 0, 8),
          cylinder(0, 0.1, point, tones.trim, 0, lantern + 0.175, 0, 8),
          cylinder(0.005, 0.005, 0.08, colors.ink, 0, lantern + 0.175 + point, 0, 6),
        )
      },
      // 鐘塔：細高的白色方塔與藍色的勒腳，頂上一層四面圓拱開口的鐘室與金色的鐘，大規模多一層較小的，最上面低緩的陶瓦四坡頂與白色的十字
      campanile: (rank) => {
        // 台基的高與塔身的高，依規模
        const lift = liftOf(0.06)
        const tall = ([0.62, 0.84, 1.06] as const)[rank]

        // 一層鐘室：方的牆身、四面圓拱的開口，每一個開口前一顆鐘，上緣一道飾邊
        const belfry = (y: number, width: number, height: number): Group =>
          group(
            box(width, height, width, tones.wall, 0, y, 0),
            openingsOf(width, width * 0.5, height * 0.78, y + height * 0.1),
            anglesAround(4).map((angle) =>
              turned(
                'bell',
                width * 0.12,
                width * 0.18,
                colors.gold,
                Math.sin(angle) * (width / 2 + 0.012),
                y + height * 0.34,
                Math.cos(angle) * (width / 2 + 0.012),
              ),
            ),
            box(width + 0.03, 0.025, width + 0.03, tones.trim, 0, y + height, 0),
          )
        // 鐘室的底與陶瓦頂的底，大規模多一層鐘室
        const top = lift + tall
        const cap = top + 0.265 + (rank === 2 ? 0.225 : 0)
        return group(
          baseOf(0.48, 0.48, 0.06),
          massOf(0.36, tall, 0.36, {
            y: lift,
            rows: rank + 1,
            columns: 1,
            pane: [0.05, 0.1],
            floor: 0.24,
          }),
          doorAt(0.1, 0.18, 0.18, lift),
          belfry(top, 0.36, 0.24),
          rank === 2 ? belfry(top + 0.265, 0.3, 0.2) : undefined,
          put(hipped(0.4, 0.4, 0.12, 0, tones.roof), 0, cap, 0),
          bar(0.012, 0.08, 0.012, tones.ornament, 0, cap + 0.12, 0),
          bar(0.05, 0.012, 0.012, tones.ornament, 0, cap + 0.17, 0),
        )
      },
      // 宣禮塔：沙色的高方塔、彩磚的牆裙，每一面上段一片馬蹄拱的盲拱，塔頂一圈階梯城垛，上面一座小的燈籠塔、綠瓦的尖頂與三顆金球；中規模起塔腳一座綠瓦四角攢尖的禮拜殿
      minaret: (rank) => {
        // 台基與塔身的高；有禮拜殿時塔往右移，殿在左邊
        const lift = liftOf(0.06)
        const tall = ([0.78, 1.0, 1.22] as const)[rank]
        const x = rank ? 0.22 : 0
        return group(
          put(baseOf(rank ? 0.98 : 0.46, rank ? 0.56 : 0.46, 0.06), rank ? 0 : x, 0, 0),
          massOf(0.34, tall, 0.34, {
            x,
            y: lift,
            rows: rank + 2,
            columns: 1,
            pane: [0.06, 0.1],
            floor: 0.24,
          }),
          anglesAround(4).map((angle) => {
            const panel = put(
              face('horseshoe', 0.2, 0.22, 0.012, tones.alt),
              x + Math.sin(angle) * 0.172,
              lift + tall - 0.3,
              Math.cos(angle) * 0.172,
            )
            panel.rotation.y = angle
            return panel
          }),
          doorAt(0.1, 0.18, 0.17, lift, x),
          put(merlonRing(0.34, 0.34), x, lift + tall, 0),
          put(CROWNS.minaret(0.2), x, lift + tall + 0.03, 0),
          rank
            ? [
                massOf(0.48, 0.28, 0.46, {
                  x: -0.24,
                  y: lift,
                  rows: 1,
                  columns: 2,
                }),
                put(roofOf(0.48, 0.46, 0.3), -0.24, lift + 0.28, 0),
              ]
            : undefined,
        )
      },
      // 須彌山塔：疊成階的石台與神龕的門，往上疊奇數層、一層比一層小的茅草四坡頂，中間露出深色的木心，最上面一座層疊的小尖頂
      meru: (rank) => {
        // 茅草頂的層數與石台的顏色
        const count = ([3, 5, 7] as const)[rank]
        const stone = blend(colors.rock, colors.wallShade, 0.3)
        // 神龕的頂：最下一層茅草頂的簷口
        const shrine = 0.38
        return group(
          box(0.66, 0.1, 0.66, stone),
          box(0.54, 0.08, 0.54, stone, 0, 0.1, 0),
          box(0.36, 0.2, 0.36, tones.wall, 0, 0.18, 0),
          doorAt(0.1, 0.14, 0.18, 0.18),
          box(0.14, count * 0.1 + 0.04, 0.14, tones.timber, 0, shrine, 0),
          Array.from({ length: count }, (_, index) => {
            const width = 0.66 - (0.36 * index) / Math.max(1, count - 1)
            return put(
              hipped(width, width, 0.045, 0.5, index % 2 ? shade(tones.roof, 0.88) : tones.roof),
              0,
              shrine + index * 0.1,
              0,
            )
          }),
          put(CROWNS.tiers(0.16), 0, shrine + count * 0.1, 0),
        )
      },
      // 磚塔：唐代方形的樓閣式磚塔，一層一層往上收的塔身，每一層四面一個圓拱的龕與一道疊澀的薄簷，頂上一座小的攢尖與相輪
      pagoda: (rank) => {
        // 層數、台基的高與磚色
        const count = ([5, 7, 9] as const)[rank]
        const lift = liftOf(0.06)
        const brick = blend(tones.wall, colors.wood, 0.35)
        let y = lift
        // 每一層比下一層小一點，最下一層最高
        const storeys = Array.from({ length: count }, (_, index) => {
          const width = 0.52 * (1 - (0.42 * index) / count)
          const height = index ? 0.13 : 0.22
          const at = y
          y += height + 0.045
          return group(
            box(width, height, width, brick, 0, at, 0),
            openingsOf(width, width * 0.26, height * 0.62, at + height * 0.16),
            box(width + 0.04, 0.02, width + 0.04, shade(brick, 0.86), 0, at + height, 0),
            box(width + 0.08, 0.025, width + 0.08, tones.roof, 0, at + height + 0.02, 0),
          )
        })
        return group(
          baseOf(0.72, 0.72, 0.06),
          storeys,
          put(hipRoof(0.3, 0.3, 0.1), 0, y, 0),
          put(CROWNS.rings(0.16), 0, y + 0.08, 0),
        )
      },
      // 鐘樓：花崗石的台基、紅磚的方塔與石的裙堵、水車堵，頂上石柱撐起的鐘亭與金色的鐘，燕尾脊的屋頂與剪黏；中規模起塔身與鐘亭之間多一圈出簷，成重簷
      belltower: (rank) => {
        // 台基與塔身的高，依規模
        const lift = liftOf(0.06)
        const tall = ([0.36, 0.48, 0.6] as const)[rank]
        // 鐘亭的地：塔身之上，重簷時多留出簷的高
        const floor = lift + tall + (rank ? 0.06 : 0)
        const posts = 0.2
        return group(
          baseOf(0.62, 0.62, 0.06),
          massOf(0.48, tall, 0.48, {
            y: lift,
            rows: rank,
            columns: 1,
            floor: 0.24,
          }),
          doorAt(0.14, 0.2, 0.24, lift),
          rank ? put(hipped(0.66, 0.66, 0.08, 0.5, tones.roof), 0, lift + tall, 0) : undefined,
          box(0.44, 0.03, 0.44, tones.base, 0, floor, 0),
          [-1, 1].map((dz) => columnsAt([-0.17, 0.17], dz * 0.17, floor + 0.03, posts, 0.022)),
          turned('bell', 0.08, 0.12, colors.gold, 0, floor + 0.07, 0),
          put(ROOFS.swallow(0.62, 0.54, 0.2), 0, floor + 0.03 + posts, 0),
        )
      },
      // 五重塔：石的台基，往上疊起一層比一層小的白牆與深色的腰板，每一層一圈出簷深、四角起翹的深色屋頂，頂上一根細長的相輪與寶珠
      fivestorey: (rank) => {
        // 層數、整座的大小與台基的高：小規模是三重塔，中規模起五重
        const count = ([3, 5, 5] as const)[rank]
        const size = ([0.9, 0.95, 1.08] as const)[rank]
        const lift = liftOf(0.06)
        let y = lift
        const storeys = Array.from({ length: count }, (_, index) => {
          const width = (0.3 - index * 0.022) * size
          const height = 0.15 * size
          const at = y
          y += height + 0.04 * size
          return group(
            box(width, height, width, tones.wall, 0, at, 0),
            wallOf(width, height, width, 0, at, 0),
            put(hipRoof(width + 0.26 * size, width + 0.26 * size, 0.07 * size), 0, at + height, 0),
          )
        })
        // 相輪的高，依規模
        const pole = ([0.34, 0.42, 0.5] as const)[rank]
        return group(
          baseOf(0.56, 0.56, 0.06),
          storeys,
          cylinder(0.012, 0.012, pole, tones.ornament, 0, y, 0, 6),
          Array.from({ length: 9 }, (_, index) =>
            cylinder(0.034, 0.034, 0.01, tones.ornament, 0, y + 0.05 + index * pole * 0.065, 0, 12),
          ),
          put(CROWNS.finial(0.1), 0, y + pole, 0),
        )
      },
      // 方尖碑：砂岩的台階上一根往上收的四方碑身與金色的尖頂；中規模起碑前一座收分的小神殿與塔門式的門，大規模兩旁再各一根小的
      obelisk: (rank) => {
        // 台階的高
        const lift = liftOf(0.06)
        return group(
          baseOf(0.62, 0.62, 0.06),
          put(CROWNS.obelisk(([0.36, 0.44, 0.5] as const)[rank]), 0, lift, rank ? -0.08 : 0),
          rank
            ? [
                frustum(0.42, 0.22, 0.24, 0.1, tones.wall, 0, lift, 0.2),
                put(TOPS.cavetto.make(0.38, 0.2), 0, lift + 0.24, 0.2),
                doorAt(0.1, 0.15, 0.31, lift),
              ]
            : undefined,
          rank === 2
            ? [-1, 1].map((side) => put(CROWNS.obelisk(0.24), side * 0.3, lift, 0.12))
            : undefined,
        )
      },
      // 層疊的圓頂：磚石相間的方殿，十字的四臂各一道半圓的拱頂，四角矮的鼓座與小圓頂，正中一座高的開窗鼓座與肋的大圓頂；規模愈大中央的鼓座愈高
      cascade: (rank) => {
        // 台基的高、方殿的屋面與中央鼓座多墊高多少，依規模
        const lift = liftOf(0.06)
        const roof = lift + 0.3
        const raise = ([0.06, 0.18, 0.3] as const)[rank]
        // 十字的兩道拱頂：橫躺的圓柱，一半露在屋面上
        const vaults = [0, Math.PI / 2].map((turn) => {
          const vault = cylinder(0.14, 0.14, 0.72, tones.dome, 0, -0.36, 0, 16)
          vault.rotation.x = Math.PI / 2
          const arm = put(group(vault), 0, roof, 0)
          arm.rotation.y = turn
          return arm
        })
        return group(
          baseOf(0.8, 0.8, 0.06),
          massOf(0.66, 0.3, 0.66, {
            y: lift,
            rows: 1,
            columns: 2,
            floor: 0.2,
            pane: [0.09, 0.08],
          }),
          put(topOf.make(0.66, 0.66), 0, roof, 0),
          doorAt(0.12, 0.18, 0.33, lift),
          vaults,
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              group(
                cylinder(0.07, 0.075, 0.14, tones.wall, dx * 0.21, roof, dz * 0.21, 12),
                hemisphere(0.07, tones.dome, dx * 0.21, roof + 0.14, dz * 0.21),
              ),
            ),
          ),
          cylinder(0.17, 0.18, raise + 0.08, tones.wall, 0, roof, 0, 16),
          put(CROWNS.ribdome(0.2), 0, roof + raise + 0.08, 0),
        )
      },
      // 帳篷頂的鐘樓：原木的四方塔身與帽形的山牆帶，中規模起上面一段八角的鐘室與圓拱的開口，頂上一座陡的八角帳篷頂與金色的小洋蔥頂
      tented: (rank) => {
        // 台基與四方塔身的高，鐘室的底
        const lift = liftOf(0.06)
        const tall = ([0.36, 0.46, 0.56] as const)[rank]
        const floor = lift + tall + topOf.rise
        const octagon = cylinder(0.2, 0.21, 0.2, tones.alt, 0, floor, 0, 8)
        octagon.rotation.y = Math.PI / 8
        // 帳篷頂的寬：站在八角鐘室上時小一點
        const width = rank ? 0.44 : 0.5
        return group(
          baseOf(0.62, 0.62, 0.06),
          massOf(0.5, tall, 0.5, {
            y: lift,
            rows: rank,
            columns: 1,
            floor: 0.22,
          }),
          put(topOf.make(0.5, 0.5), 0, lift + tall, 0),
          doorAt(0.14, 0.2, 0.25, lift),
          rank ? [octagon, openingsOf(0.37, 0.09, 0.14, floor + 0.03)] : undefined,
          put(
            ROOFS.tent(width, width, ([0.46, 0.52, 0.58] as const)[rank]),
            0,
            floor + (rank ? 0.2 : 0),
            0,
          ),
        )
      },
      // 宣禮塔：紅砂岩的方座，白色往上收的圓塔，塔身每一段一圈托架挑出的陽台，頂上六根細柱撐起的小亭與球根圓頂
      minar: (rank) => {
        // 台基的高、塔身的高與幾段陽台、塔身的底
        const lift = liftOf(0.06)
        const tall = ([0.84, 1.06, 1.28] as const)[rank]
        const floors = rank + 2
        const bottom = lift + 0.1

        // 塔身在某個高的半徑，往上收
        const radiusAt = (ratio: number): number => 0.15 - 0.045 * ratio
        // 塔頂：小亭站在最上面一圈陽台之上
        const top = bottom + tall
        return group(
          baseOf(0.5, 0.5, 0.06),
          box(0.36, 0.1, 0.36, tones.base, 0, lift, 0),
          cylinder(radiusAt(1), radiusAt(0), tall, tones.wall, 0, bottom, 0, 16),
          Array.from({ length: floors }, (_, index) => {
            const ratio = (index + 1) / floors
            const radius = radiusAt(ratio)
            const y = bottom + tall * ratio
            return group(
              cylinder(radius + 0.045, radius + 0.005, 0.04, tones.trim, 0, y - 0.04, 0, 16),
              cylinder(radius + 0.05, radius + 0.05, 0.016, tones.band, 0, y, 0, 16),
              cylinder(radius + 0.048, radius + 0.048, 0.03, tones.trim, 0, y + 0.016, 0, 16),
            )
          }),
          anglesAround(6).map((angle) =>
            cylinder(
              0.008,
              0.008,
              0.1,
              tones.pillar,
              Math.cos(angle) * 0.075,
              top + 0.046,
              Math.sin(angle) * 0.075,
              6,
            ),
          ),
          cylinder(0.11, 0.11, 0.02, tones.trim, 0, top + 0.146, 0, 16),
          turned('bulb', 0.085, 0.14, tones.dome, 0, top + 0.166, 0),
          cylinder(0, 0.012, 0.08, tones.ornament, 0, top + 0.3, 0, 6),
        )
      },
      // 玉米形的塔：一階階往上收、白與紅相間的方台與正面陡的階梯，上面方的龕室、四角內縮的角與火焰形的門，再上面一圈一圈金環的玉米形塔身，頂上一根金色的尖；大規模台的四角各一座小的
      prang: (rank) => {
        // 玉米形的塔的高，依規模；三階的方台由下往上疊
        const tall = ([0.5, 0.66, 0.82] as const)[rank]
        let y = 0
        const terraces = (
          [
            [0.76, 0.1],
            [0.6, 0.1],
            [0.46, 0.1],
          ] as const
        ).map(([width, height], index) => {
          const at = y
          y += height
          return group(
            box(width, height, width, index % 2 ? tones.alt : tones.wall, 0, at, 0),
            bar(width + 0.01, 0.014, width + 0.01, tones.band, 0, at + height - 0.014, 0),
          )
        })
        // 龕室的底與玉米形的塔的底
        const cell = y
        const crown = cell + 0.22
        return group(
          terraces,
          strut([0, 0.02, 0.43], [0, 0.29, 0.24], 0.09, tones.alt),
          box(0.32, 0.22, 0.32, tones.wall, 0, cell, 0),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) => box(0.06, 0.18, 0.06, tones.wall, dx * 0.17, cell, dz * 0.17)),
          ),
          doorAt(0.1, 0.15, 0.16, cell),
          turned('prang', 0.15, tall, tones.wall, 0, crown, 0),
          Array.from({ length: 6 }, (_, index) => {
            const ratio = (index + 1) / 7
            const radius = 0.15 * girthOf('prang', ratio) + 0.006
            return cylinder(radius, radius, 0.014, tones.band, 0, crown + tall * ratio, 0, 16)
          }),
          cylinder(0, 0.018, 0.2, tones.ornament, 0, crown + tall - 0.01, 0, 6),
          rank === 2
            ? [-1, 1].flatMap((dx) =>
                [-1, 1].map((dz) =>
                  group(
                    turned('prang', 0.05, 0.2, tones.wall, dx * 0.31, 0.1, dz * 0.31),
                    cylinder(0, 0.008, 0.08, tones.ornament, dx * 0.31, 0.29, dz * 0.31, 6),
                  ),
                ),
              )
            : undefined,
        )
      },
      // 宗堡的主樓：往上收的白色厚牆、一列一列黑框的梯形窗，平頂上暗紅的邊瑪牆帶、金頂的小殿與四角的勝利幢
      dzong: (rank) => {
        // 台基與塔身的高、底的寬與收分、幾列窗、頂面的寬
        const lift = liftOf(0.06)
        const tall = ([0.6, 0.82, 1.04] as const)[rank]
        const [width, taper] = [0.62, 0.16]
        const rows = rank + 2
        const top = width * (1 - taper)
        return group(
          baseOf(0.74, 0.74, 0.06),
          frustum(width, width, tall, taper, tones.wall, 0, lift, 0),
          Array.from({ length: rows }, (_, index) => {
            // 每一列窗平均分在塔身的高裡
            const y = 0.26 + ((tall - 0.44) * index) / Math.max(1, rows - 1)
            // 收分的牆在這一列窗的高的半寬
            const half = (width * (1 - (taper * (y + 0.05)) / tall)) / 2 + 0.003
            return group(
              windowsAt(2, 1, 0.07, 0.1, half, lift + y, 0.22, 0),
              [-1, 1].map((side) => sideWindowsAt(2, 1, 0.07, 0.1, side * half, lift + y, 0.22, 0)),
            )
          }),
          doorAt(0.14, 0.2, width / 2 + 0.002, lift),
          put(ROOFS.golden(top, top, 0.42), 0, lift + tall, 0),
        )
      },
      // 塔式風車：紅磚的八角塔座與門，上面往上收的八角塔身、一圈平台、深色的頂罩與四片格子的風帆；中規模起塔腳一間階梯山牆的磨坊主屋
      mill: (rank) => {
        // 風車的大小與磚塔座的高，依規模；八角的塔座轉半格，正面是一個面
        const radius = ([0.4, 0.46, 0.52] as const)[rank]
        const plinth = ([0.26, 0.36, 0.46] as const)[rank]
        const footing = cylinder(radius * 0.62, radius * 0.66, plinth, tones.wall, 0, 0, 0, 8)
        footing.rotation.y = Math.PI / 8
        return group(
          footing,
          doorAt(0.1, 0.16, radius * 0.6, 0),
          put(CROWNS.windmill(radius), 0, plinth, 0),
          rank
            ? [
                massOf(0.34, 0.24, 0.3, {
                  x: 0.38,
                  z: 0.24,
                  rows: 1,
                  columns: 1,
                  sides: 1,
                  pane: [0.07, 0.09],
                }),
                put(roofOf(0.34, 0.3, 0.17), 0.38, 0.24, 0.24),
              ]
            : undefined,
        )
      },
      // 摩天樓：中規模起一座裙樓，直紋的主樓與一列一列直條的窗，頂上一段段往上收的退縮與金帶，最上面旭日拱層疊的尖塔
      skyscraper: (rank) => {
        // 裙樓與主樓的高，退縮的段由主樓頂往上疊
        const podium = rank ? 0.2 : 0
        const tall = ([0.62, 0.84, 1.06] as const)[rank]
        let y = podium + tall
        const setbacks = (
          [
            [0.36, 0.12],
            [0.27, 0.1],
          ] as const
        ).map(([width, height]) => {
          const at = y
          y += height
          return group(
            massOf(width, height, width, { y: at, rows: 0 }),
            bar(width + 0.012, 0.014, width + 0.012, tones.band, 0, at + height - 0.014, 0),
          )
        })
        return group(
          rank
            ? [
                massOf(0.72, podium, 0.72, {
                  rows: 1,
                  columns: 3,
                  pane: [0.07, 0.1],
                }),
                put(topOf.make(0.72, 0.72), 0, podium, 0),
              ]
            : undefined,
          massOf(0.46, tall, 0.46, {
            y: podium,
            rows: rank + 3,
            columns: 2,
            pane: [0.07, 0.1],
            floor: rank ? 0 : 0.2,
          }),
          doorAt(0.14, 0.16, rank ? 0.36 : 0.23, 0),
          setbacks,
          put(CROWNS.spire(0.2), 0, y, 0),
        )
      },
      // 高立石：石砌的台基上一塊往上收、刻滿裝飾色螺旋紋的高立石；中規模起底下一圈矮的小石圈，大規模並排三塊高低不一的立石
      monolith: (rank) => {
        const lift = liftOf(0.06)
        // 一塊高立石：往上收的六角石身、圓鈍的頂，正面一列螺旋紋，順著石身的斜面貼著
        const stoneOf = (tall: number, x: number, z: number, turn: number): Group => {
          const [bottom, top] = [0.15, 0.095]
          const shaft = cylinder(top, bottom, tall, tones.pillar, 0, 0, 0, 6)
          shaft.rotation.y = Math.PI / 6
          const cap = ball(top * 1.05, tones.pillar, 0, tall - top * 0.3, 0, 1)
          cap.scale.set(1, 0.55, 1)
          const lean = Math.atan(((bottom - top) * Math.cos(Math.PI / 6)) / tall)
          const one = put(
            group(
              shaft,
              cap,
              [0.22, 0.42, 0.62, 0.82].map((ratio, index) => {
                const reach = (bottom + (top - bottom) * ratio) * Math.cos(Math.PI / 6)
                const curl = put(
                  ring(0.026, 0.006, tones.tile, Math.PI * 1.6),
                  index % 2 ? 0.02 : -0.02,
                  tall * ratio,
                  reach + 0.002,
                )
                curl.rotation.set(-lean, 0, index * 1.3)
                return curl
              }),
            ),
            x,
            lift,
            z,
          )
          one.rotation.y = turn
          return one
        }
        return group(
          baseOf(0.8, 0.8, 0.06),
          rank === 2
            ? [
                stoneOf(0.92, -0.2, 0.02, 0.4),
                stoneOf(1.18, 0.02, -0.04, -0.1),
                stoneOf(0.74, 0.22, 0.04, 0.6),
              ]
            : stoneOf(([0.86, 1.02, 1.18] as const)[rank], 0, 0, 0.2),
          rank
            ? anglesAround(9, 0.2).map((angle, index) => {
                const pebble = box(
                  0.05,
                  0.08 + 0.02 * (index % 3),
                  0.04,
                  tones.alt,
                  Math.cos(angle) * 0.33,
                  lift,
                  Math.sin(angle) * 0.33,
                )
                pebble.rotation.y = -angle
                return pebble
              })
            : undefined,
        )
      },
      // 瞿布羅：石砌的門座與一扇門，上面一層層往上收的長方形塔身，每一層粉紅、青綠、鵝黃輪替，正面排滿裝飾色的神像與白色的小殿，頂上一道桶形頂與一排金罐；中規模塔身多疊幾層，大規模門座開一扇大門，兩旁多兩座小塔
      gopuram: (rank) => {
        const lift = liftOf(0.06)
        const colours = [tones.roof, tones.roof2 ?? tones.roof, tones.band]
        // 一座塔門：門座與一層層往上收的塔身，scale 是整座的大小，交出整座與塔頂的高
        const gateOf = (count: number, scale: number, x: number, door: boolean): Group => {
          const [wide, deep, foot] = [0.66 * scale, 0.36 * scale, 0.24 * scale]
          let y = foot
          const tiers = Array.from({ length: count }, (_, index) => {
            const ratio = 1 - (0.5 * index) / count
            const [w, d, h] = [wide * ratio, deep * (1 - (0.3 * index) / count), 0.1 * scale]
            const at = y
            y += h
            return group(
              box(w, h, d, colours[index % colours.length] ?? tones.roof, x, at, 0),
              bar(w + 0.012, 0.012, d + 0.012, tones.trim, x, at + h - 0.012, 0),
              spread(w * 0.8, Math.max(2, Math.round(w / 0.08))).map((dx, spot) =>
                spot % 2
                  ? box(0.03 * scale, h * 0.5, 0.02, colors.wall, x + dx, at + h * 0.2, d / 2)
                  : group(
                      cylinder(
                        0.008 * scale,
                        0.011 * scale,
                        h * 0.42,
                        tones.tile,
                        x + dx,
                        at + h * 0.16,
                        d / 2 + 0.004,
                        6,
                      ),
                      ball(0.01 * scale, tones.tile, x + dx, at + h * 0.66, d / 2 + 0.004, 1),
                    ),
              ),
            )
          })
          const top = wide * (1 - (0.5 * (count - 1)) / count)
          return group(
            box(wide + 0.04 * scale, foot, deep + 0.04 * scale, tones.wall, x, 0, 0),
            door
              ? box(wide * 0.3, foot * 0.9, 0.02, colors.ink, x, 0, (deep + 0.04 * scale) / 2)
              : doorAt(0.12 * scale, foot * 0.8, (deep + 0.04 * scale) / 2, 0, x),
            tiers,
            put(ROOFS.shala(top, deep * 0.5, 0.16 * scale), x, y, 0),
          )
        }
        return group(
          baseOf(rank === 2 ? 1.3 : 0.9, 0.6, 0.06),
          put(gateOf(([5, 7, 7] as const)[rank], 1, 0, rank === 2), 0, lift, 0),
          rank === 2
            ? [-1, 1].map((side) => put(gateOf(3, 0.45, side * 0.45, false), 0, lift, 0.06))
            : undefined,
        )
      },
      // 桑科雷的泥塔：方錐形往上收的泥塔，每一面一排排伸出的棕櫚木托木，塔頂一根頂著蛋的泥柱；中規模起底座加寬一圈，大規模旁邊多一座小的錐塔
      sankore: (rank) => {
        const lift = liftOf(0.06)
        // 一座方錐泥塔：塔身、四面的托木與塔頂的泥柱
        const pyramidOf = (wide: number, tall: number, x: number, z: number): Group => {
          const taper = 0.5
          return group(
            frustum(wide, wide, tall, taper, tones.wall, x, lift, z),
            [0.2, 0.4, 0.6, 0.8].flatMap((ratio) => {
              const half = (wide * (1 - taper * ratio)) / 2
              return anglesAround(4).flatMap((angle) =>
                spread(half * 1.3, 3).map((along) => {
                  const stake = cylinder(0.006, 0.006, 0.05, tones.timber, 0, 0, 0, 6)
                  stake.rotation.x = Math.PI / 2
                  const holder = put(
                    group(stake),
                    x + Math.sin(angle) * (half + 0.01) + Math.cos(angle) * along,
                    lift + tall * ratio,
                    z + Math.cos(angle) * (half + 0.01) - Math.sin(angle) * along,
                  )
                  holder.rotation.y = angle
                  return holder
                }),
              )
            }),
            put(CROWNS.egg(wide * 0.22), x, lift + tall, z),
          )
        }
        return group(
          baseOf(rank ? 0.78 : 0.6, rank ? 0.78 : 0.6, 0.06),
          rank ? box(0.62, 0.08, 0.62, tones.base, 0, lift, 0) : undefined,
          put(pyramidOf(0.46, ([0.66, 0.82, 0.9] as const)[rank], 0, 0), 0, rank ? 0.08 : 0, 0),
          doorAt(0.1, 0.14, 0.24, lift + (rank ? 0.08 : 0)),
          rank === 2 ? pyramidOf(0.22, 0.4, 0.32, 0.18) : undefined,
        )
      },
      // 風神廟：圓的台基上一座圓柱形的白色神殿與蛇口的門，殿身一道青綠的帶，頂上圓錐形的茅草頂；中規模起台基一層層疊高，大規模正面多一道兩側有蛇頭的台階
      ehecatl: (rank) => {
        const tiers = rank ? 3 : 1
        // 圓的台基：一層一層往上收
        const platform = Array.from({ length: tiers }, (_, index) =>
          cylinder(
            0.36 - index * 0.05,
            0.38 - index * 0.05,
            0.08,
            index % 2 ? tones.alt : tones.base,
            0,
            index * 0.08,
            0,
            24,
          ),
        )
        const floor = tiers * 0.08
        return group(
          platform,
          cylinder(0.2, 0.2, 0.26, tones.wall, 0, floor, 0, 24),
          cylinder(0.205, 0.205, 0.04, tones.band, 0, floor + 0.18, 0, 24),
          doorAt(0.1, 0.15, 0.2, floor),
          cylinder(0.215, 0.215, 0.02, tones.trim, 0, floor + 0.26, 0, 24),
          cylinder(0, 0.27, 0.34, tones.roof2 ?? tones.roof, 0, floor + 0.28, 0, 24),
          cylinder(0.012, 0.012, 0.08, tones.ornament, 0, floor + 0.6, 0, 6),
          rank === 2
            ? [
                strut([0, 0.02, 0.44], [0, floor, 0.26], 0.12, tones.trim),
                [-1, 1].map((side) =>
                  group(
                    box(0.05, 0.05, 0.08, tones.alt, side * 0.09, 0, 0.44),
                    ball(0.01, colors.ink, side * 0.09, 0.04, 0.48, 1),
                  ),
                ),
              ]
            : undefined,
        )
      },
      // 石牌坊：三間四柱的石牌坊，四根石柱與柱腳的抱鼓石，兩道石的額枋與裝飾色的雕花板，每一間頂上一層層的黑瓦簷，正中一間最高；中規模後面多一座，大規模三座排成一列
      paifang: (rank) => {
        // 一座牌坊：柱、額枋、雕花板與三間的瓦簷，正面朝前
        const archOf = (z: number): Group =>
          put(
            group(
              [-0.3, -0.1, 0.1, 0.3].map((x) =>
                group(
                  box(0.05, 0.52, 0.05, tones.pillar, x, 0, 0),
                  box(0.07, 0.06, 0.12, tones.base, x, 0, 0),
                ),
              ),
              [0.36, 0.48].map((y) => box(0.66, 0.04, 0.05, tones.lintel, 0, y, 0)),
              bar(0.18, 0.08, 0.04, tones.tile, 0, 0.4, 0.004),
              [-1, 1].map((side) => bar(0.16, 0.06, 0.04, tones.band, side * 0.2, 0.41, 0.004)),
              (
                [
                  [0, 0.24, 0.62],
                  [-0.2, 0.2, 0.54],
                  [0.2, 0.2, 0.54],
                ] as const
              ).map(([x, wide, y]) =>
                group(
                  box(wide, 0.08, 0.05, tones.lintel, x, y - 0.06, 0),
                  put(hipRoof(wide + 0.08, 0.14, 0.06), x, y + 0.02, 0),
                ),
              ),
              put(hipRoof(0.18, 0.12, 0.05), 0, 0.74, 0),
            ),
            0,
            liftOf(0.06),
            z,
          )
        return group(
          baseOf(0.8, 0.8, 0.06),
          ([[0], [0.14, -0.2], [0.28, 0, -0.28]] as const)[rank].map((z) => archOf(z)),
        )
      },
      // 空心墩：花崗石的台基上往上收的磚砌方塔，一層一層疊起，每一層四面一排深色的銃眼，頂上紅柱撐起一座八作屋頂的小樓；中規模起旁邊接一段有雉堞的城牆，大規模城牆另一頭多一座門樓
      gongsimdon: (rank) => {
        const lift = liftOf(0.06)
        const brick = tones.chimney
        let y = lift
        // 一段一段往上收的磚塔，每一段的寬與高
        const stages = (
          [
            [0.46, 0.22],
            [0.4, 0.18],
            [0.34, 0.16],
          ] as const
        ).map(([wide, tall]) => {
          const at = y
          y += tall
          return group(
            frustum(wide, wide, tall, 0.06, brick, 0, at, 0),
            bar(wide + 0.02, 0.016, wide + 0.02, tones.base, 0, at + tall - 0.016, 0),
            anglesAround(4).flatMap((angle) =>
              spread(wide * 0.6, 3).map((along) => {
                const loop = box(0.024, 0.03, 0.012, colors.ink, 0, 0, 0)
                loop.position.set(
                  Math.sin(angle) * (wide * 0.49) + Math.cos(angle) * along,
                  at + tall * 0.45,
                  Math.cos(angle) * (wide * 0.49) - Math.sin(angle) * along,
                )
                loop.rotation.y = angle
                return loop
              }),
            ),
          )
        })
        // 城牆的一段：磚牆、頂上一圈雉堞
        const wallOn = (x: number, long: number): Group =>
          group(
            box(long, 0.24, 0.14, brick, x, lift, 0),
            spread(long - 0.04, Math.max(3, Math.round(long / 0.07))).map((dx) =>
              box(0.04, 0.04, 0.14, brick, x + dx, lift + 0.24, 0),
            ),
          )
        return group(
          baseOf(rank ? 1.1 : 0.62, 0.62, 0.06),
          put(
            group(
              stages,
              doorAt(0.12, 0.16, 0.235, lift),
              [-1, 1].flatMap((dx) =>
                [-1, 1].map((dz) =>
                  cylinder(0.014, 0.014, 0.16, tones.pillar, dx * 0.11, y, dz * 0.11, 8),
                ),
              ),
              box(0.3, 0.02, 0.3, tones.base, 0, y, 0),
              put(ROOFS.paljak(0.3, 0.3, 0.2), 0, y + 0.16, 0),
            ),
            rank ? -0.24 : 0,
            0,
            0,
          ),
          rank ? wallOn(0.22, 0.46) : undefined,
          rank === 2
            ? group(
                box(0.22, 0.3, 0.22, brick, 0.42, lift, 0),
                box(0.08, 0.14, 0.02, colors.ink, 0.42, lift, 0.11),
                put(ROOFS.paljak(0.26, 0.26, 0.16), 0.42, lift + 0.3, 0),
              )
            : undefined,
        )
      },
      // 太陽神殿的塔：一塊大岩石上一座弧形的石砌塔，塔身一圈梯形的窗洞，頂上一座伊丘草的圓錐頂；中規模起岩石下多一段梯田，大規模旁邊多一道石階與一間茅草頂的小屋
      torreon: (rank) => {
        const lift = rank ? liftOf(0.1) : 0
        const rock = put(
          new Mesh(shape('DodecahedronGeometry', 0.3, 1), clay(tones.alt)),
          0,
          lift + 0.1,
          0,
        )
        rock.scale.set(1.25, 0.55, 1.05)
        const floor = lift + 0.2
        const tall = 0.42
        return group(
          rank ? baseOf(rank === 2 ? 0.98 : 0.86, 0.86, 0.1) : undefined,
          rock,
          cylinder(0.2, 0.22, tall, tones.wall, 0, floor, 0, 20),
          box(0.36, tall, 0.12, tones.wall, 0, floor, -0.12),
          [-0.6, 0, 0.6].map((angle) => {
            const opening = put(
              windowOf(0.07, 0.1),
              Math.sin(angle) * 0.2,
              floor + tall * 0.45,
              Math.cos(angle) * 0.2,
            )
            opening.rotation.y = angle
            return opening
          }),
          doorAt(0.1, 0.16, 0.22, floor, 0),
          cylinder(0, 0.27, 0.26, tones.roof, 0, floor + tall, 0, 20),
          rank === 2
            ? group(
                strut([0.34, lift, 0.34], [0.24, floor, 0.12], 0.1, tones.trim),
                box(0.22, 0.14, 0.2, tones.wall, -0.36, lift, 0.2),
                put(ROOFS.ichu(0.22, 0.2, 0.14), -0.36, lift + 0.14, 0.2),
              )
            : undefined,
        )
      },
      // 鐘樓：彩色磚的方的高塔與奶黃的石帶，上段奶黃的鐘室四面各一面大鐘，鐘上面陡的尖頂與四角的小尖塔；中規模起塔身多一道道石帶，大規模底下多一棟陡屋頂的翼樓
      clocktower: (rank) => {
        const lift = liftOf(0.06)
        const tall = ([0.64, 0.78, 0.9] as const)[rank]
        const top = lift + tall
        return group(
          baseOf(rank === 2 ? 1.04 : 0.6, 0.6, 0.06),
          massOf(0.3, tall, 0.3, { y: lift, rows: 2, columns: 1, pane: [0.07, 0.12], floor: 0.2 }),
          doorAt(0.12, 0.18, 0.15, lift),
          rank
            ? [0.3, 0.5, 0.7].map((ratio) =>
                bar(0.32, 0.018, 0.32, tones.band, 0, lift + tall * ratio, 0),
              )
            : undefined,
          box(0.36, 0.2, 0.36, tones.trim, 0, top, 0),
          anglesAround(4).map((angle) => {
            const dial = group(
              disc(0.07, 0.012, colors.wall, 0, 0, 0),
              disc(0.076, 0.008, tones.ridge, 0, 0, -0.004),
              bar(0.008, 0.05, 0.016, colors.ink, 0, 0, 0.006),
              bar(0.034, 0.008, 0.016, colors.ink, 0.014, 0, 0.006),
            )
            dial.position.set(Math.sin(angle) * 0.182, top + 0.1, Math.cos(angle) * 0.182)
            dial.rotation.y = angle
            return dial
          }),
          box(0.4, 0.03, 0.4, tones.trim, 0, top + 0.2, 0),
          pyramid(0.3, 0.42, tones.roof, 0, top + 0.23, 0),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              pinnacle(0.016, 0.16, tones.trim, dx * 0.17, top + 0.23, dz * 0.17),
            ),
          ),
          cylinder(0.004, 0.004, 0.1, tones.ornament, 0, top + 0.65, 0, 6),
          rank === 2
            ? group(
                massOf(0.36, 0.3, 0.4, { x: 0.32, y: lift, rows: 1, columns: 2, sides: 2 }),
                put(roofOf(0.4, 0.44, 0.24), 0.32, lift + 0.3, 0),
              )
            : undefined,
        )
      },
      // 聖家堂的鐘塔：石的立面與正中的門，上面並立往上收成拋物線的細塔，塔身一圈一圈深色的孔，頂上彩色碎瓷的尖飾；中規模多兩根，大規模中間多一根更高的主塔
      sagrada: (rank) => {
        const lift = liftOf(0.06)
        const floor = lift + 0.2
        // 一根細塔：拋物線的塔身、幾圈孔與頂上的碎瓷尖飾
        const spireOf = (x: number, z: number, tall: number, radius: number): Group =>
          group(
            turned('parabola', radius, tall, tones.wall, x, floor, z),
            [0.2, 0.4, 0.6].flatMap((ratio) =>
              anglesAround(6, ratio * 2).map((angle) => {
                const reach = radius * girthOf('parabola', ratio) + 0.002
                const hole = group(disc(radius * 0.18, 0.01, colors.ink, 0, 0, 0))
                hole.position.set(
                  x + Math.sin(angle) * reach,
                  floor + tall * ratio,
                  z + Math.cos(angle) * reach,
                )
                hole.rotation.y = angle
                return hole
              }),
            ),
            put(CROWNS.mosaicspire(radius * 0.5), x, floor + tall * 0.94, z),
          )
        const front = [-0.27, -0.09, 0.09, 0.27].map((x, index) =>
          spireOf(x, 0.1, index % 3 ? 0.86 : 0.74, 0.075),
        )
        return group(
          baseOf(0.8, 0.6, 0.06),
          massOf(0.7, 0.2, 0.44, { y: lift, rows: 0 }),
          doorAt(0.14, 0.16, 0.22, lift),
          front,
          rank ? [-0.18, 0.18].map((x) => spireOf(x, -0.12, 0.8, 0.07)) : undefined,
          rank === 2 ? spireOf(0, -0.1, 1.22, 0.11) : undefined,
        )
      },
      // 玻璃樓梯塔：細高的方塔，白色的轉角柱與每一層的樓板，整面玻璃裡看得到一層層折返的樓梯，頂上一片薄的平頂；中規模起旁邊多一棟水平帶窗的方盒，大規模兩座樓梯塔夾著方盒
      stairtower: (rank) => {
        const lift = liftOf(0.06)
        const tall = ([0.82, 0.9, 0.9] as const)[rank]
        const floors = Math.round(tall / 0.12)
        // 一座樓梯塔：玻璃的塔身、轉角柱、樓板、玻璃裡折返的樓梯與平頂
        const stairOf = (x: number): Group =>
          group(
            box(0.24, tall, 0.24, tones.window, x, lift, 0),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                bar(0.02, tall, 0.02, tones.wall, x + dx * 0.115, lift, dz * 0.115),
              ),
            ),
            Array.from({ length: floors }, (_, index) =>
              group(
                bar(
                  0.25,
                  0.012,
                  0.25,
                  tones.wall,
                  x,
                  lift + (index + 1) * (tall / floors) - 0.012,
                  0,
                ),
                slat(
                  [x + (index % 2 ? 0.09 : -0.09), lift + index * (tall / floors), 0.123],
                  [
                    x + (index % 2 ? -0.09 : 0.09),
                    lift + (index + 1) * (tall / floors) - 0.01,
                    0.123,
                  ],
                  0.014,
                  tones.frame,
                ),
              ),
            ),
            box(0.3, 0.025, 0.3, tones.trim, x, lift + tall, 0),
          )
        // 水平帶窗的方盒：白牆與一條條帶窗，頂上這個風格的屋頂平台
        const boxOn = (x: number): Group =>
          group(
            massOf(0.44, 0.4, 0.4, { x, y: lift, rows: 2, columns: 2, sides: 2 }),
            put(roofOf(0.44, 0.4, 0.1), x, lift + 0.4, 0),
          )
        return group(
          baseOf(([0.5, 0.96, 1.2] as const)[rank], 0.56, 0.06),
          rank === 0 ? stairOf(0) : undefined,
          rank === 1 ? [stairOf(-0.24), boxOn(0.14)] : undefined,
          rank === 2 ? [stairOf(-0.36), boxOn(0), stairOf(0.36)] : undefined,
          doorAt(0.1, 0.14, rank ? 0.2 : 0.12, lift, rank === 1 ? 0.14 : 0),
        )
      },
      // 崔利克塔：細長的混凝土住宅塔，隔一層一格陽台的內側是裝飾色，分開的一座細的服務塔，每隔幾層一道空中走廊相接，服務塔頂一個往外突出的鍋爐房；中規模多幾層，大規模旁邊多一棟矮的板樓
      trellick: (rank) => {
        const lift = liftOf(0.06)
        const floors = ([7, 9, 9] as const)[rank]
        const tall = floors * 0.1
        return group(
          baseOf(rank === 2 ? 1.04 : 0.8, 0.5, 0.06),
          massOf(0.42, tall, 0.2, {
            x: 0.06,
            y: lift,
            rows: floors,
            columns: 3,
            sides: 1,
            pane: [0.07, 0.06],
          }),
          Array.from({ length: Math.floor(floors / 2) }, (_, index) =>
            bar(0.07, 0.06, 0.006, tones.tile, 0.2, lift + 0.12 + index * 0.2, 0.104),
          ),
          box(0.14, tall + 0.08, 0.14, tones.alt, -0.3, lift, -0.04),
          Array.from({ length: Math.floor(floors / 3) }, (_, index) =>
            box(0.12, 0.05, 0.06, tones.wall, -0.18, lift + (index + 1) * 0.3 - 0.05, -0.04),
          ),
          box(0.22, 0.12, 0.2, tones.wall, -0.34, lift + tall + 0.08, -0.04),
          spread(0.16, 5).map((z) =>
            bar(0.006, 0.08, 0.012, tones.frame, -0.452, lift + tall + 0.1, z - 0.04),
          ),
          put(topOf.make(0.42, 0.2), 0.06, lift + tall, 0),
          doorAt(0.1, 0.12, 0.1, lift, 0.06),
          rank === 2
            ? group(
                massOf(0.3, 0.24, 0.3, { x: 0.36, y: lift, z: 0.06, rows: 2, columns: 2 }),
                put(topOf.make(0.3, 0.3), 0.36, lift + 0.24, 0.06),
              )
            : undefined,
        )
      },
      // 垂直森林：細高的塔，每一層錯開的陽台與陽台上長著的樹；中規模起旁邊多一座矮一點的塔，大規模塔頂多一座風力機
      vforest: (rank) => {
        const lift = liftOf(0.06)
        // 一座塔：塔身、每一層一片錯開的陽台與樹
        const forestOf = (x: number, z: number, tall: number): Group => {
          const floors = Math.round(tall / 0.1)
          return group(
            massOf(0.26, tall, 0.26, {
              x,
              y: lift,
              z,
              rows: floors,
              columns: 1,
              sides: 1,
              pane: [0.08, 0.06],
            }),
            Array.from({ length: floors }, (_, index) => {
              const y = lift + (index + 1) * (tall / floors) - 0.01
              const shift = index % 2 ? 0.04 : -0.04
              return group(
                bar(0.3, 0.012, 0.32, tones.trim, x + shift, y, z),
                [-1, 1].map((side) =>
                  ball(
                    0.035,
                    index % 3 ? colors.leaf1 : colors.leaf3,
                    x + shift + side * 0.09,
                    y + 0.04,
                    z + 0.14,
                    1,
                  ),
                ),
                ball(0.03, colors.leaf2, x - shift * 2, y + 0.035, z - 0.14, 1),
              )
            }),
            put(topOf.make(0.26, 0.26), x, lift + tall, z),
          )
        }
        const tall = ([0.84, 0.96, 1.04] as const)[rank]
        return group(
          baseOf(rank ? 0.84 : 0.5, 0.56, 0.06),
          forestOf(rank ? -0.14 : 0, 0, tall),
          rank ? forestOf(0.24, 0.04, tall * 0.66) : undefined,
          doorAt(0.08, 0.12, 0.13, lift, rank ? -0.14 : 0),
          rank === 2 ? put(CROWNS.turbine(0.1), -0.14, lift + tall + topOf.rise, 0) : undefined,
        )
      },
    }

    // 大樓的輪廓：每一種收到規模 rank，照那一種風格真的大樓、宮殿或廟宇長出一棟，規模每大一種多一層或多出部位，底在 y = 0，正面朝 +z
    const HQS: Record<HqKind, (rank: Rank) => Group> = {
      // 交易所：台階的基座、粗石與壁柱的主樓、一列一列三角楣的窗，正面一排通高的愛奧尼柱廊、橫樑與三角楣，頂上齒飾簷口；大規模兩旁各多一棟矮的翼樓
      exchange: (rank) => {
        // 樓層數、主樓的高與台階的高
        const floors = rank + 2
        const height = 0.12 + floors * 0.15
        const lift = liftOf(0.08)
        return group(
          baseOf(rank === 2 ? 1.48 : 0.96, 0.74, 0.08),
          massOf(0.86, height, 0.56, {
            y: lift,
            rows: floors,
            columns: 4,
            sides: 3,
          }),
          put(topOf.make(0.86, 0.56), 0, lift + height, 0),
          columnsAt(spread(0.78, 6, 0.02), 0.34, lift, height - 0.07, 0.03),
          box(0.88, 0.07, 0.14, tones.lintel, 0, lift + height - 0.07, 0.3),
          put(ROOFS.pediment(0.88, 0.16, 0.16), 0, lift + height, 0.3),
          doorAt(0.14, 0.22, 0.28, lift),
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  massOf(0.28, height * 0.7, 0.48, {
                    x: side * 0.6,
                    y: lift,
                    rows: floors - 1,
                    columns: 1,
                    sides: 2,
                  }),
                  put(topOf.make(0.28, 0.48), side * 0.6, lift + height * 0.7, 0),
                ),
              )
            : undefined,
        )
      },
      // 巴洛克的宮殿：粉彩的長樓、凸出的中央開間與一列一列拱窗，頂上銅綠的孟莎屋頂、牛眼窗與弧形山牆，屋脊正中一座洋蔥頂的小塔；大規模兩端各多一座凸出的角閣
      palace: (rank) => {
        // 長樓的寬與高、台基的高、孟莎屋頂的簷口
        const width = ([0.9, 1.0, 1.1] as const)[rank]
        const height = ([0.34, 0.42, 0.5] as const)[rank]
        const lift = liftOf(0.06)
        const roof = lift + height
        return group(
          baseOf(width + 0.08, 0.62, 0.06),
          massOf(width, height, 0.5, {
            y: lift,
            rows: 2,
            columns: 6,
            sides: 2,
            pane: [0.07, 0.11],
          }),
          put(ROOFS.mansard(width + 0.04, 0.54, 0.26), 0, roof, 0),
          put(CROWNS.onion(0.12), 0, roof + 0.2, 0),
          doorAt(0.12, 0.18, 0.25, lift),
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  massOf(0.2, height + 0.1, 0.6, {
                    x: side * 0.5,
                    y: lift,
                    hex: tones.alt,
                    rows: 2,
                    columns: 1,
                    sides: 2,
                    pane: [0.07, 0.11],
                  }),
                  put(ROOFS.mansard(0.24, 0.64, 0.24), side * 0.5, roof + 0.1, 0),
                ),
              )
            : undefined,
        )
      },
      // 哥德的主教座堂：石的中殿與陡的石板瓦屋頂、正面山牆的玫瑰窗與尖拱的大門，兩側一排飛扶壁與小尖塔，正面兩座方塔與小尖塔的女兒牆；大規模塔頂再各一座八角的尖頂
      cathedral: (rank) => {
        // 台基的高、正面兩座塔的高與中殿的牆高
        const lift = liftOf(0.06)
        const tower = ([0.6, 0.76, 0.92] as const)[rank]
        const nave = 0.4
        return group(
          baseOf(0.8, 1.0, 0.06),
          massOf(0.44, nave, 0.8, {
            y: lift,
            z: -0.08,
            rows: 1,
            columns: 1,
            sides: 3,
            pane: [0.07, 0.2],
            floor: 0.1,
          }),
          put(ROOFS.steep(0.44, 0.84, 0.38), 0, lift + nave, -0.08),
          // 飛扶壁：中殿兩側每一跨一座石墩與小尖塔，一道斜撐到中殿的牆頂
          [-1, 1].flatMap((side) =>
            [-0.34, -0.08, 0.18].map((z) =>
              group(
                box(0.06, 0.28, 0.08, tones.trim, side * 0.36, lift, z),
                pinnacle(0.02, 0.12, tones.trim, side * 0.36, lift + 0.28, z),
                slat(
                  [side * 0.34, lift + 0.26, z],
                  [side * 0.22, lift + nave - 0.02, z],
                  0.025,
                  tones.trim,
                ),
              ),
            ),
          ),
          [-1, 1].map((side) =>
            group(
              massOf(0.22, tower, 0.22, {
                x: side * 0.2,
                y: lift,
                z: 0.3,
                rows: rank + 1,
                columns: 1,
                sides: 1,
                pane: [0.06, 0.16],
                floor: 0.28,
              }),
              put(TOPS.pinnacle.make(0.22, 0.22), side * 0.2, lift + tower, 0.3),
              rank === 2
                ? put(CROWNS.steeple(0.16), side * 0.2, lift + tower + 0.04, 0.3)
                : undefined,
            ),
          ),
          doorAt(0.14, 0.24, 0.32, lift),
        )
      },
      // 突出的木構樓房：露明木構的灰泥牆，每往上一層往前與兩側伸出一點，屋脊沿左右的陡雙坡，正面一排朝前的山牆與露明的木構，兩端成束的高煙囪
      jetty: (rank) => {
        // 樓層數與台基的高，每一層由下往上疊
        const floors = rank + 2
        const lift = liftOf(0.06)
        let y = lift
        const storeys = Array.from({ length: floors }, (_, index) => {
          const at = y
          y += 0.2
          return massOf(0.74 + index * 0.04, 0.2, 0.5 + index * 0.04, {
            y: at,
            z: index * 0.02,
            rows: 1,
            columns: 3,
            sides: 2,
            pane: [0.1, 0.09],
          })
        })
        // 最上一層的寬、深與往前伸的量，屋頂照它
        const [width, depth, z] = [
          0.74 + (floors - 1) * 0.04,
          0.5 + (floors - 1) * 0.04,
          (floors - 1) * 0.02,
        ]
        return group(
          baseOf(0.84, 0.6, 0.06),
          storeys,
          doorAt(0.12, 0.16, 0.25, lift),
          put(ridged(width + 0.06, depth + 0.06, 0.3, tones.roof), 0, y, z),
          spread(width * 0.66, rank ? 3 : 2).map((x) =>
            put(
              group(
                gable(0.24, depth / 2 + 0.06, 0.28, tones.roof),
                put(gable(0.2, 0.02, 0.24, tones.wall), 0, 0, depth / 4 + 0.041),
                bar(0.014, 0.2, 0.012, tones.timber, 0, 0, depth / 4 + 0.054),
                bar(0.14, 0.014, 0.012, tones.timber, 0, 0.08, depth / 4 + 0.054),
              ),
              x,
              y,
              z + depth / 4,
            ),
          ),
          [-1, 1].map((side) => CHIMNEYS.stack(side * (width / 2 - 0.08), y, z - 0.08, 0.34)),
        )
      },
      // 龍式的木造旅館：直板的木牆與一列一列白框的窗，很陡的雙坡朝前，山尖交叉的封簷板與龍頭；一旁一座方塔、陡的尖頂與風向標
      lodge: (rank) => {
        // 主屋的牆高、台基的高、主屋的寬深與位置、屋頂的高與簷口
        const height = ([0.34, 0.46, 0.58] as const)[rank]
        const lift = liftOf(0.06)
        const [width, depth, x] = [0.56, 0.6, -0.1]
        const pitch = 0.5
        const roof = lift + height
        // 封簷板：沿兩邊的坡伸過山尖這麼多，交叉成 X
        const [reach, over] = [width / 2 + 0.05, 0.24]
        return group(
          baseOf(0.86, 0.72, 0.06),
          massOf(width, height, depth, {
            x,
            y: lift,
            rows: rank + 1,
            columns: 2,
            sides: 2,
            floor: 0.18,
          }),
          put(gable(width + 0.1, depth + 0.1, pitch, tones.roof), x, roof, 0),
          [-1, 1].flatMap((end) =>
            [-1, 1].map((side) =>
              slat(
                [x + side * reach, roof, end * (depth / 2 + 0.05)],
                [x - side * reach * over, roof + pitch * (1 + over), end * (depth / 2 + 0.05)],
                0.02,
                tones.trim,
              ),
            ),
          ),
          [-1, 1].map((end) =>
            dragonOf(0.12, x, roof + pitch - 0.02, end * (depth / 2 + 0.05), end > 0 ? 0 : Math.PI),
          ),
          doorAt(0.1, 0.16, depth / 2, lift, x),
          massOf(0.2, height + 0.26, 0.2, {
            x: 0.3,
            y: lift,
            z: 0.16,
            rows: rank + 2,
            columns: 1,
            sides: 1,
            pane: [0.06, 0.09],
          }),
          put(topOf.make(0.2, 0.2), 0.3, lift + height + 0.26, 0.16),
          put(CROWNS.vane(0.24), 0.3, lift + height + 0.26 + topOf.rise, 0.16),
        )
      },
      // 喬治亞式的宅邸：雨淋板的主樓與白色的轉角板、兩列白框的上下窗與深綠的百葉，四坡頂與三扇老虎窗，兩端高的紅磚煙囪，屋脊正中一座白色的小亭；正面白柱的門廊與三角楣；大規模兩旁各多一棟矮的翼樓
      mansion: (rank) => {
        // 主樓的牆高、台基的高與四坡頂的簷口
        const height = ([0.34, 0.42, 0.5] as const)[rank]
        const lift = liftOf(0.06)
        const roof = lift + height
        return group(
          baseOf(rank === 2 ? 1.5 : 0.96, 0.66, 0.06),
          massOf(0.86, height, 0.5, {
            y: lift,
            rows: 2,
            columns: 4,
            sides: 2,
            pane: [0.08, 0.1],
          }),
          put(hipped(0.94, 0.58, 0.24, 0.3, tones.roof), 0, roof, 0),
          [-1, 0, 1].map((x) =>
            put(
              group(
                box(0.1, 0.1, 0.12, tones.trim, 0, -0.02, -0.06),
                put(gable(0.13, 0.14, 0.06, tones.roof), 0, 0.08, -0.06),
                windowsAt(1, 1, 0.05, 0.05, 0, 0, 0, 0),
              ),
              x * 0.28,
              roof + 0.06,
              0.2,
            ),
          ),
          [-1, 1].map((side) =>
            group(
              box(0.1, 0.42, 0.16, tones.chimney, side * 0.36, roof - 0.06, 0),
              box(0.13, 0.03, 0.19, shade(tones.chimney, 0.85), side * 0.36, roof + 0.36, 0),
            ),
          ),
          put(CROWNS.cupola(0.22), 0, roof + 0.24, 0),
          columnsAt(spread(0.3, 4), 0.32, lift, height * 0.86, 0.022),
          put(ROOFS.pediment(0.38, 0.16, 0.12), 0, lift + height * 0.86, 0.3),
          doorAt(0.1, 0.18, 0.25, lift),
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  massOf(0.3, height * 0.7, 0.4, {
                    x: side * 0.62,
                    y: lift,
                    rows: 1,
                    columns: 1,
                    sides: 2,
                    pane: [0.08, 0.1],
                  }),
                  put(
                    hipped(0.34, 0.44, 0.14, 0.2, tones.roof),
                    side * 0.62,
                    lift + height * 0.7,
                    0,
                  ),
                ),
              )
            : undefined,
        )
      },
      // 錯落的白屋：一塊一塊往後往上疊的白色灰泥方塊與圓潤的女兒牆、藍色的門窗與九重葛，最高的一塊頂上藍色的圓頂與白色的十字，正面一面開著鐘洞的白色鐘牆，屋頂平台上的花架
      cubes: (rank) => {
        // 每一塊的 [x, 底, z, 寬, 高, 深]，規模每大一種多疊一塊
        const blocks = (
          [
            [0, 0, 0.1, 0.84, 0.3, 0.52],
            [-0.16, 0.3, -0.04, 0.5, 0.24, 0.4],
            [0.18, 0.3, -0.1, 0.36, 0.38, 0.32],
            [-0.2, 0.54, -0.08, 0.3, 0.2, 0.3],
          ] as const
        ).slice(0, rank + 2)
        // 頂上有圓頂的那一塊：小規模是第二塊，其餘是第三塊
        const [dx, dy, dz, , dh] = blocks[rank ? 2 : 1] ?? [0, 0, 0, 0, 0, 0]
        // 第一塊的屋頂平台，鐘牆與花架站在上面
        const terrace = 0.3 + topOf.rise
        return group(
          blocks.map(([x, y, z, width, height, depth]) =>
            group(
              massOf(width, height, depth, {
                x,
                y,
                z,
                rows: 1,
                columns: Math.max(1, Math.round(width / 0.28)),
                sides: 1,
                pane: [0.07, 0.1],
                floor: y ? 0 : 0.12,
              }),
              put(topOf.make(width, depth), x, y + height, z),
            ),
          ),
          put(CROWNS.dome(0.16), dx, dy + dh + topOf.rise, dz),
          // 鐘牆：最前一塊的正面，一片圓頂的白牆與深色的鐘洞，洞前各一顆鐘
          put(
            group(
              face('round', 0.26, 0.24, 0.04, tones.wall),
              [-1, 1].map((side) =>
                group(
                  put(face('round', 0.06, 0.09, 0.044, colors.ink), side * 0.06, 0.08, 0),
                  turned('bell', 0.022, 0.03, colors.gold, side * 0.06, 0.1, 0.026),
                ),
              ),
            ),
            0.24,
            terrace,
            0.34,
          ),
          put(PORCHES.pergola(0.3, 0.18, 0.16), -0.26, terrace, 0.24),
          doorAt(0.1, 0.18, 0.36, 0),
        )
      },
      // 卡斯巴：沙色往上微收的厚牆主樓與一圈階梯城垛，四角更高、收分更多的方塔，塔頂的城垛與一道彩磚的帶；正面馬蹄拱的大門與小窗；中規模起主樓頂上一座綠瓦的四角攢尖
      kasbah: (rank) => {
        // 主樓的高與四角方塔的高
        const height = ([0.38, 0.48, 0.58] as const)[rank]
        const tower = height + 0.2
        return group(
          frustum(0.64, 0.54, height, 0.06, tones.wall),
          put(merlonRing(0.6, 0.5), 0, height, 0),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              group(
                frustum(0.2, 0.2, tower, 0.16, tones.alt, dx * 0.32, 0, dz * 0.27),
                bar(0.18, 0.03, 0.18, tones.tile, dx * 0.32, tower - 0.09, dz * 0.27),
                put(merlonRing(0.16, 0.16), dx * 0.32, tower, dz * 0.27),
              ),
            ),
          ),
          windowsAt(2, 1, 0.07, 0.1, 0.27, height * 0.55, 0.26, 0),
          doorAt(0.14, 0.22, 0.27, 0),
          rank ? put(hipped(0.3, 0.3, 0.16, 0, tones.roof), 0, height + 0.04, 0) : undefined,
        )
      },
      // 長屋：高腳撐起的木板地、編竹的牆與一排百葉窗，屋脊中間下凹、兩端往上翹成尖角的茅草鞍頂；中規模起正面多一座朝前的小鞍頂，大規模兩端各多一段矮的翼與鞍頂
      longhouse: (rank) => {
        // 高腳的高、牆高與鞍頂的簷口
        const lift = liftOf(0.08)
        const wall = 0.26
        const roof = lift + wall

        // 翹角的鞍頂：屋脊沿 x，中間低、兩端往上翹，兩端各一根往外斜伸的尖角
        const horned = (length: number, depth: number, height: number): Group => {
          const rise = (x: number, z: number): number =>
            height *
            (0.68 + 0.7 * Math.abs((2 * x) / length) ** 3) *
            Math.max(0, 1 - Math.abs(z) / (depth / 2)) ** 0.9
          return group(
            put(
              sheet(
                `horn${cacheKeyOf([length, depth, height])}`,
                length,
                depth,
                0.03,
                rise,
                tones.roof,
                [24, 8],
              ),
              0,
              0.03,
              0,
            ),
            [-1, 1].map((side) => {
              const horn = put(
                cylinder(0, 0.016, 0.16, tones.ridge, 0, 0, 0, 6),
                (side * length) / 2 + side * 0.03,
                height * 1.38 + 0.03,
                0,
              )
              horn.rotation.z = -side * 0.7
              return horn
            }),
          )
        }
        // 中規模起正面朝前的小鞍頂：屋脊轉成沿 z
        const front = rank ? put(group(horned(0.5, 0.36, 0.26)), 0, roof - 0.02, 0.18) : undefined
        if (front) {
          front.rotation.y = Math.PI / 2
        }
        return group(
          baseOf(0.9, 0.52, 0.08),
          massOf(0.84, wall, 0.46, {
            y: lift,
            rows: 1,
            columns: 4,
            sides: 2,
            pane: [0.08, 0.1],
          }),
          put(horned(1.04, 0.66, 0.3), 0, roof, 0),
          front,
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  massOf(0.26, wall * 0.8, 0.4, {
                    x: side * 0.56,
                    y: lift,
                    rows: 1,
                    columns: 1,
                    sides: 1,
                  }),
                  put(horned(0.36, 0.5, 0.22), side * 0.6, lift + wall * 0.8, 0),
                ),
              )
            : undefined,
          doorAt(0.1, 0.16, 0.23, lift),
        )
      },
      // 城樓：往上微收的灰磚城台與一圈垛口，正面一排圓拱的城門洞；台上紅柱白牆的城樓、下層一圈出簷、上層出簷深的廡殿頂與斗栱，成重簷；大規模兩端各一座往前凸出的闕樓
      citygate: (rank) => {
        // 城台的高、灰磚的顏色與城樓的底
        const wall = ([0.3, 0.34, 0.38] as const)[rank]
        const brick = blend(colors.rock, colors.slate, 0.25)
        const hall = wall + 0.03
        return group(
          frustum(1.0, 0.5, wall, 0.08, brick),
          (rank ? [-0.26, 0, 0.26] : [0]).map((x) =>
            put(face('round', x ? 0.1 : 0.13, x ? 0.16 : 0.2, 0.02, colors.ink), x, 0, 0.245),
          ),
          around(0.92, 0.46, 0.08).map(([x, z, turn]) => {
            const crenel = bar(0.04, 0.04, 0.02, shade(brick, 0.9), x, wall, z)
            crenel.rotation.y = turn
            return crenel
          }),
          box(0.7, 0.03, 0.36, tones.base, 0, wall, 0),
          massOf(0.6, 0.18, 0.28, {
            y: hall,
            rows: 1,
            columns: 3,
            sides: 1,
            pane: [0.08, 0.12],
          }),
          put(TOPS.eave.make(0.6, 0.28), 0, hall + 0.18, 0),
          massOf(0.44, 0.12, 0.2, { y: hall + 0.24, rows: 0 }),
          put(ROOFS.hip(0.44, 0.2, 0.18), 0, hall + 0.36, 0),
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  frustum(0.2, 0.2, wall + 0.1, 0.1, brick, side * 0.56, 0, 0.12),
                  box(0.14, 0.1, 0.14, tones.wall, side * 0.56, wall + 0.1, 0.12),
                  put(hipRoof(0.24, 0.24, 0.1), side * 0.56, wall + 0.2, 0.12),
                ),
              )
            : undefined,
        )
      },
      // 土樓：圓形的夯土外牆，下段沒有窗、上段一圈一圈的小窗，正面石框的大門；頂上一圈內外兩坡、出簷深的瓦頂，中間露出天井，天井正中一座燕尾脊的祖堂；規模愈大愈高、愈寬
      tulou: (rank) => {
        // 外牆的半徑與高、夯土的顏色、天井的半徑
        const radius = ([0.42, 0.48, 0.54] as const)[rank]
        const height = ([0.28, 0.36, 0.44] as const)[rank]
        const earth = blend(colors.wall, colors.amber, 0.3)
        const inner = radius * 0.56
        // 一圈瓦頂：外坡由伸出牆外的簷口升到屋脊，內坡由屋脊降到天井，各是一圈薄的斜面
        const ridge = (inner + radius) / 2 + 0.03
        const slopes = (
          [
            [radius + 0.08, -0.02, ridge, 0.07],
            [ridge, 0.07, inner, 0.01],
          ] as const
        ).map(
          ([r0, y0, r1, y1]) =>
            new Mesh(
              geometry(
                `ringroof${cacheKeyOf([r0, y0, r1, y1])}`,
                () => new LatheGeometry([new Vector2(r0, y0), new Vector2(r1, y1)], 32),
              ),
              clay(tones.roof),
            ),
        )
        return group(
          cylinder(radius, radius, height, earth, 0, 0, 0, 32),
          slopes.map((slope) => put(slope, 0, height, 0)),
          cylinder(
            inner - 0.005,
            inner - 0.005,
            0.012,
            shade(earth, 0.55),
            0,
            height - 0.006,
            0,
            24,
          ),
          [0.55, 0.78].flatMap((ratio) =>
            anglesAround(16).map((angle) => {
              const pane = bar(
                0.03,
                0.045,
                0.02,
                tones.window,
                Math.sin(angle) * radius,
                height * ratio,
                Math.cos(angle) * radius,
              )
              pane.rotation.y = angle
              return pane
            }),
          ),
          doorAt(0.12, 0.18, radius, 0),
          put(CROWNS.ridge(0.1), 0, height, 0),
        )
      },
      // 天守：往上收的石垣，一層比一層小的白牆與深色的腰板，每一層一圈出簷的屋頂，正面交錯的千鳥破風與唐破風，最上層的入母屋與兩端金色的鯱
      keep: (rank) => {
        // 層數、石垣的高與顏色，每一層由石垣往上疊
        const floors = rank + 3
        const base = 0.2
        const stone = blend(colors.rock, colors.wallShade, 0.2)
        let y = base
        const levels = Array.from({ length: floors }, (_, index) => {
          // 這一層的寬與深、底，最上層不加出簷，屋頂另外給入母屋
          const [width, depth] = [0.66 - index * 0.09, 0.54 - index * 0.07]
          const at = y
          y += 0.16
          const last = index === floors - 1
          return group(
            massOf(width, 0.13, depth, {
              y: at,
              rows: 1,
              columns: Math.max(1, Math.round(width / 0.18)),
              sides: Math.max(1, Math.round(depth / 0.18)),
              pane: [0.05, 0.05],
            }),
            last ? undefined : put(hipRoof(width + 0.12, depth + 0.12, 0.07), 0, at + 0.13, 0),
            !last && index % 2 === 0
              ? put(gable(0.2, 0.14, 0.1, tones.roof), 0, at + 0.14, depth / 2 - 0.02)
              : undefined,
            !last && index === 1
              ? put(karaOf(0.2, 0.06, 0.1), 0, at + 0.12, depth / 2 + 0.07)
              : undefined,
          )
        })
        // 最上層的寬與深，入母屋照它
        const [width, depth] = [0.66 - (floors - 1) * 0.09, 0.54 - (floors - 1) * 0.07]
        const roof = y - 0.03
        return group(
          frustum(0.78, 0.66, base, 0.14, stone),
          levels,
          put(ROOFS.irimoya(width + 0.04, depth + 0.04, 0.2), 0, roof, 0),
          [-1, 1].map((side) => {
            const fish = put(
              cylinder(0.004, 0.018, 0.05, tones.ornament, 0, 0, 0, 6),
              side * width * 0.27,
              roof + 0.22,
              0,
            )
            fish.rotation.z = side * 0.4
            return fish
          }),
        )
      },
      // 塔門的神殿：門的兩旁各一座往上收的梯形高塔，塔頂外撇的凹弧簷口，正面一道彩繪的浮雕帶與兩根帶著旗的旗桿；中間較矮的門樓與塔門式的門；後面一座平頂的多柱廳；大規模門前一對方尖碑
      pylon: (rank) => {
        // 塔門的高與台階的高
        const height = ([0.5, 0.62, 0.74] as const)[rank]
        const lift = liftOf(0.04)

        // 一座塔門的塔：收分的梯形塔、凹弧簷口、浮雕帶與兩根旗桿
        const tower = (side: number): Group => {
          const x = side * 0.26
          // 收分的塔在一個高的前緣
          const front = (y: number): number => 0.12 + 0.1 * (1 - (0.2 * y) / height)
          return group(
            frustum(0.36, 0.2, height, 0.2, tones.wall, x, lift, 0.12),
            put(TOPS.cavetto.make(0.29, 0.16), x, lift + height, 0.12),
            bar(
              0.22,
              0.14,
              0.006,
              tones.tile,
              x,
              lift + height * 0.4,
              front(height * 0.47) + 0.004,
            ),
            [-0.09, 0.09].map((dx) =>
              group(
                cylinder(0.006, 0.008, height + 0.16, tones.post, x + dx, lift, front(0) + 0.02, 6),
                bar(
                  0.05,
                  0.026,
                  0.004,
                  tones.tile,
                  x + dx + 0.026,
                  lift + height + 0.1,
                  front(0) + 0.02,
                ),
              ),
            ),
          )
        }
        return group(
          baseOf(0.9, 0.7, 0.04),
          [-1, 1].map(tower),
          box(0.16, height * 0.64, 0.16, tones.trim, 0, lift, 0.12),
          put(TOPS.cavetto.make(0.16, 0.14), 0, lift + height * 0.64, 0.12),
          doorAt(0.1, 0.2, 0.2, lift),
          massOf(0.76, height * 0.5, 0.36, {
            y: lift,
            z: -0.18,
            rows: 0,
            hex: tones.inner,
          }),
          put(TOPS.cavetto.make(0.76, 0.36), 0, lift + height * 0.5, -0.18),
          rank === 2
            ? [-1, 1].map((side) => put(CROWNS.obelisk(0.16), side * 0.14, lift, 0.42))
            : undefined,
        )
      },
      // 大圓頂的教堂：磚石相間的方殿與盲拱的簷帶，四角厚的扶壁塊；正中一圈開窗的矮鼓座、低的鉛灰大圓頂，前後各一片低一階的半圓頂；中規模起半圓頂兩旁再各一片小的；規模愈大圓頂愈大
      greatdome: (rank) => {
        // 大圓頂的半徑、台基的高、方殿的牆高與邊長、屋面
        const radius = ([0.26, 0.3, 0.34] as const)[rank]
        const lift = liftOf(0.06)
        const [body, side] = [0.32, 0.76 + rank * 0.06]
        const roof = lift + body

        // 半圓頂：半個半球，圓的一面朝 +z，轉 turn 之後擺到 (x, y, z)
        const halfDome = (size: number, x: number, y: number, z: number, turn: number): Mesh => {
          const shell = put(
            new Mesh(
              shape('SphereGeometry', size, 24, 10, 0, Math.PI, 0, Math.PI / 2),
              clay(tones.dome),
            ),
            x,
            y,
            z,
          )
          shell.rotation.y = turn
          return shell
        }
        // 大圓頂：壓低的半球，站在開窗的鼓座上
        const dome = hemisphere(radius, tones.dome, 0, roof + 0.12, 0)
        dome.scale.y = 0.72
        return group(
          baseOf(side + 0.2, side + 0.2, 0.06),
          massOf(side, body, side, {
            y: lift,
            rows: 2,
            columns: 3,
            sides: 3,
            pane: [0.08, 0.08],
          }),
          put(topOf.make(side, side), 0, roof, 0),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              box(0.16, body + 0.1, 0.16, tones.alt, (dx * side) / 2, lift, (dz * side) / 2),
            ),
          ),
          [0, Math.PI].map((turn) =>
            halfDome(radius * 0.6, 0, roof, Math.cos(turn) * radius * 0.7, turn),
          ),
          rank
            ? [0, Math.PI].flatMap((turn) =>
                [-1, 1].map((dx) =>
                  halfDome(
                    radius * 0.3,
                    dx * radius * 0.55,
                    roof,
                    Math.cos(turn) * radius * 1.0,
                    turn,
                  ),
                ),
              )
            : undefined,
          cylinder(radius * 1.02, radius * 1.04, 0.12, tones.wall, 0, roof, 0, 24),
          anglesAround(16).map((angle) => {
            const light = bar(
              0.022,
              0.05,
              0.01,
              tones.window,
              Math.sin(angle) * radius * 1.03,
              roof + 0.035,
              Math.cos(angle) * radius * 1.03,
            )
            light.rotation.y = angle
            return light
          }),
          cylinder(radius * 1.08, radius * 1.08, 0.02, tones.trim, 0, roof + 0.11, 0, 24),
          dome,
          [0, 45, 90, 135].map((deg) => {
            const rib = put(ring(radius * 1.005, 0.006, tones.trim, Math.PI), 0, roof + 0.12, 0)
            rib.rotation.y = MathUtils.degToRad(deg)
            rib.scale.y = 0.72
            return rib
          }),
          ball(0.02, tones.ornament, 0, roof + 0.12 + radius * 0.72, 0, 1),
        )
      },
      // 木造的教堂：原木的方殿與帽形的山牆帶，十字的四臂各一道桶形屋頂；中規模起上面一層一層往上收的八角木塔，每一層的腳下每一個角一顆彩色的洋蔥頂；最上面一大四小的洋蔥頂
      onions: (rank) => {
        // 台基的高、方殿的牆高，上面的東西由屋面往上疊
        const lift = liftOf(0.06)
        const body = 0.28
        let y = lift + body + topOf.rise
        // 十字的兩道桶形屋頂
        const arms = [0, Math.PI / 2].map((turn) => {
          const arm = put(group(ROOFS.onion(0.7, 0.26, 0.2)), 0, y, 0)
          arm.rotation.y = turn
          return arm
        })
        // 八角的木塔：每一層從下一層的屋頂長出來，腳下的每一個斜角一顆洋蔥頂
        const tiers = (
          [
            [0.22, 0.18],
            [0.16, 0.15],
          ] as const
        )
          .slice(0, rank)
          .map(([radius, height], index) => {
            const at = y
            y += height
            return group(
              cylinder(radius, radius * 1.05, height, tones.wall, 0, at, 0, 8),
              anglesAround(4, Math.PI / 4).map((angle, corner) =>
                onionOf(
                  0.04,
                  0.04,
                  (index + corner) % 2 ? tones.tile : tones.roof,
                  Math.cos(angle) * radius * 1.2,
                  at,
                  Math.sin(angle) * radius * 1.2,
                ),
              ),
            )
          })
        return group(
          baseOf(0.82, 0.82, 0.06),
          massOf(0.6, body, 0.6, {
            y: lift,
            rows: 1,
            columns: 2,
            sides: 2,
            floor: 0.16,
          }),
          put(topOf.make(0.6, 0.6), 0, lift + body, 0),
          arms,
          tiers,
          put(CROWNS.kremlin(0.26), 0, y, 0),
          doorAt(0.12, 0.16, 0.3, lift),
        )
      },
      // 陵墓：紅砂岩的台基上白色大理石的高台，方的主殿與正面方框裡的尖拱大門，屋頂四角的小亭，正中的高鼓座與球根圓頂；中規模起高台四角各一座宣禮塔，大規模宣禮塔更高
      mausoleum: (rank) => {
        // 台基的高、大理石高台的頂、主殿的牆高與屋面
        const lift = liftOf(0.06)
        const deck = lift + 0.08
        const body = 0.34
        const roof = deck + body

        // 一座宣禮塔：白色往上收的細圓塔、三圈陽台，頂上的小亭與球根圓頂
        const minaret = (x: number, z: number): Group => {
          const height = rank === 2 ? 0.66 : 0.54
          return group(
            cylinder(0.024, 0.032, height, tones.wall, x, deck, z, 10),
            [0.4, 0.75, 1].map((ratio) =>
              cylinder(0.045, 0.045, 0.018, tones.trim, x, deck + height * ratio - 0.018, z, 10),
            ),
            cylinder(0.016, 0.016, 0.05, tones.wall, x, deck + height, z, 8),
            cylinder(0.05, 0.05, 0.012, tones.trim, x, deck + height + 0.05, z, 10),
            turned('bulb', 0.04, 0.06, tones.dome, x, deck + height + 0.062, z),
          )
        }
        return group(
          baseOf(1.0, 1.0, 0.06),
          box(0.94, 0.08, 0.94, tones.wall, 0, lift, 0),
          massOf(0.56, body, 0.56, {
            y: deck,
            rows: 2,
            columns: 0,
            sides: 2,
            pane: [0.06, 0.1],
          }),
          doorAt(0.16, 0.26, 0.28, deck),
          put(topOf.make(0.56, 0.56), 0, roof, 0),
          cylinder(0.18, 0.19, 0.12, tones.wall, 0, roof + topOf.rise, 0, 16),
          put(CROWNS.bulb(0.26), 0, roof + topOf.rise + 0.1, 0),
          rank
            ? [-1, 1].flatMap((dx) => [-1, 1].map((dz) => minaret(dx * 0.42, dz * 0.42)))
            : undefined,
        )
      },
      // 宮殿：十字形的白牆殿身與金飾，前後左右各一座橘綠相疊、金邊與鴟尾的多層山牆屋頂，十字交叉的正中一座金色的尖塔：一層一層往上收的方台、鐘形塔與細長的尖
      prasat: (rank) => {
        // 台基的高、殿身的高與屋面、尖塔的大小
        const lift = liftOf(0.06)
        const body = ([0.28, 0.32, 0.36] as const)[rank]
        const roof = lift + body
        const spire = ([0.16, 0.22, 0.28] as const)[rank]
        // 尖塔的方台：由十字交叉的屋脊往上，一層比一層小
        let y = roof + 0.26
        const tiers = [0.2, 0.16, 0.12].map((width, index) => {
          const at = y
          y += 0.06
          return box(width, 0.06, width, index % 2 ? tones.wall : tones.band, 0, at, 0)
        })
        // 左右的那一座多層山牆屋頂：轉九十度，山牆朝左右
        const across = put(group(ROOFS.tiered(0.36, 0.86, 0.3)), 0, roof, 0)
        across.rotation.y = Math.PI / 2
        return group(
          baseOf(0.92, 0.92, 0.06),
          massOf(0.82, body, 0.36, {
            y: lift,
            rows: 1,
            columns: 3,
            sides: 1,
            pane: [0.06, 0.12],
          }),
          massOf(0.36, body, 0.82, {
            y: lift,
            rows: 1,
            columns: 1,
            sides: 3,
            pane: [0.06, 0.12],
            floor: 0.2,
          }),
          put(ROOFS.tiered(0.36, 0.86, 0.3), 0, roof, 0),
          across,
          tiers,
          put(CROWNS.chedi(spire), 0, y, 0),
          doorAt(0.12, 0.18, 0.41, lift),
        )
      },
      // 布達拉宮：兩翼往上收的白色厚牆與一列一列黑框的梯形窗、頂上的邊瑪牆帶與經幡，正中一座更高、暗紅色的收分方樓與它頂上的金頂小殿，正面斜上的白色階梯；大規模前面多一道矮的白牆台
      potala: (rank) => {
        // 白宮的高、紅宮的顏色與高
        const height = ([0.34, 0.44, 0.54] as const)[rank]
        const red = blend(colors.brick, colors.coral, 0.25)
        const centre = height + 0.24
        return group(
          frustum(1.0, 0.5, height, 0.1, tones.wall),
          put(topOf.make(0.9, 0.45), 0, height, 0),
          [-1, 1].map((side) =>
            windowsAt(2, 2, 0.06, 0.08, 0.243, height * 0.3, 0.14, height * 0.36, side * 0.34),
          ),
          frustum(0.4, 0.4, centre, 0.12, red, 0, 0, -0.02),
          windowsAt(2, 1, 0.06, 0.08, 0.17, height + 0.06, 0.14, 0),
          put(topOf.make(0.35, 0.35), 0, centre, -0.02),
          put(ROOFS.golden(0.3, 0.3, 0.3), 0, centre + topOf.rise, -0.02),
          [-1, 1].map((side) =>
            slat([side * 0.47, 0.02, 0.26], [side * 0.22, height * 0.6, 0.24], 0.035, colors.wall),
          ),
          [-1, 1].map((side) => put(CROWNS.banner(0.12), side * 0.4, height + topOf.rise, 0)),
          rank === 2 ? frustum(1.16, 0.2, 0.16, 0.06, tones.wall, 0, 0, 0.32) : undefined,
        )
      },
      // 運河屋：一排窄高的磚造屋，每一棟不同的磚色與白框的上下窗、綠色的門，山牆輪流是階梯形、頸形與鐘形，山尖一根吊貨的白樑；規模每大一種多一棟
      canal: (rank) => {
        // 幾棟與一棟的寬；每一棟輪流用的磚色、高與山牆的輪廓
        const count = rank + 3
        const width = 0.25
        const hexes = [tones.wall, tones.alt, tones.inner, blend(tones.wall, colors.wall, 0.35)]
        const heights = [0.62, 0.72, 0.56, 0.68, 0.76]
        const gables = [stepped(width, 0.26, 3), neckOf(width, 0.26), bellOf(width, 0.26)]
        return group(
          Array.from({ length: count }, (_, index) => {
            // 這一棟的中心、高與磚色，一排以中間為準
            const x = (index - (count - 1) / 2) * width
            const [height, hex] = [heights[index] ?? 0, hexes[index % hexes.length] ?? tones.wall]
            return group(
              massOf(width - 0.004, height, 0.5, {
                x,
                hex,
                rows: 3,
                columns: 1,
                sides: index === count - 1 ? 2 : 0,
                pane: [0.08, 0.1],
                floor: 0.16,
              }),
              put(
                standOf(
                  `canal${index % 3}${cacheKeyOf([width])}`,
                  gables[index % 3] ?? [],
                  0.03,
                  hex,
                ),
                x,
                height,
                0.235,
              ),
              put(gable(width - 0.01, 0.46, 0.22, tones.roof), x, height, -0.01),
              bar(0.016, 0.016, 0.07, tones.trim, x, height + 0.17, 0.27),
              doorAt(0.08, 0.14, 0.25, 0, x),
            )
          }),
        )
      },
      // 金字形的退縮大樓：對稱往上收的一段段樓，每一段四面通高的直紋與一道金帶，最上面一座方塔、鋸齒的女兒牆與一面裝飾色的旗；正面旭日的門與雨遮
      ziggurat: (rank) => {
        // 每一段的 [寬, 高, 深]，由地面往上疊，規模每大一種多一段
        let y = 0
        const levels = (
          [
            [0.92, 0.26, 0.62],
            [0.72, 0.22, 0.5],
            [0.52, 0.2, 0.4],
            [0.34, 0.2, 0.3],
          ] as const
        )
          .slice(0, rank + 2)
          .map(([width, height, depth]) => {
            const at = y
            y += height
            return group(
              massOf(width, height, depth, {
                y: at,
                rows: 1,
                columns: Math.round(width / 0.16),
                sides: Math.round(depth / 0.16),
                pane: [0.06, 0.1],
                floor: at ? 0 : 0.12,
              }),
              bar(width + 0.012, 0.016, depth + 0.012, tones.band, 0, at + height - 0.016, 0),
            )
          })
        return group(
          levels,
          massOf(0.2, 0.22, 0.2, { y, rows: 0 }),
          put(topOf.make(0.2, 0.2), 0, y + 0.22, 0),
          cylinder(0.005, 0.006, 0.24, colors.ink, 0, y + 0.22 + topOf.rise, 0, 6),
          bar(0.08, 0.05, 0.004, accent, 0.042, y + 0.38 + topOf.rise, 0),
          doorAt(0.14, 0.12, 0.31, 0),
          put(PORCHES.canopy(0.3, 0.1, 0.16), 0, 0, 0.35),
        )
      },
      // 巨石陣：一片草地的圓台，外圈一圈立石頂著連續的石楣，內圈排成馬蹄形的三石塔，開口朝前；中規模起外面多一圈土堤與溝，大規模多一塊歪斜的踵石與通往中心的石道
      stonehenge: (rank) => {
        const lift = 0.04
        const [outer, uprights] = [0.42, 18]
        // 一座三石塔：兩塊立石與頂上的一塊橫石，朝著圓心
        const trilithonOf = (angle: number, reach: number, tall: number): Group => {
          const one = put(
            group(
              [-1, 1].map((side) => box(0.05, tall, 0.05, tones.pillar, side * 0.04, 0, 0)),
              box(0.14, 0.035, 0.06, tones.lintel, 0, tall, 0),
            ),
            Math.sin(angle) * reach,
            lift,
            Math.cos(angle) * reach,
          )
          one.rotation.y = angle
          return one
        }
        // 大規模的踵石：圓台外歪斜的一塊立石，正面刻一組裝飾色的螺旋紋
        const heel = put(
          group(
            box(0.07, 0.18, 0.06, tones.alt),
            put(ring(0.024, 0.005, tones.tile, Math.PI * 1.6), 0, 0.12, 0.032),
          ),
          0.15,
          lift,
          0.5,
        )
        heel.rotation.z = 0.2
        return group(
          cylinder(0.58, 0.6, lift, colors.leaf2, 0, 0, 0, 32),
          anglesAround(uprights).map((angle, index) => {
            const stone = box(
              0.06,
              0.26,
              0.045,
              tones.pillar,
              Math.sin(angle) * outer,
              lift,
              Math.cos(angle) * outer,
            )
            stone.rotation.y = angle + (index % 3) * 0.04
            return stone
          }),
          anglesAround(uprights, Math.PI / uprights).map((angle) => {
            const lintel = box(
              0.15,
              0.03,
              0.05,
              tones.lintel,
              Math.sin(angle) * outer,
              lift + 0.26,
              Math.cos(angle) * outer,
            )
            lintel.rotation.y = angle + Math.PI / 2
            return lintel
          }),
          [-1.9, -1.05, 0, 1.05, 1.9].map((turn, index) =>
            trilithonOf(Math.PI + turn * 0.62, 0.2, index === 2 ? 0.38 : 0.3),
          ),
          box(0.1, 0.03, 0.06, tones.alt, 0, lift, -0.02),
          rank
            ? [
                put(ring(0.55, 0.03, colors.leaf3), 0, lift, 0).rotateX(Math.PI / 2),
                put(ring(0.5, 0.012, shade(colors.leaf3, 0.7)), 0, lift - 0.008, 0).rotateX(
                  Math.PI / 2,
                ),
              ]
            : undefined,
          rank === 2
            ? [
                heel,
                spread(0.14, 4).flatMap((z) =>
                  [-1, 1].map((side) =>
                    box(0.04, 0.012, 0.04, tones.trim, side * 0.05, lift, 0.52 + z),
                  ),
                ),
              ]
            : undefined,
        )
      },
      // 大廟：高台上方的殿身與壁龕的牆，殿身上一座一層層往上收的方錐高塔，頂上一顆圓頂石與金罐，前面一座神獸柱的柱廳與一座臥牛的小亭；中規模起四周多一圈迴廊，大規模入口多一座瞿布羅
      vimana: (rank) => {
        const lift = liftOf(0.06)
        const [hall, z] = [0.3, -0.12]
        let y = lift + hall
        // 方錐高塔：一層層往上收的方層，每一層頂上一道飾邊
        const tiers = Array.from({ length: 13 }, (_, index) => {
          const wide = 0.4 * (1 - (0.62 * index) / 13)
          const at = y
          y += 0.045
          return group(
            box(wide, 0.045, wide, index % 2 ? tones.alt : tones.wall, 0, at, z),
            bar(wide + 0.012, 0.01, wide + 0.012, tones.trim, 0, at + 0.035, z),
          )
        })
        const dome = ball(0.07, tones.alt, 0, y + 0.03, z, 2)
        dome.scale.set(1, 0.8, 1)
        // 大規模的入口：迴廊正面的缺口立一座小的瞿布羅
        const gate = rank === 2 ? put(TOWERS.gopuram(0), 0, 0, 0.46) : undefined
        gate?.scale.setScalar(0.5)
        return group(
          baseOf(rank ? 1.0 : 0.86, rank ? 1.0 : 0.86, 0.06),
          massOf(0.44, hall, 0.44, { y: lift, z, rows: 1, columns: 1, sides: 1, floor: 0.12 }),
          tiers,
          box(0.16, 0.03, 0.16, tones.trim, 0, y, z),
          dome,
          put(CROWNS.kalasha(0.06), 0, y + 0.08, z),
          box(0.3, 0.02, 0.24, tones.base, 0, lift, 0.2),
          columnsAt([-0.12, -0.04, 0.04, 0.12], 0.3, lift + 0.02, 0.16, 0.018),
          columnsAt([-0.12, 0.12], 0.14, lift + 0.02, 0.16, 0.018),
          box(0.34, 0.03, 0.26, tones.trim, 0, lift + 0.18, 0.2),
          [-1, 1].flatMap((dx) =>
            [-1, 1].map((dz) =>
              box(0.016, 0.1, 0.016, tones.pillar, dx * 0.05, lift, 0.4 + dz * 0.04),
            ),
          ),
          pyramid(0.14, 0.05, tones.roof, 0, lift + 0.1, 0.4),
          box(0.05, 0.03, 0.03, colors.wall, 0, lift, 0.4),
          ball(0.014, colors.wall, 0, lift + 0.035, 0.425, 1),
          rank
            ? [
                box(0.94, 0.12, 0.04, tones.wall, 0, lift, -0.46),
                [-1, 1].flatMap((side) => [
                  box(0.04, 0.12, 0.94, tones.wall, side * 0.46, lift, 0),
                  box(0.32, 0.12, 0.04, tones.wall, side * 0.31, lift, 0.46),
                ]),
              ]
            : undefined,
          gate,
        )
      },
      // 傑內大清真寺：高台上長的泥牆，正面三座往上收的方塔，塔之間一排錐形的扶壁柱，滿牆伸出棕櫚木的托木，每一座塔頂一根頂著蛋的泥柱；中規模起後面多一道長的祈禱廳，大規模四周多一圈有泥錐墩的圍牆
      djenne: (rank) => {
        const lift = liftOf(0.06)
        const [wide, tall, front] = [0.9, 0.3, 0.12]
        // 一排伸出牆面的托木：沿著 x 等距，伸出 z 的那一面
        const stakesAt = (y: number, z: number, long: number): Group[] =>
          spread(long, Math.max(3, Math.round(long / 0.07)), 0.04).map((x) => {
            const stake = cylinder(0.006, 0.006, 0.05, tones.timber, 0, 0, 0, 6)
            stake.rotation.x = Math.PI / 2
            return put(group(stake), x, y, z)
          })
        return group(
          baseOf(rank === 2 ? 1.16 : 1.0, rank ? 1.0 : 0.76, 0.06),
          box(wide, tall, 0.3, tones.wall, 0, lift, front - 0.15),
          [-0.3, 0, 0.3].map((x) =>
            group(
              frustum(0.16, 0.12, 0.56, 0.32, tones.wall, x, lift, front + 0.02),
              put(CROWNS.egg(0.05), x, lift + 0.56, front + 0.02),
            ),
          ),
          [-0.42, -0.2, -0.1, 0.1, 0.2, 0.42].map((x) =>
            cylinder(0.008, 0.026, tall + 0.08, tones.trim, x, lift, front + 0.02, 8),
          ),
          [0.36, 0.66].map((ratio) => stakesAt(lift + tall * ratio, front + 0.025, wide - 0.06)),
          doorAt(0.1, 0.16, front + 0.08, lift),
          rank
            ? group(
                box(0.86, 0.22, 0.36, tones.alt, 0, lift, -0.24),
                put(TOPS.cones.make(0.86, 0.36), 0, lift + 0.22, -0.24),
                stakesAt(lift + 0.14, -0.445, 0.8),
              )
            : undefined,
          rank === 2
            ? [
                box(1.12, 0.1, 0.04, tones.trim, 0, lift, -0.46),
                [-1, 1].flatMap((side) => [
                  box(0.04, 0.1, 0.92, tones.trim, side * 0.56, lift, 0),
                  box(0.4, 0.1, 0.04, tones.trim, side * 0.36, lift, 0.46),
                  spread(0.4, 4).map((x) =>
                    cylinder(0.006, 0.02, 0.06, tones.trim, side * 0.36 + x, lift + 0.1, 0.46, 6),
                  ),
                ]),
                spread(1.08, 10).map((x) =>
                  cylinder(0.006, 0.02, 0.06, tones.trim, x, lift + 0.1, -0.46, 6),
                ),
              ]
            : undefined,
        )
      },
      // 大神廟：一層層往上收的階梯金字塔，正面兩道並排的台階與中間的欄，頂上並立朱紅與青綠的兩座神殿；中規模起台階底下兩側各一顆蛇頭，大規模金字塔前多一座圓形的祭壇與兩座火盆
      templomayor: (rank) => {
        let y = 0
        // 一層層往上收的台：每一層的寬與深
        const tiers = (
          [
            [0.86, 0.7],
            [0.72, 0.58],
            [0.58, 0.46],
            [0.44, 0.34],
          ] as const
        ).map(([wide, deep], index) => {
          const at = y
          y += 0.12
          return group(
            frustum(wide, deep, 0.12, 0.06, index % 2 ? tones.alt : tones.wall, 0, at, -0.06),
            bar(wide * 0.96, 0.012, deep * 0.96, tones.band, 0, at + 0.1, -0.06),
          )
        })
        // 並立的一座神殿：方的殿身、深色的門與頂冠
        const shrineOf = (x: number, hex: string): Group =>
          group(
            box(0.16, 0.14, 0.16, hex, x, y, -0.1),
            box(0.06, 0.09, 0.01, colors.ink, x, y, -0.02),
            put(ROOFS.crest(0.18, 0.18, 0.12), x, y + 0.14, -0.1),
          )
        // 一道台階：由地面的前緣一階一階爬到頂上的前緣，每一階是一塊由地面立起的石
        const flight = (x: number, wide: number, hex: string): Mesh[] =>
          Array.from({ length: 12 }, (_, step) =>
            bar(wide, ((step + 1) * y) / 12, 0.019, hex, x, 0, 0.31 - (step + 0.5) * 0.0158),
          )
        return group(
          tiers,
          [-1, 1].map((side) => flight(side * 0.075, 0.1, tones.trim)),
          strut([0, 0.03, 0.33], [0, y + 0.02, 0.12], 0.035, tones.alt),
          shrineOf(-0.1, tones.alt),
          shrineOf(0.1, tones.band),
          rank
            ? [-1, 1].map((side) =>
                group(
                  box(0.06, 0.06, 0.08, tones.alt, side * 0.17, 0, 0.36),
                  ball(0.01, colors.ink, side * 0.17, 0.05, 0.4, 1),
                ),
              )
            : undefined,
          rank === 2
            ? [
                cylinder(0.08, 0.09, 0.06, tones.trim, 0, 0, 0.56, 16),
                [-1, 1].map((side) => put(CROWNS.brazier(0.06), side * 0.24, 0, 0.5)),
              ]
            : undefined,
        )
      },
      // 祠堂：四周高的白牆與黑瓦的壓頂，牆裡一進一進往後升高的三座廳，每一座廳兩端層層疊起的馬頭牆；中規模起前面多一座磚雕的門樓與天井，大規模兩側多兩排廂房與一座戲台
      ancestral: (rank) => {
        const lift = liftOf(0.06)
        // 一座廳：白牆、正面的門窗與馬頭牆的屋頂
        const hallOf = (z: number, rise: number, wide: number): Group =>
          group(
            box(wide, 0.22, 0.2, tones.wall, 0, lift + rise, z),
            wallOf(wide, 0.22, 0.2, 0, lift + rise, z),
            windowsAt(2, 1, 0.07, 0.08, z + 0.1, lift + rise + 0.08, wide * 0.5, 0),
            put(roofOf(wide, 0.24, 0.12), 0, lift + rise + 0.22, z),
          )
        return group(
          baseOf(0.96, 0.96, 0.06),
          [-1, 1].flatMap((side) => [
            box(0.04, 0.3, 0.86, tones.wall, side * 0.44, lift, -0.02),
            box(0.05, 0.03, 0.88, tones.trim, side * 0.44, lift + 0.3, -0.02),
          ]),
          box(0.92, 0.3, 0.04, tones.wall, 0, lift, -0.43),
          hallOf(-0.32, 0.14, 0.6),
          hallOf(-0.06, 0.07, 0.56),
          hallOf(0.2, 0, 0.52),
          doorAt(0.12, 0.16, 0.3, lift),
          rank
            ? [
                [-1, 1].map((side) => box(0.34, 0.26, 0.04, tones.wall, side * 0.27, lift, 0.42)),
                doorAt(0.12, 0.16, 0.44, lift),
                box(0.22, 0.01, 0.06, tones.base, 0, lift, 0.36),
              ]
            : undefined,
          rank === 2
            ? [
                [-1, 1].map((side) =>
                  group(
                    box(0.1, 0.18, 0.5, tones.wall, side * 0.37, lift, -0.04),
                    put(ridged(0.12, 0.52, 0.08, tones.roof), side * 0.37, lift + 0.18, -0.04),
                  ),
                ),
                [-1, 1].flatMap((dx) =>
                  [-1, 1].map((dz) =>
                    cylinder(
                      0.01,
                      0.01,
                      0.14,
                      tones.post,
                      dx * 0.08,
                      lift + 0.04,
                      0.36 + dz * 0.04,
                      8,
                    ),
                  ),
                ),
                box(0.2, 0.04, 0.12, tones.base, 0, lift, 0.36),
                put(hipRoof(0.24, 0.16, 0.08), 0, lift + 0.18, 0.36),
              ]
            : undefined,
        )
      },
      // 慶會樓：池中的石台上一排排方石柱撐起二樓的木地板，樓上紅柱的大樓閣與八作屋頂；中規模起石台四周多一圈石欄，正面一座石橋，大規模兩側多兩座小亭
      gyeonghoeru: (rank) => {
        const [floor, upper] = [0.08, 0.26]
        const pond = blend(colors.blue, colors.glass, 0.55)
        // 一座小亭：四根紅柱與一片八作屋頂
        const kioskOf = (x: number): Group =>
          group(
            box(0.2, 0.04, 0.2, tones.base, x, 0.02, 0.06),
            [-1, 1].flatMap((dx) =>
              [-1, 1].map((dz) =>
                cylinder(0.01, 0.01, 0.14, tones.pillar, x + dx * 0.07, 0.06, 0.06 + dz * 0.07, 8),
              ),
            ),
            put(ROOFS.paljak(0.2, 0.2, 0.12), x, 0.2, 0.06),
          )
        return group(
          box(rank === 2 ? 1.3 : 1.0, 0.02, 0.86, pond),
          box(0.78, floor, 0.56, tones.base, 0, 0.02, 0),
          [-0.3, -0.1, 0.1, 0.3].flatMap((x) =>
            [-0.18, 0, 0.18].map((z) =>
              box(0.04, upper - floor, 0.04, tones.base, x, 0.02 + floor, z),
            ),
          ),
          box(0.74, 0.03, 0.5, tones.post, 0, 0.02 + upper, 0),
          columnsAt([-0.3, -0.1, 0.1, 0.3], 0.2, 0.05 + upper, 0.18, 0.016),
          columnsAt([-0.3, -0.1, 0.1, 0.3], -0.2, 0.05 + upper, 0.18, 0.016),
          bar(0.66, 0.012, 0.012, tones.band, 0, 0.12 + upper, 0.2),
          put(ROOFS.paljak(0.74, 0.5, 0.3), 0, 0.23 + upper, 0),
          rank
            ? [
                [-1, 1].flatMap((side) => [
                  bar(0.8, 0.012, 0.012, tones.trim, 0, 0.02 + floor + 0.04, side * 0.29),
                  bar(0.012, 0.012, 0.58, tones.trim, side * 0.4, 0.02 + floor + 0.04, 0),
                ]),
                around(0.8, 0.58, 0.1).map(([x, z]) =>
                  cylinder(0.006, 0.006, 0.05, tones.trim, x, 0.02 + floor, z, 6),
                ),
                strut([0, 0.03, 0.42], [0, 0.02 + floor, 0.27], 0.1, tones.base),
              ]
            : undefined,
          rank === 2 ? [-1, 1].map((side) => kioskOf(side * 0.54)) : undefined,
        )
      },
      // 薩克塞瓦曼：往後往上疊起的鋸齒形巨石城牆，牆身一塊塊大石，頂上一座伊丘草頂的圓塔；中規模起正面的牆多一道梯形的城門，大規模後面多兩座方塔
      sacsayhuaman: (rank) => {
        const lift = liftOf(0.06)
        // 一道鋸齒形的城牆：俯看是一排往前凸的尖角，往後厚 deep，往上擠出 tall
        const zigzagOf = (long: number, tall: number, z: number, deep: number): Mesh => {
          const teeth = Math.max(3, Math.round(long / 0.22))
          const step = long / teeth
          const front = Array.from({ length: teeth * 2 + 1 }, (_, index): [number, number] => [
            -long / 2 + (step * index) / 2,
            index % 2 ? -0.1 : 0,
          ])
          const outline: Array<[number, number]> = [...front, [long / 2, deep], [-long / 2, deep]]
          return put(
            extrude(`zigzag${cacheKeyOf([long, tall, deep])}`, outline, tall, tones.wall),
            0,
            lift,
            z,
          )
        }
        return group(
          baseOf(0.96, 0.9, 0.06),
          zigzagOf(0.9, 0.14, 0.26, 0.1),
          zigzagOf(0.76, 0.28, 0.08, 0.1),
          zigzagOf(0.62, 0.42, -0.1, 0.2),
          [-0.32, -0.12, 0.08, 0.28].map((x, index) =>
            box(0.1, 0.1, 0.03, index % 2 ? tones.alt : tones.trim, x, lift + 0.02, 0.33).rotateZ(
              index % 2 ? 0.05 : -0.04,
            ),
          ),
          cylinder(0.12, 0.13, 0.18, tones.wall, 0, lift + 0.42, -0.16, 16),
          cylinder(0, 0.17, 0.14, tones.roof, 0, lift + 0.6, -0.16, 16),
          rank ? put(doorOf(0.1, 0.12), 0, lift, 0.33) : undefined,
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  box(0.14, 0.5, 0.14, tones.wall, side * 0.3, lift, -0.3),
                  put(ROOFS.ichu(0.16, 0.16, 0.12), side * 0.3, lift + 0.5, -0.3),
                ),
              )
            : undefined,
        )
      },
      // 水晶宮：鑄鐵與玻璃的長廳，一格一格的鐵框，兩翼一層層退下，正中高起一道半圓筒形的玻璃拱頂與一道道鐵肋；中規模起兩端多一座小拱頂，大規模後面兩側多兩座水塔
      crystal: (rank) => {
        const lift = liftOf(0.06)
        const glass = colors.glass
        // 半圓筒形的拱頂：剖面是半圓，沿著 z 擠出，一道道鐵肋順著拱
        const vaultOf = (radius: number, long: number, x: number, y: number): Group =>
          group(
            put(
              profile(
                `crystal${cacheKeyOf([radius, long])}`,
                Array.from({ length: 13 }, (_, index): [number, number] => {
                  const angle = (Math.PI * index) / 12
                  return [Math.cos(angle) * radius, Math.sin(angle) * radius]
                }),
                long,
                radius,
                glass,
              ),
              x,
              y,
              0,
            ),
            spread(long, Math.max(3, Math.round(long / 0.06))).map((z) =>
              put(ring(radius + 0.002, 0.004, tones.pillar, Math.PI), x, y, z),
            ),
          )
        // 一段長廳：玻璃的方盒與一格一格的鐵框
        const nave = (wide: number, tall: number, deep: number, y: number): Group =>
          group(
            box(wide, tall, deep, glass, 0, y, 0),
            spread(wide, Math.max(3, Math.round(wide / 0.06))).map((x) =>
              bar(0.006, tall, deep + 0.008, tones.pillar, x, y, 0),
            ),
            bar(wide + 0.008, 0.008, deep + 0.008, tones.pillar, 0, y + tall / 2, 0),
            bar(wide + 0.012, 0.012, deep + 0.012, tones.trim, 0, y + tall - 0.006, 0),
          )
        return group(
          baseOf(rank === 2 ? 1.26 : 1.16, 0.6, 0.06),
          nave(1.08, 0.22, 0.48, lift),
          nave(0.84, 0.13, 0.34, lift + 0.22),
          nave(0.56, 0.1, 0.24, lift + 0.35),
          vaultOf(0.21, 0.54, 0, lift + 0.22),
          rank ? [-1, 1].map((side) => vaultOf(0.1, 0.38, side * 0.44, lift + 0.22)) : undefined,
          doorAt(0.12, 0.16, 0.24, lift),
          rank === 2
            ? [-1, 1].map((side) =>
                group(
                  box(0.08, 0.6, 0.08, tones.wall, side * 0.56, lift, -0.22),
                  cylinder(0.07, 0.07, 0.08, tones.alt, side * 0.56, lift + 0.6, -0.22, 12),
                  cylinder(0, 0.075, 0.06, tones.roof, side * 0.56, lift + 0.68, -0.22, 12),
                ),
              )
            : undefined,
        )
      },
      // 巴特婁之家：碎瓷牆的樓房，每一層一排面具形的陽台，正面一道起伏的波浪飾帶，底層骨形的柱，屋頂是龍背，旁邊一座頂著十字的圓塔；中規模多一層樓，大規模旁邊多一棟轉角圓起的樓
      batllo: (rank) => {
        const lift = liftOf(0.06)
        const floors = rank ? 4 : 3
        const tall = 0.14 + floors * 0.13
        // 一棟碎瓷的樓：牆、底層的柱、正面的波浪飾帶、每一層的面具陽台，頂上龍背屋頂
        const blockOf = (x: number, wide: number, stories: number): Group => {
          const height = 0.14 + stories * 0.13
          return group(
            massOf(wide, height, 0.4, {
              x,
              y: lift,
              rows: stories,
              columns: 3,
              sides: 2,
              floor: 0.14,
            }),
            columnsAt(
              spread(wide * 0.8, 4).map((dx) => x + dx),
              0.22,
              lift,
              0.14,
              0.02,
            ),
            tube(
              `batllo${cacheKeyOf([wide, stories])}`,
              spread(wide, 9).map((dx, index): Point3 => [
                x + dx,
                lift + height * 0.55 + 0.03 * Math.sin(index * 1.4),
                0.21,
              ]),
              0.012,
              tones.band,
              6,
            ),
            Array.from({ length: stories }, (_, index) =>
              spread(wide * 0.7, 3).map((dx) =>
                group(
                  bar(0.08, 0.03, 0.04, tones.trim, x + dx, lift + 0.16 + index * 0.13, 0.22),
                  disc(0.012, 0.01, colors.ink, x + dx - 0.02, lift + 0.18 + index * 0.13, 0.242),
                  disc(0.012, 0.01, colors.ink, x + dx + 0.02, lift + 0.18 + index * 0.13, 0.242),
                ),
              ),
            ),
            put(roofOf(wide + 0.04, 0.44, 0.16), x, lift + height, 0),
          )
        }
        return group(
          baseOf(rank === 2 ? 1.14 : 0.8, 0.6, 0.06),
          blockOf(rank === 2 ? -0.18 : 0, 0.5, floors),
          cylinder(
            0.06,
            0.06,
            tall + 0.12,
            tones.alt,
            (rank === 2 ? -0.18 : 0) + 0.3,
            lift,
            0.12,
            14,
          ),
          put(CROWNS.mosaicspire(0.08), (rank === 2 ? -0.18 : 0) + 0.3, lift + tall + 0.12, 0.12),
          doorAt(0.12, 0.13, 0.205, lift, rank === 2 ? -0.18 : 0),
          rank === 2
            ? group(
                blockOf(0.34, 0.3, floors - 1),
                cylinder(0.14, 0.14, 0.14 + (floors - 1) * 0.13, tones.wall, 0.42, lift, 0.08, 16),
              )
            : undefined,
        )
      },
      // 德紹校舍：白色的方盒照風車的方向接起，一翼整面黑框的玻璃帷幕，一翼架在細柱上、跨過道路成橋；中規模起多一翼高的宿舍與一格格原色的陽台，大規模每一個方盒的屋頂多一圈欄杆與露台
      dessau: (rank) => {
        const lift = liftOf(0.06)
        // 一個方盒的屋頂：大規模是這個風格的屋頂平台，其餘是平頂的收邊
        const top = (wide: number, deep: number, x: number, y: number, z: number): Group =>
          put(rank === 2 ? roofOf(wide, deep, 0.1) : topOf.make(wide, deep), x, y, z)
        return group(
          baseOf(1.12, 0.96, 0.06),
          box(0.5, 0.36, 0.34, tones.window, 0.22, lift, 0.16),
          [0.12, 0.24, 0.36].map((y) => bar(0.51, 0.008, 0.35, tones.frame, 0.22, lift + y, 0.16)),
          spread(0.48, 9).map((x) => bar(0.006, 0.36, 0.35, tones.frame, 0.22 + x, lift, 0.16)),
          box(0.5, 0.06, 0.34, tones.wall, 0.22, lift, 0.16),
          top(0.5, 0.34, 0.22, lift + 0.36, 0.16),
          massOf(0.4, 0.16, 0.18, {
            x: -0.2,
            y: lift + 0.18,
            z: 0.12,
            rows: 1,
            columns: 2,
            sides: 1,
          }),
          columnsAt([-0.36, -0.04], 0.04, lift, 0.18, 0.02),
          columnsAt([-0.36, -0.04], 0.2, lift, 0.18, 0.02),
          top(0.4, 0.18, -0.2, lift + 0.34, 0.12),
          massOf(0.3, 0.3, 0.4, { x: -0.3, y: lift, z: -0.2, rows: 2, columns: 1, sides: 2 }),
          top(0.3, 0.4, -0.3, lift + 0.3, -0.2),
          doorAt(0.1, 0.14, 0.33, lift, 0.22),
          rank
            ? group(
                massOf(0.22, 0.6, 0.18, {
                  x: 0.32,
                  y: lift,
                  z: -0.3,
                  rows: 5,
                  columns: 2,
                  sides: 1,
                }),
                Array.from({ length: 4 }, (_, index) =>
                  spread(0.16, 2).map((dx) =>
                    bar(0.05, 0.03, 0.04, tones.tile, 0.32 + dx, lift + 0.14 + index * 0.12, -0.19),
                  ),
                ),
                top(0.22, 0.18, 0.32, lift + 0.6, -0.3),
              )
            : undefined,
        )
      },
      // 倒階梯的市政廳：底下粗的方柱與通往廣場的台階，台階兩旁苔綠的植栽，上面幾層一層比一層往外伸，每一層一排深格的窗，頂上一圈密的深窗格；中規模起側面多一座凸出的塔塊，大規模前面多一片紅磚的廣場
      cityhall: (rank) => {
        const lift = liftOf(0.06)
        let y = lift + 0.18
        // 往上一層比一層寬的樓：每一層的寬、高與深
        const storeys = (
          [
            [0.62, 0.1, 0.46],
            [0.72, 0.1, 0.52],
            [0.84, 0.14, 0.6],
          ] as const
        ).map(([wide, tall, deep], index) => {
          const at = y
          y += tall
          return massOf(wide, tall, deep, {
            y: at,
            rows: 1,
            columns: Math.round(wide / (index === 2 ? 0.07 : 0.12)),
            sides: Math.round(deep / 0.12),
            pane: index === 2 ? [0.04, 0.08] : [0.07, 0.06],
          })
        })
        return group(
          baseOf(rank ? 1.24 : 0.92, rank === 2 ? 1.0 : 0.72, 0.06),
          box(0.5, 0.18, 0.36, tones.alt, 0, lift, -0.02),
          [-0.26, -0.09, 0.09, 0.26].flatMap((x) =>
            [-0.2, 0.2].map((z) => box(0.06, 0.18, 0.06, tones.pillar, x, lift, z)),
          ),
          storeys,
          put(topOf.make(0.84, 0.6), 0, y, 0),
          [0, 1, 2].map((step) =>
            box(
              0.4 - step * 0.06,
              0.03,
              0.08,
              tones.base,
              0,
              lift + step * 0.03,
              0.3 + step * 0.02,
            ),
          ),
          doorAt(0.12, 0.12, 0.16, lift),
          [-1, 1].map((side) =>
            group(
              box(0.12, 0.05, 0.08, tones.trim, side * 0.3, lift, 0.3),
              [-0.03, 0.03].map((dx) =>
                ball(0.035, tones.flower, side * 0.3 + dx, lift + 0.07, 0.3, 1),
              ),
            ),
          ),
          rank
            ? group(
                massOf(0.2, y - lift + 0.1, 0.24, {
                  x: 0.5,
                  y: lift,
                  z: -0.06,
                  rows: 4,
                  columns: 1,
                  sides: 2,
                }),
                put(topOf.make(0.2, 0.24), 0.5, y + 0.1, -0.06),
              )
            : undefined,
          rank === 2
            ? [
                box(0.96, 0.012, 0.28, colors.brick, 0, lift, 0.36),
                spread(0.9, 7).map((x) =>
                  bar(0.004, 0.014, 0.28, shade(colors.brick, 0.8), x, lift, 0.36),
                ),
              ]
            : undefined,
        )
      },
      // 生態圓頂：一片綠地上幾顆大小不一、六角格網的透明圓球連在一起，裡面長滿綠樹；中規模多一顆，大規模中間多一座細高的塔與空中步道
      biodome: (rank) => {
        const lift = liftOf(0.06)
        // 一顆圓球：底下一圈白色的座，半透明的玻璃與格網的骨架，裡面幾棵深淺不一的樹
        const domeOf = (radius: number, x: number, z: number): Group => {
          // 格網的半球：照這一顆的大小放大
          const sphere = (skin: MeshStandardMaterial): Mesh => {
            const mesh = put(new Mesh(geodesic(), skin), x, lift + radius * 0.12, z)
            mesh.scale.setScalar(radius)
            return mesh
          }
          return group(
            cylinder(radius * 1.02, radius * 1.04, radius * 0.12, tones.trim, x, lift, z, 24),
            sphere(clay(colors.glass, { transparent: true, opacity: 0.45 })),
            sphere(clay(tones.trim, { wireframe: true })),
            (
              [
                [0, 0, 0.5, colors.leaf1],
                [0.4, 0.3, 0.32, colors.leaf2],
                [-0.38, -0.2, 0.36, colors.leaf3],
                [0.1, -0.45, 0.3, colors.leaf2],
              ] as const
            ).map(([u, v, size, hex]) =>
              ball(radius * size, hex, x + u * radius, lift + radius * 0.3, z + v * radius, 1),
            ),
          )
        }
        return group(
          baseOf(1.0, 0.86, 0.06),
          domeOf(0.3, -0.12, -0.06),
          domeOf(0.2, 0.28, 0.12),
          rank ? domeOf(0.16, -0.3, 0.3) : undefined,
          rank === 2
            ? [
                cylinder(0.03, 0.04, 0.9, tones.wall, 0.16, lift, -0.24, 12),
                box(0.12, 0.04, 0.12, tones.trim, 0.16, lift + 0.86, -0.24),
                strut([0.16, lift + 0.5, -0.24], [-0.12, lift + 0.36, -0.06], 0.03, tones.trim),
              ]
            : undefined,
          doorAt(0.1, 0.1, 0.32, lift, 0.28),
        )
      },
    }

    // 交出部件的顏色、平頂收邊的高與每一種部件的建法
    return {
      tones,
      rise: topOf.rise,
      roof: roofOf,
      // 依風格的 top 從 TOPS 建平頂的收邊，包成一組
      top: (width: number, depth: number): Group => group(topOf.make(width, depth)),
      base: baseOf,
      lift: liftOf,
      // 依風格的 crown 從 CROWNS 建頂飾
      crown: (radius: number): Group => CROWNS[spec.crown](radius),
      // 依風格的 porch 從 PORCHES 建門廊
      porch: (width: number, depth: number, height: number): Group =>
        PORCHES[spec.porch](width, depth, height),
      // 依風格的 tower 從 TOWERS 建一座高樓
      tower: (rank) => TOWERS[spec.tower](rank),
      // 依風格的 hq 從 HQS 建一棟大樓
      hq: (rank) => HQS[spec.hq](rank),
      columns: columnsAt,
      door: doorAt,
      windows: windowsAt,
      sideWindows: sideWindowsAt,
      wall: wallOf,
      // 依風格的 chimney 從 CHIMNEYS 建煙囪
      chimney: (x: number, y: number, z: number, height: number): Group | undefined =>
        spec.chimney ? CHIMNEYS[spec.chimney](x, y, z, height) : undefined,
      // 洞口的門框：兩根柱、橫樑與深色的洞口，橫樑上一片這個風格的小屋頂，屋頂正中立著這個風格的頂飾；gate 的風格是圓柱，其餘是方柱
      gate: (width: number, height: number): Group =>
        group(
          bar(width * 0.8, height * 0.72, 0.03, colors.ink, 0, 0, -0.01),
          [-1, 1].map((side) => {
            const x = (side * width) / 2
            return spec.gate
              ? cylinder(0.028, 0.028, height, tones.post, x, 0, 0, 12)
              : box(0.06, height, 0.06, tones.post, x, 0, 0)
          }),
          box(width + 0.08, 0.06, 0.07, tones.beam, 0, height, 0),
          put(roofOf(width + 0.18, 0.18, 0.1), 0, height + 0.06, 0),
          put(CROWNS[spec.crown](0.07), 0, height + 0.06 + 0.05 * spec.pitch, 0),
        ),
    }
  }

  // 每一種建築類型的量體：收到規模 rank、風格的部件 parts、部件的顏色 tones 與裝飾色 accent，交出一棟。rank 從 0 起，最大是 SIZES 的最後一種，以小規模為單位建模，整棟由 building 依規模縮放
  const FAMILIES: Record<
    BuildingFamily,
    (rank: Rank, parts: BuildingParts, tones: BuildingTones, accent: string) => Group
  > = {
    // 柱廊殿：台基、柱列、橫樑與斜屋頂，中規模起柱多一倍、橫樑正面一枚金色圓牌，大規模多兩翼；台基照風格的高，高腳的風格整座殿撐高
    bank: (rank, parts, tones) =>
      group(
        parts.base(1.1, 0.86, 0.12),
        // 台基以上的殿：以一般的台基高 0.12 建，台基比它高的風格整座往上移
        put(
          group(
            box(0.86, 0.46, 0.44, tones.inner, 0, 0.12, -0.12),
            parts.wall(0.86, 0.46, 0.44, 0, 0.12, -0.12),
            parts.columns(
              rank ? [-0.33, -0.11, 0.11, 0.33] : [-0.22, 0.22],
              0.24,
              0.12,
              0.46,
              0.045,
            ),
            parts.door(0.14, 0.24, 0.1, 0.12),
            box(1.0, 0.07, 0.76, tones.lintel, 0, 0.58, 0),
            put(parts.roof(1.02, 0.74, 0.22), 0, 0.65, 0),
            rank ? disc(0.06, 0.025, colors.gold, 0, 0.615, 0.385) : undefined,
          ),
          0,
          parts.lift(0.12) - 0.12,
          0,
        ),
        // 大規模的兩翼：左右各一棟平頂的小廳
        rank === 2
          ? [-1, 1].map((side) =>
              group(
                box(0.3, 0.48, 0.5, tones.wall, side * 0.64, 0, -0.08),
                parts.wall(0.3, 0.48, 0.5, side * 0.64, 0, -0.08),
                put(parts.top(0.3, 0.5), side * 0.64, 0.48, -0.08),
                parts.windows(1, 1, 0.11, 0.15, 0.17, 0.2, 0, 0, side * 0.64),
              ),
            )
          : undefined,
      ),
    // 大廳：這個風格的台基、牆、斜屋頂、門窗與煙囪，中規模起門前有門廊，大規模旁邊多一棟小廳；高腳的風格整座撐高
    hall: (rank, parts, tones) => {
      // 一棟廳：牆、屋頂與兩側各一排側窗
      const wing = (x: number, width: number, chimney: boolean): Group =>
        group(
          box(width, 0.5, 0.7, tones.wall, x, 0, 0),
          parts.wall(width, 0.5, 0.7, x, 0, 0),
          put(parts.roof(width + 0.14, 0.8, 0.38), x, 0.5, 0),
          parts.door(0.18, 0.26, 0.35, 0, x),
          parts.windows(2, 1, 0.12, 0.13, 0.35, 0.22, width * 0.62, 0, x),
          [-1, 1].map((side) =>
            parts.sideWindows(2, 1, 0.12, 0.12, x + (side * width) / 2, 0.24, 0.32, 0),
          ),
          chimney ? parts.chimney(x - 0.26, 0.6, -0.12, 0.26) : undefined,
        )
      // 大規模兩棟並排，整組往左移半棟，重心留在底座中央
      const shift = rank === 2 ? -0.36 : 0
      // 台基：每一棟一座，中規模起主棟的台基往前多一段，門廊站在上面
      const lift = parts.lift(0.06)
      return group(
        put(parts.base(0.98, rank ? 1.0 : 0.78, 0.06), shift, 0, rank ? 0.11 : 0),
        rank === 2 ? put(parts.base(0.7, 0.78, 0.06), shift + 0.84, 0, 0) : undefined,
        put(
          group(
            wing(shift, 0.9, true),
            rank >= 1 ? put(parts.porch(0.52, 0.2, 0.32), shift, 0, 0.44) : undefined,
            rank === 2 ? wing(shift + 0.84, 0.62, false) : undefined,
          ),
          0,
          lift,
          0,
        ),
      )
    },
    // 廠房：長的牆、一排斜屋頂、排氣塔與頂環，中規模起多一座塔與一片屋頂，大規模多一條管線
    fab: (rank, parts, tones) => {
      // 大規模的管線：沿著後牆橫著走的一根圓管
      const pipeOf = (): Mesh => {
        const pipe = put(cylinder(0.03, 0.03, 0.9, colors.metal, 0, 0, 0, 10), 0.1, 0.5, -0.36)
        pipe.rotation.z = Math.PI / 2
        return pipe
      }
      return group(
        box(1.1, 0.4, 0.66, tones.wall),
        parts.wall(1.1, 0.4, 0.66),
        box(1.12, 0.06, 0.68, tones.band, 0, 0.12, 0),
        // 屋頂：小規模兩片，中規模起三片
        (rank ? [-0.33, 0, 0.33] : [-0.17, 0.17]).map((x) =>
          put(parts.roof(0.34, 0.6, 0.18), x, 0.4, 0),
        ),
        // 排氣塔：小規模一座，中規模起多一座矮的
        ([[-0.36, 0.7], ...(rank ? [[-0.14, 0.56]] : [])] as const).map(([x, height]) =>
          group(
            cylinder(0.075, 0.09, height, tones.wall, x, 0, -0.18),
            cylinder(0.085, 0.085, 0.05, tones.band, x, height - 0.04, -0.18),
          ),
        ),
        parts.windows(rank ? 4 : 3, 1, 0.12, 0.1, 0.33, 0.2, 0.24, 0),
        rank === 2 ? pipeOf() : undefined,
      )
    },
    // 高樓：輪廓照風格的 tower 從 TOWERS 取，哥德是尖塔、日式是五重塔、泰式是玉米形的塔，規模每大一種更高或多出部位
    tower: (rank, parts) => parts.tower(rank),
    // 圓頂觀測站：這個風格的方形台座上一圈圓柱的鼓座，台座有牆飾、窗與平頂的收邊，鼓座上、玻璃圓頂與肋、開口，台座左前角立著這個風格的頂飾，門前一座這個風格的門廊；中規模起台座與鼓座加高、望遠鏡筒伸出開口、旁邊一間這個風格的控制室，大規模多一個副圓頂
    dome: (rank, parts, tones) => {
      // 一座圓頂：鼓座、帶與玻璃的半球，三道肋
      const domeOf = (
        radius: number,
        x: number,
        z: number,
        drum: number = 0.4,
        y: number = 0,
      ): Group =>
        group(
          cylinder(radius + 0.1, radius + 0.12, drum, tones.inner, x, y, z, 36),
          cylinder(radius + 0.14, radius + 0.14, 0.04, tones.trim, x, y + drum - 0.02, z, 36),
          hemisphere(radius, colors.glass, x, y + drum, z),
          [0, 60, 120].map((deg) => {
            const rib = put(ring(radius * 1.005, 0.008, tones.wall, Math.PI), x, y + drum, z)
            rib.rotation.y = MathUtils.degToRad(deg)
            return rib
          }),
        )

      // 方形的台座：這個風格的牆、牆飾、正面與兩側的窗，頂上這個風格的收邊
      const podiumOf = (side: number, height: number, x: number, z: number): Group =>
        group(
          box(side, height, side, tones.wall, x, 0, z),
          parts.wall(side, height, side, x, 0, z),
          put(parts.top(side, side), x, height, z),
        )
      // 台座與鼓座的高：中規模起加高；鼓座站在台座的收邊上
      const [base, drum] = rank ? [0.38, 0.22] : [0.3, 0.14]
      const floor = base + parts.rise
      // 中規模起的望遠鏡筒，從開口斜斜伸出；旁邊一間控制室：這個風格的牆飾、門、一扇窗與屋頂
      let scope: Mesh | undefined
      if (rank) {
        scope = put(
          cylinder(0.05, 0.065, 0.46, colors.ink, 0, 0, 0, 12),
          0,
          floor + drum + 0.24,
          0.26,
        )
        scope.rotation.x = -0.9
      }
      const annex = rank
        ? group(
            box(0.3, 0.26, 0.28, tones.wall, -0.6, 0, 0.12),
            parts.wall(0.3, 0.26, 0.28, -0.6, 0, 0.12),
            parts.door(0.08, 0.15, 0.27, 0, -0.64),
            parts.windows(1, 1, 0.06, 0.07, 0.27, 0.12, 0, 0, -0.53),
            put(parts.roof(0.36, 0.34, 0.14), -0.6, 0.26, 0.12),
          )
        : undefined
      return group(
        podiumOf(0.92, base, 0, 0),
        parts.windows(2, 1, 0.1, 0.12, 0.46, base * 0.36, 0.56, 0),
        [-1, 1].map((side) => parts.sideWindows(2, 1, 0.1, 0.12, side * 0.46, base * 0.36, 0.4, 0)),
        domeOf(0.36, 0, 0, drum, floor),
        put(parts.crown(0.19), -0.33, floor, 0.33),
        bar(0.08, 0.32, 0.05, colors.window, 0, floor + drum + 0.04, 0.31),
        scope,
        annex,
        parts.door(0.18, 0.22, 0.47),
        put(parts.porch(0.3, 0.16, 0.3), 0, 0, 0.55),
        rank === 2
          ? [
              podiumOf(0.5, base * 0.8, 0.7, -0.3),
              domeOf(0.13, 0.7, -0.3, 0.1, base * 0.8 + parts.rise),
            ]
          : undefined,
      )
    },
    // 大樓：輪廓照風格的 hq 從 HQS 取，哥德是雙塔主教座堂、日式是天守、閩南是土樓，規模每大一種多一層或多出部位
    hq: (rank, parts) => parts.hq(rank),
    // 礦坑：岩堆、洞口的門框、發光的晶體，中規模起晶體多、洞口旁多一間這個風格的小屋，大規模多一段軌道與礦車
    mine: (rank, parts, tones, accent) => {
      const rock = put(
        new Mesh(shape('DodecahedronGeometry', 0.36, 1), clay(colors.rock)),
        0,
        0.2,
        0,
      )
      rock.scale.set(1.3, 0.75, 1.05)

      // 一顆晶體：裝飾色的八面體，不受光
      const gem = (radius: number, x: number, y: number, z: number): Mesh => {
        const crystal = put(new Mesh(shape('OctahedronGeometry', radius, 0), flat(accent)), x, y, z)
        crystal.rotation.set(0.3, x * 8, 0.2)
        return crystal
      }
      const gems = (
        [
          [0.14, 0.42, 0.1, 0.14],
          [0.26, 0.34, -0.04, 0.1],
          [0.03, 0.36, 0.2, 0.09],
          [-0.2, 0.4, -0.1, 0.08],
        ] as const
      )
        .slice(0, ([1, 3, 4] as const)[rank])
        .map(([x, y, z, radius]) => gem(radius, x, y, z))
      const gate = put(parts.gate(0.26, 0.3), -0.07, 0, 0.36)
      gate.rotation.y = -0.3
      // 大規模：洞口前一段軌道與一台木製的礦車，車上堆著晶體色的礦石
      const cart =
        rank === 2
          ? group(
              [-0.06, 0.06].map((x) => bar(0.02, 0.015, 0.36, colors.metal, x - 0.07, 0, 0.58)),
              box(0.2, 0.11, 0.15, colors.wood, -0.07, 0.035, 0.6),
              box(0.22, 0.02, 0.17, colors.woodDark, -0.07, 0.14, 0.6),
              [-0.05, 0.05].flatMap((dz) =>
                [-0.14, 0].map((dx) => {
                  const wheel = cylinder(0.03, 0.03, 0.02, colors.ink, 0, 0, 0, 10)
                  wheel.rotation.z = Math.PI / 2
                  wheel.position.set(dx, 0.035, 0.6 + dz * 1.3)
                  return wheel
                }),
              ),
              (
                [
                  [-0.1, 0],
                  [-0.04, 0.03],
                  [-0.07, -0.03],
                ] as const
              ).map(([x, z]) => gem(0.045, x, 0.19, 0.6 + z)),
            )
          : undefined
      // 中規模起洞口旁的小屋：這個風格的牆飾、門、一扇窗與屋頂
      const hut =
        rank >= 1
          ? group(
              box(0.26, 0.22, 0.22, tones.wall, 0.34, 0, 0.3),
              parts.wall(0.26, 0.22, 0.22, 0.34, 0, 0.3),
              parts.door(0.08, 0.14, 0.41, 0, 0.3),
              parts.windows(1, 1, 0.06, 0.07, 0.41, 0.1, 0, 0, 0.4),
              put(parts.roof(0.32, 0.28, 0.14), 0.34, 0.22, 0.3),
            )
          : undefined
      return group(rock, gate, gems, cart, hut)
    },
  }

  // 一棟建築：依風格、建築類型、規模與裝飾色建模，沒有那一種建築類型時是 hall，找不到的風格是第一種
  const building: BuildingsKit['building'] = ({ style, family, tier, accent }) => {
    const rank = rankOf(tier, SIZES.length)
    const parts = partsOf(style, accent)
    const body = (FAMILIES[family] ?? FAMILIES.hall)(rank, parts, parts.tones, accent)
    body.scale.setScalar(SIZES[rank])
    return bake(group(body), BAKE)
  }

  // 一種風格給建築以外的物件用的顏色：牆、飾邊、屋頂、柱與橋，裝飾色是 OTHER_ACCENT
  const otherTonesOf: BuildingsKit['otherTonesOf'] = (style) =>
    tonesOf(colors, style, colors[OTHER_ACCENT])

  // 一種風格的橋：造型與橋面、柱、繩與扶手、牆、屋頂、燈與寶珠的顏色
  const bridgeStyleOf: BuildingsKit['bridgeStyleOf'] = (style) => {
    const tones = otherTonesOf(style)
    return {
      pack: styleOf(style).bridge,
      deck: tones.deck,
      post: tones.post,
      rope: tones.rope,
      wall: tones.wall,
      roof: tones.roof,
      ornament: tones.ornament,
    }
  }

  // 交出建建築的函式與風格給建築以外的物件與橋的顏色
  return { bridgeStyleOf, building, otherTonesOf }
}
