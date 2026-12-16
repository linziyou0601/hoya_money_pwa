/** panels.ts 的測試：紀錄、科目、分類帳、規則與一條規則、鏡頭與檢視器、面板與它的事件、進展、同步與備份、單位與資料源、一個單位、市場的 K 線、指標與燈號，與排好之後的寫入和那一頁的狀態 */

import { describe, expect, it } from 'vitest'

import type { LiveBars, PanelState } from '@/types/app'
import type { Ledger, Rule } from '@/types/ledger'
import type { Grain, Lens } from '@/types/lens'
import type { PageView } from '@/types/page'
import type { GroupSection, Section } from '@/types/sections'
import type { SourceAsk } from '@/types/widgets'
import type { Board } from '@/types/world'

import { say } from '@/__fixtures__/say'
import { lensLedger, lensMarket, TODAY } from '@/__fixtures__/smallLedger'
import { seen, widgetEnv } from '@/__fixtures__/widgetEnv'
import { BUILTIN } from '@/constants/builtinLenses'
import { hasParams, isSystemLens } from '@/utils/lens/lensSpec'
import { add } from '@/utils/write/write'

import {
  backupRow,
  boardsEvent,
  boardsPanel,
  daySection,
  entriesPanel,
  lensesPanel,
  lensPage,
  lensSections,
  lensUses,
  marketPanel,
  marketUnitOf,
  nextOf,
  nodeLedger,
  nodesPanel,
  panelEvent,
  progressPanel,
  reorderWrites,
  rulePage,
  rulesPanel,
  syncPanel,
  systemLenses,
  unitPage,
  unitsPanel,
  weekdayOf,
} from '../panels'
import { starterLedger } from '../seeds'

/** 虛構的帳本 */
const LEDGER = lensLedger()

/** 虛構的帳本的環境 */
const ENV = widgetEnv(LEDGER)

/** 帳本多每個月的支出與餐飲每月預算的鏡頭的環境 */
const MORE = widgetEnv(
  withLenses(LEDGER, [
    {
      by: ['month'],
      id: 'out',
      in: 'TWD',
      name: '每個月的支出',
      take: 'sum(amount)',
      where: { held: false, kinds: ['outflow'] },
    },
    {
      aim: 800,
      by: ['month'],
      id: 'bud',
      in: 'TWD',
      name: '餐飲每月預算',
      show: 'budget',
      take: 'sum(amount)',
      where: { under: ['food'] },
    },
  ]),
)

/** 統計與島上的面板 */
const BOARDS: Board[] = [
  { cards: [{ id: 'stats-1', lens: 'out', size: 'm', view: 'bars' }], id: 'stats', name: '統計' },
  { cards: [], id: 'island', name: '島上' },
]

/** 啟用的證交所與匯率、停用的雅虎 */
const SOURCED = widgetEnv({
  ...LEDGER,
  sources: [
    { key: 'frankfurter', on: true, rank: 1 },
    { key: 'twse', on: true, rank: 2 },
    { key: 'yahoo', on: false, rank: 3 },
  ],
})

/** 手機與電腦各存的一份備份 */
const BACKUPS = [
  { at: '2026-11-15T09:30:00.000Z', device: '手機', entries: 30, key: 'old' },
  { at: '2026-12-06T13:20:00.000Z', device: '電腦', entries: 41, key: 'new' },
]

/** 最後一個階段沒有週期的健身房 */
const GYM: Rule = {
  id: 'gym',
  name: '健身房',
  phases: [
    {
      lines: [{ amount: 999, from: 'bankA', to: 'fun', unit: 'TWD' }],
      rrule: 'FREQ=MONTHLY;BYMONTHDAY=5',
      since: '2026-01-05',
    },
    { lines: [{ amount: 999, from: 'bankA', to: 'fun', unit: 'TWD' }], since: '2026-11-01' },
  ],
}

/** 每一個階段都沒有週期的交易範本 */
const TWO_TEMPLATES: Rule = {
  id: 'tpl2',
  name: '兩段的範本',
  phases: [
    { lines: [{ amount: 65, from: 'bankA', to: 'food', unit: 'TWD' }], since: '2026-01-01' },
    { lines: [{ amount: 70, from: 'bankA', to: 'food', unit: 'TWD' }], since: '2026-11-01' },
  ],
}

/** 由 11/15 起換成每月 15 日的規則 */
const TWO_PHASES: Rule = {
  id: 'two',
  name: '兩個階段',
  phases: [
    {
      lines: [{ amount: 300, from: 'bankA', to: 'fun', unit: 'TWD' }],
      rrule: 'FREQ=MONTHLY;BYMONTHDAY=1',
      since: '2026-09-01',
    },
    {
      lines: [{ amount: 400, from: 'bankA', to: 'fun', unit: 'TWD' }],
      rrule: 'FREQ=MONTHLY;BYMONTHDAY=15',
      since: '2026-11-15',
    },
  ],
}

/**
 * 帳本多幾個鏡頭，照寫入的新增。
 * @param ledger 帳本
 * @param lenses 鏡頭
 * @returns 新的帳本
 */
function withLenses(ledger: Ledger, lenses: Lens[]): Ledger {
  return lenses.reduce((l, x) => {
    const r = add(l, 'lens', x, BUILTIN)
    if (!('ledger' in r)) throw new Error(JSON.stringify(r.problems))
    return r.ledger
  }, ledger)
}

/**
 * 一頁裡鍵是那一個的一段。
 * @param page 一頁的屬性
 * @param key 鍵
 * @returns 那一段，沒有時是沒有
 */
function piece(page: PageView, key: string): Section | undefined {
  return page.body.find((x) => x.key === key)
}

/**
 * 一頁裡鍵是那一個的收合的一段。
 * @param page 一頁的屬性
 * @param key 鍵
 * @returns 收合的一段，沒有那一段或那一段是別種時是沒有
 */
function groupOf(page: PageView, key: string): GroupSection | undefined {
  const x = piece(page, key)
  return x?.ui === 'group' ? x : undefined
}

/**
 * 畫面上問到的 K 棒：虛構的市場答的那個單位的每一天一根。
 * @param code 單位的代號
 * @param grain 一根多長
 * @returns 畫面上的 K 棒
 */
function liveOf(code: string, grain: Grain = 'week'): LiveBars {
  const unit = LEDGER.units.find((u) => u.code === code)
  const bars = lensMarket().bars?.(unit?.market ?? '', unit?.symbol ?? '') ?? []
  return { code, grain, reply: { bars } }
}

/**
 * 紀錄裡一天一段的那幾段。
 * @param page 一頁的屬性
 * @returns 每一天的一段
 */
function days(page: PageView): GroupSection[] {
  return page.body.filter((x): x is GroupSection => x.ui === 'group' && x.key !== 'due')
}

