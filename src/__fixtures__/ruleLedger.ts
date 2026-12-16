/** 測試用的隨機的規則：一條規則幾個階段、帶戳記的交易、時區、今天與看到哪一天，都經過寫入的新增，金額與名稱都是虛構的 */

import type { Entry, Ledger, Phase, Rule, TemplateLine } from '@/types/ledger'

import { dayNumber, dayOf, dayText } from '@/utils/ledger/date'
import { add } from '@/utils/write/write'

import { intBetween, pick, type Random, randomOf } from './random'
import { emptyLedger } from './smallLedger'

/** 一本隨機的規則的帳 */
export interface RuleCase {
  /** 帳本：期初的一筆、一條規則與帶戳記的交易 */
  ledger: Ledger
  /** 時區 */
  tz: string
  /** 今天，YYYY-MM-DD */
  today: string
  /** 看到哪一天為止，YYYY-MM-DD */
  horizon: string
  /** 那一條規則 */
  rule: Rule
  /** 產生這一本之後接著用的亂數 */
  random: Random
}

/** 時區：台北、洛杉磯、吉里巴斯、倫敦與世界時間 */
const ZONES = ['Asia/Taipei', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Europe/London', 'UTC']

/** 週期：每月、月底、每週、每天、每三天、每年、每季與只有五期 */
const RRULES = [
  'FREQ=MONTHLY',
  'FREQ=MONTHLY;BYMONTHDAY=-1',
  'FREQ=WEEKLY',
  'FREQ=DAILY',
  'FREQ=DAILY;INTERVAL=3',
  'FREQ=YEARLY',
  'FREQ=MONTHLY;INTERVAL=3',
  'FREQ=MONTHLY;COUNT=5',
]

/** 範本的數字：照寫的，或讀餘額、天數的算式 */
const AMOUNTS: Array<number | string> = [
  390,
  1200,
  'balance("loan") * 0.0365 / 12',
  'days * 10',
  'balance("bank") * 0.001',
]

/**
 * 規則的帳本的底：資產底下的活存與信貸、支出底下的月費，新台幣與美元，沒有交易與規則。
 * @returns 帳本
 */
function baseLedger(): Ledger {
  return {
    ...emptyLedger(),
    nodes: [
      { id: 'A', name: '資產', up: null, worth: 1 },
      { id: 'bank', name: '活存', up: 'A' },
      { id: 'loan', name: '信貸', up: 'A' },
      { id: 'X', name: '支出', up: null },
      { id: 'fee', name: '月費', up: 'X' },
    ],
    units: [
      { code: 'TWD', decimals: 0, market: 'fiat', name: '新台幣', symbol: 'TWD' },
      { code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' },
    ],
  }
}

/**
 * 一筆交易算哪一天：明細的歸帳的日期，沒有填寫時是時間在當地的那一天，有幾筆明細時取最早的。
 * @param entry 交易
 * @param tz 時區
 * @returns 由 1970-01-01 起第幾天
 */
export function entryDay(entry: Entry, tz: string): number {
  return Math.min(...entry.lines.map((l) => dayNumber(l.on ?? dayOf(entry.at, tz))))
}

/**
 * 一本隨機的規則的帳：一條規則有幾個階段，帶戳記的交易有幾筆，有的日期在很久以後。
 * @param seed 種子
 * @returns 帳本、時區、今天、看到哪一天、那一條規則與接著用的亂數
 * @throws 產生出來的東西寫入不收時
 */
export function randomRuleCase(seed: number): RuleCase {
  const random = randomOf(seed)
  const int = (a: number, b: number): number => intBetween(random, a, b)
  const tz = pick(random, ZONES)
  const day = (a: string, b: string): string => dayText(int(dayNumber(a), dayNumber(b)))
  let ledger = baseLedger()
  const put = (kind: 'entry' | 'rule', body: unknown): void => {
    const r = add(ledger, kind, body)
    if ('problems' in r) throw new Error(`generated ${kind} refused: ${JSON.stringify(body)}`)
    ledger = r.ledger
  }

  // 期初的一筆
  put('entry', {
    at: '2024-12-01T04:00:00.000Z',
    lines: [
      { amount: 500000, from: 'X', to: 'bank', unit: 'TWD' },
      { amount: 120000, from: 'loan', to: 'bank', unit: 'TWD' },
    ],
    note: '期初',
  })

  // 階段的開始日：第一個在 2025 年上半年，後面的每一個晚 20 到 250 天
  const sinces = [day('2025-01-01', '2025-06-30')]
  for (let i = 1, n = int(1, 3); i < n; i++)
    sinces.push(dayText(dayNumber(sinces.at(-1) ?? '') + int(20, 250)))

  // 範本的明細：第一筆可以取名字，第二筆可以讀它
  const line = (k: number): TemplateLine => {
    const amount = pick(random, AMOUNTS)
    const unit = typeof amount === 'number' && random() < 0.2 ? 'USD' : 'TWD'
    const to = pick(random, ['fee', 'loan'])
    const tags = random() < 0.3 ? { tags: ['固定'] } : {}
    const name = k === 0 && random() < 0.3 ? { name: 'i' } : {}
    return { amount: unit === 'USD' ? 12.34 : amount, from: 'bank', to, unit, ...tags, ...name }
  }
  const phases = sinces.map((since, i): Phase => {
    const first = line(0)
    const second: TemplateLine[] =
      random() < 0.4
        ? [first.name ? { amount: '1000 - i', from: 'bank', to: 'loan', unit: 'TWD' } : line(1)]
        : []
    const rrule = random() < 0.85 || sinces.length === 1 ? { rrule: pick(random, RRULES) } : {}
    const vars = random() < 0.1 ? { vars: ['kwh'] } : {}
    const note = random() < 0.3 ? { note: `第 ${i + 1} 個階段` } : {}
    return { since, ...rrule, lines: [first, ...second], ...vars, ...note }
  })
  const until =
    random() < 0.3 ? { until: dayText(dayNumber(sinces.at(-1) ?? '') + int(30, 500)) } : {}
  put('rule', { id: 'r', name: '規則', phases, ...until })

  // 帶戳記的交易：日期在 2025 年到 2027 年，一成五在更後面的幾年
  for (let i = 0, n = int(0, 6); i < n; i++) {
    const days = int(0, random() < 0.15 ? 2400 : 800)
    const at = new Date(Date.UTC(2025, 0, 1) + days * 864e5 + int(0, 86399) * 1000).toISOString()
    const on = random() < 0.3 ? { on: day('2025-01-01', '2027-03-01') } : {}
    put('entry', {
      at,
      lines: [{ amount: 100, from: 'bank', to: 'fee', unit: 'TWD', ...on }],
      note: '帶戳記的',
      rule: 'r',
    })
  }

  // 今天與看到哪一天
  const today = day('2025-03-01', '2027-01-31')
  const horizon = dayText(dayNumber(today) + int(0, 400))
  const rule = ledger.rules[0]
  if (!rule) throw new Error('rule missing')
  return { horizon, ledger, random, rule, today, tz }
}
