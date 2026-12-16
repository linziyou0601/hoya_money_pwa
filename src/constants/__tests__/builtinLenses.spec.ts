/** builtinLenses.ts 的測試：識別、單位、名稱、徽章與它們讀的鏡頭，K 線的指標與技術分析的燈號在虛構的 K 棒上的值與等級，整本帳的槓桿倍數與收入的波動、往來兩清、還款、定期投入與存下一成在虛構的帳上的值與等級 */

import { describe, expect, it } from 'vitest'

import type { Bar } from '@/types/fact'
import type { Ledger } from '@/types/ledger'
import type { LensResult } from '@/types/result'

import { namedIn, readLensesOf } from '@/__fixtures__/lensReads'
import { emptyLedger, lensLedger, lensMarket, TODAY, TZ } from '@/__fixtures__/smallLedger'
import { i18n, LOCALES } from '@/locales'
import { bookOf } from '@/utils/ledger/book'
import { addUnit, dayNumber, dayText } from '@/utils/ledger/date'
import { makeEvaluator } from '@/utils/lens/evaluator'
import { hasParams } from '@/utils/lens/lensSpec'

import { BUILTIN } from '../builtinLenses'
import { CARDS, HELPERS } from '../cards'
import { COIN } from '../world'

/** 虛構的帳本：ACME 有每一天的 K 棒，DIP 是二十根持平、跌十根、再漲五根的虛構股票 */
const LEDGER: Ledger = {
  ...lensLedger(),
  units: [
    ...lensLedger().units,
    { code: 'DIP', decimals: 0, market: 'us', name: '虛構的跌深股', symbol: 'DIP' },
  ],
}

/** DIP 每一天的收盤：由 2026-10-01 起 */
const DIP_CLOSES = [
  ...Array.from({ length: 20 }, () => 100),
  95,
  90,
  85,
  80,
  75,
  70,
  66,
  63,
  61,
  60,
  70,
  85,
  100,
  115,
  130,
]

/** DIP 每一天的 K 棒：開高低收都是那一天的收盤 */
const DIP_BARS: Bar[] = DIP_CLOSES.map((close, i) => ({
  close,
  high: close,
  low: close,
  open: close,
  t: dayText(addUnit(dayNumber('2026-10-01'), i, 'day')),
}))

/** 虛構的帳本的求值：ACME 與 DIP 的 K 棒，其餘照虛構的市場 */
const EVALUATOR = makeEvaluator(
  bookOf(LEDGER, TZ, {
    bars: (market, symbol) =>
      symbol === 'DIP' ? DIP_BARS : (lensMarket().bars?.(market, symbol) ?? []),
    price: lensMarket().price,
  }),
  BUILTIN,
  dayNumber(TODAY),
)

/**
 * 一本虛構的帳的一個內建的鏡頭的結果：活存、朋友、券商、貸款、生活費與薪水，每一筆交易一筆明細，在那一天的中午；第五欄是買進的股數，有填時流入的那一端是虛構的股票。
 * @param id 鏡頭的識別
 * @param lines 每一筆的日子、從、到、數字與買進的股數
 * @returns 結果
 */
function resultIn(id: string, lines: Array<[string, string, string, number, number?]>): LensResult {
  const ledger: Ledger = {
    ...emptyLedger(),
    entries: lines.map(([day, from, to, amount, shares], i) => ({
      at: `${day}T04:00:00.000Z`,
      id: `e${i}`,
      lines: [
        {
          amount,
          from,
          to,
          unit: 'TWD',
          ...(shares === undefined ? {} : { toAmount: shares, toUnit: 'STK' }),
        },
      ],
      note: '',
    })),
    nodes: [
      { id: 'assets', name: '資產', up: null, worth: 1 },
      { id: 'bank', name: '活存', up: 'assets' },
      { id: 'friend', name: '朋友', up: 'assets' },
      { id: 'broker', name: '券商', up: 'assets' },
      { id: 'debts', name: '負債', up: null, worth: 1 },
      { id: 'loan', name: '貸款', up: 'debts' },
      { id: 'spend', name: '生活費', up: null },
      { id: 'salary', name: '薪水', up: null },
      { hidden: true, id: 'opening', name: '期初', up: null, worth: 0 },
    ],
    units: [
      ...emptyLedger().units,
      { code: 'STK', decimals: 0, market: 'us', name: '虛構的股票', symbol: 'STK' },
    ],
  }
  const evaluator = makeEvaluator(bookOf(ledger, TZ), BUILTIN, dayNumber(TODAY))
  return evaluator.resultOf(evaluator.lensById(id))
}