describe('panels.ts', () => {
  describe('lensSections', () => {
    it('多預算與純計算的鏡頭 → 每一種用途一段、其餘是純計算，沒有鏡頭的段也列出', () => {
      expect(lensSections(MORE).map(([key, name, ls]) => [key, name, ls.length])).toEqual([
        ['goal', '目標', 0],
        ['signal', '燈號', 0],
        ['budget', '預算', 1],
        ['checkpoint', '對帳點', 0],
        ['plain', '純計算', 1],
      ])
    })
  })

  describe('systemLenses', () => {
    it('內建的鏡頭 → 只列系統的、不帶參數的', () => {
      const system = systemLenses(MORE)
      expect([
        system.length > 0,
        system.every((l) => isSystemLens(l.id)),
        system.some((l) => hasParams(l)),
      ]).toEqual([true, true, false])
    })
  })

  describe('lensUses', () => {
    it('可以選的用途 → 目標、燈號、預算、對帳點', () => {
      expect(lensUses()).toEqual(['goal', 'signal', 'budget', 'checkpoint'])
    })
  })

  describe('daySection', () => {
    it('一天的卡 → 淡的小標、不能收合，數量是卡的張數', () => {
      const s = daySection('2026-12-07', '12/07', { cards: [{ key: 'a', name: 'a' }] })
      expect([s.heading, s.count, 'on' in s]).toEqual([true, 1, false])
    })
  })

  describe('weekdayOf', () => {
    it('2026-12-07 → 照語系的星期一', () => {
      expect(weekdayOf(ENV, '2026-12-07')).toBe('週一')
    })
  })

  describe('entriesPanel', () => {
    // 這個月的紀錄
    const DEC = entriesPanel(ENV)

    it('這個月 → 標題列是日曆與記一筆，期間的切換、到期的、一天一段新的在上面，合計是收入減支出', () => {
      const month = piece(DEC, 'month')
      expect([
        DEC.name,
        DEC.actions.map((a) => a.name),
        month?.ui === 'period' ? [month.name, month.on.prev] : null,
        groupOf(DEC, 'due')?.count,
        days(DEC).map((g) => [g.key, g.total?.value]),
      ]).toEqual([
        '紀錄',
        ['日曆', '記一筆'],
        ['2026 年 12 月', { type: 'month', value: '2026-11' }],
        1,
        [
          ['2026-12-31', -800],
          ['2026-12-20', -1000],
          ['2026-12-02', -500],
          ['2026-12-01', -1000],
        ],
      ])
    })

    it('上個月的結餘 → 照核心的統計，同一筆不在發生與歸帳的兩天各算一次', () => {
      const s = piece(entriesPanel(ENV, { month: '2026-11' }), 'summary')
      expect(seen(s?.ui === 'total' ? [s.amount?.value, s.note] : null)).toEqual([
        54365,
        '收入 60,030・支出 5,665',
      ])
    })

    it('到期的那一張 → 名稱是規則的、說明是哪一期，整張按了打開入帳那一期', () => {
      const c = groupOf(DEC, 'due')?.cards?.[0]
      expect([c?.name, c?.note, c?.act ?? null, c?.on?.press]).toEqual([
        '薪資',
        '12/05 那一期',
        null,
        { day: '2026-12-05', rule: 'salary', type: 'realize' },
      ])
    })

    it('網路年繳分攤到每個月 → 發生的那一天畫整筆寫分幾個月，歸帳的那一天只算那一天的寫發生的日', () => {
      const oct = days(entriesPanel(ENV, { month: '2026-10' }))
      const at = oct.find((g) => g.key === '2026-10-01')?.cards?.find((c) => c.key === 'e2')
      const on = days(DEC).find((g) => g.key === '2026-12-01')?.cards?.[0]
      expect(
        seen([
          [at?.amount?.value, at?.minor],
          [on?.key, on?.amount?.value, on?.minor],
        ]),
      ).toEqual([
        [-12000, '虛構銀行活存・分 12 個月'],
        ['e2@2026-12-01', -1000, '虛構銀行活存・發生 10/01'],
      ])
    })

    it('上個月 → 沒有到期的那一段，只有轉帳的那一天沒有合計，一天的那一段是小字、不能收合、帶卡', () => {
      const nov = entriesPanel(ENV, { closed: ['2026-11-05'], month: '2026-11' })
      const g = days(nov).find((x) => x.key === '2026-11-05')
      expect([
        nov.body.some((x) => x.key === 'due'),
        days(nov).length,
        'total' in (days(nov).find((x) => x.key === '2026-11-28') ?? {}),
        [g?.total?.value, g?.heading, g && 'on' in g, g && 'cards' in g],
      ]).toEqual([false, 13, false, [60000, true, false, true]])
    })

    it('這個月的摘要與沒有交易的月份 → 大字寫帶正負號的結餘、下面寫收入與支出，沒有交易的月份沒有', () => {
      const s = piece(DEC, 'summary')
      expect(
        seen([
          s?.ui === 'total' ? [s.ui, s.name, s.amount?.value, s.amount?.balance, s.note] : null,
          piece(entriesPanel(ENV, { month: '2025-01' }), 'summary') ?? null,
        ]),
      ).toEqual([['total', '這個月的結餘', -3300, true, '收入 0・支出 3,300'], null])
    })

    it('沒有交易的月份 → 空的狀態帶記一筆', () => {
      const x = entriesPanel(ENV, { month: '2025-01' }).body.at(-1)
      expect(x?.ui === 'empty' ? [x.ui, x.name, x.action?.on.press] : null).toEqual([
        'empty',
        '這個月沒有交易',
        { type: 'new' },
      ])
    })

    it('日曆 → 標題列多一顆按下的日曆，日曆換掉月份的切換，沒有選時列今天，選了一天只列那一天', () => {
      const cal = entriesPanel(ENV, { view: 'calendar' })
      const aDay = DEC.body.find((x) => x.ui === 'group' && x.heading)?.key ?? ''
      const picked = entriesPanel(ENV, { day: aDay, view: 'calendar' })
      const c = piece(cal, 'calendar')
      expect([
        cal.body.map((x) => x.ui).slice(0, 1),
        [DEC.actions[0], cal.actions[0]].map((a) => [
          a?.key,
          a?.iconOnly,
          a?.pressed ?? false,
          a?.on.press,
        ]),
        c?.ui === 'calendar' ? [c.calendar.picked, c.calendar.on.pick] : null,
        picked.body
          .filter((x) => x.ui === 'group' && x.heading)
          .map((x) => x.key)
          .join(''),
      ]).toEqual([
        ['calendar'],
        [
          ['view', true, false, { type: 'view', value: 'calendar' }],
          ['view', true, true, { type: 'view', value: 'list' }],
        ],
        ['2026-12-07', { type: 'day' }],
        aDay,
      ])
    })
  })

  describe('nodesPanel', () => {
    // 帳戶那一邊與收起收入的分類那一邊
    const HELD = nodesPanel(ENV)
    const REASON = nodesPanel(ENV, { closed: ['income'], side: 'reason' })

    it('帳戶那一邊 → 合計是照計入比例的淨值，每一個最上層一段寫餘額', () => {
      const total = piece(HELD, 'total')
      expect([
        total?.ui === 'total' ? [total.name, total.amount?.value] : null,
        ['assets', 'liab'].map((k) => {
          const g = groupOf(HELD, k)
          return [g?.name, g?.count, g?.total?.value]
        }),
      ]).toEqual([
        ['淨值', 203896],
        [
          ['資產', 12, 306293],
          ['負債', 4, -97397],
        ],
      ])
    })

    it('新帳本還沒有科目與交易 → 兩邊都列出每一個最上層，各是空的一段', () => {
      const fresh = widgetEnv(starterLedger(say, 'zh-TW'))
      const groups = (page: PageView): Array<[string, number | undefined]> =>
        page.body.flatMap((x) => (x.ui === 'group' ? [[x.name, x.count]] : []))
      expect([groups(nodesPanel(fresh)), groups(nodesPanel(fresh, { side: 'reason' }))]).toEqual([
        [
          ['資產', 0],
          ['負債', 0],
        ],
        [
          ['收入', 0],
          ['支出', 0],
        ],
      ])
    })

    it('封存了日圓現金 → 原來那一段裡沒有它，收進最後一段封存的科目、預設收起，展開之後是淡掉的一列；淨值仍然連同它、和核心的淨值相同', () => {
      const hid = widgetEnv({
        ...LEDGER,
        nodes: LEDGER.nodes.map((n) => (n.id === 'cashJPY' ? { ...n, hidden: true } : n)),
      })
      const panel = nodesPanel(hid)
      const groups = panel.body.filter((x): x is GroupSection => x.ui === 'group')
      const last = groups.at(-1)
      const opened = nodesPanel(hid, { closed: ['archived'] }).body.at(-1)
      const total = piece(panel, 'total')
      const net = hid.evaluator.resultOf(hid.evaluator.lensById('@netWorth')).value ?? 0
      expect([
        groups.slice(0, -1).some((g) => (g.rows ?? []).some((r) => r.key === 'cashJPY')),
        [last?.key, last?.name, last?.open],
        (opened?.ui === 'group' ? (opened.rows ?? []) : []).map((r) => [r.key, r.away]),
        HELD.body.some((x) => x.key === 'archived'),
        Math.round(total?.ui === 'total' ? (total.amount?.value ?? 0) : 0),
      ]).toEqual([
        false,
        ['archived', '封存的科目', false],
        [['cashJPY', true]],
        false,
        Math.round(net),
      ])
    })

    it('分類那一邊 → 這個月是 0 的科目收進最後一段，預設收起，按了展開一個一列', () => {
      const zero = nodesPanel(ENV, { side: 'reason' })
      const opened = nodesPanel(ENV, { closed: ['zero'], side: 'reason' })
      const last = (p: PageView): GroupSection | undefined => {
        const x = p.body.at(-1)
        return x?.ui === 'group' ? x : undefined
      }
      const names = zero.body
        .filter((x): x is GroupSection => x.ui === 'group' && x.key !== 'zero')
        .flatMap((x) => (x.rows ?? []).map((r) => r.name))
      expect([
        last(zero)?.key,
        last(zero)?.name,
        last(zero)?.open,
        names.some((n) => ['醫療', '其他收入'].includes(n)),
        last(opened)?.open,
        (last(opened)?.rows ?? []).map((r) => r.name).includes('醫療'),
        HELD.body.some((x) => x.key === 'zero'),
      ]).toEqual(['zero', '金額是 0 的科目', false, false, true, true, false])
    })

    it('有下層的現金 → 那一列帶箭頭，按了收合；收起時底下的列不畫、一段的數量照舊；沒有下層的沒有箭頭', () => {
      const shut = nodesPanel(ENV, { closed: ['cashG'] })
      const rows = (p: PageView): NonNullable<GroupSection['rows']> =>
        groupOf(p, 'assets')?.rows ?? []
      const cash = (p: PageView) => rows(p).find((r) => r.key === 'cashG')
      const open = rows(HELD)
      const at = open.findIndex((r) => r.key === 'cashG')
      const depth = cash(HELD)?.depth ?? 0
      const under = open
        .slice(at + 1)
        .filter((_, k, all) => all.slice(0, k + 1).every((x) => (x.depth ?? 0) > depth))
        .map((r) => r.key)
      const leaf = open.find((r) => r.key === under[0])
      expect([
        cash(HELD)?.twist?.open,
        cash(HELD)?.twist?.on.press,
        cash(shut)?.twist?.open,
        under.length > 0,
        rows(shut).some((r) => under.includes(r.key)),
        groupOf(shut, 'assets')?.count === groupOf(HELD, 'assets')?.count,
        leaf && 'twist' in leaf,
      ]).toEqual([true, { id: 'cashG', type: 'fold' }, false, true, false, true, false])
    })

    it('紀錄、科目、規則、鏡頭的頁首 → 新增只放圖示，名稱與快捷鍵 N 寫在提示', () => {
      expect(
        [entriesPanel(ENV), HELD, rulesPanel(ENV), lensesPanel(ENV)].map((b) => {
          const a = b.actions.find((x) => x.key === 'new')
          return [a?.name, a?.iconOnly, a?.shortcut]
        }),
      ).toEqual([
        ['記一筆', true, 'N'],
        ['新增科目', true, 'N'],
        ['新增規則', true, 'N'],
        ['新增鏡頭', true, 'N'],
      ])
    })

    it('分類那一邊 → 合計是這個月的結餘，支出是負的，收合的那一段不帶列', () => {
      const total = piece(REASON, 'total')
      expect([
        total?.ui === 'total' ? [total.name, total.amount?.value] : null,
        groupOf(REASON, 'expense')?.total?.value,
        'rows' in (groupOf(REASON, 'income') ?? {}),
      ]).toEqual([['這個月的結餘', -3300], -3300, false])
    })

    it('負債的樹 → 最上層底下的深度是 1，不畫樹的線，每一列記著它的上層', () => {
      const rows = groupOf(HELD, 'liab')?.rows ?? []
      expect([rows[0]?.depth, rows.some((r) => 'tree' in r), rows[0]?.parent]).toEqual([
        1,
        false,
        'liab',
      ])
    })
  })

  describe('nodeLedger', () => {
    // 分類帳的圖：種類、名稱、每一格的名稱與今天是第幾格，沒有圖時是沒有
    const chartOf = (
      page: PageView,
    ): { kind: string; labels: string[]; title: string; today: number | null } | null => {
      const x = piece(page, 'chart')
      return x?.ui === 'chart' && (x.chart.kind === 'line' || x.chart.kind === 'bars')
        ? {
            kind: x.chart.kind,
            labels: x.chart.labels,
            title: x.chart.title,
            today: x.chart.today ?? null,
          }
        : null
    }

    // 分類帳照月份分的每一段：名稱與幾筆
    const groupsOf = (page: PageView): Array<[string | undefined, number]> =>
      page.body
        .filter((x): x is GroupSection => x.ui === 'group' && Boolean(x.heading))
        .map((x) => [x.name, (x.rows ?? []).length])

    it('活存的分類帳 → 標題是科目的名稱，最上面是現在的餘額與位置，期間預設這個月，圖一天一格畫到期間裡最新的那一筆，只列這個月的', () => {
      const lg = nodeLedger(ENV, 'bankA')
      const head = piece(lg, 'head')
      const span = piece(lg, 'span')
      const chart = chartOf(lg)
      expect([
        lg.name,
        lg.lead,
        lg.actions[0]?.on.press,
        head?.ui === 'total' ? [head.ui, head.name, head.note] : null,
        span?.ui === 'period' ? [span.name, span.on.open] : null,
        chart ? [chart.kind, chart.title, chart.labels[0], chart.labels[19], chart.today] : null,
        groupsOf(lg),
        lg.pop,
      ]).toEqual([
        '虛構銀行活存',
        'back',
        { id: 'bankA', type: 'form' },
        ['total', '現在的餘額', ['資產 / 銀行']],
        ['2026 年 12 月', { card: 'ledger', type: 'open', what: 'span' }],
        ['line', '每一天的餘額', '12/01', '12/20', 6],
        [['2026 年 12 月', 1]],
        undefined,
      ])
    })

    it('期間選全部 → 圖一個月一格，由第一筆的那個月畫到最新的那一筆，每一筆照月份分段全部列出', () => {
      const lg = nodeLedger(ENV, 'bankA', { spans: { ledger: null } })
      const span = piece(lg, 'span')
      expect([
        span?.ui === 'period' ? [span.name, span.on.prev, span.on.next] : null,
        chartOf(lg),
        groupsOf(lg).reduce((a, [, n]) => a + n, 0),
      ]).toEqual([
        ['全部', undefined, undefined],
        {
          kind: 'line',
          labels: ['10 月', '11 月', '12 月', '2027 年 1 月'],
          title: '每個月底的餘額',
          today: 2,
        },
        28,
      ])
    })

    it('分類看上個月 → 最上面是那個月的合計，圖一天一格、沒有今天，只列那個月的', () => {
      const lg = nodeLedger(ENV, 'food', {
        spans: { ledger: { since: '2026-11-01', until: '2026-11-30' } },
      })
      const head = piece(lg, 'head')
      const chart = chartOf(lg)
      expect([
        head?.ui === 'total' ? [head.name, head.amount?.value] : null,
        chart ? [chart.kind, chart.title, chart.labels.length, chart.today] : null,
        groupsOf(lg),
      ]).toEqual([
        ['合計・2026 年 11 月', -670],
        ['bars', '每一天的合計', 30, null],
        [['2026 年 11 月', 3]],
      ])
    })

    it('分類看今年 → 圖一個月一格畫到這個月', () => {
      const lg = nodeLedger(ENV, 'food', {
        spans: { ledger: { since: '2026-01-01', until: '2026-12-31' } },
      })
      const chart = chartOf(lg)
      expect(chart ? [chart.title, chart.labels.length, chart.today] : null).toEqual([
        '每個月的合計',
        12,
        11,
      ])
    })

    it('期間裡沒有交易 → 期間的切換留著，下面寫這段期間沒有交易', () => {
      const lg = nodeLedger(ENV, 'food', {
        spans: { ledger: { since: '2031-01-01', until: '2031-01-31' } },
      })
      expect(lg.body.map((x) => [x.ui, 'name' in x ? x.name : null]).slice(1)).toEqual([
        ['period', '2031 年 1 月'],
        ['empty', '這段期間沒有交易'],
      ])
    })

    it('開著期間的挑選 → 彈出預設的期間與自訂，選取的是這個月', () => {
      const pop = nodeLedger(ENV, 'bankA', { open: 'span', spanCard: 'ledger' }).pop
      const picker = pop?.body[0]
      expect([
        pop?.key,
        pop?.dismiss,
        picker?.ui === 'span' ? picker.picker.options.find((x) => x.selected)?.key : null,
      ]).toEqual(['span', { card: 'ledger', type: 'open', what: 'span' }, 'month'])
    })
  })

  describe('rulesPanel', () => {
    // 這本帳的規則
    const RULES = rulesPanel(ENV)

    it('這本帳的規則 → 最上面淡的小標與這個月的時間軸，下面定期的一段、交易範本一段', () => {
      expect([
        RULES.body.slice(0, 2).map((x) => [x.ui, 'name' in x ? x.name : null]),
        RULES.body
          .slice(2)
          .map((x) => (x.ui === 'group' ? [x.name, (x.cards ?? []).map((c) => c.name)] : null)),
      ]).toEqual([
        [
          ['heading', '這個月要入帳的'],
          ['timeline', null],
        ],
        [
          ['定期的', ['薪資', '串流訂閱', '信貸']],
          ['交易範本', ['兩杯咖啡']],
        ],
      ])
    })

    it('規則的時間軸 → 這個月的第一天到最後一天與今天，薪資的那一期數字照每一期的列', () => {
      const tl = piece(RULES, 'month')
      const salary = LEDGER.rules.find((r) => r.id === 'salary')
      expect(
        tl?.ui === 'timeline'
          ? [
              tl.timeline.from,
              tl.timeline.to,
              tl.timeline.today,
              tl.timeline.events.filter((e) => e.name === '薪資').map((e) => [e.day, e.value]),
            ]
          : null,
      ).toEqual([
        '2026-12-01',
        '2026-12-31',
        TODAY,
        [['2026-12-05', salary?.phases.at(-1)?.lines[0]?.amount]],
      ])
    })

    it('交易範本的卡 → 沒有圖釘', () => {
      expect(
        groupOf(RULES, 'templates')?.cards?.find((c) => c.key === 'coffee')?.act,
      ).toBeUndefined()
    })

    it('最後一個階段沒有週期的健身房與都沒有週期的範本 → 健身房寫暫停放在定期的，範本放在交易範本寫從哪裡到哪裡', () => {
      const g = widgetEnv({ ...LEDGER, rules: [...LEDGER.rules, GYM, TWO_TEMPLATES] })
      const panel = rulesPanel(g)
      expect([
        groupOf(panel, 'cycles')
          ?.cards?.find((c) => c.key === 'gym')
          ?.note?.split('・')[0] ?? null,
        (groupOf(panel, 'templates')?.cards ?? []).some((c) => c.key === 'gym'),
        groupOf(panel, 'templates')
          ?.cards?.find((c) => c.key === 'tpl2')
          ?.note?.split('・')[0] ?? null,
        (groupOf(rulePage(g, 'tpl2'), 'phases')?.rows ?? []).map((c) => c.note?.split('・')[0]),
      ]).toEqual(['暫停', false, '虛構銀行活存 → 餐飲', ['交易範本', '交易範本']])
    })
  })

  describe('rulePage', () => {
    it('薪資 → 最上面是這條規則，下面到期的、接下來的三期與過去的每一期，沒有階段那一段', () => {
      const page = rulePage(ENV, 'salary')
      expect([
        page.body.map((x) => x.key),
        ['due', 'ahead', 'past'].map((k) => (groupOf(page, k)?.rows ?? []).map((r) => r.name)),
      ]).toEqual([
        ['head', 'due', 'ahead', 'past'],
        [['12/05'], ['2027/01/05', '2027/02/05', '2027/03/05'], ['11/05', '10/05']],
      ])
    })

    it('健身房暫停 → 暫停的階段在它開始的那一天插一列起暫停，照日子排進過去，沒有接下來的那一段', () => {
      const gp = rulePage(widgetEnv({ ...LEDGER, rules: [...LEDGER.rules, GYM] }), 'gym')
      expect([
        gp.body.map((x) => x.key),
        (groupOf(gp, 'past')?.rows ?? []).slice(0, 3).map((r) => [r.name, r.note?.split('・')[0]]),
      ]).toEqual([
        ['head', 'due', 'past'],
        [
          ['11/01 起暫停', '第 2 個階段'],
          ['09/05', '第 1 個階段'],
          ['08/05', '第 1 個階段'],
        ],
      ])
    })

    it('有不只一個階段 → 每一期的說明寫第幾個階段與那一個階段的週期', () => {
      const tp = rulePage(widgetEnv({ ...LEDGER, rules: [...LEDGER.rules, TWO_PHASES] }), 'two')
      expect(
        ['due', 'past'].map((k) =>
          (groupOf(tp, k)?.rows ?? []).map((r) => [
            r.name,
            (r.note ?? '').split('・').slice(0, 2).join('・'),
          ]),
        ),
      ).toEqual([
        [['11/15', '第 2 個階段・每月 15 日']],
        [
          ['11/01', '第 1 個階段・每月 1 日'],
          ['10/01', '第 1 個階段・每月 1 日'],
          ['09/01', '第 1 個階段・每月 1 日'],
        ],
      ])
    })
  })

  describe('lensesPanel', () => {
    it('多預算與純計算的鏡頭 → 照用途分段，系統的在最後、收起，列寫用途與用在哪幾個面板與預設的視角', () => {
      const lens = lensesPanel(MORE, { boards: BOARDS })
      const out = groupOf(lens, 'plain')?.rows?.find((r) => r.key === 'out')
      expect(
        seen([
          lens.body.map((x) => [x.key, x.ui === 'group' ? x.open : null]),
          [out?.name, out?.note, out?.value, out?.on?.press],
          groupOf(lens, 'budget')?.rows?.find((r) => r.key === 'bud')?.note,
        ]),
      ).toEqual([
        [
          ['budget', true],
          ['plain', true],
          ['system', false],
        ],
        ['每個月的支出', '純計算・統計', '3,300', { id: 'out', type: 'lens' }],
        '預算',
      ])
    })

    it('沒有自己的鏡頭 → 空的狀態，系統的那一段仍然在', () => {
      expect(lensesPanel(ENV).body.map((x) => x.ui)).toEqual(['empty', 'group'])
    })

    it('系統的 → 沒有參數的內建鏡頭，K 線的指標與技術分析的燈號不列', () => {
      const keys = (groupOf(lensesPanel(ENV, { closed: ['system'] }), 'system')?.rows ?? []).map(
        (r) => r.key,
      )
      expect([keys.length, keys.filter((k) => k.startsWith('@ind_') || k === '@sig_hot')]).toEqual([
        BUILTIN.filter((l) => !hasParams(l)).length,
        [],
      ])
    })

    it('目標的鏡頭與規則都刪了 → 目標那一段的列有走到哪裡的長條，頁首的新增是一般的只有圖示的按鈕，空的狀態裡同一個動作寫名稱、是主要的', () => {
      const ge = widgetEnv({
        ...LEDGER,
        lenses: [
          {
            aim: 200000,
            from: '@netWorth',
            id: 'goal_nw1',
            in: 'TWD',
            name: '淨值 20 萬',
            show: 'goal',
            take: 'worth()',
            test: [['value >= aim', 'good']],
          },
        ],
      })
      const goal = groupOf(lensesPanel(ge), 'goal')?.rows?.[0]
      const empty = piece(rulesPanel(widgetEnv({ ...LEDGER, rules: [] })), 'empty')
      expect([
        goal ? 'meter' in goal : null,
        entriesPanel(ENV).actions[0]?.kind ?? null,
        empty?.ui === 'empty' ? [empty.action?.kind, empty.action?.iconOnly] : null,
      ]).toEqual([true, null, ['primary', false]])
    })

    it('只有一個對帳點 → 對帳點那一段，列按了打開它那一頁', () => {
      const only = widgetEnv({
        ...LEDGER,
        lenses: [
          {
            aim: { '2026-12-01': 100 },
            id: 'cp',
            in: 'TWD',
            name: '活存對帳',
            show: 'checkpoint',
            take: 'balance()',
            test: [
              ['abs(value - aim) < 1', 'good'],
              ['1', 'critical'],
            ],
            where: { under: ['bankA'] },
          },
        ],
      })
      const b = lensesPanel(only)
      expect([
        b.body.map((x) => x.key),
        (groupOf(b, 'checkpoint')?.rows ?? []).map((r) => [r.name, r.on?.press]),
      ]).toEqual([['checkpoint', 'system'], [['活存對帳', { id: 'cp', type: 'lens' }]]])
    })
  })

  describe('lensPage', () => {
    it('每個月的支出、預算與系統的淨值 → 返回、怎麼算與修改，最上面一排視角，用途與放在哪幾個面板', () => {
      const one = lensPage(MORE, 'out', { boards: BOARDS })
      const view = piece(one, 'view')
      const bud = piece(lensPage(MORE, 'bud', { boards: BOARDS }), 'view')
      const places = piece(one, 'places')
      expect([
        one.lead,
        one.actions.map((a) => a.key),
        lensPage(MORE, '@netWorth', { boards: BOARDS }).actions.map((a) => a.key),
        one.body.map((x) => x.ui),
        view?.ui === 'switch' ? view.options.map((o) => o.key) : null,
        bud?.ui === 'switch' ? bud.options[0]?.key : null,
        places?.ui === 'choice'
          ? [places.multi, places.options.map((o) => [o.name, o.selected ?? false, o.on?.press])]
          : null,
      ]).toEqual([
        'back',
        ['how', 'form'],
        ['how'],
        ['switch', 'figures', 'plot', 'say', 'choice'],
        ['spark', 'bars', 'line', 'area', 'periods', 'table', 'entries'],
        'ring',
        [
          true,
          [
            ['統計', true, { board: 'stats', lens: 'out', type: 'place', value: false }],
            ['島上的釘選', false, { board: 'island', lens: 'out', type: 'place', value: true }],
          ],
        ],
      ])
    })

    it('換成表的視角 → 那一種的內容', () => {
      expect(
        lensPage(MORE, 'out', { boards: BOARDS, view: 'table' }).body.map((x) => x.ui),
      ).toContain('table')
    })

    it('表的視角、那一頁記著排序 → 表照那一欄與方向排', () => {
      const page = lensPage(MORE, 'out', {
        boards: BOARDS,
        tables: { lens: { dir: 'ascending', sort: 1 } },
        view: 'table',
      })
      const found = piece(page, 'table')
      expect(found?.ui === 'table' && [found.table.sort, found.table.dir]).toEqual([1, 'ascending'])
    })

    it('換成交易清單 → 期間預設今天所在的那一段，開期間的挑選時選取的是這個月', () => {
      const list = lensPage(MORE, 'out', { boards: BOARDS, open: 'span', view: 'entries' })
      const span = piece(list, 'span')
      const picker = list.pop?.body[0]
      expect([
        span?.ui === 'period' ? span.name : null,
        list.body.some((x) => x.ui === 'group' && (x.cards ?? []).length > 0),
        picker?.ui === 'span' ? picker.picker.options.find((x) => x.selected)?.key : null,
      ]).toEqual(['2026 年 12 月', true, 'month'])
    })
  })

  describe('boardsPanel', () => {
    it('統計的面板 → 標題列右邊是切換的下拉，下面是資訊卡的格子，每一張按了打開檢視器、旁邊一顆怎麼算', () => {
      const b = boardsPanel(MORE, BOARDS)
      const board = b.body.find((x) => x.ui === 'board')
      expect([
        [
          b.pick?.name,
          b.pick?.options.filter((o) => o.selected).length,
          ...b.body.map((x) => x.ui),
        ],
        board?.ui === 'board'
          ? board.cards.map((c) => [c.name, c.size, c.view, c.on?.press, c.on?.how])
          : null,
      ]).toEqual([
        ['面板', 1, 'board'],
        [['每個月的支出', 'm', 'bars', { id: 'out', type: 'lens' }, { topic: 'out', type: 'how' }]],
      ])
    })

    it('編輯中 → 頁首是只有圖示的刪除這個面板、完成與停用的新增面板，多面板的名稱、每一張卡的換視角換大小與移除，最下面只有加一張卡；島上編輯中頁首沒有刪除，沒有卡時是空的', () => {
      const ed = boardsPanel(MORE, BOARDS, { editing: true })
      const card = ed.body.find((x) => x.ui === 'board')
      const edit = card?.ui === 'board' ? card.cards[0]?.edit : undefined
      const buttons = piece(ed, 'boardActions')
      expect([
        ed.actions.map((a) => [
          a.name,
          a.icon,
          a.kind ?? null,
          a.iconOnly ?? false,
          a.disabled ?? false,
          a.on.press,
        ]),
        ed.body.map((x) => x.ui),
        [edit?.views.map((v) => v.key), edit?.sizes.map((z) => z.key), edit?.remove.on.press],
        buttons?.ui === 'buttons' ? buttons.actions.map((a) => a.key) : null,
        boardsPanel(MORE, BOARDS, { board: 'island', editing: true }).actions.map((a) => a.key),
        boardsPanel(MORE, BOARDS, { board: 'island' }).body.map((x) => x.ui),
      ]).toEqual([
        [
          ['刪除這個面板', 'ph:trash', 'danger', true, false, { type: 'dropBoard' }],
          ['完成', 'ph:check', 'primary', true, false, { type: 'editBoard' }],
          ['新增面板', 'ph:plus', null, true, true, { type: 'newBoard' }],
        ],
        ['input', 'board', 'buttons'],
        [
          ['spark', 'bars', 'line', 'area', 'periods', 'table', 'entries'],
          ['w', 'm', 'l', 'xl', 'full'],
          { id: 'stats-1', remove: true, type: 'card' },
        ],
        ['addCard'],
        ['editBoard', 'newBoard'],
        ['empty'],
      ])
    })

    it('面板記著一張卡的表的排序 → 那一張卡裡的表照它排', () => {
      const boards: Board[] = [
        { cards: [{ id: 'c1', lens: 'out', size: 'xl', view: 'table' }], id: 'stats', name: '統計' },
      ]
      const b = boardsPanel(MORE, boards, { tables: { c1: { dir: 'ascending', sort: 0 } } })
      const board = b.body.find((x) => x.ui === 'board')
      const found = board?.ui === 'board' ? board.cards[0]?.body.find((x) => x.ui === 'table') : null
      expect(found?.ui === 'table' && [found.table.sort, found.table.dir]).toEqual([0, 'ascending'])
    })
  })

  describe('nextOf', () => {
    it('board2 與 board7 → 下一個號碼是 8', () => {
      expect(nextOf(['stats', 'board2', 'board7'])).toBe(8)
    })
  })

  describe('boardsEvent', () => {
    it('新增面板與刪除島上 → 新的面板是空的、在編輯中，島上那一個不能刪', () => {
      const added = boardsEvent(BOARDS, {}, { type: 'newBoard' }, ENV)
      const kept = boardsEvent(BOARDS, { board: 'island' }, { type: 'dropBoard' }, ENV)
      expect([added?.boards.at(-1), added?.page, kept?.boards.length]).toEqual([
        { cards: [], id: 'board1', name: '新的面板' },
        { board: 'board1', editing: true },
        2,
      ])
    })
  })

  describe('progressPanel', () => {
    // 進展
    const PROG = progressPanel(ENV)

    it('進展 → 最上面時代與財務自由，燈號、任務、成就卡、科技樹各一段，只展開燈號與任務，按了展開的成就卡放在成就卡的欄位', () => {
      const head = piece(PROG, 'head')
      const cards = groupOf(progressPanel(ENV, { closed: ['cards'] }), 'cards')
      expect([
        PROG.body.map((x) => x.key),
        head?.ui === 'progress-head'
          ? [
              head.head.era.name,
              head.head.era.value,
              head.head.freedom.name,
              typeof head.head.freedom.value,
            ]
          : null,
        ['signals', 'tasks', 'cards', 'tech'].map((k) => groupOf(PROG, k)?.open),
        [cards && 'prizes' in cards, cards?.prizes?.length],
      ]).toEqual([
        ['head', 'signals', 'tasks', 'cards', 'tech'],
        ['時代', '第 2 級', '財務自由', 'number'],
        [true, true, false, false],
        [true, 120],
      ])
    })

    it('打開科技樹 → 底下是一張推導圖，數量是節點的個數', () => {
      const x = groupOf(progressPanel(ENV, { closed: ['tech'] }), 'tech')
      expect([x?.count, x && 'flow' in x, x?.flow?.nodes.length]).toEqual([
        ENV.world.tech.length,
        true,
        ENV.world.tech.length,
      ])
    })
  })

  describe('backupRow', () => {
    it('讀得出時間的備份 → 名稱是日子與時刻；時間不明的 → 名稱寫時間不明，其餘相同', () => {
      const dated = backupRow(ENV, BACKUPS[0] ?? { at: '', device: '', entries: 0, key: '' })
      const undated = backupRow(ENV, { at: '', device: '手機', entries: 30, key: 'x' })
      expect([dated.name.endsWith('17:30'), undated.name, undated.minor]).toEqual([
        true,
        '時間不明的備份',
        dated.minor,
      ])
    })
  })

  describe('syncPanel', () => {
    it('有還沒上傳的修改與幾份備份 → 狀態、現在同步與現在備份，備份新的在上面', () => {
      const sync = syncPanel(ENV, {
        backups: BACKUPS,
        dirty: true,
        me: '手機',
        route: 'same',
        tz: 'Asia/Taipei',
      })
      const state = piece(sync, 'state')
      const doing = piece(sync, 'do')
      expect([
        state?.ui === 'list' ? state.rows[0]?.name : null,
        doing?.ui === 'buttons' ? doing.actions.map((a) => [a.name, a.on.press.type]) : null,
        (groupOf(sync, 'backups')?.cards ?? []).map((c) => c.key),
      ]).toEqual([
        '有尚未同步的修改',
        [
          ['現在同步', 'sync'],
          ['現在備份', 'backup'],
          ['轉移到其他裝置', 'open'],
          ['從其他裝置接收', 'open'],
        ],
        ['new', 'old'],
      ])
    })

    it('兩邊都修改了、有修改與相同 → 主要的按鈕是選擇採用哪一邊、現在同步，相同時沒有主要的', () => {
      expect(
        (['needsChoice', 'same', 'same'] as const).map((route, i) => {
          const doing = piece(syncPanel(ENV, { dirty: i === 1, route, tz: 'Asia/Taipei' }), 'do')
          const a = doing?.ui === 'buttons' ? doing.actions[0] : undefined
          return [a?.name, a?.kind ?? null]
        }),
      ).toEqual([
        ['選擇採用哪一邊', 'primary'],
        ['現在同步', 'primary'],
        ['現在同步', null],
      ])
    })

    it('儲存的地方的登入過期了 → 狀態寫需要重新登入，主要的那一顆是重新登入並同步、送出登入，備份停用', () => {
      const sync = syncPanel(ENV, { expired: true, route: 'same', tz: 'Asia/Taipei' })
      const state = piece(sync, 'state')
      const doing = piece(sync, 'do')
      expect([
        state?.ui === 'list' ? state.rows[0]?.name : null,
        doing?.ui === 'buttons'
          ? doing.actions
              .slice(0, 2)
              .map((a) => [a.name, a.on.press.type, a.kind ?? null, a.disabled === true])
          : null,
      ]).toEqual([
        '需要重新登入',
        [
          ['重新登入並同步', 'login', 'primary', false],
          ['現在備份', 'backup', null, true],
        ],
      ])
    })

    it('狀態的下面 → 一句同步會做什麼：比對兩邊，只有一邊改過時照那一邊，兩邊都改過時由人選', () => {
      const words = piece(syncPanel(ENV, { route: 'same', tz: 'Asia/Taipei' }), 'say')
      expect(words?.ui === 'say' ? words.text : null).toBe(
        '同步會先比對本裝置與雲端：只有本裝置改過時上傳，只有雲端改過時換成雲端的那一份，兩邊都改過時由你選',
      )
    })

    it('時間不明的備份 → 排在時間讀得出的後面，新的在上面', () => {
      const backups = [
        { at: '', device: '手機', entries: 1, key: 'u1' },
        BACKUPS[0] ?? { at: '', device: '', entries: 0, key: '' },
        { at: '', device: '手機', entries: 2, key: 'u2' },
      ]
      const sync = syncPanel(ENV, { backups, route: 'same', tz: 'Asia/Taipei' })
      expect((groupOf(sync, 'backups')?.cards ?? []).map((c) => c.key)).toEqual(['old', 'u2', 'u1'])
    })

    it('沒有備份 → 空的狀態', () => {
      const last = syncPanel(ENV, { route: 'interrupted', tz: 'Asia/Taipei' }).body.at(-1)
      expect(last?.ui === 'empty' ? last.name : null).toBe('還沒有備份')
    })

    it('交進來上次同步的那一刻 → 數字下面寫當地的日與時間', () => {
      const state = piece(
        syncPanel(ENV, { last: '2026-12-07T01:30:00.000Z', route: 'same', tz: 'Asia/Taipei' }),
        'state',
      )
      expect(state?.ui === 'list' ? state.rows[0]?.minor : null).toBe('上次同步 12/07 09:30')
    })
  })

  describe('unitsPanel', () => {
    // 單位與資料源
    const UNITS = unitsPanel(ENV)

    it('沒有資料源 → 一排市場的切換鈕、單位一段與空的狀態，頁首右邊一顆新增，按了開選單', () => {
      expect([
        (groupOf(UNITS, 'units')?.rows ?? []).map((r) => r.name),
        UNITS.body.map((x) => x.key),
        UNITS.actions.map((a) => [a.key, a.iconOnly, a.on.press]),
        'pop' in UNITS,
      ]).toEqual([
        ['TWD', 'USD', 'JPY', 'ACME'],
        ['market', 'units', 'empty'],
        [['new', true, { id: 'new', type: 'menu' }]],
        false,
      ])
    })

    it('選單開著 → 對著頁首的新增彈出新增單位與新增資料源，點外面關掉', () => {
      const p = unitsPanel(ENV, { menu: 'new' }).pop
      const menu = p?.body[0]
      expect([
        p?.anchor,
        p?.dismiss,
        menu?.ui === 'menu'
          ? menu.items.map((it) => (it === '-' ? it : [it.name, it.on.press]))
          : null,
      ]).toEqual([
        'new',
        { id: null, type: 'menu' },
        [
          ['新增單位', { kind: 'unit', type: 'new' }],
          ['新增資料源', { kind: 'source', type: 'new' }],
        ],
      ])
    })

    it('啟用的資料源讀取不到 → 最上面一段提醒每一個讀不到的，停用的與讀到的不寫', () => {
      const asked: Record<string, SourceAsk> = {
        frankfurter: { day: '2026-12-05', ok: true },
        twse: { day: '2026-12-05', ok: false, why: '回應逾時' },
        yahoo: { day: '2026-12-05', ok: false },
      }
      expect([
        unitsPanel(SOURCED, { asked }).body[0],
        unitsPanel(SOURCED, { asked: { frankfurter: { day: '2026-12-05', ok: true } } }).body[0]
          ?.key,
      ]).toEqual([
        {
          key: 'failing',
          rows: [
            {
              key: 'failing-twse',
              level: 'serious',
              name: 'twse 讀取不到價格',
              note: '回應逾時',
              on: { press: { key: 'twse', type: 'source' } },
            },
          ],
          ui: 'list',
        },
        'market',
      ])
    })

    it('市場的切換鈕 → 全部與有單位指到的每一個市場，選一個市場時單位只列指到它的，選全部清掉市場', () => {
      const s = piece(UNITS, 'market')
      const us = unitsPanel(ENV, { market: 'us' })
      const usSwitch = piece(us, 'market')
      expect([
        s?.ui === 'switch'
          ? [
              s.options.map((o) => o.name),
              s.options.find((o) => o.selected)?.key ?? 'all',
              s.options[0]?.on?.press,
            ]
          : null,
        (groupOf(us, 'units')?.rows ?? []).map((r) => r.name),
        usSwitch?.ui === 'switch' ? usSwitch.options.find((o) => o.selected)?.key : null,
      ]).toEqual([
        [['全部', '法定貨幣', '美國股市'], 'all', { key: null, type: 'market' }],
        ['ACME'],
        'us',
      ])
    })
  })

  describe('unitPage', () => {
    it('ACME 與歸帳的單位 → ACME 有指標鏡頭畫的週 K 與一站接一站換成台幣的箭頭，台幣只寫一個值 1', () => {
      const acme = unitPage(ENV, 'ACME', liveOf('ACME'))
      const route = piece(acme, 'route')
      const chain = piece(acme, 'routeChain')
      const kline = piece(acme, 'kline')
      const home = piece(unitPage(ENV, 'TWD'), 'price')
      expect([
        [
          acme.body.map((x) => x.key),
          route?.ui === 'heading' ? route.name : null,
          chain?.ui === 'plot' && chain.plot.kind === 'chain'
            ? chain.plot.stations.map((n) => n.name)
            : null,
          kline?.ui === 'plot' && kline.plot.kind === 'kline'
            ? [kline.plot.title, kline.plot.candles.length, kline.plot.panel?.name]
            : null,
        ],
        [
          unitPage(ENV, 'TWD').body.map((x) => x.key),
          home?.ui === 'total' ? home.amount?.value : null,
        ],
      ]).toEqual([
        [
          ['price', 'kline', 'route', 'routeChain'],
          'ACME 怎麼換成 TWD',
          ['ACME', 'USD', 'TWD'],
          ['ACME 的週 K，以 USD 計價', 6, 'RSI 14'],
        ],
        [['price'], 1],
      ])
    })

    it('ACME 的 K 棒還在問 → K 線那一段是讀取中；沒有打開 K 線、問到的是別的長度、沒有網路 → 空的狀態寫原因，價格與箭頭照記下來的', () => {
      const empty = (live?: LiveBars): unknown => {
        const kline = piece(unitPage(ENV, 'ACME', live), 'kline')
        return kline?.ui === 'empty' ? [kline.name, kline.note] : null
      }
      expect([
        empty({ code: 'ACME', grain: 'week' }),
        empty(),
        empty(liveOf('ACME', 'day')),
        empty({ code: 'ACME', grain: 'week', reply: { bars: [], why: 'offline' } }),
        unitPage(ENV, 'ACME').body.map((x) => x.ui),
      ]).toEqual([
        ['K 線讀取中', '正在向接上的資料源詢問這個單位的 K 棒'],
        ['畫不出 K 線', '接上的資料源沒有回答這個單位的 K 棒'],
        ['畫不出 K 線', '接上的資料源沒有回答這個單位的 K 棒'],
        ['畫不出 K 線', '沒有網路，連上網路之後再打開這一頁'],
        ['total', 'empty', 'heading', 'plot'],
      ])
    })
  })

  describe('marketUnitOf', () => {
    it('選了 ACME → ACME；沒有選或選的換不到價格 → 第一個換得到價格的；只有歸帳的單位 → 沒有', () => {
      const bare = widgetEnv({
        ...LEDGER,
        units: LEDGER.units.filter((u) => u.code === 'TWD'),
        entries: [],
      })
      expect([
        marketUnitOf(ENV, { selected: 'ACME' }),
        marketUnitOf(ENV),
        marketUnitOf(ENV, { selected: 'TWD' }),
        marketUnitOf(bare),
      ]).toEqual(['ACME', 'USD', 'USD', undefined])
    })
  })

  describe('marketPanel', () => {
    it('虛構的帳本 → 標題照導覽的市場，一排換得到價格的單位，第一個的價格、價格怎麼來的、一根多長、K 線、指標與燈號', () => {
      const m = marketPanel(ENV, {}, liveOf('USD'))
      const units = m.body[0]
      expect([
        m.key,
        m.name,
        units?.ui === 'switch'
          ? units.options.map((o) => [o.key, o.selected ?? false, o.on?.press]).slice(0, 2)
          : null,
        m.body.map((x) => x.key).slice(1),
      ]).toEqual([
        'market',
        '市場',
        [
          ['USD', true, { code: 'USD', type: 'unit' }],
          ['JPY', false, { code: 'JPY', type: 'unit' }],
        ],
        ['price', 'route', 'routeChain', 'grain', 'kline', 'main', 'panel', 'signals'],
      ])
    })

    it('選了 ACME → 那一個選取，一開始是週 K，主圖開著均線與成交量，副圖是 RSI', () => {
      const m = marketPanel(ENV, { selected: 'ACME' }, liveOf('ACME'))
      const units = m.body[0]
      const grain = piece(m, 'grain')
      const main = piece(m, 'main')
      const panel = piece(m, 'panel')
      const kline = piece(m, 'kline')
      expect([
        units?.ui === 'switch' ? units.options.find((o) => o.selected)?.key : null,
        grain?.ui === 'switch'
          ? grain.options.map((o) => [o.name, o.selected ?? false, o.on?.press])
          : null,
        main?.ui === 'choice'
          ? [main.multi, main.options.map((o) => [o.name, o.selected ?? false])]
          : null,
        panel?.ui === 'choice'
          ? panel.options.map((o) => [o.name, o.selected ?? false, o.on?.press])
          : null,
        kline?.ui === 'plot' && kline.plot.kind === 'kline'
          ? [kline.plot.candles.length, kline.plot.lines?.length, kline.plot.volume]
          : null,
      ]).toEqual([
        'ACME',
        [
          ['日 K', false, { field: 'grain', type: 'set', value: 'day' }],
          ['週 K', true, { field: 'grain', type: 'set', value: 'week' }],
          ['月 K', false, { field: 'grain', type: 'set', value: 'month' }],
        ],
        [
          true,
          [
            ['均線 5 與 20', true],
            ['布林通道 20 與 2', false],
            ['成交量', true],
          ],
        ],
        [
          ['沒有', false, { field: 'panel', type: 'set', value: '' }],
          ['RSI 14', true, { field: 'panel', type: 'set', value: '@ind_rsi' }],
          ['MACD 12、26、9', false, { field: 'panel', type: 'set', value: '@ind_macd' }],
          ['KD 9', false, { field: 'panel', type: 'set', value: '@ind_kd' }],
        ],
        [6, 2, true],
      ])
    })

    it('ACME 的日 K → 燈號是這個單位的每一個技術分析的燈號，照日 K 求值，按了不打開', () => {
      const rows = groupOf(
        marketPanel(ENV, { grain: 'day', selected: 'ACME' }, liveOf('ACME', 'day')),
        'signals',
      )?.rows
      expect(rows?.map((r) => [r.name, r.note, r.value, r.on])).toEqual([
        ['均線 5 在均線 20 之下', '良好', '4.92', undefined],
        ['RSI 14 高於 70', '注意', '72.32', undefined],
        ['RSI 14 低於 30', '良好', '72.32', undefined],
        ['收盤站上布林上緣', '良好', '96.84', undefined],
        ['收盤離最高的收盤跌了百分之幾', '良好', '0', undefined],
      ])
    })

    it('美元的 K 棒沒有成交量 → 主圖不列成交量；副圖關掉 → 沒有副圖', () => {
      const m = marketPanel(ENV, { shown: ['@ind_ma'] }, liveOf('USD'))
      const main = piece(m, 'main')
      const kline = piece(m, 'kline')
      expect([
        main?.ui === 'choice' ? main.options.map((o) => o.key) : null,
        kline?.ui === 'plot' && kline.plot.kind === 'kline' ? kline.plot.panel : null,
      ]).toEqual([['@ind_ma', '@ind_boll'], undefined])
    })

    it('沒有網路與 K 棒還在問 → 一根多長的切換鈕與 K 線那一段，沒有指標與燈號；最上面的價格與箭頭照記下來的', () => {
      const offline = {
        code: 'USD',
        grain: 'week' as const,
        reply: { bars: [], why: 'offline' as const },
      }
      const m = marketPanel(ENV, {}, offline)
      const asking = marketPanel(ENV, {}, { code: 'USD', grain: 'week' })
      const price = piece(m, 'price')
      const loading = piece(asking, 'kline')
      expect([
        m.body.map((x) => [x.key, x.ui]).slice(1),
        price?.ui === 'total' ? price.amount?.value : null,
        asking.body.map((x) => [x.key, x.ui]).slice(1),
        loading?.ui === 'empty' ? loading.name : null,
      ]).toEqual([
        [
          ['price', 'total'],
          ['route', 'heading'],
          ['routeChain', 'plot'],
          ['grain', 'switch'],
          ['kline', 'empty'],
        ],
        31,
        [
          ['price', 'total'],
          ['route', 'heading'],
          ['routeChain', 'plot'],
          ['grain', 'switch'],
          ['kline', 'empty'],
        ],
        'K 線讀取中',
      ])
    })

    it('只有歸帳的單位 → 空的狀態', () => {
      const bare = widgetEnv({
        ...LEDGER,
        units: LEDGER.units.filter((u) => u.code === 'TWD'),
        entries: [],
      })
      expect(marketPanel(bare).body.map((x) => x.ui)).toEqual(['empty'])
    })
  })

  describe('reorderWrites', () => {
    it('資料源排成 twse、frankfurter、yahoo → 拖曳的把手，順位由 1 起只寫有變的', () => {
      const g = groupOf(unitsPanel(SOURCED, { sorting: true }), 'sources')
      expect([
        (g?.rows ?? []).map((r) => [r.key, r.drag]),
        g?.reorder,
        reorderWrites(SOURCED, 'source', ['twse', 'frankfurter', 'yahoo']).map((w) =>
          'body' in w && 'rank' in w.body && 'key' in w.body
            ? [w.write, w.kind, w.body.key, w.body.rank]
            : null,
        ),
      ]).toEqual([
        [
          ['frankfurter', '拖曳調整順位'],
          ['twse', '拖曳調整順位'],
          ['yahoo', '拖曳調整順位'],
        ],
        { type: 'reorder', what: 'source' },
        [
          ['update', 'source', 'twse', 1],
          ['update', 'source', 'frankfurter', 2],
        ],
      ])
    })

    it('科目的排序 → 平常沒有把手，排序的模式裡是完成、每一列一個把手，對調資產的頭幾個時那一個上層由 1 起寫順序', () => {
      const plain = nodesPanel(ENV)
      const held = nodesPanel(ENV, { sorting: true })
      const assets = held.body.find((x): x is GroupSection => x.ui === 'group')
      const keys = (assets?.rows ?? []).map((r) => r.key)
      const sib = ENV.book.kidsOf(assets?.key ?? null).map((n) => n.id)
      const swapped = keys.map((k) => (k === sib[0] ? sib[1] : k === sib[1] ? sib[0] : k) ?? k)
      const plainGroup = plain.body.find((x): x is GroupSection => x.ui === 'group')
      expect([
        (plainGroup?.rows ?? []).some((r) => r.drag),
        plainGroup && 'reorder' in plainGroup,
        plain.actions[0]?.name,
        [
          held.actions[0]?.name,
          held.actions[0]?.icon,
          held.actions[0]?.kind,
          held.actions[0]?.pressed ?? null,
        ],
        [plain.actions[1]?.disabled ?? false, held.actions[1]?.disabled],
        (assets?.rows ?? []).every((r) => r.drag === '拖曳調整順序'),
        assets?.reorder,
        reorderWrites(ENV, 'node', swapped).map((w) =>
          'body' in w && 'rank' in w.body && 'id' in w.body ? [w.body.id, w.body.rank] : null,
        ),
        panelEvent({}, { type: 'sort' }).sorting,
      ]).toEqual([
        false,
        false,
        '排序',
        ['完成', 'ph:check', 'primary', null],
        [false, true],
        true,
        { type: 'reorder', what: 'node' },
        [sib[1], sib[0], ...sib.slice(2)].map((id, i) => [id, i + 1]),
        true,
      ])
    })
  })

  describe('panelEvent', () => {
    it('收合、換哪一邊與按一個單位 → 收合的多那一段、換邊、選取那一個單位，再按一次取消選取', () => {
      const s = panelEvent(panelEvent({}, { id: 'a', type: 'fold' }), {
        type: 'side',
        value: 'reason',
      })
      const picked = panelEvent(s, { code: 'USD', type: 'unit' })
      expect([
        s.closed,
        s.side,
        picked.selected,
        panelEvent(picked, { code: 'USD', type: 'unit' }).selected,
      ]).toEqual([['a'], 'reason', 'USD', undefined])
    })

    it('按結果的表的欄名與一列 → 記在那一張卡：名稱先由小到大、數字先由大到小，同一欄再按換方向，選取的列再按一次取消；沒有帶哪一張卡的排序是排序的模式', () => {
      const sort = (s: PanelState, column: number): PanelState =>
        panelEvent(s, { card: 'c1', column, type: 'sort' })
      const row = (s: PanelState): PanelState =>
        panelEvent(s, { card: 'c1', row: 'food', type: 'row' })
      const named = sort({}, 0)
      const valued = sort(named, 1)
      const picked = row(valued)
      expect([
        named.tables,
        valued.tables,
        sort(valued, 1).tables,
        picked.tables,
        row(picked).tables?.c1?.selected,
        [named.sorting, panelEvent({}, { type: 'sort' }).sorting],
      ]).toEqual([
        { c1: { dir: 'ascending', sort: 0 } },
        { c1: { dir: 'descending', sort: 1 } },
        { c1: { dir: 'ascending', sort: 1 } },
        { c1: { dir: 'descending', selected: 'food', sort: 1 } },
        undefined,
        [undefined, true],
      ])
    })

    it('市場的 K 線 → 換一根多長，主圖的指標開或關，副圖換成一個或沒有，不在清單的不換', () => {
      const set = (s: PanelState, field: string, value: string): PanelState =>
        panelEvent(s, { field, type: 'set', value })
      const week = set({}, 'grain', 'month')
      const off = set(week, 'shown', '@ind_ma')
      const macd = set(off, 'panel', '@ind_macd')
      expect([
        week.grain,
        set(week, 'grain', 'year').grain,
        off.shown,
        set(off, 'shown', '@ind_ma').shown,
        macd.shown,
        set(macd, 'panel', '').shown,
        set(macd, 'other', 'x'),
      ]).toEqual([
        'month',
        'month',
        ['@ind_volume', '@ind_rsi'],
        ['@ind_volume', '@ind_rsi', '@ind_ma'],
        ['@ind_volume', '@ind_macd'],
        ['@ind_volume'],
        macd,
      ])
    })
  })
})
