/** 測試用的換字：照正體中文把一句字換成字，測試拿它和預期的字比對 */

import type { Translate } from '@/types/message'

import { i18n } from '@/locales'
import { translator } from '@/utils/ledger/message'

/** 正體中文的換字 */
export const say: Translate = translator((key, named, count) =>
  count === undefined ? i18n.global.t(key, named) : i18n.global.t(key, named, count),
)
