/** cards.ts 的測試：成就卡的領域與形狀、用途、條件與徽章，它們讀的鏡頭，與成就卡在種子帳本和虛構的帳上的級 */

import { describe, expect, it } from 'vitest'

import type { Ledger, Line } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { CardArea, CardShape, World } from '@/types/world'

import examples from '@/__fixtures__/examples.json'
import { keysIn, LEDGER_SPECIFIC } from '@/__fixtures__/lensReads'
import { say } from '@/__fixtures__/say'
import { PEOPLE } from '@/__fixtures__/seeds'
import { exampleLedger, seedWorld, worldFor } from '@/__fixtures__/smallWorld'
import { i18n, LOCALES } from '@/locales'
import { addUnit, dayNumber, dayText } from '@/utils/ledger/date'
import { message } from '@/utils/ledger/message'
import { checkLens } from '@/utils/lens/lensSpec'
import { useProblems } from '@/utils/world/lensUse'
import { store } from '@/utils/world/world'

import { CARDS, HELPERS } from '../cards'

/** 成就卡的領域 */
const AREAS: CardArea[] = ['habit', 'flow', 'assets', 'debts', 'allocation', 'planning']

/** 成就卡的形狀 */
const SHAPES: CardShape[] = ['accumulate', 'streak', 'turn', 'count']

/** 這一層畫上的例子與表 */
const X7 = examples.examples7

/** 五本種子帳本的世界，今天是 2026-12-07 */
const SEEDS = PEOPLE.map((person) => ({ person, ...seedWorld(person) }))

/** 虛構的帳：種子帳本沒有走到的成就卡，各在一本帳上走一次 */
const MADE: World[] = [worldFor(steadyLedger()), worldFor(reboundLedger())]

/**
 * 一筆新台幣的交易：那一天的中午，一筆明細。
 * @param day 日子
 * @param from 流出的科目
 * @param to 流入的科目
 * @param amount 數字
 * @returns 交易的日子與明細
 */
function entryOn(day: string, from: string, to: string, amount: number): [string, Line] {
  return [day, { amount, from, to, unit: 'TWD' }]
}

/**
 * 例子的帳本換成這幾筆交易，沒有規則與鏡頭。
 * @param entries 每一筆的日子與明細
 * @returns 帳本
 */
function ledgerOf(entries: Array<[string, Line]>): Ledger {
  return {
    ...exampleLedger([]),
    entries: entries.map(([day, line], i) => ({
      at: `${day}T04:00:00.000Z`,
      id: `m${i}`,
      lines: [line],
      note: '',
    })),
    rules: [],
  }
}

/**
 * 穩定的帳：兩年多每一週記三天，每個月存下四成。
 * @returns 帳本
 */
function steadyLedger(): Ledger {
  const monday = dayNumber('2024-11-25')
  const days = Array.from({ length: 106 * 7 }, (_, i) => addUnit(monday, i, 'day')).filter(
    (d, i) => [0, 2, 4].includes(i % 7) && d < dayNumber('2026-12-07'),
  )
  const months = Array.from({ length: 25 }, (_, i) =>
    dayText(addUnit(dayNumber('2024-11-01'), i, 'month')).slice(0, 7),
  )
  return ledgerOf([
    ...months.flatMap((m) => [
      entryOn(`${m}-05`, 'salary', 'bankA', 50000),
      entryOn(`${m}-20`, 'bankA', 'housing', 25000),
    ]),
    ...days.map((d) => entryOn(dayText(d), 'bankA', 'food', 10)),
  ])
}

/**
 * 回升的帳：連續一季的赤字讓淨值跌破高點的八成，下一個月的盈餘超過高點。
 * @returns 帳本
 */
