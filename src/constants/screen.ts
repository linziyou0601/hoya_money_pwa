/** 畫面的選擇：每一頁都照著畫的選項與預設，與建築風格和島主的物種、穿戴的解鎖的梯子，名稱與說明在語系 */

import type {
  HeadwearKind,
  OutfitKind,
  PropKind,
  ScreenChoice,
  SkyChoice,
  SkyName,
  Species,
  StyleKey,
  Unlock,
} from '@/types/screen'

/** 建築風格 */
export const STYLES: StyleKey[] = [
  'neoclassical',
  'baroque',
  'gothic',
  'tudor',
  'nordic',
  'american',
  'mediterranean',
  'moorish',
  'tropical',
  'tang',
  'minnan',
  'japanese',
  'egyptian',
  'byzantine',
  'russian',
  'mughal',
  'thai',
  'tibetan',
  'dutch',
  'artdeco',
  'megalithic',
  'dravidian',
  'sahel',
  'aztec',
  'huizhou',
  'hanok',
  'inca',
  'victorian',
  'artnouveau',
  'bauhaus',
  'brutalist',
  'futurist',
]

/** 畫面的選擇的預設：存在狀態的 screen 裡沒有選過的照這裡，rise、trade、flow 是哪一種顏色代表增加、買進與收入，島主穿日常的衣服、不戴頭飾、不拿道具；語系沒有選過時照設定 */
export const SCREEN: Omit<ScreenChoice, 'locale'> = {
  surface: 'glass',
  style: 'neoclassical',
  rise: 'red',
  trade: 'red',
  flow: 'green',
  sky: 'auto',
  keeper: 'otter',
  outfit: 'daily',
  headwear: 'none',
  prop: 'none',
}

/** 晝夜：照時刻或固定一種 */
export const SKIES: SkyChoice[] = ['auto', 'dawn', 'noon', 'dusk', 'night']

/** 照時刻的晝夜：每一種由幾點開始，其餘的鐘點是夜 */
export const SKY_HOURS: Array<[Exclude<SkyName, 'night'>, number, number]> = [
  ['dawn', 5, 8],
  ['noon', 8, 17],
  ['dusk', 17, 19],
]

/** 島主的物種 */
export const KEEPERS: Species[] = [
  'otter',
  'bear',
  'penguin',
  'robot',
  'owl',
  'cat',
  'fox',
  'rabbit',
  'panda',
  'turtle',
]

/** 島主的衣服，第一個是不穿 */
export const KEEPER_OUTFITS: OutfitKind[] = [
  'none',
  'daily',
  'rain',
  'sailor',
  'work',
  'winter',
  'festive',
  'suit',
  'space',
]

/** 島主的頭飾，第一個是不戴 */
export const KEEPER_HEADWEAR: HeadwearKind[] = [
  'none',
  'hood',
  'sailor',
  'hardhat',
  'crown',
  'beret',
  'wreath',
]

/** 島主拿的道具，第一個是不拿 */
export const KEEPER_PROPS: PropKind[] = [
  'none',
  'telescope',
  'umbrella',
  'book',
  'flag',
  'wrench',
  'lifebuoy',
  'piggy',
  'pouch',
  'key',
  'can',
  'scales',
  'abacus',
]

/** 解鎖的梯子：狀態裡成就卡的鍵到門檻時解鎖，照門檻由小到大，建築風格照時代由古到今，不在梯子上的一開始就能選 */
export const UNLOCKS: Unlock[] = [
  { pick: 'keeper', key: 'cat', at: 10 },
  { pick: 'style', key: 'megalithic', at: 20 },
  { pick: 'outfit', key: 'winter', at: 30 },
  { pick: 'style', key: 'dravidian', at: 45 },
  { pick: 'headwear', key: 'wreath', at: 55 },
  { pick: 'keeper', key: 'rabbit', at: 65 },
  { pick: 'style', key: 'sahel', at: 75 },
  { pick: 'style', key: 'aztec', at: 85 },
  { pick: 'outfit', key: 'festive', at: 95 },
  { pick: 'keeper', key: 'fox', at: 105 },
  { pick: 'style', key: 'huizhou', at: 115 },
  { pick: 'headwear', key: 'beret', at: 125 },
  { pick: 'style', key: 'hanok', at: 130 },
  { pick: 'style', key: 'inca', at: 140 },
  { pick: 'keeper', key: 'panda', at: 150 },
  { pick: 'style', key: 'victorian', at: 175 },
  { pick: 'outfit', key: 'suit', at: 190 },
  { pick: 'style', key: 'artnouveau', at: 200 },
  { pick: 'keeper', key: 'turtle', at: 215 },
  { pick: 'style', key: 'bauhaus', at: 230 },
  { pick: 'headwear', key: 'crown', at: 245 },
  { pick: 'style', key: 'brutalist', at: 255 },
  { pick: 'outfit', key: 'space', at: 265 },
  { pick: 'style', key: 'futurist', at: 275 },
]

/** 隱藏金額時代替數字的點，看不出位數 */
export const MASK_DOTS = '••••'
