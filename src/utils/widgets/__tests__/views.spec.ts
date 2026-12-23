/** views.ts 的測試：樣子的下拉、大小、輸出的形狀、可以選的視角、報表、期間、每一種視角的內容、偏離尺的區間、資訊卡與預覽 */

import { describe, expect, it } from 'vitest'

import type { Lens } from '@/types/lens'
import type { Section } from '@/types/sections'
import type { PlotSpec, ResultTableProps } from '@/types/widgets'

import { lensLedger } from '@/__fixtures__/smallLedger'
import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { sumOf } from '@/utils/ledger/decimal'

import {
  cardOf,
  looksOf,
  pinnedCardOf,
  previewOf,
  reportTable,
  shapeOf,
  shiftSpan,
  sizeOf,
  spanName,
  spanOf,
  spanSwitch,
  viewKeyOf,
  viewOf,
  viewsOf,
} from '../views'

/** 虛構的帳本的環境 */
const ENV = widgetEnv(lensLedger())

/** 損益表：照類別的層分組、每月一段，收入是正的、支出是負的 */
const PNL: Lens = {
  by: ['level', 'month'],
  id: 'pnl',
  in: 'TWD',
  name: '損益表',
  take: '-sum(amount)',
  where: { all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] },
}

/** 資產負債表：照類別的層分組、每月一段的現值 */
const BAL: Lens = {
  by: ['level', 'month'],
  id: 'bal',
  in: 'TWD',
  name: '資產負債表',
  take: 'worth()',
  where: { held: true },
}

/** 每個月的結餘 */
const FLOW = ENV.evaluator.lensById('@flowMonthly')

/** 餐飲的支出：不分段、沒有期間 */
const FOOD: Lens = {
  id: 'foodAll',
  in: 'TWD',
  name: '餐飲',
  take: 'sum(amount)',
  where: { under: ['food'] },
}

/** 現金、銀行、證券與加密貨幣的現值的合計 */
const HOLDINGS: Lens = {
  id: 'holdings',
  in: 'TWD',
  name: '四種資產的合計',
  take: 'worth()',
  where: { under: ['cashG', 'bankG', 'secG', 'cryptoG'] },
}

/** 配置與目標：照類別的層分組，每一個類別佔合計的比例，每一列有自己的目標 */
const MIX: Lens = {
  aim: { bankG: 0.5, cashG: 0.1, cryptoG: 0.1, secG: 0.3 },
  by: ['level'],
  id: 'mix',
  in: 'TWD',
  name: '配置與目標',
  take: 'worth() / result("holdings")',
  where: { under: ['cashG', 'bankG', 'secG', 'cryptoG'] },
}

/** 讀得到配置的鏡頭的環境 */
const MIX_ENV = widgetEnv(lensLedger([HOLDINGS, MIX]))

/**
 * 一段裡的圖。
 * @param sections 每一段
 * @returns 第一段的圖
 */
function plotOf(sections: Section[]): PlotSpec {
  const [first] = sections
  if (first?.ui !== 'plot') throw new Error('plot')
  return first.plot
}