/**
 * 一本虛構的帳的一個整本帳的燈號。
 * @param id 燈號的識別
 * @param lines 每一筆的日子、從、到與數字
 * @returns 今天的等級與值，算不出來時等級是沒有、值是 NaN
 */
function wholeOf(
  id: string,
  lines: Array<[string, string, string, number]>,
): [string | undefined, number] {
  const r = resultIn(id, lines)
  return [r.level, +r.value.toFixed(4)]
}

/**
 * 一本虛構的帳的一個任務：每一期的第一天與那一期成立了沒有。
 * @param id 任務的識別
 * @param lines 每一筆的日子、從、到、數字與買進的股數
 * @returns 每一期的第一天與成立了沒有
 */
function periodsOf(
  id: string,
  lines: Array<[string, string, string, number, number?]>,
): Array<[string, boolean]> {
  const r = resultIn(id, lines)
  return (r.rows[0]?.cells ?? []).map((c, i) => [c.label, r.cellLevel(i) === 'good'])
}

/**
 * 每個月 5 號的薪水：由 2025-12 到 2026-11，有幾個月換成別的數字。
 * @param from 由哪一個月起，年-月
 * @param months 換掉的月，年-月 → 數字
 * @returns 每一筆的日子、從、到與數字
 */
function salaries(
  from: string,
  months: Record<string, number> = {},
): Array<[string, string, string, number]> {
  return Array.from({ length: 12 }, (_, k): [string, string, string, number] => {
    const month = dayText(addUnit(dayNumber('2025-12-05'), k, 'month')).slice(0, 7)
    return [`${month}-05`, 'salary', 'bank', months[month] ?? 50000]
  }).filter(([day]) => day >= from)
}

/**
 * 一個內建的鏡頭照一個單位求值。
 * @param id 鏡頭的識別
 * @param unit 單位的代號
 * @returns 結果
 */
function resultOf(id: string, unit: string): LensResult {
  return EVALUATOR.resultOf(EVALUATOR.lensById(id), { unit })
}

/**
 * 一個內建的鏡頭照一個單位求值，一欄是 1 的那幾根。
 * @param id 鏡頭的識別
 * @param unit 單位的代號
 * @param column 欄的名稱
 * @returns 第幾根
 */
function onesOf(id: string, unit: string, column: string): number[] {
  const values = resultOf(id, unit).rows[0]?.columns[column] ?? []
  return values.flatMap((v, i) => (v === 1 ? [i] : []))
}