function reboundLedger(): Ledger {
  return ledgerOf([
    entryOn('2026-01-05', 'salary', 'bankA', 100000),
    ...['2026-02', '2026-03', '2026-04'].flatMap((m) => [
      entryOn(`${m}-05`, 'salary', 'bankA', 10000),
      entryOn(`${m}-20`, 'bankA', 'housing', 20000),
    ]),
    entryOn('2026-05-05', 'salary', 'bankA', 50000),
    entryOn('2026-05-20', 'bankA', 'food', 5000),
  ])
}

/**
 * 一個人身上一張成就卡的級。
 * @param key 人的名稱
 * @param id 成就卡的識別
 * @returns 第幾級，還沒開啟時是 -
 * @throws 種子帳本裡沒有這一個人或這一張卡時
 */
function levelOf(key: string, id: string): number | string {
  const card = SEEDS.find((s) => s.person.key === key)?.world.cards.find((c) => c.id === id)
  if (!card) throw new Error(`no card ${id} for ${key}`)
  return card.open ? card.level : '-'
}

/**
 * 一個鏡頭指名了一本帳特有的東西：篩選裡的科目、單位、標籤、規則與備註，與 every 的起算日。
 * @param lens 鏡頭
 * @returns 指名了的鍵
 */
function specificKeysOf(lens: Lens): string[] {
  const named = keysIn(lens.where).filter((k) => LEDGER_SPECIFIC.includes(k))
  const every = (lens.by ?? []).some((k) => typeof k === 'object' && 'every' in k)
  return every ? [...named, 'every'] : named
}

