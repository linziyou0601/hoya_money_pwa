/** 挑圖示時的分類：Phosphor 的分類與它的名稱的鍵，記帳常用的在前面 */

import type { IconSetKey } from '@/types/widgets'

/** 每一個分類：Phosphor 的分類與名稱的鍵；一個圖示放在它所屬的分類裡照這個順序的第一個，都不屬於的放在系統 */
export const ICON_CATEGORIES: Array<[string, Exclude<IconSetKey, 'own'>]> = [
  ['finances', 'finances'],
  ['commerce', 'commerce'],
  ['maps & travel', 'travel'],
  ['objects', 'objects'],
  ['health & wellness', 'health'],
  ['people', 'people'],
  ['nature', 'nature'],
  ['weather', 'weather'],
  ['games', 'games'],
  ['media', 'media'],
  ['communications', 'communications'],
  ['office', 'office'],
  ['technology & development', 'technology'],
  ['design', 'design'],
  ['editor', 'editor'],
  ['arrows', 'arrows'],
  ['system', 'system'],
  ['brands', 'brands'],
]
