/** 測試用的種子帳本：用固定的亂數造幾個人的帳，科目與單位沿用小帳本，市場每個月一個價格，金額與名稱都是虛構的，今天固定是 2026-12-07 */

import type { Entry, Ledger, Line, Rule } from '@/types/ledger'
import type { Lens, Test } from '@/types/lens'
import type { MarketReader } from '@/types/market'

import { keptOf } from '@/utils/ledger/market'

import { lensLedger } from './smallLedger'

/** 一個人的帳的選項 */
export interface Person {
  /** 名稱 */
  key: string
  /** 說明 */
  about: string
  /** 亂數的種子 */
  seed: number
  /** 由哪一年哪一個月開始記 */
  start: [number, number]
  /** 期初的活存 */
  opening: number
  /** 每個月的薪資，每滿一年加 4% */
  salary: number
  /** 支出佔薪資的比例 */
  spend: number
  /** 一個月記幾天的日常支出 */
  days: number
  /** 天天記的那幾個月：由第幾個月到第幾個月 */
  daily?: [number, number]
  /** 有預算的鏡頭 */
  budget?: boolean
  /** 預算佔每個月支出的比例 */
  budgetAim?: number
  /** 沒有記的那幾個月 */
  gaps?: number[]
  /** 每個月定期買進的金額 */
  invest?: number
  /** 有活存的對帳點 */
  checks?: boolean
  /** 對帳點寫錯的那幾個月 */
  wrong?: number[]
  /** 淨值的目標 */
  goals?: number[]
  /** 日常支出用信用卡，每個月 28 日繳清 */
  card?: boolean
  /** 一開始的貸款：金額、一次付掉的支出與還幾個月 */
  loan?: { amount: number; spend: number; months: number }
  /** 每個月 1 日的房租：有週期的規則，每一期都入帳，由那個月的支出裡扣 */
  rent?: number
  /** 借給朋友一次：第幾個月借出多少，下一個月收回 */
  lend?: { month: number; amount: number }
}

/** 日常支出的科目，餐飲出現得多 */
const CATS = ['food', 'food', 'food', 'traffic', 'fun', 'housing', 'medical']

/** 預算的條件：超過是危急，八成以上是注意，其餘良好 */
const BUDGET_TEST: Test[] = [
  ['value > aim', 'critical'],
  ['value >= aim * 0.8', 'warning'],
  ['1', 'good'],
]

/** 每一個人 */
export const PEOPLE: Person[] = [
  {
    about: '上個月開始記，只有收支',
    daily: [0, 1],
    days: 28,
    key: '新手',
    opening: 50000,
    salary: 40000,
    seed: 11,
    spend: 0.7,
    start: [2026, 11],
  },
  {
    about: '三年，有預算，中間兩個月沒有記',
    budget: true,
    days: 18,
    gaps: [14, 15],
    key: '只記收支',
    opening: 80000,
    salary: 45000,
    seed: 23,
    spend: 0.75,
    start: [2023, 12],
  },
  {
    about: '五年，每個月買進，每個月對帳，有兩個淨值的目標',
    card: true,
    checks: true,
    days: 15,
    goals: [500000, 5000000],
    invest: 12000,
    key: '有投資',
    opening: 200000,
    salary: 60000,
    seed: 37,
    spend: 0.5,
    start: [2021, 12],
  },
  {
    about: '四年，一開始借錢付掉、三年還清，用信用卡',
    budget: true,
    card: true,
    days: 16,
    key: '有負債',
    loan: { amount: 600000, months: 36, spend: 610000 },
    opening: 30000,
    salary: 55000,
    seed: 41,
    spend: 0.45,
    start: [2022, 12],
  },
  {
    about: '十年，什麼都有，有一年天天記，對帳錯過兩次',
    budget: true,
    budgetAim: 1.6,
    card: true,
    checks: true,
    daily: [60, 72],
    days: 20,
    goals: [1000000, 3000000, 20000000],
    invest: 10000,
    key: '十年',
    lend: { amount: 20000, month: 100 },
    loan: { amount: 300000, months: 48, spend: 250000 },
    opening: 100000,
    rent: 10000,
    salary: 50000,
    seed: 53,
    spend: 0.55,
    start: [2016, 12],
    wrong: [30, 77],
  },
]