describe('views.ts', () => {
  describe('looksOf', () => {
    it('視角與大小都不只一個 → 視角、分隔線、大小，每一項附上事件，分隔線沒有事件', () => {
      const edit = cardOf(
        ENV,
        { id: 'c1', lens: '@flowMonthly', size: 'm', view: 'bars' },
        { editing: true },
      ).edit
      const { events, items } = looksOf(edit)
      expect(items).toHaveLength(events.length)
      expect(items.indexOf('-')).toBe(edit?.views.length)
      expect(events[items.indexOf('-')]).toBeUndefined()
      expect(events.at(0)).toEqual(edit?.views[0]?.on.press)
      expect(events.at(-1)).toEqual(edit?.sizes.at(-1)?.on.press)
    })

    it('只有一個視角或一種大小 → 不列；沒有編輯 → 沒有項目', () => {
      expect(looksOf(undefined)).toEqual({ events: [], items: [] })
      const single = looksOf({
        remove: {
          icon: 'ph:minus',
          key: 'remove',
          kind: 'danger',
          name: '移除',
          on: { press: { id: 'c', remove: true, type: 'card' } },
        },
        sizes: [{ key: 'm', name: '中', on: { press: { id: 'c', size: 'm', type: 'card' } } }],
        views: [
          { key: 'bars', name: '長條', on: { press: { id: 'c', type: 'card', view: 'bars' } } },
          { key: 'line', name: '折線', on: { press: { id: 'c', type: 'card', view: 'line' } } },
        ],
      })
      expect(single.items.map((x) => (x === '-' ? x : x.name))).toEqual(['長條', '折線'])
    })
  })

  describe('sizeOf', () => {
    it('這個視角能用的大小 → 照它；不能用的 → 這個視角第一個能用的', () => {
      expect([sizeOf('bars', 'l'), sizeOf('bars', 's'), sizeOf('bars', 'l', ['w', 'm'])]).toEqual([
        'l',
        'm',
        'm',
      ])
    })
  })

  describe('shapeOf', () => {
    it('沒有分組與分段 → 一個值；只有分段 → 每一段；只有分組 → 每一組；分組與分段都有 → 每一組每一段', () => {
      expect([
        shapeOf(ENV.evaluator.lensById('@netWorth')),
        shapeOf(FLOW),
        shapeOf({ ...PNL, by: ['level'] }),
        shapeOf(PNL),
      ]).toEqual(['value', 'series', 'groups', 'matrix'])
    })
  })

  describe('viewsOf', () => {
    it('照輸出的形狀 → 一個值只有數字；每一段有走勢與圖；照類別分組的多報表、瀑布圖與錢的流向', () => {
      expect([
        viewsOf(ENV.evaluator.lensById('@netWorth')),
        viewsOf(FLOW),
        viewsOf(PNL).filter((v) => ['report', 'waterfall', 'flow'].includes(v)),
      ]).toEqual([
        ['figure', 'entries'],
        ['spark', 'bars', 'line', 'area', 'periods', 'table', 'entries'],
        ['report', 'waterfall', 'flow'],
      ])
    })

    it('讀明細的鏡頭 → 最後多交易清單；讀 K 棒的沒有', () => {
      expect([
        viewsOf(FOOD).at(-1),
        viewsOf({ ...FOOD, from: 'bars', take: 'last(close)' }).includes('entries'),
      ]).toEqual(['entries', false])
    })

    it('每一列的目標都是 0 到 1 的比例 → 偏離尺排第一；目標的鍵是日期或目標大於 1 → 沒有偏離尺', () => {
      expect([
        viewsOf(MIX)[0],
        viewsOf({ ...MIX, aim: { '2026-11-30': 0.5 } }).includes('ruler'),
        viewsOf({ ...MIX, aim: { bankG: 30000, cashG: 0.1 } }).includes('ruler'),
        viewsOf({ ...MIX, by: [] }).includes('ruler'),
      ]).toEqual(['ruler', false, false, false])
    })
  })

  describe('viewKeyOf', () => {
    it('要的視角這個鏡頭能用 → 用它；不能用或沒有給 → 第一個', () => {
      expect([
        viewKeyOf(FOOD, 'entries'),
        viewKeyOf(FOOD, 'report'),
        viewKeyOf(FOOD),
        viewKeyOf(PNL, 'report'),
      ]).toEqual(['entries', 'figure', 'figure', 'report'])
    })
  })

  describe('reportTable', () => {
    it('上期結轉 → 第一欄以前沒有交易時沒有這一欄；有時是第二欄，期末與以前的合計都對', () => {
      const full = reportTable(ENV, BAL, { last: 3 })
      const two = reportTable(ENV, BAL, { last: 2 })
      const pl2 = reportTable(ENV, PNL, { last: 2 })
      const pl3 = reportTable(ENV, PNL, { last: 3 })
      expect([
        full.head.includes('上期結轉'),
        two.head[1],
        two.total?.cells[0]?.value === full.total?.cells[0]?.value,
        pl2.total?.cells[0]?.value === pl3.total?.cells[0]?.value,
      ]).toEqual([false, '上期結轉', true, true])
    })

    it('一段裡的每一列 → 照科目樹由上到下的先後，和交易記的先後無關', () => {
      const tree = ENV.book.below(null)
      const byNode = reportTable(ENV, { ...PNL, by: ['node', 'month'] }, { last: 3 })
      const keys = byNode.rows.filter((r) => r.depth === 1).map((r) => r.key)
      expect([keys.length > 2, keys]).toEqual([true, tree.filter((id) => keys.includes(id))])
    })

    it('只有一種外幣的列 → 寫成那一種貨幣；台幣的列與小計 → 帳本的單位', () => {
      const byNode = reportTable(ENV, { ...BAL, by: ['node', 'month'] }, { last: 2 })
      const usd = byNode.rows.find((r) => r.key === 'bankUSD')
      const twd = byNode.rows.find((r) => r.key === 'bankA')
      expect([
        usd?.cells.every((x) => x === null || x.unit === 'USD'),
        twd?.cells.every((x) => x === null || x.unit === undefined),
        byNode.rows
          .filter((r) => r.depth === 0)
          .every((r) => r.cells.every((x) => x === null || x.unit === undefined)),
      ]).toEqual([true, true, true])
    })
  })

  describe('spanName', () => {
    it('全部、整年、整月與其餘 → 各自的寫法', () => {
      expect([
        spanName(ENV, null),
        spanName(ENV, { since: '2026-01-01', until: '2026-12-31' }),
        spanName(ENV, { since: '2026-12-01', until: '2026-12-31' }),
        spanName(ENV, { since: '2026-11-25', until: '2027-01-24' }),
      ]).toEqual(['全部', '2026 年', '2026 年 12 月', '2026/11/25 - 2027/01/24'])
    })
  })

  describe('shiftSpan', () => {
    it('整月對齊 → 照幾個月移；其餘 → 照幾天移', () => {
      expect([
        shiftSpan({ since: '2026-12-01', until: '2026-12-31' }, 1),
        shiftSpan({ since: '2026-01-01', until: '2026-12-31' }, -1),
        shiftSpan({ since: '2026-12-01', until: '2026-12-07' }, 1),
      ]).toEqual([
        { since: '2027-01-01', until: '2027-01-31' },
        { since: '2025-01-01', until: '2025-12-31' },
        { since: '2026-12-08', until: '2026-12-14' },
      ])
    })
  })

  describe('spanSwitch', () => {
    it('一個月 → 名稱是那一個月，上一段與下一段各移一個月，名稱按了開期間的挑選', () => {
      const sw = spanSwitch(ENV, { since: '2026-12-01', until: '2026-12-31' }, 'lens')
      expect([sw.ui, sw.name, sw.on.prev, sw.on.next, sw.on.open]).toEqual([
        'period',
        '2026 年 12 月',
        { card: 'lens', type: 'span', value: { since: '2026-11-01', until: '2026-11-30' } },
        { card: 'lens', type: 'span', value: { since: '2027-01-01', until: '2027-01-31' } },
        { card: 'lens', type: 'open', what: 'span' },
      ])
    })

    it('全部 → 沒有上一段與下一段', () => {
      const sw = spanSwitch(ENV, null, 'lens')
      expect([sw.name, sw.on.prev, sw.on.next]).toEqual(['全部', undefined, undefined])
    })
  })

  describe('spanOf', () => {
    it('選了期間 → 照選的，全部是 null', () => {
      const nov = { since: '2026-11-01', until: '2026-11-30' }
      expect([spanOf(ENV, FOOD, 'entries', nov), spanOf(ENV, PNL, 'report', null)]).toEqual([
        nov,
        null,
      ])
    })

    it('報表沒有選 → 每月一段的看今年，其餘是全部', () => {
      expect([spanOf(ENV, PNL, 'report'), spanOf(MIX_ENV, MIX, 'report')]).toEqual([
        { since: '2026-01-01', until: '2026-12-31' },
        null,
      ])
    })

    it('交易清單沒有選 → 不分段也沒有期間的是全部，每月一段的是這個月，有期間的是那一段', () => {
      expect([
        spanOf(ENV, FOOD, 'entries'),
        spanOf(ENV, { ...FOOD, by: ['month'] }, 'entries'),
        spanOf(ENV, { ...FOOD, range: { last: { n: 1, unit: 'month' } } }, 'entries'),
      ]).toEqual([
        null,
        { since: '2026-12-01', until: '2026-12-31' },
        { since: '2026-11-08', until: '2026-12-07' },
      ])
    })

    it('別的視角 → 全部', () => {
      expect(spanOf(ENV, { ...FOOD, by: ['month'] }, 'bars')).toBeNull()
    })
  })

  describe('viewOf', () => {
    it('交易清單 → 期間的切換，下面是篩選留下的交易照月份分段、新的在上面，按一筆打開那一筆', () => {
      const all = viewOf(ENV, FOOD, 'entries', 'full')
      const groups = all.flatMap((x) => (x.ui === 'group' ? [x] : []))
      expect([
        all[0]?.ui === 'period' ? [all[0].name, all[0].on.open] : null,
        groups.map((g) => [g.name, g.count, (g.cards ?? []).length]),
        groups[0]?.cards?.[0]?.on?.press?.type,
      ]).toEqual([
        ['全部', { card: 'lens', type: 'open', what: 'span' }],
        [
          ['2026 年 12 月', 1, 1],
          ['2026 年 11 月', 3, 3],
          ['2026 年 10 月', 3, 3],
        ],
        'entry',
      ])
    })

    it('發生在上個月、歸帳在這個月的明細 → 看這個月時列在歸帳的那一天，卡上只算那一筆明細；看上個月時不列', () => {
      const ledger = lensLedger()
      const env = widgetEnv({
        ...ledger,
        entries: [
          ...ledger.entries,
          {
            at: '2026-11-30T04:00:00.000Z',
            id: 'late',
            lines: [{ amount: 90, from: 'bankA', on: '2026-12-05', to: 'food', unit: 'TWD' }],
            note: '月底的晚餐',
          },
        ],
      })
      const keysIn = (since: string, until: string): string[] =>
        viewOf(env, FOOD, 'entries', 'full', { span: { since, until } }).flatMap((x) =>
          x.ui === 'group' ? (x.cards ?? []).map((c) => c.key) : [],
        )
      expect([
        keysIn('2026-12-01', '2026-12-31').includes('late@2026-12-05'),
        keysIn('2026-11-01', '2026-11-30').some((k) => k.startsWith('late')),
      ]).toEqual([true, false])
    })

    it('交易清單選了期間 → 只列那一段的；那一段沒有交易 → 切換留著，下面寫這段期間沒有交易', () => {
      const of = (since: string, until: string): unknown[] =>
        viewOf(ENV, FOOD, 'entries', 'full', { card: 'c1', span: { since, until } }).map((x) =>
          x.ui === 'group' ? [x.name, x.count] : [x.ui, 'name' in x ? x.name : null],
        )
      expect([of('2026-11-01', '2026-11-30'), of('2031-01-01', '2031-01-31')]).toEqual([
        [
          ['period', '2026 年 11 月'],
          ['2026 年 11 月', 3],
        ],
        [
          ['period', '2031 年 1 月'],
          ['empty', '這段期間沒有交易'],
        ],
      ])
    })

    it('瀑布圖 → 收入由大到小在前、支出負得多的在後，最後一步是合計', () => {
      const fall = plotOf(viewOf(ENV, PNL, 'waterfall', 'l'))
      if (fall.kind !== 'waterfall') throw new Error('waterfall')
      const steps = fall.steps.slice(0, -1)
      expect([
        steps.every((x, i) => {
          const prev = steps[i - 1]
          if (!prev) return true
          if (prev.value > 0 && x.value > 0) return prev.value >= x.value
          if (prev.value < 0 && x.value < 0) return prev.value <= x.value
          return prev.value > 0
        }),
        fall.steps.at(-1)?.total,
        fall.steps.at(-1)?.value === steps.reduce((s, x) => s + x.value, 0),
      ]).toEqual([true, true, true])
    })

    it('錢的流向 → 帶子的值是正的，流入與流出的合計和瀑布圖的合計相同', () => {
      const flow = plotOf(viewOf(ENV, PNL, 'flow', 'l'))
      const fall = plotOf(viewOf(ENV, PNL, 'waterfall', 'l'))
      if (flow.kind !== 'sankey' || fall.kind !== 'waterfall') throw new Error('flow')
      const sum = (xs: Array<{ value: number }>): number => xs.reduce((s, x) => s + x.value, 0)
      expect([
        flow.ins.every((x) => x.value > 0) && flow.outs.every((x) => x.value > 0),
        sum(flow.ins) - sum(flow.outs) === fall.steps.at(-1)?.value,
      ]).toEqual([true, true])
    })

    it('進度環 → 名稱只給螢幕閱讀器、下面寫現在與目標、照等級上色；超過目標 → 實際的幾成', () => {
      const ring = (aim: number): PlotSpec =>
        plotOf(
          viewOf(
            ENV,
            {
              aim,
              by: ['month'],
              id: `ring${aim}`,
              in: 'TWD',
              name: '餐飲每月預算',
              show: 'budget',
              take: 'sum(amount)',
              test: [
                ['value > aim', 'critical'],
                ['1', 'good'],
              ],
              where: { under: ['food'] },
            },
            'ring',
            'm',
          ),
        )
      const ok = ring(3000)
      const over = ring(300)
      if (ok.kind !== 'progress' || over.kind !== 'progress') throw new Error('ring')
      expect(
        seen([
          [ok.quiet, ok.note, ok.level, ok.value],
          [over.level, over.value],
        ]),
      ).toEqual([
        [true, '500 / 3,000', 'good', 500 / 3000],
        ['critical', 500 / 300],
      ])
    })

    it('偏離尺 → 目標值裡的每一列，現在是今天的比例，沒有交易的列是 0；沒有條件時區間是目標上下取 0.05 與目標的兩成中較小的', () => {
      const ruler = plotOf(viewOf(MIX_ENV, MIX, 'ruler', 'm'))
      if (ruler.kind !== 'ruler') throw new Error('ruler')
      const now = ruler.items.map((x) => x.now)
      expect([
        ruler.title,
        ruler.items.map((x) => [x.name, x.target, x.low, x.high]),
        now[2],
        +sumOf(now).toFixed(9),
      ]).toEqual([
        '配置與目標',
        [
          ['銀行', 0.5, 0.45, 0.55],
          ['現金', 0.1, 0.08, 0.12],
          ['加密貨幣', 0.1, 0.08, 0.12],
          ['證券', 0.3, 0.25, 0.35],
        ],
        0,
        1,
      ])
    })

    it('偏離尺的區間 → 照條件判定的等級和值在目標上時相同的那一段；條件只有一邊或用到合計 → 預設的區間', () => {
      const bands = (test: Lens['test']): Array<[number, number]> => {
        const ruler = plotOf(viewOf(MIX_ENV, { ...MIX, test }, 'ruler', 'm'))
        return ruler.kind === 'ruler' ? ruler.items.map((x) => [x.low, x.high]) : []
      }
      const fallback = bands(undefined)
      expect([
        bands([
          ['abs(value - aim) > 0.03', 'warning'],
          ['1', 'good'],
        ]),
        bands([['abs(value / aim - 1) > 0.25', 'warning']]),
        bands([['within(value, aim - 0.1, aim + 0.05)', 'good']]),
        bands([['value > aim', 'warning']]),
        bands([['sum(amount) > 0', 'warning']]),
      ]).toEqual([
        [
          [0.47, 0.53],
          [0.07, 0.13],
          [0.07, 0.13],
          [0.27, 0.33],
        ],
        [
          [0.375, 0.625],
          [0.075, 0.125],
          [0.075, 0.125],
          [0.225, 0.375],
        ],
        [
          [0.4, 0.55],
          [0, 0.15],
          [0, 0.15],
          [0.2, 0.35],
        ],
        fallback,
        fallback,
      ])
    })

    it('期間條 → 一段一欄，今天那一段選取，不另寫一行', () => {
      const per = plotOf(viewOf(ENV, FLOW, 'periods', 'l'))
      if (per.kind !== 'periods') throw new Error('periods')
      expect([
        per.items.length > 0,
        per.items.filter((x) => x.selected).length,
        'note' in (per.items[0] ?? {}),
      ]).toEqual([true, 1, false])
    })

    it('報表 → 每月一段的多一段期間的切換，預設看今年；表不寫名稱', () => {
      const [head, table] = viewOf(ENV, PNL, 'report', 'full')
      expect([
        head?.ui === 'period' && head.name,
        table?.ui === 'table' && 'name' in table.table,
      ]).toEqual(['2026 年', false])
    })

    it('表帶著記著的排序與選取 → 照那一欄與方向排、標出選取的列；報表的欄名不能排序、順序不變，只標出選取的列', () => {
      const tableOf = (sections: Section[]): ResultTableProps => {
        const found = sections.find((x) => x.ui === 'table')
        if (found?.ui !== 'table') throw new Error('table')
        return found.table
      }
      const plain = tableOf(viewOf(ENV, PNL, 'table', 'full'))
      const first = plain.rows[0]?.key ?? ''
      const kept = { dir: 'ascending' as const, selected: first, sort: 0 }
      const sorted = tableOf(viewOf(ENV, PNL, 'table', 'full', { table: kept }))
      const report = tableOf(viewOf(ENV, PNL, 'report', 'full', { table: kept }))
      const picked = (t: ResultTableProps): string[] =>
        t.rows.filter((r) => r.selected).map((r) => r.key)
      expect([
        plain.sort,
        [sorted.sort, sorted.dir],
        sorted.rows.map((r) => r.name),
        picked(sorted),
        [plain.fixed, report.fixed, report.sort],
        report.rows.map((r) => r.key),
        picked(report),
      ]).toEqual([
        undefined,
        [0, 'ascending'],
        plain.rows.map((r) => r.name).sort((a, b) => a.localeCompare(b, ENV.locale)),
        [first],
        [undefined, true, undefined],
        tableOf(viewOf(ENV, PNL, 'report', 'full')).rows.map((r) => r.key),
        [first],
      ])
    })
  })

  describe('cardOf', () => {
    it('視角不能用 → 用預設的，大小照它；鏡頭不見了 → 寫已經刪除；編輯中 → 多移除', () => {
      const card = cardOf(ENV, { id: 'c1', lens: '@netWorth', size: 'l', view: 'bars' })
      const gone = cardOf(
        ENV,
        { id: 'c2', lens: 'nope', size: 'm', view: 'bars' },
        { editing: true },
      )
      expect([
        card.view,
        card.size,
        card.name,
        card.on?.how,
        gone.name,
        gone.missing,
        gone.edit?.remove.name,
      ]).toEqual([
        'figure',
        's',
        '淨值',
        { topic: '@netWorth', type: 'how' },
        '這個鏡頭已經刪除',
        true,
        '移除這張卡',
      ])
    })

    it('資訊卡帶著記著的排序 → 卡裡的表照它排', () => {
      const card = cardOf(
        ENV,
        { id: 'c1', lens: '@flowMonthly', size: 'xl', view: 'table' },
        { table: { dir: 'descending', sort: 1 } },
      )
      const found = card.body.find((x) => x.ui === 'table')
      expect(found?.ui === 'table' && [card.view, found.table.sort, found.table.dir]).toEqual([
        'table',
        1,
        'descending',
      ])
    })
  })

  describe('pinnedCardOf', () => {
    it('釘選的卡 → 只用四欄寬的大小', () => {
      expect(
        pinnedCardOf(ENV, { id: 'p', lens: '@flowMonthly', size: 's', view: 'bars' }).size,
      ).toBe('m')
    })
  })

  describe('previewOf', () => {
    it('一個值 → 數字；分組 → 前幾名的名稱', () => {
      expect(
        seen([
          previewOf(ENV, ENV.evaluator.lensById('@netWorth')),
          previewOf(ENV, { ...PNL, by: ['level'] }),
        ]),
      ).toEqual(['203,896', '薪資、居住、娛樂'])
    })
  })
})
