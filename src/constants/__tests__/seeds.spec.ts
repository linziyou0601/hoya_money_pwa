/** seeds.ts 的測試：可選的鏡頭的識別不和內建的撞、名稱是語系的鍵，面板的計畫的識別不重複、卡讀的鏡頭是內建的或可選的 */

import { describe, expect, it } from 'vitest'

import { i18n, LOCALES } from '@/locales'

import { BUILTIN } from '../builtinLenses'
import { BOARD_PLAN, PINNED_BOARD, SEED_LENSES } from '../seeds'

describe('seeds.ts', () => {
  it('可選的鏡頭 → 識別不以 @ 開頭、不重複，名稱是每一個語系都有字的鍵', () => {
    const ids = SEED_LENSES.map((lens) => lens.id)
    for (const id of ids) expect(id).not.toMatch(/^@/)
    expect(new Set(ids).size).toBe(ids.length)
    for (const locale of LOCALES)
      for (const lens of SEED_LENSES) expect(i18n.global.te(lens.name, locale)).toBe(true)
  })

  it('面板的計畫 → 識別不重複，名稱是語系的鍵，釘選的面板在計畫裡', () => {
    const ids = BOARD_PLAN.map((plan) => plan.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(PINNED_BOARD)
    for (const locale of LOCALES)
      for (const plan of BOARD_PLAN) expect(i18n.global.te(plan.name, locale)).toBe(true)
  })

  it('卡讀的鏡頭 → 是內建的或可選的；同一個面板裡的視角不重複', () => {
    const known = new Set([
      ...BUILTIN.map((lens) => lens.id),
      ...SEED_LENSES.map((lens) => lens.id),
    ])
    for (const plan of BOARD_PLAN) {
      if (plan.cards === 'budgets') continue
      for (const card of plan.cards)
        expect([card.lens, known.has(card.lens)]).toEqual([card.lens, true])
      const views = plan.cards.map((card) => `${card.lens}|${card.view}`)
      expect(new Set(views).size).toBe(views.length)
    }
  })
})