/**
 * 日期的寫法。
 * @param y 年
 * @param m 月
 * @param d 日
 * @returns YYYY-MM-DD
 */
function day(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/**
 * 那一天台北的中午。
 * @param y 年
 * @param m 月
 * @param d 日
 * @returns 世界時間
 */
function at(y: number, m: number, d: number): string {
  return new Date(`${day(y, m, d)}T12:00:00+08:00`).toISOString()
}

/**
 * 一個月有幾天。
 * @param y 年
 * @param m 月
 * @returns 天數
 */
function daysIn(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/**
 * 一個人的帳：由開始的那個月記到 2026 年 11 月，再加 12 月的前 6 天。
 * @param o 選項
 * @returns 帳本與讀記下來的市場
 */
export function seed(o: Person): { ledger: Ledger; market: MarketReader } {
  let s = o.seed
  const rnd = (): number => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648
  const entries: Entry[] = []
  const lenses: Lens[] = []
  let id = 0
  let bank = 0
  let card = 0
  const add = (y: number, m: number, d: number, note: string, lines: Line[], rule = ''): void => {
    entries.push({ at: at(y, m, d), id: `s${++id}`, lines, note, ...(rule ? { rule } : {}) })
  }

  // 每一個月，與市場每個月一個價格
  const months: Array<[number, number]> = []
  for (let [y, m] = o.start; y < 2026 || (y === 2026 && m <= 12); m === 12 ? (y++, (m = 1)) : m++)
    months.push([y, m])
  const price = new Map<string, { fx: number; p: number }>()
  let fx = 31
  let p = 80
  for (const [y, m] of months) {
    fx = Math.round(fx * (1 + (rnd() - 0.5) * 0.02) * 100) / 100
    p = Math.round(p * (1 + 0.008 + (rnd() - 0.5) * 0.12) * 100) / 100
    price.set(day(y, m, 1), { fx, p })
  }
  const priceAt = (d: string): { fx: number; p: number } => {
    const k = [...price.keys()].filter((x) => x <= d).at(-1)
    return (k && price.get(k)) || { fx: NaN, p: NaN }
  }
  const days = [...price.keys()].sort()
  const fiat = (symbol: string): { market: string; symbol: string } => ({ market: 'fiat', symbol })
  const market = keptOf([
    { ...fiat('USD'), quote: fiat('TWD'), values: days.map((d) => [d, price.get(d)?.fx]) },
    {
      market: 'us',
      quote: fiat('USD'),
      symbol: 'ACME',
      values: days.map((d) => [d, price.get(d)?.p]),
    },
  ])

  // 每一個月：期初、貸款、薪資、房租、還款、借出與收回、定期買進、日常支出、繳卡費與對帳點
  const checks: Record<string, number> = {}
  months.forEach(([y, m], i) => {
    const last = y === 2026 && m === 12
    const dim = last ? 6 : daysIn(y, m)
    const salary = Math.round(o.salary * (1 + 0.04 * Math.floor(i / 12)))
    if (i === 0) {
      add(y, m, 1, '期初', [{ amount: o.opening, from: 'opening', to: 'bankA', unit: 'TWD' }])
      bank += o.opening
    }
    if (o.loan && i === 0) {
      add(y, m, 2, '貸款撥款', [{ amount: o.loan.amount, from: 'loanA', to: 'bankA', unit: 'TWD' }])
      add(y, m, 3, '一次付清的大筆支出', [
        { amount: o.loan.spend, from: 'bankA', to: 'housing', unit: 'TWD' },
      ])
      bank += o.loan.amount - o.loan.spend
    }
    if ((o.gaps ?? []).includes(i)) return
    if (o.rent) {
      add(y, m, 1, '房租', [{ amount: o.rent, from: 'bankA', to: 'housing', unit: 'TWD' }], 'rent')
      bank -= o.rent
    }
    if (!last && dim >= 5) {
      add(y, m, 5, '薪資', [{ amount: salary, from: 'salary', to: 'bankA', unit: 'TWD' }])
      bank += salary
    }
    if (o.lend && (i === o.lend.month || i === o.lend.month + 1) && !last) {
      const out = i === o.lend.month
      add(y, m, 8, out ? '借給朋友' : '朋友還錢', [
        {
          amount: o.lend.amount,
          from: out ? 'bankA' : 'friend2',
          to: out ? 'friend2' : 'bankA',
          unit: 'TWD',
        },
      ])
      bank += out ? -o.lend.amount : o.lend.amount
    }
    if (o.loan && i >= 1 && i <= o.loan.months && !last) {
      const principal = Math.round(o.loan.amount / o.loan.months)
      const pay = i === o.loan.months ? o.loan.amount - principal * (o.loan.months - 1) : principal
      add(y, m, 10, '貸款還本', [
        { amount: 300, from: 'bankA', to: 'tax', unit: 'TWD' },
        { amount: pay, from: 'bankA', to: 'loanA', unit: 'TWD' },
      ])
      bank -= 300 + pay
    }
    if (o.invest && !last && dim >= 15) {
      const q = priceAt(day(y, m, 15))
      const units = Math.max(1, Math.floor(o.invest / (q.p * q.fx)))
      const cost = Math.round(units * q.p * q.fx)
      add(y, m, 15, '定期買進', [
        { amount: cost, from: 'bankA', to: 'broker', toAmount: units, toUnit: 'ACME', unit: 'TWD' },
      ])
      bank -= cost
    }

    // 日常支出：天天記的月份每一天，其餘隨機的幾天
    const daily = o.daily && i >= o.daily[0] && i <= o.daily[1]
    const picks = daily
      ? Array.from({ length: dim }, (_, k) => k + 1)
      : [
          ...new Set(
            Array.from({ length: Math.min(dim, o.days) }, () => 1 + Math.floor(rnd() * dim)),
          ),
        ]
    const rate = o.spend * (0.6 + rnd() * 0.9)
    const each = Math.max(0, salary * rate - (o.rent ?? 0)) / Math.max(1, picks.length)
    for (const d of picks) {
      const amount = Math.max(10, Math.round(each * (0.5 + rnd())))
      const from = o.card ? 'cardX' : 'bankA'
      const to = CATS[Math.floor(rnd() * CATS.length)] ?? 'food'
      add(y, m, d, '日常', [{ amount, from, to, unit: 'TWD' }])
      if (o.card) card += amount
      else bank -= amount
    }
    if (o.card && !last && card > 0) {
      add(y, m, 28, '繳卡費', [{ amount: card, from: 'bankA', to: 'cardX', unit: 'TWD' }])
      bank -= card
      card = 0
    }
    if (!last) checks[day(y, m, dim)] = bank + ((o.wrong ?? []).includes(i) ? 100 : 0)
  })

  // 鏡頭：預算、對帳點與淨值的目標
  const [y0, m0] = o.start
  if (o.budget)
    lenses.push({
      aim: Math.round(o.salary * o.spend * (o.budgetAim ?? 0.45)),
      by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: day(y0, m0, 1) } }],
      id: 'bud_food',
      in: 'TWD',
      name: '餐飲每月預算',
      show: 'budget',
      take: 'sum(amount)',
      test: BUDGET_TEST,
      where: { under: ['food'] },
    })
  if (o.checks)
    lenses.push({
      aim: checks,
      id: 'ck_bankA',
      in: 'TWD',
      name: '活存對帳點',
      show: 'checkpoint',
      take: 'balance()',
      test: [
        ['value == aim', 'good'],
        ['1', 'serious'],
      ],
      where: { under: ['bankA'] },
    })
  for (const aim of o.goals ?? [])
    lenses.push({
      aim,
      from: '@netWorth',
      id: `goal_${aim}`,
      in: 'TWD',
      name: `淨值 ${aim}`,
      show: 'goal',
      take: 'worth()',
      test: [['value >= aim', 'good']],
    })
  // 規則：每個月 1 日的房租
  const rules: Rule[] = o.rent
    ? [
        {
          id: 'rent',
          name: '房租',
          phases: [
            {
              lines: [{ amount: o.rent, from: 'bankA', to: 'housing', unit: 'TWD' }],
              rrule: 'FREQ=MONTHLY;BYMONTHDAY=1',
              since: day(y0, m0, 1),
            },
          ],
        },
      ]
    : []
  entries.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  return { ledger: { ...lensLedger(lenses), entries, rules }, market }
}
