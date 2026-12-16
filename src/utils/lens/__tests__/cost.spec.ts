/** cost.ts 的測試：例子的持倉的成本，賣出照比例減少、賣光再買由 0 開始，查不到價格的沒有值 */

import { describe, expect, it } from 'vitest'

import type { Entry, Ledger } from '@/types/ledger'

import examples from '@/__fixtures__/examples.json'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber } from '@/utils/ledger/date'
import { keptOf } from '@/utils/ledger/market'
import { linesFacts } from '@/utils/ledger/posting'

import { costOf } from '../cost'

/** 鏡頭的例子 */
const X = examples.examples3

/** 例子的帳本：交易的例子的科目與例子的情境裡的交易，鏡頭的例子的單位 */
const LEDGER: Ledger = JSON.parse(
  JSON.stringify({
    ...X.ledger,
    entries: examples.examples.cases.filter((c) => X.sets.includes(c.set)).map((c) => c.entry),
    lenses: [],
    nodes: examples.examples.nodes,
    rules: [],
    sources: [],
    units: X.units,
  }),
)

/** 例子的帳本的書 */
const BOOK = bookOf(LEDGER, X.tz, keptOf(X.market))

/** 今天 */
const TODAY = dayNumber(X.today)

/**
 * 一本只有證券戶的帳：活存付新台幣買進虛構的股票，沒有股票的價格。
 * @param entries 交易
 * @returns 帳本
 */
function stockLedger(entries: Entry[]): Ledger {
  return {
    entries,
    lenses: [],
    level: 2,
    nodes: [
      { id: 'assets', name: '資產', up: null, worth: 1 },
      { id: 'bank', name: '活存', up: 'assets' },
      { id: 'broker', name: '證券戶', up: 'assets' },
    ],
    rules: [],
    sources: [],
    unit: 'TWD',
    units: [
      { code: 'TWD', decimals: 0, name: '新台幣' },
      { code: 'STK', decimals: 0, name: '股票' },
    ],
    week: 'MO',
  }
}

/**
 * 一筆股票的買賣：買進時活存付出新台幣，賣出時證券戶付出股數。
 * @param id 識別
 * @param day 日期
 * @param shares 股數，負的是賣出
 * @param money 新台幣
 * @returns 交易
 */
function trade(id: string, day: string, shares: number, money: number): Entry {
  const line =
    shares > 0
      ? { amount: money, from: 'bank', to: 'broker', toAmount: shares, toUnit: 'STK', unit: 'TWD' }
      : { amount: -shares, from: 'broker', to: 'bank', toAmount: money, toUnit: 'TWD', unit: 'STK' }
  return { at: `${day}T04:00:00.000Z`, id, lines: [line], note: '' }
}

describe('cost.ts', () => {
  describe('costOf', () => {
    it('證券戶的 ACME 以新台幣看 → 買進那一天換算的 32000，賣掉四股剩六成', () => {
      expect(costOf(BOOK, linesFacts(BOOK), 'broker', 'ACME', TODAY, 'TWD')).toBe(19200)
    })

    it('證券戶的 ACME 以美元看 → 明細上付出的 1000 美元，剩六成', () => {
      expect(costOf(BOOK, linesFacts(BOOK), 'broker', 'ACME', TODAY, 'USD')).toBe(600)
    })

    it('外幣戶的美元 → 以新台幣看是 12636，以美元看是它自己的數量', () => {
      expect(costOf(BOOK, linesFacts(BOOK), 'usd', 'USD', TODAY, 'TWD')).toBe(12636)
      expect(costOf(BOOK, linesFacts(BOOK), 'usd', 'USD', TODAY, 'USD')).toBe(390)
    })

    it('買進以前 → 0', () => {
      expect(costOf(BOOK, linesFacts(BOOK), 'broker', 'ACME', dayNumber('2026-10-01'), 'TWD')).toBe(
        0,
      )
    })

    it('賣出一部分、賣光再買 → 照比例減少，賣光以後由 0 開始累計', () => {
      const book = bookOf(
        stockLedger([
          trade('t1', '2026-01-05', 10, 1000),
          trade('t2', '2026-02-05', -4, 500),
          trade('t3', '2026-03-05', -6, 800),
          trade('t4', '2026-04-05', 5, 600),
        ]),
        'UTC',
      )
      const at = (day: string): number =>
        costOf(book, linesFacts(book), 'broker', 'STK', dayNumber(day), 'TWD')
      expect([at('2026-01-31'), at('2026-02-28'), at('2026-03-31'), at('2026-04-30')]).toEqual([
        1000, 600, 0, 600,
      ])
    })

    it('要看的單位換不到 → 沒有值', () => {
      const book = bookOf(stockLedger([trade('t1', '2026-01-05', 10, 1000)]), 'UTC')
      expect(
        costOf(book, linesFacts(book), 'broker', 'STK', dayNumber('2026-12-31'), 'USD'),
      ).toBeNaN()
    })
  })
})