describe('builtinLenses.ts', () => {
  it('島嶼幣 → 是一個單位的代號，內建的每一個鏡頭都以它計價', () => {
    expect(COIN).toBe('TWD')
    for (const lens of BUILTIN) expect(lens.in).toBe(COIN)
  })

  it('每一個鏡頭 → 識別以 @ 開頭，不重複', () => {
    const ids = BUILTIN.map((l) => l.id)
    for (const id of ids) expect(id).toMatch(/^@\w+$/)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('每一個鏡頭的名稱 → 是每一個語系都有字的鍵，鍵不重複', () => {
    const keys = BUILTIN.map((l) => l.name)
    expect(new Set(keys).size).toBe(keys.length)
    for (const locale of LOCALES) {
      for (const key of keys) expect(i18n.global.te(key, locale)).toBe(true)
    }
  })

  it('任務、成就卡、燈號與 K 線的指標 → 識別的開頭對到用途', () => {
    const showsOf = (...prefixes: string[]): Set<string | undefined> =>
      new Set(BUILTIN.filter((l) => prefixes.some((p) => l.id.startsWith(p))).map((l) => l.show))
    expect(showsOf('@task_')).toEqual(new Set(['task']))
    expect(showsOf('@h_', '@f_', '@a_', '@d_', '@i_', '@p_')).toEqual(new Set(['card']))
    expect(showsOf('@sig_')).toEqual(new Set(['signal']))
    expect(showsOf('@ind_')).toEqual(new Set(['kline']))
  })

  it('成就卡與它讀的鏡頭 → 照清單的順序都在內建的鏡頭裡', () => {
    const ids = BUILTIN.map((l) => l.id)
    const listed = [...HELPERS, ...CARDS.map((c) => c.lens)].map((l) => l.id)
    const at = ids.indexOf(listed[0] ?? '')
    expect(ids.slice(at, at + listed.length)).toEqual(listed)
  })

  it('K 線的指標 → 每一個都帶單位的參數', () => {
    for (const lens of BUILTIN.filter((l) => l.show === 'kline'))
      expect(JSON.stringify(lens.where)).toContain('"$unit"')
  })

  it('任務與成就卡 → 有徽章，主體是 Phosphor 的圖示', () => {
    for (const lens of BUILTIN.filter((l) => l.show === 'task' || l.show === 'card')) {
      expect(lens.badge?.main).toMatch(/^ph:[a-z0-9-]+$/)
    }
  })

  it('世界讀的鏡頭 → 沒有用途', () => {
    for (const id of ['@netWorth', '@lands', '@boats', '@freedom', '@debtRatio']) {
      expect(BUILTIN.find((l) => l.id === id)?.show).toBeUndefined()
    }
  })

  it('每一個鏡頭 → 篩選沒有指名帳本特有的東西，帳本特有的鍵只寫參數，期間沒有指定的日期', () => {
    for (const lens of BUILTIN) {
      expect(namedIn(lens.where)).toEqual([])
      expect(lens.range === undefined || !('span' in lens.range)).toBe(true)
    }
  })

  it('每一個鏡頭讀的別的鏡頭 → 都在內建的清單裡', () => {
    const ids = new Set(BUILTIN.map((l) => l.id))
    for (const lens of BUILTIN) {
      for (const read of readLensesOf(lens)) expect(ids).toContain(read)
    }
  })

  it('有目標值的鏡頭 → 目標值是數字，條件拿它比較', () => {
    for (const lens of BUILTIN.filter((l) => l.aim !== undefined)) {
      expect(typeof lens.aim).toBe('number')
      expect(JSON.stringify(lens.test)).toContain('aim')
    }
  })

  it('沒有參數的鏡頭的條件 → 等級是 good 或 warning', () => {
    for (const lens of BUILTIN.filter((l) => !hasParams(l))) {
      for (const [, level] of lens.test ?? []) expect(['good', 'warning']).toContain(level)
    }
  })

  it('均線、布林通道、RSI、MACD 與 KD → ACME 最後一根的值和手算的相同', () => {
    const last = (id: string): Record<string, number> => resultOf(id, 'ACME').current[''] ?? {}
    const got = {
      ...last('@ind_ma'),
      ...last('@ind_boll'),
      ...last('@ind_rsi'),
      ...last('@ind_macd'),
      ...last('@ind_kd'),
    }
    const want = {
      d: 84.16146409877437,
      k: 87.59185477083129,
      lower: 111.25361347151309,
      ma20: 119.9,
      ma5: 125.8,
      macd: 4.391961980806798,
      rsi: 72.32155717478022,
      sig: 3.9139779439587628,
      upper: 128.54638652848692,
    }
    for (const [key, value] of Object.entries(want)) expect(got[key]).toBeCloseTo(value, 9)
  })

  it('K 棒與成交量 → ACME 每一根的開高低收與成交量', () => {
    const bars = resultOf('@ind_bars', 'ACME').rows[0]?.columns
    const volume = resultOf('@ind_volume', 'ACME').rows[0]?.columns.v
    expect([
      [bars?.o?.[0], bars?.h?.[0], bars?.l?.[0], bars?.c?.[0], volume?.[0]],
      [bars?.c?.length, volume?.at(-1)],
    ]).toEqual([
      [99, 101, 98, 100, 1000],
      [40, 1390],
    ])
  })

  it('記號的欄 → RSI 由 70 以下升過 70、收盤站上布林上緣、均線交叉的那幾根', () => {
    expect([
      onesOf('@ind_rsi', 'ACME', 'hot'),
      onesOf('@ind_boll', 'ACME', 'breakout'),
      onesOf('@ind_ma', 'ACME', 'golden'),
      onesOf('@ind_ma', 'DIP', 'death'),
      onesOf('@ind_ma', 'DIP', 'golden'),
      onesOf('@ind_rsi', 'DIP', 'cold'),
      onesOf('@ind_rsi', 'DIP', 'hot'),
    ]).toEqual([[17, 28, 34, 36, 39], [28, 37], [], [20], [33], [20], [33]])
  })

  it('自己的買賣 → 買進的那一筆是多的數量，賣出的那一筆是少的數量', () => {
    const r = resultOf('@ind_trades', 'ACME')
    expect(r.rows[0]?.cells.map((c, i) => [dayText(c.since), r.rows[0]?.value[i]])).toEqual([
      ['2026-10-21', 10],
      ['2026-11-18', -4],
    ])
  })

  it('技術分析的燈號 → ACME 漲勢裡 RSI 高於 70 是注意，其餘良好；值是和門檻比的那一個數', () => {
    const signals = ['@sig_trend', '@sig_hot', '@sig_cold', '@sig_band', '@sig_drawdown']
    const got = signals.map((id) => {
      const r = resultOf(id, 'ACME')
      return [r.level, +r.value.toFixed(2)]
    })
    expect(got).toEqual([
      ['good', 4.92],
      ['warning', 72.32],
      ['good', 72.32],
      ['good', 96.84],
      ['good', 0],
    ])
  })

  it('回檔 → 離最高的收盤跌 5、10、20 是注意、嚴重、危急，回到新高是良好', () => {
    const r = resultOf('@sig_drawdown', 'DIP').rows[0]
    expect([19, 20, 21, 22, 23, 34].map((i) => [r?.value[i], r?.levels[i]])).toEqual([
      [0, 'good'],
      [-5, 'warning'],
      [-10, 'serious'],
      [-15, 'serious'],
      [-20, 'critical'],
      [0, 'good'],
    ])
  })

  it('均線 5 在均線 20 之下與 RSI 低於 30 → 跌下來的那幾根是注意，均線還不夠根數時沒有等級', () => {
    const levels = (id: string): Array<string | undefined> =>
      [18, 20, 33].map((i) => resultOf(id, 'DIP').rows[0]?.levels[i])
    expect([levels('@sig_trend'), levels('@sig_cold')]).toEqual([
      [undefined, 'warning', 'good'],
      ['good', 'warning', 'good'],
    ])
  })

  it('沒有 K 棒的單位 → 燈號沒有值也沒有等級', () => {
    const r = resultOf('@sig_drawdown', 'TWD')
    expect([r.value, r.level]).toEqual([NaN, undefined])
  })

  it('槓桿倍數 → 資產除以淨值，高於 2 或淨值是負的是注意，2 以下良好，淨值是 0 時沒有等級', () => {
    const open: [string, string, string, number] = ['2026-11-01', 'opening', 'bank', 100000]
    const loan: [string, string, string, number] = ['2026-11-02', 'loan', 'bank', 150000]
    expect([
      wholeOf('@sig_leverage', [open, loan]),
      wholeOf('@sig_leverage', [open, loan, ['2026-11-03', 'bank', 'loan', 50000]]),
      wholeOf('@sig_leverage', [open, loan, ['2026-11-03', 'bank', 'spend', 200000]]),
      wholeOf('@sig_leverage', []),
    ]).toEqual([
      ['warning', 2.5],
      ['good', 2],
      ['warning', -0.5],
      [undefined, NaN],
    ])
  })

  it('收入的波動 → 最近一年完整的月裡最少的一個月不到平均的七成五是注意，年終只加在平均上，不滿一年時沒有等級', () => {
    expect([
      wholeOf('@sig_dip', salaries('2025-12', { '2026-01': 150000 })),
      wholeOf('@sig_dip', salaries('2025-12', { '2026-01': 150000, '2026-06': 30000 })),
      wholeOf('@sig_dip', salaries('2026-06')),
    ]).toEqual([
      ['good', 0.8571],
      ['warning', 0.5294],
      [undefined, NaN],
    ])
  })

  it('往來兩清 → 上個月底是正的、這個月底回到 0 的持有的科目有一個的月成立', () => {
    expect(
      periodsOf('@task_settle', [
        ['2026-09-01', 'opening', 'bank', 100000],
        ['2026-10-05', 'bank', 'friend', 5000],
        ['2026-11-10', 'friend', 'bank', 5000],
      ]),
    ).toEqual([
      ['2026-09-01', false],
      ['2026-10-01', false],
      ['2026-11-01', true],
      ['2026-12-01', false],
    ])
  })

  it('還款 → 這個月底的負債比上個月底少的月成立，沒有變的月不成立', () => {
    expect(
      periodsOf('@task_repay', [
        ['2026-09-01', 'loan', 'bank', 150000],
        ['2026-10-05', 'bank', 'loan', 50000],
        ['2026-12-05', 'bank', 'loan', 50000],
      ]),
    ).toEqual([
      ['2026-09-01', false],
      ['2026-10-01', true],
      ['2026-11-01', false],
      ['2026-12-01', true],
    ])
  })

  it('定期投入 → 有一筆持有的科目之間的兌換的月成立', () => {
    expect(
      periodsOf('@task_invest', [
        ['2026-09-01', 'opening', 'bank', 100000],
        ['2026-10-15', 'bank', 'broker', 10000, 10],
        ['2026-12-01', 'bank', 'broker', 10000, 10],
      ]),
    ).toEqual([
      ['2026-10-01', true],
      ['2026-11-01', false],
      ['2026-12-01', true],
    ])
  })

  it('存下一成 → 結餘佔收入一成以上的月成立', () => {
    expect(
      periodsOf('@task_save', [
        ['2026-10-05', 'salary', 'bank', 50000],
        ['2026-10-20', 'bank', 'spend', 45000],
        ['2026-11-05', 'salary', 'bank', 50000],
        ['2026-11-20', 'bank', 'spend', 46000],
      ]),
    ).toEqual([
      ['2026-10-01', true],
      ['2026-11-01', false],
      ['2026-12-01', false],
    ])
  })
})
