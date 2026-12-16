/** charts.ts 的測試：取哪幾段、表的一格與一欄的合計、結果的表、每一段的圖、這個月要入帳的每一期與一個單位的 K 線 */

import { describe, expect, it } from 'vitest'

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'

import { ACME_BARS, lensLedger, lensMarket } from '@/__fixtures__/smallLedger'
import { widgetEnv } from '@/__fixtures__/widgetEnv'

import { figureCard } from '../cards'
import {
  cellOf,
  columnSum,
  pickOf,
  resultTable,
  rulesTimeline,
  seriesChart,
  unitKline,
} from '../charts'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 資料源答的美元的 K 棒：記下來的每一個價格一根 */
const USD_BARS = lensMarket().bars?.('fiat', 'USD') ?? []

/** 每個月每一個類別的支出：十月到十二月 */
const OUT: Lens = {
  by: ['level', 'month'],
  id: 'out_month',
  in: 'TWD',
  name: '每個月的支出',
  take: 'sum(amount)',
  where: { held: false, kinds: ['outflow'] },
}

/** 每個月支出的合計：沒有分組 */
const ONE: Lens = { ...OUT, by: ['month'], id: 'out_total', name: '每個月支出的合計' }

/** 多一個沒有價格的單位，娛樂多幾筆用它記的支出 */
const ZZZ: Ledger = {
  ...LEDGER,
  entries: [
    ...LEDGER.entries,
    ...(
      [
        ['z1', 50],
        ['z2', 30],
      ] as const
    ).map(([id, amount], k) => ({
      at: `2026-12-0${k + 1}T04:00:00.000Z`,
      id,
      lines: [{ amount, from: 'bankA', to: 'fun', unit: 'ZZZ' }],
      note: '換不了',
    })),
  ],
  units: [
    ...LEDGER.units,
    { code: 'ZZZ', decimals: 0, market: 'fake', name: '沒有價格的單位', symbol: 'ZZZ' },
  ],
}

