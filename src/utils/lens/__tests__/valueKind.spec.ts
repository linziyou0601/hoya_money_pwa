/** valueKind.ts 的測試：合計與函式的值的種類、讀別的鏡頭、金額和別種混在一起的問題，與現有的每一個鏡頭 */

import { describe, expect, it } from 'vitest'

import type { Lens } from '@/types/lens'

import { say } from '@/__fixtures__/say'
import { EXAMPLE_LENSES, EXTRA_LENSES, USER_LENSES } from '@/__fixtures__/smallLedger'
import { BUILTIN } from '@/constants/builtinLenses'

import { checkLens } from '../lensSpec'
import { kindOfLens } from '../valueKind'

/** 一個持有的科目的鏡頭 */
const BASE: Lens = { id: 'k', in: 'TWD', name: 'k', take: 'count()', where: { held: true } }

/**
 * 一個鏡頭的值的種類。
 * @param rest 鏡頭的其餘欄位
 * @param all 每一個鏡頭
 * @returns 值的種類
 */
function lensKindText(rest: Partial<Lens>, all: Lens[] = BUILTIN): string {
  return kindOfLens({ ...BASE, ...rest }, all).value
}

/**
 * 一個鏡頭的值的種類的問題。
 * @param rest 鏡頭的其餘欄位
 * @returns 每一個問題的字
 */
function lensKindProblems(rest: Partial<Lens>): string[] {
  return kindOfLens({ ...BASE, ...rest }, BUILTIN).problems.map(say)
}

