/** match.ts 的測試：篩選的每一個鍵、組合，K 棒與結果的事實，清單以外的鍵 */

import { describe, expect, it } from 'vitest'

import type { BarFact, LineFact, ResultFact } from '@/types/fact'
import type { Ledger } from '@/types/ledger'
import type { Where } from '@/types/lens'

import { pick, randomOf } from '@/__fixtures__/random'
import { bookOf } from '@/utils/ledger/book'
import { linesFacts } from '@/utils/ledger/posting'

import { isMatch, whereValues } from '../match'

/** 一本小帳本：持有的資產底下是活存與信用卡，來去的理由是餐飲與娛樂 */
const LEDGER: Ledger = {
  entries: [
    {
      at: '2026-10-07T04:00:00.000Z',
      id: 'lunch',
      lines: [{ amount: 150, from: 'card', tags: ['旅行'], to: 'food', unit: 'TWD' }],
      note: '午餐',
    },
    {
      at: '2026-10-20T12:00:00.000Z',
      id: 'movie',
      lines: [{ amount: 300, from: 'bank', to: 'fun', unit: 'TWD' }],
      note: '電影',
      rule: 'monthly',
    },
  ],
  lenses: [],
  level: 2,
  nodes: [
    { id: 'assets', name: '資產', up: null, worth: 1 },
    { id: 'bank', name: '活存', up: 'assets' },
    { id: 'card', name: '信用卡', up: 'assets' },
    { id: 'spend', name: '支出', up: null },
    { id: 'food', name: '餐飲', up: 'spend' },
    { id: 'fun', name: '娛樂', up: 'spend' },
  ],
  rules: [],
  sources: [],
  unit: 'TWD',
  units: [{ code: 'TWD', decimals: 0, name: '新台幣' }],
  week: 'MO',
}

/** 帳本的書 */
const BOOK = bookOf(LEDGER, 'Asia/Taipei')

/** 每一端：午餐的到、從，電影的到、從 */
const FACTS = linesFacts(BOOK)

/** 午餐流入餐飲的那一端 */
const LUNCH_FOOD = FACTS.find((f) => f.entry === 'lunch' && f.node === 'food')

/** 一根 K 棒的事實 */
const BAR: BarFact = {
  close: 1,
  day: '2026-10-07',
  dayNumber: 20733,
  high: 1,
  low: 1,
  open: 1,
  src: 'bars',
  t: '2026-10-07',
  unit: 'ACME',
}

/** 別的鏡頭的結果的事實 */
const RESULT: Pick<ResultFact, 'lens' | 'show' | 'src'> = {
  lens: 'budget',
  show: 'budget',
  src: 'results',
}

/** 隨機組篩選用的條件 */
const PARTS: Where[] = [
  { under: ['assets'] },
  { under: ['spend'] },
  { against: ['assets'] },
  { held: true },
  { held: false },
  { tags: ['旅行'] },
  { units: ['TWD'] },
  { kinds: ['outflow'] },
  { rules: ['monthly'] },
  { text: ['午'] },
  { amount: [100, 200] },
]

/**
 * 午餐流入餐飲的那一端。
 * @returns 那一端
 * @throws 例子裡沒有那一端時
 */
function lunchFood(): LineFact {
  if (!LUNCH_FOOD) throw new Error('missing fact')
  return LUNCH_FOOD
}

describe('match.ts', () => {
  describe('isMatch', () => {
    it('沒有篩選 → 每一筆都留下', () => {
      expect(FACTS.every((f) => isMatch(BOOK, undefined, f))).toBe(true)
    })

    it('under、against → 看這一端與另一端的科目在不在那幾個科目底下', () => {
      expect(isMatch(BOOK, { under: ['spend'] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { against: ['assets'] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { under: ['assets'] }, lunchFood())).toBe(false)
    })

    it('held → 看這一端的科目是持有的科目', () => {
      expect(isMatch(BOOK, { held: false }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { held: true }, lunchFood())).toBe(false)
    })

    it('tags、units、kinds、rules、text → 看明細的標籤、單位、種類，交易的戳記與備註', () => {
      expect(isMatch(BOOK, { tags: ['旅行'] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { units: ['USD'] }, lunchFood())).toBe(false)
      expect(isMatch(BOOK, { kinds: ['outflow'] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { rules: ['monthly'] }, lunchFood())).toBe(false)
      expect(isMatch(BOOK, { text: ['午'] }, lunchFood())).toBe(true)
    })

    it('amount → 數字的絕對值在下限與上限之間，含兩端', () => {
      expect(isMatch(BOOK, { amount: [150, 150] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { amount: [151, 300] }, lunchFood())).toBe(false)
    })

    it('all、any、not → 每一個成立、任何一個成立、不成立', () => {
      expect(isMatch(BOOK, { all: [{ held: false }, { tags: ['旅行'] }] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { any: [{ held: true }, { tags: ['旅行'] }] }, lunchFood())).toBe(true)
      expect(isMatch(BOOK, { not: { tags: ['旅行'] } }, lunchFood())).toBe(false)
    })

    it('K 棒的事實 → 只看單位', () => {
      expect(isMatch(BOOK, { units: ['ACME'] }, BAR)).toBe(true)
      expect(isMatch(BOOK, { held: true }, BAR)).toBe(false)
    })

    it('別的鏡頭的結果 → 只看用途與識別', () => {
      expect(isMatch(BOOK, { shows: ['budget'] }, RESULT)).toBe(true)
      expect(isMatch(BOOK, { lenses: ['other'] }, RESULT)).toBe(false)
      expect(isMatch(BOOK, { held: true }, RESULT)).toBe(false)
    })

    it('明細的一端看 shows、lenses → 不成立', () => {
      expect(isMatch(BOOK, { shows: ['budget'] }, lunchFood())).toBe(false)
    })

    it('隨機的條件 → 每一筆事實在 not 裡的答案和原本相反', () => {
      const random = randomOf(2)
      for (let run = 0; run < 400; run++) {
        const where: Where = { all: [pick(random, PARTS), pick(random, PARTS)] }
        for (const fact of FACTS)
          expect(isMatch(BOOK, { not: where }, fact)).toBe(!isMatch(BOOK, where, fact))
      }
    })

    it('清單以外的鍵 → 拋出錯誤，寫出那一個鍵', () => {
      const where: Where = JSON.parse('{"color":["red"]}')
      expect(() => isMatch(BOOK, where, lunchFood())).toThrow(
        expect.objectContaining({
          detail: { key: 'problems.whereKeyUnknown', params: { key: 'color' } },
        }),
      )
    })
  })

  describe('whereValues', () => {
    it('all、any 與 not 裡面寫的科目 → 每一個都收進來', () => {
      const where: Where = {
        all: [{ under: ['a'] }, { any: [{ under: ['b'] }, { held: true }] }],
        not: { under: ['c'] },
        under: ['d'],
      }
      expect(whereValues(where, 'under').sort()).toEqual(['a', 'b', 'c', 'd'])
      expect(whereValues(where, 'lenses')).toEqual([])
    })

    it('沒有篩選 → 空的', () => {
      expect(whereValues(undefined, 'shows')).toEqual([])
    })
  })
})
