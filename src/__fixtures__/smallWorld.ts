/** 測試用的世界：小帳本加上人新增的鏡頭、由帳本求出世界的函式，與隨機的一次寫入，一次寫入照島嶼與進展的性質的步驟，只寫收支、目標與成就卡，金額與名稱都是虛構的，今天固定是 2026-12-07 */

import type { Ledger, Line } from '@/types/ledger'
import type { Lens, Test } from '@/types/lens'
import type { Evaluator } from '@/types/result'
import type { World, WorldState } from '@/types/world'
import type { WriteResult } from '@/types/write'

import { BUILTIN } from '@/constants/builtinLenses'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber } from '@/utils/ledger/date'
import { isFiniteNumber } from '@/utils/ledger/value'
import { lensesOf, makeEvaluator } from '@/utils/lens/evaluator'
import { worldOf } from '@/utils/world/world'
import { duesOf } from '@/utils/write/rule'
import { add, remove, update } from '@/utils/write/write'

import type { Random } from './random'

import { type Person, seed } from './seeds'
import { lensLedger, lensMarket, TODAY, TZ } from './smallLedger'

/** 今天，由 1970-01-01 起第幾天 */
const TODAY_NUMBER = dayNumber(TODAY)

/** 預算的條件：超過是危急，八成以上是注意，其餘良好 */
const BUDGET_TEST: Test[] = [
  ['value > aim', 'critical'],
  ['value >= aim * 0.8', 'warning'],
  ['1', 'good'],
]