describe('valueKind.ts', () => {
  describe('kindOfLens', () => {
    it('sum、worth、cost 與 asif → 金額', () => {
      const takes = ['sum(amount)', 'worth()', 'cost()', 'asif(amount, day, "USD") * 2']
      expect(takes.map((take) => lensKindText({ take }))).toEqual([
        'money',
        'money',
        'money',
        'money',
      ])
    })

    it('quantity 與 balance → 數量，quantity 算的是數時是數', () => {
      const takes = ['quantity(amount)', 'balance()', 'quantity(1)']
      expect(takes.map((take) => lensKindText({ take }))).toEqual([
        'quantity',
        'quantity',
        'number',
      ])
    })

    it('count、entries、比較、and 與 not → 數', () => {
      const takes = ['count()', 'entries()', 'sum(amount) > 0', 'count() > 1 and 1', 'not worth()']
      expect(takes.map((take) => lensKindText({ take }))).toEqual([
        'number',
        'number',
        'number',
        'number',
        'number',
      ])
    })

    it('金額乘或除以數 → 金額，金額除以金額 → 數，金額乘金額 → 推不出來', () => {
      const takes = [
        'sum(amount) * 2',
        'sum(amount) / 12',
        'worth() / cost()',
        'worth() * cost()',
        '0 / 2',
      ]
      expect(takes.map((take) => lensKindText({ take }))).toEqual([
        'money',
        'money',
        'number',
        'unknown',
        'number',
      ])
    })

    it('數量和數相乘、數量除以數量、金額除以數量 → 數量、數、金額', () => {
      const takes = [
        'balance() * 2',
        'balance() / balance()',
        'worth() / balance()',
        'balance() * balance()',
      ]
      expect(takes.map((take) => lensKindText({ take }))).toEqual([
        'quantity',
        'number',
        'money',
        'unknown',
      ])
    })

    it('then 的欄 → 讀前面推出來的，值是最後一欄', () => {
      expect(
        lensKindText({ take: { a: 'sum(amount)', w: 'worth()' }, then: [{ r: 'a / w' }] }),
      ).toBe('number')
      expect(lensKindText({ take: { w: 'worth()' }, then: [{ pos: 'max(w, 0)' }] })).toBe('money')
      expect(
        lensKindText({
          take: { o: 'abs(sum(amount))' },
          then: [{ p: 'shift(o, 1)' }, { m: 'mean(p, 2)' }],
        }),
      ).toBe('money')
    })

    it('result → 讀的鏡頭的種類，讀不到或讀回自己時推不出來', () => {
      expect(lensKindText({ take: 'result("@netWorth")' })).toBe('money')
      expect(lensKindText({ take: 'result("@bookDays")' })).toBe('number')
      expect(lensKindText({ take: 'result("nope")' })).toBe('unknown')
      const self: Lens = { ...BASE, id: 'self', take: 'result("self")' }
      expect(kindOfLens(self, [self]).value).toBe('unknown')
    })

    it('aim → 指名的鏡頭的值的種類，金額除以金額的目標值是比例', () => {
      expect(lensKindText({ take: 'aim("@netWorth")' })).toBe('money')
      expect(lensKindText({ take: 'aim("@bookDays")' })).toBe('number')
      expect(lensKindText({ take: 'sum(amount) / aim("@netWorth")' })).toBe('number')
    })

    it('來源是 results 的 result → 照篩選挑出的鏡頭，amount 推不出來', () => {
      expect(
        lensKindText({ from: 'results', take: 'sum(result)', where: { lenses: ['@booked'] } }),
      ).toBe('number')
      const budgets = [...BUILTIN, ...USER_LENSES]
      expect(
        lensKindText(
          { from: 'results', take: 'sum(result)', where: { shows: ['budget'] } },
          budgets,
        ),
      ).toBe('money')
      expect(lensKindText({ from: 'results', take: 'sum(amount)' })).toBe('unknown')
    })

    it('from 一個來源是 results 的鏡頭 → 沿用它的篩選挑出的鏡頭', () => {
      const base: Lens = { ...BASE, from: 'results', id: 'base', where: { lenses: ['@netWorth'] } }
      expect(
        lensKindText({ from: 'base', take: 'sum(result)', where: undefined }, [...BUILTIN, base]),
      ).toBe('money')
    })

    it('test 裡的 value 與 aim → 照整個鏡頭的值', () => {
      expect(
        lensKindProblems({ aim: 1000, take: 'sum(amount)', test: [['value >= aim', 'good']] }),
      ).toEqual([])
      expect(lensKindProblems({ take: 'sum(amount)', test: [['value > 1000', 'good']] })).toEqual([
        '金額只能和金額相加、相減、比大小：金額 > 數',
      ])
    })

    it('min、max、if 與 above 的參數 → 金額和數混在一起時交出問題', () => {
      expect(lensKindProblems({ take: 'min(sum(amount), 100)' })).toEqual([
        '金額只能和金額相加、相減、比大小：min(金額、數)',
      ])
      expect(lensKindProblems({ take: 'if(count() > 0, worth(), 1)' })).toEqual([
        '金額只能和金額相加、相減、比大小：if(金額、數)',
      ])
      expect(lensKindProblems({ take: { w: 'worth()' }, then: [{ a: 'above(w, 5)' }] })).toEqual([
        '金額只能和金額相加、相減、比大小：above(金額、數)',
      ])
      expect(lensKindProblems({ take: 'max(worth(), 0)' })).toEqual([])
    })

    it('現有的每一個鏡頭 → 值推得出是金額、數量或數，沒有金額和數混在一起的', () => {
      const drawn = [...EXAMPLE_LENSES, ...USER_LENSES, ...EXTRA_LENSES].filter(
        (l) => !checkLens(l).length,
      )
      const all = [...drawn, ...BUILTIN]
      for (const l of all) {
        const { problems, value } = kindOfLens(l, all)
        expect([l.id, value === 'unknown', problems.map(say)]).toEqual([l.id, false, []])
      }
    })

    it('金額和非零的數相加、相減、比大小 → 交出問題', () => {
      const bad: Array<Partial<Lens>> = [
        { take: 'sum(amount) + 1000' },
        { take: 'worth() - 5' },
        { take: 'sum(amount)', test: [['value > 1000', 'good']] },
        { take: { a: 'sum(amount)', n: 'count()' }, then: [{ v: 'a + n' }] },
        { take: 'min(sum(amount), 100)' },
      ]
      for (const x of bad)
        expect([x.take, lensKindProblems(x).some((p) => p.startsWith('金額只能和金額'))]).toEqual([
          x.take,
          true,
        ])
    })

    it('和 0 比、乘或除以數、金額除以金額、數與數量比大小 → 通過', () => {
      const good: Array<Partial<Lens>> = [
        { take: 'sum(amount)', test: [['value > 0', 'good']] },
        { take: 'sum(amount) * 2' },
        { take: 'sum(amount) / 12' },
        { aim: 1000, take: 'sum(amount)', test: [['value >= aim', 'good']] },
        {
          take: { a: 'sum(amount)', w: 'worth()' },
          test: [['r >= 0.3', 'good']],
          then: [{ r: 'a / w' }],
        },
        { take: 'count()', test: [['value >= 3', 'good']] },
        { take: 'balance()', test: [['value > 100', 'good']] },
      ]
      for (const x of good) {
        const lens = { ...BASE, ...x }
        expect([x.take, lensKindProblems(x), checkLens(lens)]).toEqual([x.take, [], []])
      }
    })
  })
})
