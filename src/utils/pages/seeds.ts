/** 種子：開一本新的帳時的科目、歸帳的單位與島嶼幣的單位、種進去的可選的鏡頭與內建的面板，之後和自己建的一樣可以改、刪、複製；卡讀的鏡頭不在時不放那一張卡 */

import type { Ledger, Unit } from '@/types/ledger'
import type { Locale } from '@/types/message'
import type { Translate } from '@/types/message'
import type { Env } from '@/types/widgets'
import type { Board, StoredCard } from '@/types/world'

import { BUILTIN } from '@/constants/builtinLenses'
import { BOARD_PLAN, SEED_LENSES, STARTER_BY_LOCALE, STARTER_NODES } from '@/constants/seeds'
import { COIN, COIN_DECIMALS } from '@/constants/world'
import { add } from '@/utils/write/write'

/**
 * 一本新的帳：最上層是資產、負債、收入與支出，歸帳的單位、它的小數位數與一週由哪一天開始照語系；單位是歸帳的單位與島嶼幣的單位，同一個代號只建一個，名稱照執行環境的貨幣名稱。
 * @param say 照語系換成字
 * @param locale 語系
 * @returns 帳本，沒有交易、規則、鏡頭與資料源
 */
export function starterLedger(say: Translate, locale: Locale): Ledger {
  const { decimals, unit, week } = STARTER_BY_LOCALE[locale]
  const names = new Intl.DisplayNames([locale], { type: 'currency' })
  const units: Unit[] = [...new Set([unit, COIN])].map((code) => ({
    code,
    decimals: code === unit ? decimals : COIN_DECIMALS,
    market: 'fiat',
    name: names.of(code) ?? code,
    symbol: code,
  }))
  return {
    entries: [],
    lenses: [],
    level: 2,
    nodes: STARTER_NODES.map(({ id, name: key, worth }) => ({
      id,
      name: say({ key }),
      up: null,
      ...(worth === undefined ? {} : { worth }),
    })),
    rules: [],
    sources: [],
    unit,
    units,
    week,
  }
}

/**
 * 種好的帳本：可選的鏡頭照帳本的歸帳單位與語系的名稱種進去，已經有同一個識別的不再種，寫入不收的那一個跳過。
 * @param ledger 帳本
 * @param say 照語系換成字
 * @returns 新的帳本
 */
export function seeded(ledger: Ledger, say: Translate): Ledger {
  return SEED_LENSES.reduce((book, lens) => {
    if (book.lenses.some((one) => one.id === lens.id)) return book
    const r = add(book, 'lens', { ...lens, in: book.unit, name: say({ key: lens.name }) }, BUILTIN)
    return 'ledger' in r ? r.ledger : book
  }, ledger)
}

/**
 * 預設的面板：照計畫，預算是每一個用途是預算的鏡頭一張小的進度環，讀的鏡頭不在的那一張不放；卡的識別是面板的識別與第幾張。
 * @param env 環境
 * @returns 每一個面板
 */
export function defaultBoards(env: Env): Board[] {
  const has = (id: string): boolean => env.all.some((lens) => lens.id === id)
  const card = (board: string, i: number, one: Omit<StoredCard, 'id'>): StoredCard => ({
    id: `${board}-${i + 1}`,
    ...one,
  })
  return BOARD_PLAN.map((plan) => {
    const planned =
      plan.cards === 'budgets'
        ? env.ledger.lenses
            .filter((lens) => lens.show === 'budget')
            .map((lens) => ({ lens: lens.id, size: 's' as const, view: 'ring' as const }))
        : plan.cards.filter((one) => has(one.lens))
    return {
      cards: planned.map((one, i) => card(plan.id, i, one)),
      id: plan.id,
      name: env.say({ key: plan.name }),
    }
  })
}
