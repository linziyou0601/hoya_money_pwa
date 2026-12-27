/** tech.ts 的測試：科技樹的形狀、每一個節點都走得到、股票與指數的判斷、借出與轉成呆帳、報帳、股票分在不同的市場、技術指標的判斷、每一個節點的名稱，與畫上的表 */

import { describe, expect, it } from 'vitest'

import type { Entry, Ledger, Line } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { WorldState } from '@/types/world'

import examples from '@/__fixtures__/examples.json'
import { say } from '@/__fixtures__/say'
import { exampleLedger, worldFor, worldInput } from '@/__fixtures__/smallWorld'
import { i18n, LOCALES } from '@/locales'
import { message } from '@/utils/ledger/message'

import { techOf } from '../tech'

/** 這一層畫上的例子與表 */
const X7 = examples.examples7

/** 例子的帳本：小帳本存了人新增的鏡頭 */
const LEDGER = exampleLedger()

/** 例子的帳本的科技樹，沒有狀態 */
const TECH = techOf({ ...worldInput(LEDGER), state: {} })

/** 名稱和畫面的選擇用同一個詞的節點：島主的物種 */
const RENAMED = new Map([['keeper', '島主的物種']])

/** 狀態存了面板、畫面的每一種選擇與島嶼的每一種配置 */
const FULL_STATE: WorldState = {
  boards: [{ cards: [], id: 'home', name: '首頁' }],
  config: { buffer: 0.5, fogDays: 60, freedom: 1200 },
  screen: {
    keeper: 'owl',
    outfit: 'rain',
    rise: 'green',
    sky: 'night',
    style: 'thai',
    surface: 'paper',
  },
}

/**
 * 一筆新台幣的明細。
 * @param from 流出的科目
 * @param to 流入的科目
 * @param amount 數字
 * @param more 其餘的欄位
 * @returns 明細
 */
function line(from: string, to: string, amount: number, more: Partial<Line> = {}): Line {
  return { amount, from, to, unit: 'TWD', ...more }
}

/**
 * 一筆交易：一筆明細，在那一天的中午。
 * @param id 識別
 * @param day 日子
 * @param one 明細
 * @param rule 入帳的規則，沒有給時沒有戳記
 * @returns 交易
 */
function entryOf(id: string, day: string, one: Line, rule?: string): Entry {
  return { at: `${day}T04:00:00.000Z`, id, lines: [one], note: '', ...(rule ? { rule } : {}) }
}

/**
 * 例子的科目與單位，換上幾筆交易，沒有規則與鏡頭。
 * @param entries 每一筆交易
 * @returns 帳本
 */
function onlyEntries(...entries: Entry[]): Ledger {
  return { ...exampleLedger([]), entries, rules: [] }
}

/**
 * 例子的科目與單位，換上幾個鏡頭，沒有交易與規則。
 * @param lenses 每一個鏡頭
 * @returns 帳本
 */
function onlyLenses(...lenses: Lens[]): Ledger {
  return { ...exampleLedger(lenses), entries: [], rules: [] }
}

/**
 * 一個讀 K 棒的鏡頭：讀 ACME 的收盤。
 * @param id 識別
 * @param more 其餘的欄位
 * @returns 鏡頭
 */
function barsLens(id: string, more: Partial<Lens> = {}): Lens {
  return {
    from: 'bars',
    id,
    in: 'TWD',
    name: id,
    take: { c: 'close' },
    where: { units: ['ACME'] },
    ...more,
  }
}

/**
 * 例子的帳本補上介面造得出來的每一種東西：退款、報帳、分攤、一筆明細有幾個標籤、借出的錢轉成呆帳、填了參數的入帳、加密貨幣、指數、另一個股市、自己的定價、資料源與網址、整理科目、換階段、規則的標籤與徽章、燈號、分組、期間、預計的、鏡頭的連鎖、成本、假如當時換成、用別的單位看、鏡頭的徽章、自己的任務與成就卡、有參數的鏡頭、K 線、技術指標與它的燈號。
 * @returns 帳本
 */