/** 人新增的鏡頭：預算、目標、對帳點、專案與信用卡的對帳單，指名科目的都在這裡 */
export const ADDED_LENSES: Lens[] = [
  {
    id: 'bud_food',
    name: '餐飲每月預算',
    in: 'TWD',
    where: { under: ['food'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'sum(amount)',
    aim: 800,
    test: BUDGET_TEST,
    show: 'budget',
  },
  {
    id: 'bud_fun2w',
    name: '娛樂每兩週預算',
    in: 'TWD',
    where: { under: ['fun'] },
    by: [{ every: { rrule: 'FREQ=WEEKLY;INTERVAL=2', since: '2026-10-05' } }],
    take: 'sum(amount)',
    aim: 1500,
    test: BUDGET_TEST,
    show: 'budget',
  },
  {
    id: 'bud_25',
    name: '支出每月 25 日起算的預算',
    in: 'TWD',
    where: { under: ['expense'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=25', since: '2026-09-25' } }],
    take: 'sum(amount)',
    aim: 2500,
    test: BUDGET_TEST,
    show: 'budget',
  },
  {
    id: 'goal_save',
    name: '活存存到 30 萬',
    in: 'TWD',
    where: { under: ['bankA'] },
    take: 'balance()',
    aim: 300000,
    test: [
      ['value >= aim', 'good'],
      ['value >= aim * 0.8', 'warning'],
    ],
    show: 'goal',
  },
  {
    id: 'goal_nw1',
    name: '淨值 20 萬',
    in: 'TWD',
    from: '@netWorth',
    take: 'worth()',
    aim: 200000,
    test: [['value >= aim', 'good']],
    show: 'goal',
  },
  {
    id: 'goal_nw2',
    name: '淨值 100 萬',
    in: 'TWD',
    from: '@netWorth',
    take: 'worth()',
    aim: 1000000,
    test: [['value >= aim', 'good']],
    show: 'goal',
  },
  {
    id: 'ck_bankA',
    name: '活存對帳點',
    in: 'TWD',
    where: { under: ['bankA'] },
    take: 'balance()',
    aim: { '2026-10-31': 210550, '2026-11-30': 259000 },
    test: [
      ['value == aim', 'good'],
      ['1', 'serious'],
    ],
    show: 'checkpoint',
  },
  {
    id: 'proj_trip',
    name: '專案：旅行',
    in: 'TWD',
    where: { all: [{ held: false }, { tags: ['旅行'] }] },
    take: 'sum(amount)',
  },
  {
    id: 'stmt_card',
    name: '虛構卡的對帳單',
    in: 'TWD',
    where: { all: [{ under: ['cardX'] }, { kinds: ['inflow', 'outflow'] }] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=16', since: '2026-09-16' } }],
    take: '-sum(amount)',
    aim: { '2026-11-15': 3810 },
    test: [
      ['value == aim', 'good'],
      ['aim > 0', 'serious'],
    ],
  },
]

/**
 * 例子的帳本：小帳本存了人新增的鏡頭。
 * @param lenses 存在帳本裡的鏡頭，沒有給時是人新增的鏡頭
 * @returns 帳本
 */
export function exampleLedger(lenses: Lens[] = ADDED_LENSES): Ledger {
  return lensLedger(lenses)
}

/**
 * 一本帳在今天求世界要讀的東西：內建的鏡頭求值，預計的一端照規則展開，換算照帳本的市場。
 * @param ledger 帳本
 * @param today 今天，由 1970-01-01 起第幾天，沒有給時是 2026-12-07
 * @returns 求值、全部的鏡頭、帳本、判斷持有的科目、今天與今天一個單位值多少另一個單位
 */
export function worldInput(
  ledger: Ledger,
  today = TODAY_NUMBER,
): {
  evaluator: Evaluator
  all: Lens[]
  ledger: Ledger
  held: (node: string) => boolean
  today: number
  price: (from: string, to: string) => number
} {
  const book = bookOf(ledger, TZ, lensMarket())
  return {
    all: lensesOf(book, BUILTIN),
    evaluator: makeEvaluator(book, BUILTIN, today, (horizon) => duesOf(book, today, horizon)),
    held: book.isHeld,
    ledger,
    price: (from, to) => book.priceOf(from, to, today),
    today,
  }
}

/**
 * 一本帳在今天的世界。
 * @param ledger 帳本
 * @param state 存在檔案裡的狀態，沒有給時沒有狀態
 * @returns 世界
 */
export function worldFor(ledger: Ledger, state?: WorldState): World {
  return worldOf({ ...worldInput(ledger), state })
}

/**
 * 一個人的種子帳本在 2026-12-07 的世界：沒有給換算。
 * @param person 一個人的帳的選項
 * @returns 帳本與世界
 */
export function seedWorld(person: Person): { ledger: Ledger; world: World } {
  const { ledger, market } = seed(person)
  const book = bookOf(ledger, TZ, market)
  const evaluator = makeEvaluator(book, BUILTIN, TODAY_NUMBER, (horizon) =>
    duesOf(book, TODAY_NUMBER, horizon),
  )
  const all = lensesOf(book, BUILTIN)
  return {
    ledger,
    world: worldOf({ all, evaluator, held: book.isHeld, ledger, today: TODAY_NUMBER }),
  }
}

/**
 * 隨機寫入一次，照島嶼與進展的性質的步驟：新增收入或支出，有的很大、淨值會上下；先存一大筆、下個月花掉幾成；刪除交易；新增與修改目標；新增成就卡；刪除鏡頭。
 * @param ledger 帳本
 * @param random 亂數的來源，取用的順序和寫法的每一個欄位的順序相同
 * @param tag 這一步的記號，寫進新增的識別
 * @returns 寫入之後的帳本，寫入交回問題或沒有可以動的東西時是原來的帳本
 */
export function randomGrowthWrite(ledger: Ledger, random: Random, tag: string): Ledger {
  const below = (n: number): number => Math.floor(random() * n)
  const anyOf = <T>(list: readonly T[]): T | undefined => list[below(list.length)]
  const held = ['bankA', 'cash'].filter((id) => ledger.nodes.some((n) => n.id === id))
  const other = ledger.nodes.filter((n) => !held.includes(n.id) && n.up).map((n) => n.id)
  const at = (): string => new Date(Date.UTC(2026, below(12), 1 + below(28), 4)).toISOString()
  const big = (): number => (random() < 0.4 ? 100000 + below(900000) : 1 + below(5000))
  const line = (from = '', to = '', amount = 0): Line => ({ amount, from, to, unit: 'TWD' })

  // 每一種寫入：先挑一種，再照欄位的順序取亂數
  const writes: Array<() => WriteResult | undefined> = [
    () =>
      add(
        ledger,
        'entry',
        { at: at(), id: `in${tag}`, lines: [line(anyOf(other), anyOf(held), big())], note: '' },
        BUILTIN,
      ),
    () =>
      add(
        ledger,
        'entry',
        { at: at(), id: `out${tag}`, lines: [line(anyOf(held), anyOf(other), big())], note: '' },
        BUILTIN,
      ),
    () => {
      const month = below(11)
      const amount = anyOf([200000, 500000, 1000000, 2000000]) ?? 0
      const saved = add(
        ledger,
        'entry',
        {
          at: new Date(Date.UTC(2026, month, 5, 4)).toISOString(),
          id: `up${tag}`,
          lines: [line(anyOf(other), anyOf(held), amount)],
          note: '',
        },
        BUILTIN,
      )
      if (!('ledger' in saved)) return saved
      const from = anyOf(held)
      const to = anyOf(other)
      const body = {
        at: new Date(Date.UTC(2026, month + 1, 5, 4)).toISOString(),
        id: `down${tag}`,
        lines: [line(from, to, Math.round((amount * (10 + below(40))) / 100))],
        note: '',
      }
      return add(saved.ledger, 'entry', body, BUILTIN)
    },
    () => {
      const entry = anyOf(ledger.entries)
      return entry ? remove(ledger, 'entry', entry.id, BUILTIN) : undefined
    },
    () =>
      add(
        ledger,
        'lens',
        {
          aim: 10 ** (3 + below(4)),
          from: '@netWorth',
          id: `goal${tag}`,
          in: 'TWD',
          name: '目標',
          show: 'goal',
          take: 'worth()',
          test: [['value >= aim', 'good']],
        },
        BUILTIN,
      ),
    () => {
      const lens = anyOf(ledger.lenses.filter((l) => l.show === 'goal'))
      if (!lens || !isFiniteNumber(lens.aim)) return undefined
      return update(ledger, 'lens', { ...lens, aim: lens.aim * 10 }, BUILTIN)
    },
    () =>
      add(
        ledger,
        'lens',
        {
          id: `card${tag}`,
          in: 'TWD',
          name: '卡',
          show: 'card',
          take: 'count()',
          test: [['value >= 1', 'good']],
          ...(random() < 0.5 ? { by: ['month'] } : {}),
        },
        BUILTIN,
      ),
    () => {
      const lens = anyOf(ledger.lenses)
      return lens ? remove(ledger, 'lens', lens.id, BUILTIN) : undefined
    },
  ]
  const done = anyOf(writes)?.()
  return done && 'ledger' in done ? done.ledger : ledger
}
