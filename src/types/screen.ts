/** 畫面的選擇：表面、漲跌買賣收支的顏色、建築風格、晝夜、島主的物種與穿戴、語系，與建築風格和島主的樣子的解鎖 */

import type { Locale } from './message'

/** 表面：玻璃或海圖紙 */
export type Surface = 'glass' | 'paper'

/** 增加、買進或收入用哪一種顏色 */
export type ColorWay = 'green' | 'red'

/** 建築風格 */
export type StyleKey =
  | 'neoclassical'
  | 'baroque'
  | 'gothic'
  | 'tudor'
  | 'nordic'
  | 'american'
  | 'mediterranean'
  | 'moorish'
  | 'tropical'
  | 'tang'
  | 'minnan'
  | 'japanese'
  | 'egyptian'
  | 'byzantine'
  | 'russian'
  | 'mughal'
  | 'thai'
  | 'tibetan'
  | 'dutch'
  | 'artdeco'
  | 'megalithic'
  | 'dravidian'
  | 'sahel'
  | 'aztec'
  | 'huizhou'
  | 'hanok'
  | 'inca'
  | 'victorian'
  | 'artnouveau'
  | 'bauhaus'
  | 'brutalist'
  | 'futurist'

/** 一天的時刻 */
export type SkyName = 'dawn' | 'dusk' | 'night' | 'noon'

/** 晝夜的選擇：照時刻或固定一種 */
export type SkyChoice = SkyName | 'auto'

/** 島主的物種 */
export type Species =
  'bear' | 'cat' | 'fox' | 'otter' | 'owl' | 'panda' | 'penguin' | 'rabbit' | 'robot' | 'turtle'

/** 島主的衣服，none 是不穿 */
export type OutfitKind =
  'none' | 'daily' | 'rain' | 'sailor' | 'work' | 'winter' | 'festive' | 'suit' | 'space'

/** 島主的頭飾，none 是不戴 */
export type HeadwearKind = 'none' | 'hood' | 'sailor' | 'hardhat' | 'crown' | 'beret' | 'wreath'

/** 島主拿的道具，none 是不拿 */
export type PropKind =
  | 'none'
  | 'telescope'
  | 'umbrella'
  | 'book'
  | 'flag'
  | 'wrench'
  | 'lifebuoy'
  | 'piggy'
  | 'pouch'
  | 'key'
  | 'can'
  | 'scales'
  | 'abacus'

/** 畫面的選擇 */
export interface ScreenChoice {
  /** 表面 */
  surface: Surface
  /** 建築風格 */
  style: StyleKey
  /** 哪一種顏色代表增加 */
  rise: ColorWay
  /** 哪一種顏色代表買進 */
  trade: ColorWay
  /** 哪一種顏色代表收入 */
  flow: ColorWay
  /** 晝夜 */
  sky: SkyChoice
  /** 島主的物種 */
  keeper: Species
  /** 島主的衣服 */
  outfit: OutfitKind
  /** 島主的頭飾 */
  headwear: HeadwearKind
  /** 島主拿的道具 */
  prop: PropKind
  /** 語系 */
  locale: Locale
}

/** 島主的樣子：物種、衣服、頭飾與道具 */
export type KeeperLook = Pick<ScreenChoice, 'keeper' | 'outfit' | 'headwear' | 'prop'>

/** 會鎖住的畫面的選擇：建築風格與島主的樣子 */
export type LockedPick = 'style' | keyof KeeperLook

/** 解鎖的梯子上的一件：建築風格、島主的物種、衣服或頭飾的哪一個鍵，狀態裡成就卡的鍵到幾個時解鎖 */
export type Unlock = {
  [K in Exclude<LockedPick, 'prop'>]: { pick: K; key: ScreenChoice[K]; at: number }
}[Exclude<LockedPick, 'prop'>]

/** 還沒解鎖的一樣要做的事：再到過幾個成就卡的門檻，或完成一次哪一個任務 */
export type Lock = { cards: number } | { task: string }