function fullLedger(): Ledger {
  return {
    ...LEDGER,
    entries: [
      ...LEDGER.entries,
      {
        at: '2026-12-02T04:00:00.000Z',
        id: 'w1',
        lines: [line('fun', 'bankA', 100)],
        note: '退款',
      },
      {
        at: '2026-12-02T05:00:00.000Z',
        id: 'w2',
        lines: [line('bankA', 'food', 100, { tags: ['旅行', '家用'] }), line('bankA', 'fun', 50)],
        note: '分攤',
      },
      entryOf('w3', '2026-12-03', line('bankA', 'food', 300, { tags: ['報帳'] })),
      entryOf('w4', '2026-12-04', line('food', 'bankA', 300, { tags: ['報帳'] })),
      entryOf('w5', '2026-12-05', line('friend', 'badDebt', 5000)),
      entryOf('w6', '2026-12-05', line('cardX', 'food', 120), 'coffee'),
    ],
    lenses: [
      ...LEDGER.lenses,
      {
        badge: { hue: 'red', main: 'ph:bell' },
        by: ['month'],
        id: 'w_sig',
        in: 'TWD',
        name: '每個月的分類',
        range: { last: { n: 1, unit: 'year' } },
        show: 'signal',
        take: 'sum(amount)',
        test: [['value > 0', 'warning']],
        where: { held: false },
      },
      {
        by: ['level'],
        from: 'dues',
        id: 'w_grp',
        in: 'USD',
        name: '預計的分類',
        take: 'sum(amount)',
        where: { held: false },
      },
      {
        id: 'w_chain',
        in: 'TWD',
        name: '讀別的鏡頭',
        take: 'result("w_grp") + cost() + asif(1, "2026-12-01", "USD")',
        where: { held: true },
      },
      {
        by: ['week'],
        id: 'w_task',
        in: 'TWD',
        name: '自己的任務',
        show: 'task',
        take: 'count()',
        test: [['value >= 1', 'good']],
      },
      {
        id: 'w_card',
        in: 'TWD',
        name: '自己的成就卡',
        show: 'card',
        take: 'entries()',
        test: [['value >= 1', 'good']],
      },
      barsLens('w_ema', { then: [{ e: 'ema(c, 12)' }], where: { units: ['$unit'] } }),
      barsLens('w_cross', {
        show: 'signal',
        test: [['c > m', 'good']],
        then: [{ m: 'ema(c, 12)' }],
      }),
    ],
    nodes: LEDGER.nodes.map((n) =>
      n.id === 'food'
        ? { ...n, badge: { hue: 'orange', main: 'ph:bowl-food' }, note: '三餐', rank: 1 }
        : n,
    ),
    rules: LEDGER.rules.map((r) =>
      r.id === 'sub'
        ? {
            ...r,
            badge: { hue: 'sky', main: 'ph:repeat' },
            phases: [
              ...r.phases,
              ...r.phases.slice(0, 1).map((p) => ({
                ...p,
                lines: p.lines.map((l) => ({ ...l, tags: ['訂閱'] })),
                since: '2027-01-01',
              })),
            ],
          }
        : r,
    ),
    sources: [{ key: 'twse', on: true, rank: 0, url: 'https://example.com/prices' }],
    units: [
      ...LEDGER.units,
      { code: 'IDX', decimals: 2, market: 'tw', name: '虛構指數', symbol: '^IDX' },
      { code: 'PT', decimals: 0, name: '點數', pricing: [{ quote: 'TWD', value: 1 }] },
      { code: 'BTC', decimals: 8, market: 'crypto', name: '虛構幣', symbol: 'BTC' },
      { code: 'TWS', decimals: 0, market: 'tw', name: '虛構台股', symbol: '9999' },
    ],
  }
}