describe('cards.ts', () => {
  it('每一張成就卡 → 有領域與形狀，都是清單裡有的', () => {
    for (const card of CARDS) {
      expect(AREAS).toContain(card.area)
      expect(SHAPES).toContain(card.shape)
    }
  })

  it('領域與形狀的矩陣 → 每一格都有卡，每一格的張數和清單相同', () => {
    const grid = AREAS.map((area) =>
      SHAPES.map((shape) => CARDS.filter((c) => c.area === area && c.shape === shape).length),
    )
    expect(grid).toEqual([
      [11, 16, 1, 4],
      [12, 13, 2, 2],
      [6, 6, 3, 4],
      [2, 5, 2, 2],
      [2, 5, 1, 1],
      [6, 10, 3, 1],
    ])
  })

  it('每一個領域與每一種形狀 → 每一個語系有名稱', () => {
    for (const locale of LOCALES) {
      for (const area of AREAS) expect(i18n.global.te(`cards.areas.${area}`, locale)).toBe(true)
      for (const shape of SHAPES) expect(i18n.global.te(`cards.shapes.${shape}`, locale)).toBe(true)
    }
  })

  it('每一張成就卡 → 用途是 card，成就卡讀的鏡頭沒有用途', () => {
    for (const card of CARDS) expect(card.lens.show).toBe('card')
    for (const lens of HELPERS) expect(lens.show).toBeUndefined()
  })

  it('每一張成就卡的徽章 → 主色照領域、底形照形狀，各不相同，主體是 Phosphor 的圖示', () => {
    for (const card of CARDS) {
      const { badge } = card.lens
      expect(badge?.hue).toBe(CARDS.find((c) => c.area === card.area)?.lens.badge?.hue)
      expect(badge?.base).toBe(CARDS.find((c) => c.shape === card.shape)?.lens.badge?.base)
      expect(badge?.main).toMatch(/^ph:[a-z0-9-]+$/)
    }
    expect([
      new Set(CARDS.map((c) => c.lens.badge?.hue)).size,
      new Set(CARDS.map((c) => c.lens.badge?.base)).size,
    ]).toEqual([AREAS.length, SHAPES.length])
  })

  it('連續的成就卡 → 目標值是正整數，條件拿它比較', () => {
    for (const card of CARDS.filter((c) => c.shape === 'streak')) {
      expect(Number.isInteger(card.lens.aim)).toBe(true)
      expect(card.lens.aim).toBeGreaterThan(0)
      expect(JSON.stringify(card.lens.test)).toContain('aim')
    }
  })

  it('每一張成就卡 → 條件的等級是 good', () => {
    for (const card of CARDS) {
      for (const [, level] of card.lens.test ?? []) expect(level).toBe('good')
    }
  })

  it('每一張成就卡 → 通過鏡頭的檢查與成就卡的要求，沒有指名任何一本帳特有的東西', () => {
    const problemsOf = (lens: Lens): unknown[] => [
      ...checkLens(lens),
      ...useProblems(lens),
      ...specificKeysOf(lens),
    ]
    expect(CARDS.filter((c) => problemsOf(c.lens).length).map((c) => c.lens.id)).toEqual([])
  })

  it('種子帳本與虛構的帳 → 每一張成就卡至少有一本帳達成', () => {
    const worlds = [...SEEDS.map((s) => s.world), ...MADE]
    const reached = (id: string): boolean =>
      worlds.some((w) => w.cards.some((c) => c.id === id && c.level > 0))
    expect(CARDS.filter((c) => !reached(c.lens.id)).map((c) => c.lens.id)).toEqual([])
  })

  it('虛構的帳 → 一百零四週記帳、兩年存下三成、赤字之後的盈餘與重新站上高點都達成', () => {
    const level = (world: World | undefined, id: string): number | undefined =>
      world?.cards.find((c) => c.id === id)?.level
    expect([
      level(MADE[0], '@h_w104'),
      level(MADE[0], '@f_save_run24'),
      level(MADE[1], '@f_turn'),
      level(MADE[1], '@a_back'),
    ]).toEqual([1, 1, 1, 1])
  })

  it('新手 → 有級的成就卡不到三分之一', () => {
    const cards = SEEDS.find((s) => s.person.key === '新手')?.world.cards ?? []
    expect(cards.filter((c) => c.level).length).toBeLessThan(CARDS.length / 3)
  })

  it('只記收支的人 → 兌換與還款的成就卡沒有級，對帳的成就卡沒有開啟', () => {
    const repaid = CARDS.filter(
      (c) =>
        c.lens.id.startsWith('@i_') || (c.area === 'debts' && !c.lens.id.startsWith('@d_free')),
    )
    const checks = CARDS.filter(
      (c) => c.lens.id.startsWith('@p_match') || c.lens.id === '@p_checks',
    )
    expect([
      repaid.filter((c) => levelOf('只記收支', c.lens.id) !== 0),
      checks.filter((c) => levelOf('只記收支', c.lens.id) !== '-'),
    ]).toEqual([[], []])
  })

  it('十年的人 → 達成一次的與分級的張數，還沒達成的達成一次的卡相同', () => {
    const cards = SEEDS.find((s) => s.person.key === '十年')?.world.cards ?? []
    const once = cards.filter((c) => c.once)
    expect([
      once.length,
      cards.length - once.length,
      once.filter((c) => c.level === 0).map((c) => c.id),
    ]).toEqual([68, 52, ['@h_w104', '@h_back', '@f_save_run24', '@f_turn', '@a_back']])
  })

  it('畫上的表：種子帳本 → 每一個人的交易筆數、有級的成就卡與狀態裡的鍵相同', () => {
    const got = SEEDS.map(({ ledger, person, world }) => [
      person.key,
      person.about,
      ledger.entries.length,
      world.cards.filter((c) => c.level).length,
      store(world).cards?.length,
    ])
    expect(got).toEqual(X7.tables.people.rows)
  })

  it('畫上的表：成就的清單 → 每一張卡的名稱、領域、形狀與每一個人的級相同', () => {
    const got = CARDS.map((c) => [
      c.lens.id,
      say(message(c.lens.name)),
      say(message(`cards.areas.${c.area}`)),
      say(message(`cards.shapes.${c.shape}`)),
      ...PEOPLE.map((p) => levelOf(p.key, c.lens.id)),
    ])
    expect(got).toEqual(X7.tables.cardList.rows)
  })
})
