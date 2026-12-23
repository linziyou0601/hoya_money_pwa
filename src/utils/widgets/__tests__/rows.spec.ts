/** rows.ts 的測試：交易的卡、科目的卡、分類帳、規則與每一期、鏡頭的結果與變嚴重的畫成的列、同步、備份、單位與資料源 */

import { describe, expect, it } from 'vitest'

import type { Entry, Ledger, Line, Rule } from '@/types/ledger'
import type { LedgerNode } from '@/types/ledger'
import type { Lens, Level } from '@/types/lens'

import { say } from '@/__fixtures__/say'
import { lensLedger, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { face, NOW, seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { dayNumber, dayText } from '@/utils/ledger/date'
import { keptOf } from '@/utils/ledger/market'
import { linesFacts } from '@/utils/ledger/posting'
import { periodsOf, plannedOf } from '@/utils/write/rule'

import {
  backupCard,
  diffRow,
  dueRows,
  entryCard,
  goalRow,
  ledgerRow,
  lensRow,
  nodeCard,
  periodRow,
  ruleCard,
  ruleFace,
  signalRow,
  sourceRow,
  sumsOf,
  syncRow,
  taskRow,
  templateAmount,
  toProgress,
  unitRow,
  worseRows,
} from '../rows'
import { envOf } from '../shared'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 今天，由 1970-01-01 起第幾天 */
const T = dayNumber(TODAY)

/** 預算的判定：超過是危急，八成以上是注意，其餘良好 */
const TEST: Array<[string, Level]> = [
  ['value > aim', 'critical'],
  ['value >= aim * 0.8', 'warning'],
  ['1', 'good'],
]

/** 多了定價的點數與沒有價格的哩程的帳本 */
const MORE: Ledger = {
  ...LEDGER,
  units: [
    ...LEDGER.units,
    {
      code: 'PT',
      decimals: 0,
      name: '點數',
      pricing: [{ quote: 'TWD', since: '2026-12-01', value: 0.5 }],
    },
    { code: 'MILE', decimals: 0, name: '哩程' },
  ],
}

/** 多了點數與哩程的帳本的環境 */
const MORE_ENV = widgetEnv(MORE)

/**
 * 帳本裡的一筆交易。
 * @param id 識別
 * @returns 交易
 */
function entry(id: string): Entry {
  const found = LEDGER.entries.find((e) => e.id === id)
  if (!found) throw new Error(id)
  return found
}

/**
 * 帳本裡的一條規則。
 * @param id 識別
 * @returns 規則
 */
function rule(id: string): Rule {
  const found = LEDGER.rules.find((r) => r.id === id)
  if (!found) throw new Error(id)
  return found
}

/**
 * 帳本裡的一個科目。
 * @param id 識別
 * @returns 科目
 */
function node(id: string): LedgerNode {
  const found = ENV.book.nodes.get(id)
  if (!found) throw new Error(id)
  return found
}

/**
 * 帳本裡的一個單位。
 * @param code 代號
 * @returns 單位
 */
function unit(code: string): Ledger['units'][number] {
  const found = MORE.units.find((u) => u.code === code)
  if (!found) throw new Error(code)
  return found
}

/**
 * 餐飲每月的預算。
 * @param aim 目標值
 * @returns 鏡頭
 */
function budget(aim: number | undefined): Lens {
  return {
    aim,
    by: ['month'],
    id: `bud${aim}`,
    in: 'TWD',
    name: '餐飲每月預算',
    show: 'budget',
    take: 'sum(amount)',
    test: TEST,
    where: { under: ['food'] },
  }
}

/**
 * 信用卡底下的燈號。
 * @param take 算式
 * @param level 永遠成立的等級，沒有時沒有判定
 * @returns 鏡頭
 */
function signal(take: string, level?: Level): Lens {
  return {
    id: `s${level ?? 'none'}`,
    in: 'TWD',
    name: '燈號',
    show: 'signal',
    take,
    test: level ? [['1', level]] : [],
    where: { under: ['cardG'] },
  }
}

describe('rows.ts', () => {
  describe('entryCard', () => {
    it('支出 → 名稱是來去的理由，數字是負的、流出的顏色，下面寫帳戶', () => {
      expect(face(entryCard(ENV, entry('e5')))).toEqual([
        '餐飲',
        '咖啡 拿鐵',
        { decimals: 0, kind: 'outflow', value: -150 },
        '虛構卡',
      ])
    })

    it('收入 → 數字帶正號、流入的顏色', () => {
      expect(face(entryCard(ENV, entry('e3')))).toEqual([
        '薪資',
        '十月薪資',
        { decimals: 0, kind: 'inflow', signed: true, value: 60000 },
        '虛構銀行活存',
      ])
    })

    it('轉帳 → 名稱是種類，數字下面寫從哪裡到哪裡，轉移的顏色', () => {
      expect(face(entryCard(ENV, entry('e6')))).toEqual([
        '轉帳',
        '信貸撥款',
        { decimals: 0, kind: 'transfer', value: 100000 },
        '虛構信貸 → 虛構銀行活存',
      ])
    })

    it('兌換 → 名稱後面是換成的數字與單位', () => {
      expect(face(entryCard(ENV, entry('e4')))).toEqual([
        '兌換 1,000.00 USD',
        '換美元',
        { decimals: 0, kind: 'transfer', value: 32000 },
        '虛構銀行活存 → 虛構銀行外幣',
      ])
    })

    it('單位和歸帳的單位不同 → 數字寫出單位，小數位數照那個單位', () => {
      expect(face(entryCard(ENV, entry('e11')))).toEqual([
        '兌換 10 ACME',
        '買 ACME',
        { decimals: 2, kind: 'transfer', unit: 'USD', value: 1000 },
        '虛構銀行外幣 → 虛構複委託',
      ])
    })

    it('種類不同的幾組明細 → 名稱寫等幾筆，數字是帳戶那一端動了多少、沒有顏色', () => {
      expect(face(entryCard(ENV, entry('e18')))).toEqual([
        '稅與手續費 等 2 筆',
        '信貸第一期',
        { decimals: 0, value: -4298 },
        '虛構銀行活存',
      ])
    })

    it('按了 → 發出打開那一筆的收據的事件；選取的那一筆 → 標選取', () => {
      expect([
        entryCard(ENV, entry('e5')).on,
        entryCard(ENV, entry('e5'), { selected: 'e5' }).selected,
        entryCard(ENV, entry('e5'), { selected: 'e3' }).selected ?? null,
      ]).toEqual([{ press: { id: 'e5', type: 'entry' } }, true, null])
    })

    it('說明寫日期 → 最前面是發生的那一天', () => {
      expect(entryCard(ENV, entry('e5'), { withDay: true }).note).toBe('10/08・咖啡 拿鐵')
    })

    it('標籤順序不同的明細 → 同一組，合計照十進位相加；標籤不同 → 分成兩組', () => {
      const e: Entry = {
        at: '2026-12-03T02:00:00.000Z',
        id: 'eTag',
        lines: [
          { amount: 0.1, from: 'bankA', tags: ['a', 'b'], to: 'food', unit: 'USD' },
          { amount: 0.2, from: 'bankA', tags: ['b', 'a'], to: 'food', unit: 'USD' },
        ],
        note: '咖啡',
      }
      const [one, two] = e.lines
      if (!one || !two) throw new Error('lines')
      expect([
        entryCard(ENV, e).name,
        entryCard(ENV, { ...e, lines: [one, { ...two, tags: ['c'] }] }).name,
        entryCard(ENV, e).amount.value,
      ]).toEqual(['餐飲', '餐飲 等 2 筆', -0.3])
    })

    it('分攤的交易在發生的那一天 → 整筆的合計，數字下面寫帳戶與分幾個月', () => {
      expect(face(entryCard(ENV, entry('e2'), { day: '2026-10-01' }))).toEqual([
        '居住',
        '網路年繳',
        { decimals: 0, kind: 'outflow', value: -12000 },
        '虛構銀行活存・分 12 個月',
      ])
    })

    it('分攤的交易在歸帳的那一天 → 只算那一天的明細，數字下面寫帳戶與發生的那一天', () => {
      expect(face(entryCard(ENV, entry('e2'), { day: '2026-11-01' }))).toEqual([
        '居住',
        '網路年繳',
        { decimals: 0, kind: 'outflow', value: -1000 },
        '虛構銀行活存・發生 10/01',
      ])
    })

    it('在歸帳的那一天 → 卡有自己的鍵；隔年的那一天 → 發生的日寫出年份', () => {
      expect([
        entryCard(ENV, entry('e2'), { day: '2026-11-01' }).key,
        entryCard(ENV, entry('e2'), { day: '2027-01-01' }).minor,
      ]).toEqual(['e2@2026-11-01', '虛構銀行活存・發生 2026/10/01'])
    })

    it('歸帳在別天的一筆 → 數字下面寫歸帳的日，標籤寫在備註後面', () => {
      const one: Entry = {
        at: '2026-12-07T04:30:00.000Z',
        id: 'x1',
        lines: [
          {
            amount: 1280,
            from: 'cardX',
            on: '2026-12-25',
            tags: ['出差', '報帳', '家庭'],
            to: 'traffic',
            unit: 'TWD',
          },
        ],
        note: '高鐵票',
      }
      const card = entryCard(ENV, one)
      expect([card.note, card.minor]).toEqual(['高鐵票 #出差 #報帳 #家庭', '虛構卡・歸帳 12/25'])
    })

    it('帳戶不只一個 → 第一個後面寫加幾個', () => {
      const two: Entry = {
        at: '2026-12-07T04:30:00.000Z',
        id: 'x2',
        lines: [
          { amount: 320, from: 'cardX', to: 'food', unit: 'TWD' },
          { amount: 80, from: 'cashTWD', to: 'food', unit: 'TWD' },
        ],
        note: '高鐵票',
      }
      expect(face(entryCard(ENV, two))).toEqual([
        '餐飲 等 2 筆',
        '高鐵票',
        { decimals: 0, kind: 'outflow', value: -400 },
        '虛構卡 +1',
      ])
    })
  })

  describe('sumsOf', () => {
    it('有下層的帳戶 → 收起來寫餘額、不乘計入比例；淨值照計入比例', () => {
      const held = sumsOf(ENV, 'held')
      expect([nodeCard(ENV, node('relG'), held).amount.value, held.worthOf('relG')]).toEqual([
        5000, 0,
      ])
    })

    it('來去的理由 → 沒有給期間是這個月的合計，給了期間是那一段的，null 是全部', () => {
      const of = (span: { since: string; until: string } | null): number =>
        sumsOf(ENV, 'reason', span).worthOf('food')
      const month = sumsOf(ENV, 'reason').worthOf('food')
      expect([
        month !== 0,
        of({ since: '2026-12-01', until: '2026-12-31' }) === month,
        of({ since: '2031-01-01', until: '2031-01-31' }),
        Math.abs(of(null)) >= Math.abs(month),
      ]).toEqual([true, true, 0, true])
    })
  })

  describe('nodeCard', () => {
    // 帳戶那一邊的數字
    const held = sumsOf(ENV, 'held')

    it('帳戶 → 數字是現在的餘額、照正負上色；按了打開那個科目', () => {
      const card = nodeCard(ENV, node('bankA'), held)
      expect([card.amount, card.on]).toEqual([
        { balance: true, decimals: 0, value: held.own.get('bankA')?.[0]?.q },
        { press: { id: 'bankA', type: 'node' } },
      ])
    })

    it('來去的理由的單位和歸帳的單位不同 → 數字是那個單位的數量，下面的大約值和它同號', () => {
      const ledger: Ledger = {
        ...lensLedger(),
        entries: [
          ...lensLedger().entries,
          {
            at: '2026-12-05T04:00:00.000Z',
            id: 'dividend@2026-12-05',
            lines: [{ amount: 4, from: 'dividend', to: 'bankUSD', unit: 'USD' }],
            note: '股利',
          },
        ],
        nodes: [...lensLedger().nodes, { id: 'dividend', name: '股利', up: node('salary').up }],
      }
      const env = widgetEnv(ledger)
      const card = nodeCard(
        env,
        { id: 'dividend', name: '股利', up: node('salary').up },
        sumsOf(env, 'reason'),
        {
          side: 'reason',
        },
      )
      expect([
        card.amount.unit,
        card.amount.value,
        JSON.stringify(card.minor).includes('-'),
      ]).toEqual(['USD', 4, false])
    })

    it('單位和歸帳的單位不同 → 數字寫出單位，下面寫大約值多少', () => {
      const usd = held.own.get('bankUSD')?.[0]
      const card = nodeCard(ENV, node('bankUSD'), held)
      expect(seen([card.amount, card.minor])).toEqual([
        { balance: true, decimals: 2, unit: 'USD', value: usd?.q },
        `約 ${Math.round(usd?.w ?? 0).toLocaleString('zh-TW')} TWD`,
      ])
    })

    it('單位和歸帳的單位不同、沒有價格 → 下面寫無法換算', () => {
      const bare = envOf(
        LEDGER,
        { market: keptOf([]), now: NOW, today: TODAY, tz: TZ },
        {},
        say,
        'zh-TW',
      )
      expect(nodeCard(bare, node('bankUSD'), sumsOf(bare, 'held')).minor).toBe('無法換算')
    })

    it('有備註的科目 → 第二行寫備註；沒有備註的 → 沒有第二行', () => {
      expect([
        nodeCard(ENV, { ...node('bankA'), note: '帳號 000-1234-5678901' }, held).note,
        nodeCard(ENV, node('bankA'), held).note ?? null,
      ]).toEqual(['帳號 000-1234-5678901', null])
    })

    it('有下層的科目 → 數字是連同底下的合計，數字下面不寫字', () => {
      const card = nodeCard(ENV, node('bankG'), held)
      expect([card.amount.value, card.minor ?? null]).toEqual([
        Math.round(held.worthOf('bankG')),
        null,
      ])
    })

    it('來去的理由 → 這個月流到它的是支出，負的、流出的顏色', () => {
      const reasons = sumsOf(ENV, 'reason')
      expect(nodeCard(ENV, node('food'), reasons, { side: 'reason' }).amount).toEqual({
        decimals: 0,
        kind: 'outflow',
        value: -(reasons.own.get('food')?.[0]?.q ?? 0),
      })
    })

    it('樹裡的科目 → 帶著第幾層，不畫樹的線', () => {
      const card = nodeCard(ENV, node('cashTWD'), held, { depth: 2 })
      expect([card.depth, 'tree' in card]).toEqual([2, false])
    })
  })

  describe('ledgerRow', () => {
    // 活存的每一端，由舊到新
    const ends = linesFacts(ENV.book)
      .filter((f) => f.node === 'bankA')
      .sort((a, b) => a.dayNumber - b.dayNumber || a.time - b.time)

    // 居住歸帳在每一個月的每一端
    const housing = linesFacts(ENV.book)
      .filter((f) => f.node === 'housing' && f.entry === 'e2')
      .sort((a, b) => a.dayNumber - b.dayNumber)

    it('帳戶的一筆 → 名稱是對方的科目，數字帶正負號，顏色照那一筆的種類，下面寫之後的餘額', () => {
      const [first] = ends
      if (!first) throw new Error('ends')
      expect(face(ledgerRow(ENV, first, 100000))).toEqual([
        '期初',
        '期初',
        { decimals: 0, kind: 'transfer', signed: true, value: 100000 },
        '餘額 100,000',
      ])
    })

    it('對方是帳戶 → 名稱是那個帳戶，兌換是轉移的顏色；寫日期 → 說明的最前面是那一端的日', () => {
      const pay = ends.find((f) => f.entry === 'e4')
      if (!pay) throw new Error('e4')
      expect(face(ledgerRow(ENV, pay, 68000, { withDay: true }))).toEqual([
        '虛構銀行外幣',
        '10/06・換美元',
        { decimals: 0, kind: 'transfer', signed: true, value: -32000 },
        '餘額 68,000',
      ])
    })

    it('按了 → 發出打開那一筆的收據的事件', () => {
      const pay = ends.find((f) => f.entry === 'e4')
      if (!pay) throw new Error('e4')
      expect(ledgerRow(ENV, pay, 68000).on).toEqual({ press: { id: 'e4', type: 'entry' } })
    })

    it('來去的理由的一筆 → 支出是負的，下面寫累計；今天之後的淡掉', () => {
      const first = housing[0]
      const last = housing.at(-1)
      if (!first || !last) throw new Error('housing')
      expect([
        face(ledgerRow(ENV, first, 1000, { withDay: true })),
        ledgerRow(ENV, first, 1000).away ?? null,
        ledgerRow(ENV, last, 12000, { withDay: true }).note,
        ledgerRow(ENV, last, 12000).away,
      ]).toEqual([
        [
          '虛構銀行活存',
          '10/01・網路年繳',
          { decimals: 0, kind: 'outflow', value: -1000 },
          '累計 -1,000',
        ],
        null,
        '2027/09/01・網路年繳',
        true,
      ])
    })
  })

  describe('ruleFace', () => {
    it('有徽章的規則 → 自己的徽章；沒有的 → 第一筆明細的來去的理由的樣子', () => {
      expect([
        ruleFace(ENV.book, { ...rule('sub'), badge: { hue: 'red', main: 'ph:play' } }).hue,
        ruleFace(ENV.book, rule('sub')).badge.name,
      ]).toEqual(['red', '娛樂'])
    })
  })

  describe('templateAmount', () => {
    it('寫數字的範本 → 照種類上色，流出是負的；寫算式的 → 寫算式', () => {
      expect([
        templateAmount(ENV, { amount: 390, from: 'cardX', to: 'fun', unit: 'TWD' }),
        templateAmount(ENV, { amount: 'price * qty', from: 'cardX', to: 'food', unit: 'TWD' }),
      ]).toEqual([{ amount: { decimals: 0, kind: 'outflow', value: -390 } }, { value: '算式' }])
    })
  })

  describe('ruleCard', () => {
    it('每個月的支出 → 說明是週期與下一期的日，數字是範本的、流出的顏色', () => {
      expect(face(ruleCard(ENV, rule('sub')))).toEqual([
        '串流訂閱',
        '每月 20 日・下一期 12/20',
        { decimals: 0, kind: 'outflow', value: -390 },
        null,
      ])
    })

    it('有到期還沒入帳的 → 多一個注意的顏色的標籤，提示列出每一期；下一期在明年 → 寫出年份', () => {
      const card = ruleCard(ENV, rule('salary'))
      expect([face(card), card.chips]).toEqual([
        [
          '薪資',
          '每月 5 日・下一期 2027/01/05',
          { decimals: 0, kind: 'inflow', signed: true, value: 60000 },
          ['到期 1 期'],
        ],
        [{ hue: 'yellow', name: '到期 1 期', tip: ['到期還沒入帳的', '2026/12/05'] }],
      ])
    })

    it('用算式的範本 → 寫最近一期算出來的數字；有結束的日子 → 寫到哪一天結束', () => {
      expect(face(ruleCard(ENV, rule('loan')))).toEqual([
        '信貸',
        '每月 10 日・下一期 12/10・到 2028/10/10 結束',
        { decimals: 0, kind: 'outflow', value: -237 },
        null,
      ])
    })

    it('沒有週期的交易範本 → 說明寫第一筆明細的兩端；按了 → 打開那一條規則', () => {
      const card = ruleCard(ENV, rule('coffee'))
      expect([card.note, card.on]).toEqual([
        '虛構卡 → 餐飲',
        { press: { id: 'coffee', type: 'rule' } },
      ])
    })
  })

  describe('periodRow', () => {
    // 薪資往後幾個月的每一期
    const periods = periodsOf(ENV.book, rule('salary'), T, T + 92)

    it('範本是算式的到期與預計的那一期 → 寫核心算出來的利息', () => {
      const next = periodsOf(ENV.book, rule('loan'), T, T + 62).find(
        (p) => p.state === 'planned' || p.state === 'due',
      )
      if (!next) throw new Error('loan')
      const want = plannedOf(ENV.book, T, next.dayNumber).entries.find(
        (e) => e.id === `loan@${dayText(next.dayNumber)}`,
      )?.lines[0]?.amount
      expect(periodRow(ENV, rule('loan'), next).amount?.value).toBe(-(want ?? NaN))
    })

    it('已實現的一期 → 名稱是那一期的日，說明是對到的那一筆的備註，按了打開那一筆的收據', () => {
      const done = periods.find((p) => p.state === 'done')
      if (!done) throw new Error('done')
      const row = periodRow(ENV, rule('salary'), done)
      expect([face(row), row.on, row.away ?? null]).toEqual([
        [
          '10/05',
          '十月薪資',
          { decimals: 0, kind: 'inflow', signed: true, value: 60000 },
          ['已實現'],
        ],
        { press: { id: 'e3', type: 'entry' } },
        null,
      ])
    })

    it('已實現的那一筆記的數字和範本不同 → 寫那一筆記的', () => {
      const done = periods.find((p) => p.state === 'done')
      if (!done) throw new Error('done')
      const ledger = {
        ...LEDGER,
        entries: LEDGER.entries.map((e) =>
          e.id === done.entries[0]
            ? { ...e, lines: e.lines.map((l, i) => (i ? l : { ...l, amount: 61234 })) }
            : e,
        ),
      }
      expect(periodRow(widgetEnv(ledger), rule('salary'), done).amount?.value).toBe(61234)
    })

    it('到期的一期 → 按了入帳那一期', () => {
      const due = periods.find((p) => p.state === 'due')
      if (!due) throw new Error('due')
      const row = periodRow(ENV, rule('salary'), due)
      expect([row.name, row.chips, row.on]).toEqual([
        '12/05',
        [{ hue: 'yellow', name: '到期' }],
        { press: { day: '2026-12-05', rule: 'salary', type: 'realize' } },
      ])
    })

    it('預計的一期 → 淡掉，按了入帳那一期', () => {
      const planned = periods.find((p) => p.state === 'planned')
      if (!planned) throw new Error('planned')
      const row = periodRow(ENV, rule('salary'), planned)
      expect([row.name, row.chips, row.away, row.on]).toEqual([
        '2027/01/05',
        [{ name: '預計' }],
        true,
        { press: { day: '2027-01-05', rule: 'salary', type: 'realize' } },
      ])
    })

    it('跳過的一期 → 按了入帳那一期', () => {
      const sub = rule('sub')
      const phase = sub.phases[0]
      if (!phase) throw new Error('phase')
      const row = periodRow(ENV, sub, {
        dayNumber: dayNumber('2026-09-20'),
        entries: [],
        phase,
        phaseIndex: 0,
        previous: dayNumber('2026-08-20'),
        state: 'skipped',
      })
      expect([row.chips, row.on]).toEqual([
        [{ hue: 'ink', name: '跳過' }],
        { press: { day: '2026-09-20', rule: 'sub', type: 'realize' } },
      ])
    })
  })

  describe('dueRows', () => {
    it('到今天還沒入帳的每一期 → 名稱是規則的名稱，說明寫哪一天的那一期，按了入帳', () => {
      expect(dueRows(ENV).map((r) => [r.name, r.note, r.on.press])).toEqual([
        ['薪資', '12/05 那一期', { day: '2026-12-05', rule: 'salary', type: 'realize' }],
      ])
    })
  })

  describe('toProgress', () => {
    it('進展裡的一列 → 按了打開進展的詳細', () => {
      expect(toProgress('signal', signalRow(ENV, signal('balance()', 'serious'))).on).toEqual({
        press: { id: 'sserious', type: 'progressItem', what: 'signal' },
      })
    })
  })

  describe('signalRow', () => {
    it('燈號 → 色點是判定的等級，說明是等級的名稱，金額照單位的小數位數', () => {
      const lens = signal('balance()', 'serious')
      const row = signalRow(ENV, lens)
      expect(seen([row.level, row.note, row.value, row.on])).toEqual([
        'serious',
        '嚴重',
        ENV.evaluator.resultOf(lens).value.toLocaleString('zh-TW'),
        { press: { id: 'sserious', type: 'lens' } },
      ])
    })

    it('沒有等級 → 中性的色點；數 → 最多兩位小數', () => {
      const row = signalRow(ENV, { ...signal('1 / 3'), where: undefined })
      expect([row.level, row.note, row.value]).toEqual(['neutral', '沒有等級', '0.33'])
    })

    it('照參數求值的燈號 → 等級與值照交進來的結果，按了不打開', () => {
      const lens = ENV.evaluator.lensById('@sig_hot')
      const row = signalRow(ENV, lens, ENV.evaluator.resultOf(lens, { unit: 'ACME' }))
      expect([row.name, row.level, row.note, row.value, row.on]).toEqual([
        'RSI 14 高於 70',
        'warning',
        '注意',
        '72.32',
        undefined,
      ])
    })
  })

  describe('taskRow', () => {
    // 記帳的任務
    const lens: Lens = { id: 't', in: 'TWD', name: '記帳', take: 'count()' }

    it('還差一點 → 說明寫還差多少，長條沒有等級，標籤是熟練', () => {
      const row = taskRow(ENV, lens, {
        done: false,
        id: 't',
        left: 3,
        open: true,
        progress: 0.4,
        skill: 3,
        streak: 0,
        times: 7,
      })
      expect([face(row), row.meter, row.away ?? null]).toEqual([
        ['記帳', '還差 3', null, ['熟練 3']],
        { value: 0.4 },
        null,
      ])
    })

    it('這一期成立了、連續了幾期 → 長條畫滿、良好的顏色，多一個連續幾期的標籤', () => {
      const row = taskRow(ENV, lens, {
        done: true,
        id: 't',
        open: true,
        skill: 5,
        streak: 5,
        times: 23,
      })
      expect([row.note, row.chips?.map((c) => c.name), row.meter]).toEqual([
        '這一期成立了',
        ['熟練 5', '連續 5 期'],
        { level: 'good', value: 1 },
      ])
    })

    it('還沒開啟 → 淡掉，沒有標籤，長條是空的', () => {
      const row = taskRow(ENV, lens, { id: 't', open: false, skill: 0 })
      expect([row.note, row.chips ?? null, row.meter, row.away]).toEqual([
        '還沒開啟',
        null,
        { value: 0 },
        true,
      ])
    })
  })

  describe('goalRow', () => {
    // 淨值的目標
    const goal: Lens = { aim: 1000000, id: 'g', in: 'TWD', name: '淨值 100 萬', take: 'worth()' }

    it('還沒達成、是下一面旗 → 說明寫旗與還差多少，下面是目標值', () => {
      const row = goalRow(
        ENV,
        goal,
        { done: false, left: 796067, progress: 0.203933, value: 203933 },
        'next',
      )
      expect([face(row), row.meter]).toEqual([
        ['淨值 100 萬', '下一面旗・還差 796,067', { decimals: 0, value: 203933 }, '/ 1,000,000'],
        { value: 0.203933 },
      ])
    })

    it('達成了 → 說明寫達成，長條畫滿、良好的顏色', () => {
      const row = goalRow(ENV, { ...goal, aim: 200000 }, { done: true, value: 203933 }, 'reached')
      expect([row.note, row.meter]).toEqual(['已達成', { level: 'good', value: 1 }])
    })

    it('淨值以外的目標、沒有旗 → 說明只寫還差多少', () => {
      const row = goalRow(ENV, goal, { done: false, left: 796067, progress: 0.2, value: 203933 })
      expect(row.note).toBe('還差 \u2068796,067\u2069')
    })
  })

  describe('worseRows', () => {
    // 這個月的餐飲用了 500，預算 700
    const budget: Lens = {
      aim: 700,
      by: ['month'],
      id: 'budget',
      in: 'TWD',
      name: '餐飲的預算',
      take: 'sum(amount)',
      test: TEST,
      where: { under: ['food'] },
    }

    // 今天的一筆，沒有給的欄位是用活存付餐飲 120
    const paid = (id: string, line: Partial<Line> = {}, day = TODAY): Entry => ({
      at: `${day}T04:00:00.000Z`,
      id,
      lines: [{ amount: 120, from: 'bankA', to: 'food', unit: 'TWD', ...line }],
      note: '',
    })

    // 之後與之前的交易各配上同一個鏡頭，變嚴重的每一列：名稱、說明與值
    const worse = (more: Partial<Lens>, next: Entry[], first: Entry[] = []): unknown => {
      const lenses = [{ ...budget, ...more }]
      const [before, after] = [first, next].map((list) => {
        const ids = new Set(list.map((e) => e.id))
        const entries = [...MORE.entries.filter((e) => !ids.has(e.id)), ...list]
        return widgetEnv({ ...MORE, entries, lenses })
      })
      const rows = before && after ? worseRows(before, after) : []
      return seen(rows.map((row) => [row.name, row.note, row.value ?? null]))
    }

    // 最近三天，存之前沒有餐飲
    const recent = { by: ['node'], range: { last: { n: 3, unit: 'day' } } } satisfies Partial<Lens>

    it('良好變成注意 → 寫等級、百分之幾與值，畫長條，按了打開鏡頭；一樣嚴重、沒有判定 → 不列', () => {
      const lenses = [budget]
      const [row] = worseRows(
        widgetEnv({ ...LEDGER, lenses }),
        widgetEnv({ ...LEDGER, entries: [...LEDGER.entries, paid('x')], lenses }),
      )
      expect(seen([row?.name, row?.note, row?.value, row?.meter, row?.on])).toEqual([
        '餐飲的預算',
        '注意・89%',
        '620',
        { level: 'warning', value: 620 / 700 },
        { press: { id: 'budget', type: 'lens' } },
      ])
      expect([worse({ aim: 400 }, [paid('x')]), worse({ test: undefined }, [paid('x')])]).toEqual([
        [],
        [],
      ])
    })

    it('照科目分組、每一列各有目標值 → 只列變嚴重的那一列', () => {
      const more: Partial<Lens> = {
        aim: { food: 600, housing: 100000 },
        by: ['month', 'node'],
        where: { under: ['expense'] },
      }
      expect(worse(more, [paid('x')])).toEqual([['餐飲的預算・餐飲', '危急・103%', '620']])
    })

    it('之前沒有那一列 → 和一筆交易都沒有時比：超過預算的列出來，還沒到最少的、照天數算進度的、剩下多少的照判定', () => {
      const least: Partial<Lens> = {
        aim: 5000,
        test: [
          ['value >= aim', 'good'],
          ['1', 'serious'],
        ],
      }
      const pace: Partial<Lens> = {
        aim: 5000,
        test: [
          ['value < aim * elapsed / days', 'warning'],
          ['1', 'good'],
        ],
      }
      const left: Partial<Lens> = {
        aim: 130,
        take: { left: 'aim - sum(amount)' },
        test: [
          ['left < aim * 0.2', 'warning'],
          ['1', 'good'],
        ],
      }
      const counted: Partial<Lens> = { aim: 100, test: [['sum(amount) > aim', 'critical']] }
      expect(
        [{ aim: 100 }, least, pace, left, counted].map((more) =>
          worse({ ...recent, ...more }, [paid('x')]),
        ),
      ).toEqual([
        [['餐飲的預算・餐飲', '危急・120%', '120']],
        [],
        [],
        [['餐飲的預算・餐飲', '注意・8%', '10']],
        [['餐飲的預算・餐飲', '危急・120%', '120']],
      ])
    })

    it('一筆事實一段 → 只列新的或改成更多的那一筆，寫那一天，補記前幾天的也列；同一筆交易只改別的不列', () => {
      const each: Partial<Lens> = { aim: 5000, by: ['entry'], test: [['value > aim', 'critical']] }
      const small = paid('a', { amount: 200 })
      const large = paid('b', { amount: 9000 })
      expect([
        worse(each, [small, large], [small]),
        worse(each, [paid('a', { amount: 6000 }), large], [small, large]),
        worse(each, [paid('c', { amount: 8000 }, '2026-12-01')]),
        worse(each, [{ ...large, note: '晚餐' }], [large]),
      ]).toEqual([
        [['餐飲的預算', '12/07・危急・180%', '9,000']],
        [['餐飲的預算', '12/07・危急・120%', '6,000']],
        [['餐飲的預算', '12/01・危急・160%', '8,000']],
        [],
      ])
    })

    it('一筆交易的明細歸帳在不同的日期 → 各是一段，只改備註、補一段更早的不列，改成更多的那一段才列', () => {
      const each: Partial<Lens> = { aim: 5000, by: ['entry'], test: [['value > aim', 'critical']] }
      const split = (last: number, note = ''): Entry => {
        const [line] = paid('s', { amount: 9000, on: '2026-11-30' }).lines
        const lines = line ? [line, { ...line, amount: last, on: '2026-12-01' }] : []
        return { ...paid('s'), lines, note }
      }
      const early = paid('s', { amount: 100, on: '2026-11-01' })
      expect([
        worse(each, [split(100, '年費')], [split(100)]),
        worse(each, [split(7000)], [split(100)]),
        worse(
          each,
          [{ ...split(100), lines: [...early.lines, ...split(100).lines] }],
          [split(100)],
        ),
      ]).toEqual([[], [['餐飲的預算', '12/01・危急・140%', '7,000']], []])
    })

    it('平均之前沒有交易可以算 → 和一筆交易都沒有時一樣比', () => {
      const average: Partial<Lens> = {
        aim: 100,
        take: 'sum(amount) / count()',
        where: { under: ['traffic'] },
      }
      expect(worse(average, [paid('x', { amount: 5000, to: 'traffic' })])).toEqual([
        ['餐飲的預算', '危急・5000%', '5,000'],
      ])
    })

    it('離目標更近、之前是 neutral、現在或之前換不了匯率、判定算不出來 → 不列', () => {
      const goal = (rest: Array<[string, Level]>): Partial<Lens> => ({
        test: [['value >= aim', 'good'], ['value >= aim * 0.8', 'warning'], ...rest],
      })
      const strict: Partial<Lens> = {
        aim: 100,
        test: [
          ['value >= aim', 'good'],
          ['1', 'serious'],
        ],
      }
      expect([
        worse(goal([]), [paid('x')]),
        worse(goal([['1', 'neutral']]), [paid('x')]),
        worse(strict, [paid('x', { unit: 'MILE' })]),
        worse(strict, [paid('x')], [paid('x', { unit: 'MILE' })]),
        worse({ by: ['entry'], test: [['day > 5', 'critical']] }, [paid('x')]),
      ]).toEqual([[], [], [], [], []])
    })

    it('幾個一起變嚴重 → 嚴重的在前，開啟的燈號也列，算幾欄互相比的不寫值', () => {
      const entries = LEDGER.entries.filter((e) =>
        e.lines.every((l) => l.unit === 'TWD' && !l.toUnit),
      )
      const soft: Lens = {
        ...budget,
        id: 'soft',
        name: '餐飲先提醒',
        test: [['value > aim', 'warning']],
      }
      const lenses = [soft, budget]
      const rows = worseRows(
        widgetEnv({ ...LEDGER, entries, lenses }),
        widgetEnv({ ...LEDGER, entries: [...entries, paid('x', { amount: 110000 })], lenses }),
      )
      expect(rows.map((row) => [row.name, 'value' in row])).toEqual([
        ['餐飲的預算', true],
        ['餐飲先提醒', true],
        ['槓桿倍數高於 2', false],
      ])
    })
  })

  describe('syncRow', () => {
    it('走了每一條 → 等級、狀態、等級的名稱與說明；本裝置有修改 → 注意', () => {
      expect(
        (
          [
            ['upload', false],
            ['same', true],
            ['needsChoice', true],
            ['interrupted', true],
            ['tooManyRetries', false],
            [undefined, false],
          ] as const
        ).map(([route, dirty]) => {
          const row = syncRow(ENV, route, dirty)
          return [row.level, row.name, row.value, row.note]
        }),
      ).toEqual([
        ['good', '已經同步', '良好', '本裝置的修改已上傳到雲端'],
        ['warning', '有尚未同步的修改', '注意', '本裝置有修改尚未上傳'],
        ['warning', '需要選擇', '注意', '兩邊都有修改，請選擇要採用哪一邊'],
        ['serious', '沒有連上', '嚴重', '寫入過程中斷，本裝置的修改仍然保留'],
        ['serious', '沒有同步', '嚴重', '其他裝置持續在修改，請稍後再試'],
        ['neutral', '還沒同步', '-', '還沒有同步過'],
      ])
    })

    it('按了 → 發出同步的事件', () => {
      expect(syncRow(ENV, 'same', false).on).toEqual({ press: { type: 'sync' } })
    })

    it('儲存的地方的登入過期了 → 寫需要重新登入，本裝置有修改時是注意，沒有時不分等級', () => {
      expect(
        [false, true].map((dirty) => {
          const row = syncRow(ENV, 'same', dirty, { expired: true })
          return [row.level, row.name, row.note]
        }),
      ).toEqual([
        ['neutral', '需要重新登入', '登入過期了，重新登入之後才能同步'],
        ['warning', '需要重新登入', '登入過期了，重新登入之後才能同步'],
      ])
    })

    it('同步交回讀不出遠端的檔案的問題 → 嚴重，說明寫那一句', () => {
      const row = syncRow(
        ENV,
        { problem: { key: 'file.newer', params: { format: 9, mine: 1 } } },
        false,
      )
      expect([row.level, row.name, row.note]).toEqual([
        'serious',
        '讀不出雲端的檔案',
        '這個檔案的格式 9 比本應用程式的 1 新，請先更新應用程式',
      ])
    })
  })

  describe('diffRow', () => {
    it('兩邊不同的交易 → 徽章是種類，說明是種類與發生的那一天，標籤寫差在哪一邊，沒有事件', () => {
      const row = diffRow(ENV, 'entry', entry('e5'), { ...entry('e5'), note: '咖啡 美式' })
      expect([row.badge, row.hue, face(row), row.on ?? null]).toEqual([
        { name: '交易' },
        'yellow',
        ['咖啡 拿鐵', '交易・2026/10/08', null, ['兩邊不同']],
        null,
      ])
    })

    it('只有一邊有的 → 名稱是那一邊的名稱，標籤與色系照哪一邊', () => {
      expect(
        [
          diffRow(ENV, 'node', node('food'), undefined),
          diffRow(ENV, 'rule', undefined, rule('sub')),
        ].map((r) => [r.name, r.note, r.chips?.[0]]),
      ).toEqual([
        ['餐飲', '科目', { hue: 'sky', name: '只有本裝置有' }],
        ['串流訂閱', '規則', { hue: 'violet', name: '只有雲端有' }],
      ])
    })
  })

  describe('backupCard', () => {
    it('每一份備份 → 名稱是當地的時刻，說明與圖示照誰存的；整張不能按，右邊是還原與刪除', () => {
      const at = '2026-12-06T13:20:00.000Z'
      const rows = ['手機', '電腦', undefined].map((device) =>
        backupCard(ENV, { at, device, entries: 1463, key: 'b1' }, { me: '手機' }),
      )
      const one = backupCard(ENV, { at, device: '手機', entries: 1, key: 'b1' }, { me: '手機' })
      expect([
        ...rows.map((r) => [face(r), r.badge.main]),
        [
          one.on ?? null,
          one.act.map((a) => a.name),
          one.act.map((a) => a.on.press.type),
          one.act[1]?.kind,
        ],
      ]).toEqual([
        [['2026/12/06 21:20', '本裝置', null, '交易 1,463 筆'], 'ph:device-mobile'],
        [['2026/12/06 21:20', '其他裝置', null, '交易 1,463 筆'], 'ph:devices'],
        [['2026/12/06 21:20', null, null, '交易 1,463 筆'], 'ph:clock-counter-clockwise'],
        [null, ['還原', '刪除這一份'], ['restore', 'dropBackup'], 'danger'],
      ])
    })
  })

  describe('unitRow', () => {
    it('歸帳的單位 → 說明寫它是歸帳的單位，沒有價格', () => {
      expect(face(unitRow(MORE_ENV, unit('TWD')))).toEqual([
        'TWD',
        '新台幣・歸帳的單位',
        null,
        null,
      ])
    })

    it('指到市場的單位 → 今天一個值多少歸帳的單位，下面是市場的名稱', () => {
      expect(face(unitRow(MORE_ENV, unit('USD')))).toEqual([
        'USD',
        '美元',
        { decimals: 2, unit: 'TWD', value: MORE_ENV.book.priceOf('USD', 'TWD', T) },
        '法定貨幣',
      ])
    })

    it('有定價的單位 → 不到一塊的寫四位小數，下面寫定價由哪一天起', () => {
      expect(face(unitRow(MORE_ENV, unit('PT')))).toEqual([
        'PT',
        '點數',
        { decimals: 4, unit: 'TWD', value: 0.5 },
        '12/01 起的定價',
      ])
    })

    it('定價存成新的在前面 → 數字與說明照核心排好的那一筆', () => {
      const back: Ledger = {
        ...LEDGER,
        units: [
          ...LEDGER.units,
          {
            code: 'PT',
            decimals: 0,
            name: '點數',
            pricing: [
              { quote: 'TWD', since: '2026-12-01', value: 0.5 },
              { quote: 'TWD', since: '2026-10-01', value: 0.4 },
            ],
          },
        ],
      }
      const env = widgetEnv(back)
      const pt = back.units.find((u) => u.code === 'PT')
      if (!pt) throw new Error('PT')
      expect(face(unitRow(env, pt))).toEqual([
        'PT',
        '點數',
        { decimals: 4, unit: 'TWD', value: 0.5 },
        '12/01 起的定價',
      ])
    })

    it('沒有價格的單位 → 寫 - 與沒有價格', () => {
      expect(face(unitRow(MORE_ENV, unit('MILE')))).toEqual(['MILE', '哩程', '-', '沒有價格'])
    })

    it('按了 → 打開那個單位', () => {
      expect(unitRow(MORE_ENV, unit('USD')).on).toEqual({ press: { code: 'USD', type: 'unit' } })
    })

    it('徽章 → 法幣是幣別的符號，股市是走勢，指數是長條，沒有市場的是代號', () => {
      expect([
        ...['TWD', 'JPY', 'ACME'].map((c) => {
          const row = unitRow(MORE_ENV, unit(c))
          return [row.badge?.name ?? row.badge?.main, row.hue]
        }),
        [
          unitRow(MORE_ENV, { code: 'IDX', decimals: 2, market: 'us', name: '指數', symbol: '^X' })
            .badge?.main,
        ],
        [unitRow(MORE_ENV, { code: 'PT', decimals: 0, name: '點數' }).badge?.name],
      ]).toEqual([
        ['$', 'sky'],
        ['¥', 'sky'],
        ['ph:chart-line-up', 'sky'],
        ['ph:chart-bar'],
        ['PT'],
      ])
    })
  })

  describe('sourceRow', () => {
    it('讀到、讀不到、還沒詢問與停用 → 等級、說明與第幾順位，停用的淡掉', () => {
      expect(
        (
          [
            [
              { key: 'a', on: true, rank: 1 },
              { day: '2026-12-07', ok: true },
            ],
            [
              { key: 'b', on: true, rank: 2 },
              { day: '', ok: false },
            ],
            [{ key: 'b', on: true, rank: 2 }, undefined],
            [
              { key: 'c', on: false, rank: 3 },
              { day: '2026-12-01', ok: true },
            ],
          ] as const
        ).map(([source, asked]) => {
          const row = sourceRow(ENV, source, asked)
          return [row.level, row.name, row.note, row.value, row.away ?? null]
        }),
      ).toEqual([
        ['good', 'a', '已讀取到 2026/12/07 的價格', '第 1 順位', null],
        ['serious', 'b', '目前讀取不到價格', '第 2 順位', null],
        ['neutral', 'b', '還沒有詢問過', '第 2 順位', null],
        ['neutral', 'c', '停用', '第 3 順位', true],
      ])
    })

    it('讀不到時有原因 → 寫出原因', () => {
      expect(
        sourceRow(ENV, { key: 'b', on: true, rank: 2 }, { day: '', ok: false, why: '逾時' }).note,
      ).toBe('目前讀取不到價格：逾時')
    })
  })

  describe('lensRow', () => {
    it('有目標值的鏡頭 → 多一條長條照等級上色，超過時是滿的；按了打開它的檢視器', () => {
      const row = lensRow(ENV, budget(3000), { note: '預算', value: '500' })
      expect([
        [row.name, row.note, row.value, row.meter, row.on.press],
        lensRow(ENV, budget(300)).meter,
        'meter' in lensRow(ENV, budget(undefined)),
      ]).toEqual([
        [
          '餐飲每月預算',
          '預算',
          '500',
          { level: 'good', value: 500 / 3000 },
          { id: 'bud3000', type: 'lens' },
        ],
        { level: 'critical', value: 1 },
        false,
      ])
    })
  })
})