describe('charts.ts', () => {
  describe('pickOf', () => {
    it('沒有期間 → 最後幾段；有期間 → 和那一段期間重疊的每一段', () => {
      const cells = ENV.evaluator.resultOf(ONE).rows[0]?.cells ?? []
      expect([
        pickOf(cells, { last: 2 }),
        pickOf(cells, { span: { since: '2026-11-01', until: '2026-11-30' } }),
      ]).toEqual([[1, 2], [1]])
    })
  })

  describe('cellOf', () => {
    it('有值 → 數字與小數位數；沒有值 → null；換不了 → 無法換算與原因', () => {
      expect([
        cellOf(ENV, 5, 0, undefined, 'TWD'),
        cellOf(ENV, NaN, 0, undefined, 'TWD'),
        cellOf(ENV, 5, 0, [['ZZZ', 2]], 'TWD'),
      ]).toEqual([
        { decimals: 0, value: 5 },
        null,
        {
          error: { name: '無法換算', tip: ['2 筆 ZZZ 換不到 TWD'] },
          fail: [['ZZZ', 2]],
          value: NaN,
        },
      ])
    })
  })

  describe('columnSum', () => {
    it('每一格 → 十進位相加，沒有值的當零；有一格換不了 → 合計也換不了，原因合起來', () => {
      const fail = cellOf(ENV, NaN, 0, [['ZZZ', 2]], 'TWD')
      expect([
        columnSum(ENV, [{ decimals: 1, value: 0.1 }, null, { decimals: 1, value: 0.2 }], 1, 'TWD'),
        columnSum(ENV, [fail, fail], 0, 'TWD')?.error?.tip,
      ]).toEqual([{ decimals: 1, value: 0.3 }, ['4 筆 ZZZ 換不到 TWD']])
    })
  })

  describe('resultTable', () => {
    // 最近幾段的每一個類別的支出
    const t = resultTable(ENV, OUT, { last: 3 })

    it('一筆交易一段 → 是分段，表頭第一欄是名稱、只有一列，圖不疊起來', () => {
      const byEntry: Lens = {
        by: ['entry'],
        id: 'ledgerX',
        in: 'TWD',
        name: '餐飲的分類帳',
        take: 'sum(amount)',
        where: { under: ['food'] },
      }
      expect([
        resultTable(ENV, byEntry).head[0],
        resultTable(ENV, byEntry).rows.length,
        seriesChart(ENV, byEntry).stacked,
      ]).toEqual(['名稱', 1, false])
    })

    it('換不了的值 → 數字卡與表的那一格、那一欄的合計寫無法換算，其餘的列照常', () => {
      const env = widgetEnv(ZZZ)
      const card = figureCard(env, {
        id: 'zs',
        in: 'TWD',
        name: '這個月的娛樂',
        range: { last: { n: 1, unit: 'month' } },
        take: 'sum(amount)',
        where: { all: [{ held: false }, { under: ['fun'] }] },
      })
      const table = resultTable(env, { ...OUT, by: ['level', 'month'], id: 'zl' }, { last: 1 })
      const fun = table.rows.find((r) => r.name === '娛樂')
      expect([
        card.amount?.error?.name,
        card.problem,
        fun?.cells[0]?.error?.name,
        table.total?.cells[0]?.error?.tip,
        table.rows.filter((r) => r !== fun).every((r) => !r.cells[0]?.error),
      ]).toEqual(['無法換算', '2 筆 ZZZ 換不到 TWD', '無法換算', ['2 筆 ZZZ 換不到 TWD'], true])
    })

    it('欄名 → 分組的鍵的名稱與每一段，同一年裡的整個月寫幾月', () => {
      expect(t.head).toEqual(['類別', '10 月', '11 月', '12 月'])
    })

    it('列 → 每一組，每一格是那一段的數字', () => {
      expect(t.rows.map((r) => [r.name, ...r.cells.map((c) => c?.value)])).toEqual([
        ['居住', 1000, 4000, 1800],
        ['餐飲', 950, 670, 500],
        ['交通', 200, 0, 0],
        ['娛樂', 3190, 740, 1000],
        ['稅與手續費', 0, 255, 0],
      ])
    })

    it('不只一列 → 最下面是每一段的合計', () => {
      expect(t.total).toEqual({
        cells: [
          { decimals: 0, value: 5340 },
          { decimals: 0, value: 5665 },
          { decimals: 0, value: 3300 },
        ],
        name: '合計',
      })
    })

    it('照第三段排序 → 由大到小', () => {
      const sorted = resultTable(ENV, OUT, { last: 3, sort: 3 })
      expect([sorted.rows.map((r) => r.name).slice(0, 3), sorted.sort, sorted.dir]).toEqual([
        ['居住', '娛樂', '餐飲'],
        3,
        'descending',
      ])
    })

    it('選取的列 → 標選取；按一列 → 發出那一列的事件，按欄名 → 發出排序的事件', () => {
      const x = resultTable(ENV, OUT, { last: 3, selected: 'food' })
      expect([x.rows.filter((r) => r.selected).map((r) => r.name), x.rows[0]?.on, x.on]).toEqual([
        ['餐飲'],
        { press: { lens: 'out_month', row: 'housing', type: 'row' } },
        { sort: { lens: 'out_month', type: 'sort' } },
      ])
    })

    it('沒有分組的鏡頭 → 只有一列，第一欄的欄名是名稱，列的名稱是鏡頭的名稱，沒有合計', () => {
      const x = resultTable(ENV, ONE, { last: 3 })
      expect([x.head[0], x.rows.map((r) => r.name), x.total ?? null]).toEqual([
        '名稱',
        ['每個月支出的合計'],
        null,
      ])
    })

    it('照科目與種類分組 → 列名的種類寫成名稱', () => {
      const x = resultTable(ENV, {
        by: ['node', 'kind'],
        id: 'nk',
        in: 'TWD',
        name: '科目與種類',
        take: 'sum(amount)',
        where: { held: false },
      })
      expect(
        x.rows.map((r) => r.name).some((n) => /inflow|outflow|transfer|exchange/.test(n)),
      ).toBe(false)
    })
  })

  describe('seriesChart', () => {
    it('沒有分組 → 一個數列，今天所在的那一段是最後一段', () => {
      const c = seriesChart(ENV, ONE)
      expect([
        c.kind,
        c.labels,
        c.today,
        c.stacked,
        c.series.map((x) => [x.name, x.values]),
      ]).toEqual([
        'bars',
        ['10 月', '11 月', '12 月'],
        2,
        false,
        [['每個月支出的合計', [5340, 5665, 3300]]],
      ])
    })

    it('分了組 → 一組一個數列，長條疊起來；每一段都是 0 的組不畫', () => {
      const c = seriesChart(ENV, OUT)
      expect([c.stacked, c.series.map((x) => x.name)]).toEqual([
        true,
        ['居住', '餐飲', '交通', '娛樂', '稅與手續費'],
      ])
    })

    it('照種類分組 → 名稱是種類的名稱、顏色是那一種流向的設計變數、並排', () => {
      const c = seriesChart(ENV, {
        by: ['kind', 'month'],
        id: 'k',
        in: 'TWD',
        name: '收入與支出',
        take: 'abs(sum(amount))',
        where: { all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] },
      })
      expect([c.stacked, c.series.map((x) => [x.name, x.hue]).sort()]).toEqual([
        false,
        [
          ['支出', 'outflow'],
          ['收入', 'inflow'],
        ].sort(),
      ])
    })

    it('折線 → 不疊；一段沒有對齊整個月 → 寫那一段的第一天', () => {
      const c = seriesChart(ENV, { ...ONE, by: ['week'], id: 'w' }, { kind: 'line' })
      expect([c.kind, c.stacked, c.labels.slice(-2)]).toEqual(['line', false, ['11/30', '12/07']])
    })
  })

  describe('rulesTimeline', () => {
    it('這個月 → 每一條有週期的規則的每一期，數字照每一期的列，跳過的不畫', () => {
      const t = rulesTimeline(ENV)
      expect([t.title, t.from, t.to, t.events.map((e) => [e.day, e.name, e.value]).sort()]).toEqual(
        [
          '這個月要入帳的每一期',
          '2026-12-01',
          '2026-12-31',
          [
            ['2026-12-05', '薪資', 60000],
            ['2026-12-10', '信貸', -237],
            ['2026-12-20', '串流訂閱', -390],
          ],
        ],
      )
    })
  })

  describe('unitKline', () => {
    it('ACME 的日 K、開著均線、成交量與 RSI → 每一根、均線 5 與 20、成交量、RSI 的副圖，記號是 RSI 超買的最後一根與自己的買賣', () => {
      const k = unitKline(ENV, 'ACME', ACME_BARS, 'day', ['@ind_ma', '@ind_volume', '@ind_rsi'])
      expect([
        k?.title,
        k?.candles.length,
        k?.candles[0],
        k?.lines?.map((l) => [l.name, l.hue, l.values.at(-1)]),
        k?.volume,
        [k?.panel?.name, k?.panel?.range, k?.panel?.bounds, k?.panel?.lines.map((l) => l.name)],
        k?.marks?.map((m) => [m.at, m.name, m.trade ?? m.hue, m.note]),
      ]).toEqual([
        'ACME 的日 K，以 USD 計價',
        40,
        { c: 100, h: 101, l: 98, label: '10/20', o: 99, v: 1000 },
        [
          ['均線 5', 'yellow', 125.8],
          ['均線 20', 'violet', 119.9],
        ],
        true,
        ['RSI 14', [0, 100], [30, 70], ['RSI 14']],
        [
          [39, 'RSI 超買', 'orange', 'RSI 14 由 70 以下升過 70'],
          [1, '買', 'buy', '買 ACME'],
          [29, '賣', 'sell', '賣 ACME'],
        ],
      ])
    })

    it('週 K → 一週一根，名稱是那一週的第一天，自己的買賣記在那一週；均線不夠根數的是 null', () => {
      const k = unitKline(ENV, 'ACME', ACME_BARS, 'week', ['@ind_ma'])
      expect([
        k?.candles.map((c) => [c.label, c.o, c.c]),
        k?.lines?.[1]?.values,
        k?.marks?.map((m) => [m.at, m.trade]),
        k?.panel,
      ]).toEqual([
        [
          ['10/19', 99, 105],
          ['10/26', 105, 112],
          ['11/02', 112, 114],
          ['11/09', 114, 116],
          ['11/16', 116, 122],
          ['11/23', 122, 128],
        ],
        [null, null, null, null, null, null],
        [
          [0, 'buy'],
          [4, 'sell'],
        ],
        undefined,
      ])
    })

    it('月 K 與 KD → 名稱寫年與月，副圖的線是 K 與 D、上下界是 20 與 80', () => {
      const k = unitKline(ENV, 'ACME', ACME_BARS, 'month', ['@ind_kd'])
      expect([
        k?.candles.map((c) => c.label),
        k?.panel?.lines.map((l) => [l.name, l.hue]),
        k?.panel?.bounds,
      ]).toEqual([
        ['2026/10', '2026/11'],
        [
          ['K', 'yellow'],
          ['D', 'violet'],
        ],
        [20, 80],
      ])
    })

    it('美元的 K 棒沒有成交量 → 不畫成交量；開著布林通道 → 線是上緣與下緣', () => {
      const k = unitKline(ENV, 'USD', USD_BARS, 'day', ['@ind_boll', '@ind_volume'])
      expect([k?.volume, k?.candles[0]?.v, k?.lines?.map((l) => l.name), k?.title]).toEqual([
        false,
        undefined,
        ['布林上緣', '布林下緣'],
        'USD 的日 K，以 TWD 計價',
      ])
    })

    it('美元的月 K → 同一根的買進與賣出併成一個記號，名稱與說明以間隔號相接，沒有買賣的顏色', () => {
      expect(unitKline(ENV, 'USD', USD_BARS, 'month', [])?.marks).toEqual([
        { at: 1, name: '買・賣', note: '換美元・買 ACME' },
        { at: 2, name: '買・賣', note: '賣 ACME・換日圓' },
      ])
    })

    it('沒有問到 K 棒的單位、一根多長不在清單 → 沒有', () => {
      expect([
        unitKline(ENV, 'TWD', [], 'day', []),
        unitKline(ENV, 'ACME', ACME_BARS, 'year', []),
      ]).toEqual([undefined, undefined])
    })
  })
})
