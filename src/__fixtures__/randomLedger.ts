/** 測試用的隨機帳本：持有的樹與來去的理由的樹、小數位數不同的單位、兩端任意的明細、隨機的日，過帳、種類與明細的操作的性質照它產生輸入 */

import type { Entry, Ledger, LedgerNode, Line } from '@/types/ledger'

import { MINOR_LIMIT } from '@/constants/ledger'
import { dayNumber, dayText } from '@/utils/ledger/date'
import { majorOf } from '@/utils/ledger/minor'

import { intBetween, pick, type Random } from './random'

/** 隨機的時間由這一刻起 */
const FIRST_AT = Date.UTC(1990, 0, 1)

/** 隨機的時間到這一刻為止 */
const LAST_AT = Date.UTC(2040, 0, 1)

/** 隨機的日由這一天起 */
const FIRST_DAY = dayNumber('2020-01-01')

/** 隨機的日到這一天為止 */
const LAST_DAY = dayNumber('2030-12-31')

/** 單位的小數位數由這幾個裡挑 */
const DECIMALS = [0, 0, 2, 2, 4, 8, 15]

/** 標籤由這幾個裡挑 */
const TAGS = ['甲', '乙', '丙']

/**
 * 隨機的最小單位的整數：小的、中的、接近上限的，正的、負的、0 都有。
 * @param random 亂數的來源
 * @param cap 絕對值的上限
 * @returns 最小單位的整數
 */
export function randomMinor(random: Random, cap = MINOR_LIMIT): number {
  const top = [0, 1000, 1e9, cap][intBetween(random, 0, 3)] ?? 0
  return (random() < 0.2 ? -1 : 1) * Math.min(cap, Math.floor(random() * (top + 1)))
}

/**
 * 隨機的日，2020 到 2030 年。
 * @param random 亂數的來源
 * @returns YYYY-MM-DD
 */
export function randomDay(random: Random): string {
  return dayText(intBetween(random, FIRST_DAY, LAST_DAY))
}

/**
 * 隨機的時間，1990 到 2040 年。
 * @param random 亂數的來源
 * @returns 世界時間
 */
export function randomAt(random: Random): string {
  return new Date(intBetween(random, FIRST_AT, LAST_AT)).toISOString()
}

/**
 * 隨機的帳本：持有的樹的根有計入比例，來去的理由的樹的根沒有填寫，每一個科目接在根或前面的科目底下，單位的小數位數各不相同。
 * @param random 亂數的來源
 * @returns 沒有交易的帳本，歸帳的單位是第一個單位
 */
export function randomLedger(random: Random): Ledger {
  const units = [...DECIMALS]
    .sort(() => random() - 0.5)
    .slice(0, intBetween(random, 3, 6))
    .map((decimals, i) => ({ code: `U${i}`, decimals, name: `單位 ${i}` }))
  const nodes: LedgerNode[] = [
    { id: 'H', name: '持有', up: null, worth: 1 },
    { id: 'R', name: '來去的理由', up: null },
  ]
  for (const root of ['H', 'R'])
    for (let i = 0, n = intBetween(random, 2, 5); i < n; i++)
      nodes.push({
        id: `${root}${i}`,
        name: `${root}${i}`,
        up: random() < 0.3 && i ? `${root}${intBetween(random, 0, i - 1)}` : root,
      })
  return {
    entries: [],
    lenses: [],
    level: 2,
    nodes,
    rules: [],
    sources: [],
    unit: units[0]?.code ?? 'U0',
    units,
    week: 'MO',
  }
}

/**
 * 隨機的明細：兩端任意，三成有流入的單位，三成有歸帳的日期，標籤不重複。
 * @param random 亂數的來源
 * @param ledger 帳本
 * @returns 明細
 */
export function randomLine(random: Random, ledger: Ledger): Line {
  const ids = ledger.nodes.map((n) => n.id)
  const unit = pick(random, ledger.units)
  const into =
    random() < 0.3
      ? pick(
          random,
          ledger.units.filter((u) => u !== unit),
        )
      : undefined
  const from = pick(random, ids)
  let to = pick(random, ids)
  while (!into && to === from) to = pick(random, ids)
  const tags = TAGS.filter(() => random() < 0.3)
  return {
    amount: majorOf(randomMinor(random), unit.decimals),
    from,
    to,
    unit: unit.code,
    ...(into ? { toAmount: majorOf(randomMinor(random), into.decimals), toUnit: into.code } : {}),
    ...(random() < 0.3 ? { on: randomAt(random).slice(0, 10) } : {}),
    ...(tags.length ? { tags } : {}),
  }
}

/**
 * 隨機的交易：時間在 1990 到 2040 年，明細有幾筆。
 * @param random 亂數的來源
 * @param ledger 帳本
 * @param id 識別
 * @returns 交易
 */
export function randomEntry(random: Random, ledger: Ledger, id: string): Entry {
  return {
    at: randomAt(random),
    id,
    lines: Array.from({ length: intBetween(random, 1, 4) }, () => randomLine(random, ledger)),
    note: '',
  }
}