/**
 * 一本帳的科技樹裡亮了的節點。
 * @param ledger 帳本
 * @returns 亮了的節點的鍵
 */
function litOf(ledger: Ledger): string[] {
  return techOf({ ...worldInput(ledger), state: {} })
    .filter((n) => n.lit)
    .map((n) => n.key)
}

describe('tech.ts', () => {
  describe('techOf', () => {
    it('例子的帳本 → 只有一個根，每一個節點的上一個節點都排在它前面，節點的數目在五十到一百之間，鍵不重複', () => {
      const at = new Map(TECH.map((n, i) => [n.key, i]))
      const ordered = TECH.every((n, i) => n.up === null || (at.get(n.up) ?? Infinity) < i)
      expect([
        TECH.filter((n) => n.up === null).map((n) => n.key),
        ordered,
        TECH.length >= 50 && TECH.length <= 100,
        at.size === TECH.length,
      ]).toEqual([['entry'], true, true, true])
    })

    it('補了介面造得出來的每一種東西、狀態存了面板、畫面與配置 → 整棵樹都亮', () => {
      const tech = worldFor(fullLedger(), FULL_STATE).tech
      expect(tech.filter((n) => !n.lit).map((n) => n.key)).toEqual([])
    })

    it('算式讀別的鏡頭的值或目標值 → 鏡頭的連鎖亮，只讀明細時不亮', () => {
      const chained = (take: string): boolean =>
        litOf({
          ...LEDGER,
          lenses: [{ id: 'x', in: 'TWD', name: 'x', take, where: { held: true } }],
        }).includes('chain')
      expect(['result("@netWorth")', 'aim("@freedom")', 'sum(amount)'].map(chained)).toEqual([
        true,
        true,
        false,
      ])
    })

    it('市場在法幣與加密貨幣以外的單位 → 股票，代號以 ^ 開頭的單位 → 指數', () => {
      const unitsOf = (market: string, symbol: string): Ledger => ({
        ...LEDGER,
        units: [
          ...LEDGER.units.filter((u) => u.market === 'fiat'),
          { code: 'X', decimals: 0, market, name: 'X', symbol },
        ],
      })
      const marks = (ledger: Ledger): boolean[] =>
        ['stock', 'index'].map((key) => litOf(ledger).includes(key))
      expect([
        marks(unitsOf('crypto', 'BTC')),
        marks(unitsOf('tw', '2330')),
        marks(unitsOf('us', '^GSPC')),
        marks(unitsOf('jp', '7203')),
      ]).toEqual([
        [false, false],
        [true, false],
        [true, true],
        [true, false],
      ])
    })

    it('借錢給人只有轉帳、餘額正過 → 借出亮；只往負的走的貸款與有支出的錢包 → 借出不亮', () => {
      const lent = (ledger: Ledger): boolean => litOf(ledger).includes('lend')
      const salary = entryOf('s', '2026-11-01', line('salary', 'bankA', 1000))
      expect([
        lent(onlyEntries(salary, entryOf('a', '2026-11-02', line('bankA', 'friend', 300)))),
        lent(
          onlyEntries(
            salary,
            entryOf('b', '2026-11-02', line('loanA', 'bankA', 500)),
            entryOf('c', '2026-11-03', line('bankA', 'loanA', 200)),
          ),
        ),
        lent(
          onlyEntries(
            salary,
            entryOf('d', '2026-11-02', line('bankA', 'cashTWD', 500)),
            entryOf('e', '2026-11-03', line('cashTWD', 'food', 200)),
          ),
        ),
      ]).toEqual([true, false, false])
    })

    it('借出的錢剩下的記成支出、餘額歸零 → 借出與轉成呆帳都亮；記成支出沒有歸零 → 都不亮', () => {
      const marks = (amount: number): boolean[] => {
        const lit = litOf(
          onlyEntries(
            entryOf('s', '2026-11-01', line('salary', 'bankA', 1000)),
            entryOf('a', '2026-11-02', line('bankA', 'friend', 300)),
            entryOf('b', '2026-11-03', line('friend', 'badDebt', amount)),
          ),
        )
        return ['lend', 'writeoff'].map((key) => lit.includes(key))
      }
      expect([marks(300), marks(100)]).toEqual([
        [true, true],
        [false, false],
      ])
    })

    it('同一個標籤的花費與撥回 → 合計是 0 時報帳亮，合計有剩或只有花費時報帳暗著', () => {
      const reimbursed = (back: number[]): boolean =>
        litOf(
          onlyEntries(
            entryOf('a', '2026-11-02', line('bankA', 'food', 300, { tags: ['報帳'] })),
            ...back.map((amount, i) =>
              entryOf(`b${i}`, '2026-11-03', line('food', 'bankA', amount, { tags: ['報帳'] })),
            ),
          ),
        ).includes('reimburse')
      expect([
        reimbursed([300]),
        reimbursed([100, 200]),
        reimbursed([200]),
        reimbursed([]),
      ]).toEqual([true, true, false, false])
    })

    it('股票分在不同的市場 → 照市場的節點亮，另一個市場只有指數或加密貨幣時不亮', () => {
      const withUnit = (market: string, symbol: string): Ledger => ({
        ...LEDGER,
        units: [...LEDGER.units, { code: 'X', decimals: 0, market, name: 'X', symbol }],
      })
      expect(
        [withUnit('tw', '9999'), withUnit('tw', '^IDX'), withUnit('crypto', 'BTC')].map((ledger) =>
          litOf(ledger).includes('markets'),
        ),
      ).toEqual([true, false, false])
    })

    it('讀 K 棒的鏡頭 → 接著計算用了技術指標的函式時技術指標亮，沒有讀 K 棒的用了也不亮', () => {
      const marks = (lens: Lens): boolean[] =>
        ['bars', 'indicator', 'barSignal'].map((key) => litOf(onlyLenses(lens)).includes(key))
      expect([
        marks(barsLens('a')),
        marks(barsLens('b', { then: [{ s: 'std(c, 20)' }] })),
        marks(
          barsLens('c', {
            show: 'signal',
            test: [['c > m', 'good']],
            then: [{ m: 'wilder(c, 14)' }],
          }),
        ),
        marks({
          id: 'd',
          in: 'TWD',
          name: 'd',
          take: 'sum(amount)',
          then: [{ e: 'ema(value, 3)' }],
        }),
      ]).toEqual([
        [true, false, false],
        [true, true, false],
        [true, true, true],
        [false, false, false],
      ])
    })

    it('沒有交易、規則與鏡頭的帳本 → 只有讀單位與科目的節點亮', () => {
      const empty = { ...exampleLedger([]), entries: [], rules: [] }
      expect(litOf(empty)).toEqual(['unit', 'account', 'stock', 'archive', 'worth'])
    })

    it('每一個節點 → 名稱的鍵是 world.tech 加上節點的鍵，每一個語系都有字', () => {
      for (const node of TECH) expect(node.name).toBe(`world.tech.${node.key}`)
      for (const locale of LOCALES) {
        for (const node of TECH) expect(i18n.global.te(node.name, locale)).toBe(true)
      }
    })

    it('畫上的表：科技樹 → 每一個節點的鍵、名稱、上一個節點與亮了沒有相同，裝上範本不移植', () => {
      const got = TECH.map((n) => [n.key, say(message(n.name)), n.up ?? '-', n.lit ? '是' : '-'])
      const want = X7.tables.tech.rows
        .filter((r) => r[0] !== 'gear')
        .map(([key = '', name, up, lit]) => [key, RENAMED.get(key) ?? name, up, lit])
      expect(got).toEqual(want)
    })
  })
})
