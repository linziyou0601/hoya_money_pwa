/** 面板：每一頁由環境與那一頁自己記著的狀態交出一頁的屬性，往下一層的頁面、面板與那一頁的狀態的事件也在這裡；一段裡的列、卡、表與圖是元件的純函式交出來的 */

import type { AppEvent, LiveBars, PanelState, WriteAction } from '@/types/app'
import type { Entry, LedgerNode, Unit } from '@/types/ledger'
import type { DateSpan, Grain, Lens } from '@/types/lens'
import type { MessageKey } from '@/types/message'
import type {
  ActionProps,
  BoardsEventResult,
  LensUse,
  PagePop,
  PageView,
  SyncPanelInput,
} from '@/types/page'
import type { DaySpan, LensResult, ResultRow } from '@/types/result'
import type { GroupSection, Section } from '@/types/sections'
import type {
  BackupCardOptions,
  BackupRowProps,
  BackupView,
  ChoiceOption,
  Env,
  ListRowProps,
  NodeSums,
} from '@/types/widgets'
import type { Board } from '@/types/world'

import { INDICATORS, KLINE_GRAIN, KLINE_GRAINS, KLINE_SHOWN } from '@/constants/kline'
import { PINNED_BOARD, PINNED_SIZES } from '@/constants/seeds'
import {
  action,
  choice,
  group,
  inMode,
  input,
  lead,
  modeAction,
  option,
  press,
  shortcutOf,
  sortAction,
} from '@/utils/blocks/sections'
import { placeOf } from '@/utils/blocks/shell'
import { dayNumber, dayText } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { linesFacts } from '@/utils/ledger/posting'
import { hasParams, isSystemLens } from '@/utils/lens/lensSpec'
import { monthShort } from '@/utils/parts/format'
import { prizeCard, progressHead } from '@/utils/widgets/cards'
import { rulesTimeline, unitKline } from '@/utils/widgets/charts'
import { priceRoute, techTree } from '@/utils/widgets/flows'
import { calendarOf, spanPicker } from '@/utils/widgets/picks'
import {
  backupCard,
  dueRows,
  entryCard,
  goalRow,
  ledgerRow,
  lensRow,
  nodeCard,
  periodRow,
  ruleCard,
  signalRow,
  sourceRow,
  sumsOf,
  syncRow,
  taskRow,
  templateAmount,
  toProgress,
  unitRow,
} from '@/utils/widgets/rows'
import {
  amountOf,
  barsEvaluator,
  cycleText,
  daysOf,
  dotted,
  fullDay,
  lensName,
  marketName,
  moneyText,
  monthEnd,
  monthName,
  monthPlus,
  monthSpan,
  newestFirst,
  roundTo,
  shortDay,
  weekdayName,
  weekKeyOf,
} from '@/utils/widgets/shared'
import {
  cardOf,
  previewOf,
  spanName,
  spanOf,
  spanSwitch,
  viewKeyOf,
  viewOf,
  viewsOf,
} from '@/utils/widgets/views'
import { periodsOf, phaseOn } from '@/utils/write/rule'

/** 可以選的鏡頭的用途，照鏡頭庫的順序 */
const USES: LensUse[] = ['goal', 'signal', 'budget', 'checkpoint']

/** 有名稱的鏡頭的用途：可以選的與系統的 */
const NAMED_USES = [...USES, 'task', 'card'] as const

/** 一條規則那一頁預設往後看幾天 */
const HORIZON = 92

/** 一條規則那一頁的過去最多列幾期 */
const LIMIT = 12

/** 接下來那一段列幾期 */
const AHEAD = 3

/** 分類帳的圖一天一格最多畫幾天，再長的一個月一格 */
const DAILY_DAYS = 62

/**
 * 一個鏡頭的用途的名稱：可以選的用途與任務、成就卡照用途，其餘內建的是系統、自己的是純計算。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 名稱
 */
function useName(env: Env, lens: Lens): string {
  const use = NAMED_USES.find((k) => k === lens.show)
  if (use) return env.say({ key: `pages.uses.${use}` })
  return env.say({ key: isSystemLens(lens.id) ? 'pages.uses.system' : 'pages.uses.plain' })
}

/**
 * 一列結果裡名稱以某一段開頭的那一格的值。
 * @param row 結果的一列，沒有時是沒有
 * @param label 名稱的開頭
 * @returns 值，沒有那一列或那一格時是 0
 */
function cellAt(row: ResultRow | undefined, label = ''): number {
  if (!row) return 0
  const k = row.cells.findIndex((c) => c.label.startsWith(label))
  return k < 0 ? 0 : (row.columns.w?.[k] ?? 0)
}

/**
 * 分類帳的圖的每一格：短的一天一格，長的一個月一格、頭尾兩格切在期間裡。
 * @param from 畫的第一天
 * @param to 畫的最後一天
 * @param edge 期間的起訖，全部時是負的與正的無限大
 * @returns 是否一天一格，與每一格的鍵與起訖，一天一格的鍵是日、一個月一格的是年-月
 */
function ledgerCells(
  from: number,
  to: number,
  edge: DaySpan,
): { cells: Array<DaySpan & { key: string }>; daily: boolean } {
  const daily = to - from < DAILY_DAYS
  const cells: Array<DaySpan & { key: string }> = []
  if (daily) for (let d = from; d <= to; d++) cells.push({ key: dayText(d), since: d, until: d })
  else
    for (let m = dayText(from).slice(0, 7); m <= dayText(to).slice(0, 7); m = monthPlus(m, 1))
      cells.push({
        key: m,
        since: Math.max(edge.since, dayNumber(`${m}-01`)),
        until: Math.min(edge.until, dayNumber(monthEnd(m))),
      })
  return { cells, daily }
}

/**
 * 期間的挑選：預設的期間與自訂；選自訂的起或訖時多一個月曆，選一天填進那一頭。
 * @param env 環境
 * @param span 現在的期間，null 是全部
 * @param state 哪一張卡、正在選的那一頭、翻到的月份與正在自訂
 * @returns 彈出的一層
 */
function spanPop(env: Env, span: DateSpan | null, state: PanelState & { card: string }): PagePop {
  const { card, month, spanCustom, spanEdge } = state
  const edge = spanEdge && span ? span[spanEdge] : undefined
  return {
    anchor: 'span',
    body: [
      {
        key: 'span',
        picker: spanPicker(env, span, { custom: spanCustom, today: env.today }),
        ui: 'span',
      },
      ...(edge
        ? [
            {
              calendar: calendarOf(env, { month: month ?? edge.slice(0, 7), picked: edge }),
              key: 'edge',
              ui: 'calendar' as const,
            },
          ]
        : []),
    ],
    dismiss: { card, type: 'open', what: 'span' },
    key: 'span',
    name: env.say({ key: 'pages.panels.span' }),
  }
}

/**
 * 一個單位的價格：今天一個值多少歸帳的單位，歸帳的單位寫它自己，換不到時寫 -。
 * @param env 環境
 * @param code 單位的代號
 * @returns 價格那一段
 */
function priceSection(env: Env, code: string): Section {
  const { book, ledger, say, today } = env
  const home = ledger.unit
  const now = code === home ? 1 : book.priceOf(code, home, dayNumber(today))
  const priced = Number.isFinite(now) && now > 0
  return {
    key: 'price',
    name: say({ key: 'pages.panels.worth', params: { code } }),
    ui: 'total',
    ...(priced
      ? { amount: { decimals: Math.max(book.decimalsOf(home) ?? 0, 2), unit: home, value: now } }
      : { value: '-' }),
    note: say(
      code === home
        ? { key: 'pages.panels.isHome' }
        : priced
          ? { key: 'pages.panels.priceOn', params: { day: fullDay(today) } }
          : { key: 'pages.panels.noPrice' },
    ),
  }
}

/**
 * 一個單位的 K 線那一段：K 棒與指標照畫面上問到的每一天一根、一根多長與開著的指標由指標鏡頭的結果畫；歸帳的單位與沒有指到市場的單位沒有這一段；同一個單位與長度還在問時是讀取中的狀態；問到的是別的單位或長度、問不到、沒有網路或 K 棒不到兩根時是空的狀態並寫原因。
 * @param env 環境
 * @param code 單位的代號
 * @param grain 一根多長
 * @param shown 開著的指標的鏡頭
 * @param live 畫面上的 K 棒，沒有打開 K 線時是沒有
 * @returns K 線那一段，沒有時是空的
 */
function klineSections(
  env: Env,
  code: string,
  grain: Grain,
  shown: string[],
  live?: LiveBars,
): Section[] {
  if (code === env.ledger.unit || env.book.units.get(code)?.market === undefined) return []
  const mine = live?.code === code && live.grain === grain ? live : undefined
  const empty = (name: MessageKey, note: MessageKey): Section[] => [
    {
      icon: placeOf(env, 'market').icon,
      key: 'kline',
      name: env.say({ key: name }),
      note: env.say({ key: note }),
      ui: 'empty',
    },
  ]
  if (mine && !mine.reply) return empty('pages.panels.klineAsking', 'pages.panels.klineAskingNote')
  const plot = unitKline(env, code, mine?.reply?.bars ?? [], grain, shown)
  if (plot) return [{ key: 'kline', plot: { kind: 'kline', ...plot }, ui: 'plot' }]

  // 畫不出 K 線：沒有網路時寫連上網路之後再打開，其餘寫資料源沒有回答
  return empty(
    'pages.panels.noKline',
    mine?.reply?.why === 'offline' ? 'pages.panels.klineOffline' : 'pages.panels.klineUnanswered',
  )
}

/**
 * 一個單位的價格怎麼來的那一段：標題與一串箭頭，每一站寫一個單位值多少那一站；歸帳的單位與換不到時沒有。
 * @param env 環境
 * @param code 單位的代號
 * @returns 價格怎麼來的那一段，沒有時是空的
 */
function routeSections(env: Env, code: string): Section[] {
  const route = code === env.ledger.unit ? undefined : priceRoute(env, code)
  return route
    ? [
        { key: 'route', name: route.name, ui: 'heading' },
        { key: 'routeChain', plot: { kind: 'chain', ...route }, ui: 'plot' },
      ]
    : []
}

/**
 * 市場的指標的開關與燈號：一根多長的切換鈕，主圖的指標與成交量可以幾個一起開，副圖選一個或沒有，成交量只在 K 棒有成交量時列；燈號是這個單位的每一個帶參數的燈號照同一種長度求值。K 棒還在問或畫不出 K 線時只有切換鈕與 K 線那一段，換一根多長時再問一次。
 * @param env 環境
 * @param code 單位的代號
 * @param state 一根多長、開著的指標與收合的
 * @param live 畫面上的 K 棒，沒有打開 K 線時是沒有
 * @returns 切換鈕、主圖、副圖與燈號那幾段，K 線在切換鈕與主圖之間
 */
function marketSections(env: Env, code: string, state: PanelState, live?: LiveBars): Section[] {
  const { say } = env
  const grain = state.grain ?? KLINE_GRAIN
  const shown = state.shown ?? KLINE_SHOWN
  const kline = klineSections(env, code, grain, shown, live)
  if (!kline.length) return []
  const grains: Section = {
    key: 'grain',
    name: say({ key: 'pages.panels.grain' }),
    options: KLINE_GRAINS.map(([g, , key]) =>
      option(g, say({ key }), g === grain, { field: 'grain', type: 'set', value: g }),
    ),
    ui: 'switch',
  }
  if (!kline.some((x) => x.ui === 'plot')) return [grains, ...kline]
  const seen = barsEvaluator(env, code, live?.reply?.bars ?? [], grain)
  const resultOf = (id: string): LensResult => seen.resultOf(seen.lensById(id), { unit: code })

  // 主圖與副圖的選項：名稱是指標鏡頭的名稱
  const nameOf = (id: string): string => lensName(env, seen.lensById(id))
  const volume = (id: string): boolean => (resultOf(id).rows[0]?.columns.v ?? []).some((v) => v > 0)
  const mains = INDICATORS.filter(
    (x) => x.place === 'main' || (x.place === 'volume' && volume(x.lens)),
  )
  const panels = INDICATORS.filter((x) => x.place === 'panel')
  const panel = panels.find((x) => shown.includes(x.lens))?.lens ?? ''
  return [
    grains,
    ...kline,
    choice(
      'main',
      say({ key: 'pages.panels.main' }),
      mains.map((x) =>
        option(x.lens, nameOf(x.lens), shown.includes(x.lens), {
          field: 'shown',
          type: 'set',
          value: x.lens,
        }),
      ),
      { multi: true },
    ),
    choice('panel', say({ key: 'pages.panels.panel' }), [
      option('', say({ key: 'pages.panels.noPanel' }), panel === '', {
        field: 'panel',
        type: 'set',
        value: '',
      }),
      ...panels.map((x) =>
        option(x.lens, nameOf(x.lens), x.lens === panel, {
          field: 'panel',
          type: 'set',
          value: x.lens,
        }),
      ),
    ]),
    group('signals', say({ key: 'blocks.groups.signals' }), state.closed ?? [], {
      rows: env.all
        .filter((l) => l.show === 'signal' && hasParams(l))
        .map((l) => signalRow(env, l, seen.resultOf(l, { unit: code }))),
    }),
  ]
}

/**
 * 市場那一頁的單位：帳本裡換得到價格的單位，歸帳的單位除外，照帳本的順序。
 * @param env 環境
 * @returns 每一個單位
 */
function pricedUnits(env: Env): Unit[] {
  const { book, ledger, today } = env
  const t = dayNumber(today)
  return ledger.units.filter((u) => {
    const v = book.priceOf(u.code, ledger.unit, t)
    return u.code !== ledger.unit && Number.isFinite(v) && v > 0
  })
}

/**
 * 帳本裡存的那一筆科目：書裡的是讀的樣子，寫入要帳本裡的那一筆。
 * @param env 環境
 * @param id 識別
 * @returns 科目，沒有時是沒有
 */
function storedNode(env: Env, id: string): LedgerNode | undefined {
  return env.ledger.nodes.find((n) => n.id === id)
}

/**
 * 鏡頭庫的分段：自己的鏡頭每一種用途一段，其餘是純計算，沒有鏡頭的段也列出。
 * @param env 環境
 * @returns 每一段的鍵、名稱與鏡頭
 */
export function lensSections(env: Env): Array<[string, string, Lens[]]> {
  const mine = env.ledger.lenses
  return [
    ...USES.map((use): [string, string, Lens[]] => [
      use,
      env.say({ key: `pages.uses.${use}` }),
      mine.filter((l) => l.show === use),
    ]),
    [
      'plain',
      env.say({ key: 'pages.uses.plain' }),
      mine.filter((l) => !USES.some((use) => use === l.show)),
    ],
  ]
}

/**
 * 系統的鏡頭：內建的鏡頭裡不帶參數的，帶參數的由市場那一頁照選的單位求值。
 * @param env 環境
 * @returns 每一個系統的鏡頭
 */
export function systemLenses(env: Env): Lens[] {
  return env.all.filter((l) => isSystemLens(l.id) && !hasParams(l))
}

/**
 * 可以選的鏡頭的用途：目標、燈號、預算、對帳點；任務與成就卡是系統的。
 * @returns 每一種用途
 */
export function lensUses(): LensUse[] {
  return [...USES]
}

/**
 * 一天的一段：上面一行淡色的小字寫日子與合計，不能收合，底下一律帶卡。
 * @param key 日
 * @param name 名稱
 * @param more 底下的卡與合計
 * @returns 一段
 */
export function daySection(
  key: string,
  name: string,
  more: Omit<GroupSection, 'cards' | 'heading' | 'key' | 'name' | 'ui'> & { cards: ListRowProps[] },
): GroupSection {
  return { count: more.cards.length, heading: true, key, name, ui: 'group', ...more }
}

/**
 * 一天是星期幾，照語系的簡稱。
 * @param env 環境
 * @param day 日
 * @returns 字
 */
export function weekdayOf(env: Env, day: string): string {
  return weekdayName(env, weekKeyOf(day), 'short')
}

/**
 * 紀錄：一天一段，新的在上面；一筆交易在發生的那一天畫整筆，在每一個歸帳的那一天畫歸帳在那一天的明細。一天的合計是那一天來去的理由那一端的收入減支出，照鏡頭、看歸帳的日期，那一天沒有收入與支出時沒有合計；看的是這個月時多一段到期的；標題列記一筆旁邊一顆切換日曆。
 * @param env 環境
 * @param state 哪一個月、收合的、清單或日曆、選的那一天與開著的挑選
 * @returns 一頁的屬性
 */
export function entriesPanel(env: Env, state: PanelState = {}): PageView {
  const { book, evaluator, ledger, say, today, tz } = env
  const { closed = [], day, month = today.slice(0, 7), open, view = 'list' } = state
  const home = ledger.unit
  const d = book.decimalsOf(home) ?? 0

  // 這個月的摘要與每一天的合計：來去的理由那一端看歸帳的日期，照鏡頭算
  const range = { span: { since: `${month}-01`, until: monthEnd(month) } }
  const lensOf = (id: string, by: Lens['by']): Lens => ({
    by,
    id,
    in: home,
    name: id,
    range,
    take: { w: 'sum(amount)' },
    where: { held: false },
  })
  const kinds = evaluator.resultOf(lensOf('entries:kinds', ['kind']))
  const perDay = evaluator.resultOf(lensOf('entries:days', ['day'])).rows[0]
  const inflow = -cellAt(kinds.rows.find((r) => r.id === 'inflow'))
  const outflow = cellAt(kinds.rows.find((r) => r.id === 'outflow'))

  // 一天一段：發生與歸帳的每一天
  const byDay = new Map<string, Entry[]>()
  for (const e of ledger.entries)
    for (const x of daysOf(e, tz, book))
      if (x.startsWith(month)) byDay.set(x, [...(byDay.get(x) ?? []), e])
  const days = [...byDay.keys()]
    .sort()
    .reverse()
    .map((x) => {
      const cards = [...(byDay.get(x) ?? [])]
        .sort(newestFirst)
        .map((e) => entryCard(env, e, { day: x }))
      const moved = cards.some((c) => c.amount.kind !== 'transfer')
      const net = -cellAt(perDay, x)
      const name = `${shortDay(x)} ${weekdayOf(env, x)}`
      return daySection(x, x === today ? dotted(env, [name, say({ key: 'pages.today' })]) : name, {
        ...(moved && net !== 0
          ? {
              total: amountOf(roundTo(net, home, book), home, book, home, {
                balance: true,
                signed: true,
              }),
            }
          : {}),
        cards,
      })
    })

  // 清單或日曆：日曆選一天只列那一天，沒有選時是今天，不在這個月時是最後一個有交易的日子
  const calendar = view === 'calendar'
  const picked =
    day && day.startsWith(month)
      ? day
      : today.startsWith(month)
        ? today
        : [...byDay.keys()].sort().at(-1)
  const shown = calendar ? days.filter((x) => x.key === picked) : days
  const due = month === today.slice(0, 7) ? dueRows(env) : []
  const add = action(
    'new',
    say({ key: 'blocks.add' }),
    'ph:plus',
    { type: 'new' },
    {
      iconOnly: true,
      shortcut: shortcutOf('new'),
    },
  )
  const cal = action(
    'view',
    say({ key: 'pages.panels.calendar' }),
    'ph:calendar-blank',
    { type: 'view', value: calendar ? 'list' : 'calendar' },
    { iconOnly: true, ...(calendar ? { pressed: true } : {}) },
  )
  const place = placeOf(env, 'entries')
  const empty: Section[] =
    calendar && days.length
      ? [
          {
            key: 'noDay',
            text: say({ key: 'pages.panels.noDay', params: { day: shortDay(picked ?? today) } }),
            ui: 'say',
          },
        ]
      : [
          {
            action: lead(add),
            icon: 'ph:receipt',
            key: 'empty',
            name: say({ key: 'pages.panels.emptyMonth' }),
            note: say({ key: 'pages.panels.emptyMonthNote' }),
            ui: 'empty',
          },
        ]
  return {
    actions: [cal, add],
    body: [
      calendar
        ? { calendar: calendarOf(env, { month, picked }), key: 'calendar', ui: 'calendar' }
        : {
            key: 'month',
            name: monthName(env, month),
            on: {
              next: { type: 'month', value: monthPlus(month, 1) },
              open: { type: 'open', what: 'month' },
              prev: { type: 'month', value: monthPlus(month, -1) },
            },
            ui: 'period',
          },
      ...(inflow || outflow
        ? [
            {
              amount: amountOf(roundTo(inflow - outflow, home, book), home, book, home, {
                balance: true,
                signed: true,
              }),
              key: 'summary',
              name: say({ key: 'pages.panels.summary' }),
              note: say({
                key: 'pages.panels.summaryNote',
                params: {
                  inflow: moneyText(env, inflow, d),
                  outflow: moneyText(env, outflow, d),
                },
              }),
              ui: 'total' as const,
            },
          ]
        : []),
      ...(due.length
        ? [group('due', say({ key: 'blocks.groups.due' }), closed, { cards: due })]
        : []),
      ...(shown.length ? shown : empty),
    ],
    icon: place.icon,
    key: 'entries',
    name: place.name,
    ...(open === 'month'
      ? {
          pop: {
            anchor: 'month',
            body: [
              { calendar: calendarOf(env, { month, picked: day }), key: 'month', ui: 'calendar' },
            ],
            dismiss: { type: 'open', what: 'month' },
            key: 'month',
            name: say({ key: 'pages.panels.jumpDay' }),
          },
        }
      : {}),
  }
}

/**
 * 科目：帳戶那一邊是持有的科目現在的餘額，合計是淨值；分類那一邊是來去的理由這個月的合計，合計是這個月的結餘。每一個最上層一段，還沒有科目的也列出來，底下的科目照樹排，有下層的也可以收合；分類那一邊這個月是 0 的收進一段，封存的科目連同它底下的收進最後一段、淡掉，都預設收起。
 * @param env 環境
 * @param state 哪一邊、收合的與排序的模式
 * @returns 一頁的屬性
 */
export function nodesPanel(env: Env, state: PanelState = {}): PageView {
  const { book, ledger, say } = env
  const { closed = [], side = 'held', sorting = false } = state
  const held = side === 'held'
  const home = ledger.unit
  const sums: NodeSums = sumsOf(env, held ? 'held' : 'reason')
  const kids = (id: string | null): LedgerNode[] => book.kidsOf(id).filter((n) => !n.hidden)
  const zero = (n: LedgerNode): boolean => !held && roundTo(sums.worthOf(n.id), home, book) === 0
  const countOf = (id: string): number =>
    kids(id)
      .filter((n) => !zero(n))
      .reduce((a, n) => a + 1 + countOf(n.id), 0)

  // 樹：每多一層往右縮一格；有下層的列多一個箭頭，收起時不帶它底下的列；排序的模式裡每一列一個拖曳的把手
  const rows = (id: string, depth: number): ListRowProps[] =>
    kids(id)
      .filter((n) => !zero(n))
      .flatMap((n) => {
        const branch = kids(n.id).some((k) => !zero(k))
        const open = !closed.includes(n.id)
        const row: ListRowProps = {
          ...nodeCard(env, n, sums, { depth, side: held ? 'held' : 'reason' }),
          parent: id,
          ...(sorting ? { drag: say({ key: 'pages.panels.dragOrder' }) } : {}),
          ...(branch ? { twist: { on: { press: { id: n.id, type: 'fold' } }, open } } : {}),
        }
        return [row, ...(open ? rows(n.id, depth + 1) : [])]
      })

  // 分類那一邊金額是 0 的科目：上層也是 0 的只列上層
  const zeros = held
    ? []
    : ledger.nodes
        .filter((n) => {
          const up = n.up === null ? undefined : book.nodes.get(n.up)
          return up && !n.hidden && !book.isHeld(n.id) && zero(n) && (!up.up || !zero(up))
        })
        .map((n) => nodeCard(env, n, sums, { side: 'reason' }))

  // 封存的科目：這一邊每一個封存的，連同它底下的每一個，淡掉；上層也封存的由上層帶出來
  const under = (n: LedgerNode, depth: number): ListRowProps[] => [
    { ...nodeCard(env, n, sums, { depth, side: held ? 'held' : 'reason' }), away: true },
    ...book.kidsOf(n.id).flatMap((k) => under(k, depth + 1)),
  ]
  const archived = ledger.nodes
    .filter((n) => {
      const inside = book.chain(n.id).some((up) => up.id !== n.id && up.hidden)
      return n.hidden && !inside && n.up !== null && book.isHeld(n.id) === held
    })
    .flatMap((n) => under(n, 1))

  // 一段的合計：帳戶照正負上色；分類流出去的是支出、負的
  const shown = (v: number): ListRowProps['amount'] => {
    const x = roundTo(v, home, book)
    return held
      ? amountOf(x, home, book, home, { balance: true })
      : amountOf(
          -x,
          home,
          book,
          home,
          x > 0 ? { kind: 'outflow' } : x < 0 ? { kind: 'inflow', signed: true } : {},
        )
  }
  const roots = book.kidsOf(null).filter((n) => !n.hidden && book.isHeld(n.id) === held)
  const net = sumOf(
    book
      .kidsOf(null)
      .filter((n) => book.isHeld(n.id) === held)
      .map((n) => sums.worthOf(n.id)),
  )
  const place = placeOf(env, 'nodes')
  return {
    actions: [
      sortAction(env, sorting),
      action(
        'new',
        say({ key: 'pages.panels.addNode' }),
        'ph:plus',
        { type: 'new' },
        {
          iconOnly: true,
          shortcut: shortcutOf('new'),
          ...inMode(sorting),
        },
      ),
    ],
    body: [
      {
        key: 'side',
        name: say({ key: 'pages.panels.side' }),
        options: (['held', 'reason'] as const).map((key) => ({
          key,
          name: say({ key: `pages.panels.${key}` }),
          ...(key === side ? { selected: true } : {}),
          on: { press: { type: 'side', value: key } },
        })),
        ui: 'switch',
      },
      {
        amount: held
          ? amountOf(roundTo(net, home, book), home, book, home, { balance: true })
          : amountOf(roundTo(-net, home, book), home, book, home, {
              kind: net > 0 ? 'outflow' : 'inflow',
              signed: true,
            }),
        key: 'total',
        name: say({ key: held ? 'pages.panels.netWorth' : 'pages.panels.summary' }),
        ui: 'total',
      },
      ...roots.map((n) =>
        group(n.id, n.name, closed, {
          count: countOf(n.id),
          rows: rows(n.id, 1),
          total: shown(held ? sums.balanceOf(n.id) : sums.worthOf(n.id)),
          ...(sorting ? { reorder: { type: 'reorder', what: 'node' } } : {}),
        }),
      ),
      ...(zeros.length
        ? [group('zero', say({ key: 'pages.panels.zero' }), closed, { rows: zeros }, false)]
        : []),
      ...(archived.length
        ? [
            group(
              'archived',
              say({ key: 'pages.panels.archived' }),
              closed,
              { rows: archived },
              false,
            ),
          ]
        : []),
    ],
    icon: place.icon,
    key: 'nodes',
    name: place.name,
  }
}

/**
 * 分類帳：往下一層的一頁，標題是科目的名稱、右邊是修改這個科目；最上面是它的數字與它在樹裡的位置，帳戶是現在的餘額、分類是看的那一段期間的合計；接著期間的切換，預設這個月，圖與每一筆都照它。圖短的一天一格、長的一個月一格，全部是第一筆到今天，今天之後沒有紀錄的不畫，帳戶畫每一格結束時的餘額、分類畫每一格的合計；每一筆照月份分段、新的在上面，餘額是那一筆之後的。
 * @param env 環境
 * @param id 科目的識別
 * @param state 看哪一段期間與期間的挑選
 * @returns 一頁的屬性
 */
export function nodeLedger(env: Env, id: string, state: PanelState = {}): PageView {
  const { book, ledger, say, today } = env
  const { open, spans = {} } = state
  const node = book.nodes.get(id)
  const edit = action(
    'form',
    say({ key: 'pages.panels.editNode' }),
    'ph:pencil-simple',
    { id, type: 'form' },
    {
      iconOnly: true,
      shortcut: shortcutOf('form'),
    },
  )
  if (!node) return { actions: [edit], body: [], key: `ledger:${id}`, lead: 'back', name: id }
  const held = book.isHeld(id)
  const span = spans.ledger === undefined ? monthSpan(today.slice(0, 7)) : spans.ledger
  const card = nodeCard(env, node, sumsOf(env, held ? 'held' : 'reason', span), {
    side: held ? 'held' : 'reason',
  })

  // 每一端與之後的餘額：照日子由舊到新累加，新的在上面
  const sums = new Map<string, number>()
  const ends = linesFacts(book)
    .filter((f) => book.chain(f.node).some((c) => c.id === id))
    .sort((a, b) => a.dayNumber - b.dayNumber || a.time - b.time)
    .map((f): [typeof f, number] => {
      const after = (sums.get(f.unit) ?? 0) + f.amount
      sums.set(f.unit, after)
      return [f, after]
    })
    .reverse()
  const units = [...new Set(ends.map(([f]) => f.unit))]
  const mixed = units.length > 1

  // 期間裡的每一端
  const edge = span
    ? { since: dayNumber(span.since), until: dayNumber(span.until) }
    : { since: -Infinity, until: Infinity }
  const shown = ends.filter(([f]) => f.dayNumber >= edge.since && f.dayNumber <= edge.until)

  // 圖只算主要的那個單位，由期間的第一天畫到最後一天，全部時由第一筆開始，今天之後畫到期間裡最新的那一筆
  const unit = card.amount.unit ?? ledger.unit
  const mine = ends.filter(([f]) => f.unit === unit)
  const now = dayNumber(today)
  const from = span ? edge.since : (mine.at(-1)?.[0].dayNumber ?? now)
  const newest = shown[0]?.[0].dayNumber ?? now
  const to = Math.max(from, Math.min(edge.until, Math.max(now, newest)))
  const { cells, daily } = ledgerCells(from, to, edge)

  // 每一格的值：帳戶是那一格結束時的餘額，分類是那一格的合計
  const values = cells.map((c) =>
    held
      ? (mine.find(([f]) => f.dayNumber <= c.until)?.[1] ?? 0)
      : Math.abs(
          sumOf(
            mine
              .filter(([f]) => f.dayNumber >= c.since && f.dayNumber <= c.until)
              .map(([f]) => f.amount),
          ),
        ),
  )
  const label = (key: string): string =>
    daily
      ? shortDay(key)
      : key.endsWith('-01')
        ? monthName(env, key)
        : say({
            key: 'parts.chart.month',
            params: {
              month: Number(key.slice(5)),
              name: monthShort(env.locale, Number(key.slice(0, 4)), Number(key.slice(5))),
            },
          })
  const title = say({
    key: `pages.panels.${held ? 'held' : 'reason'}${daily ? 'Daily' : 'Monthly'}`,
  })
  const at = cells.findIndex((c) => c.since <= now && now <= c.until)

  // 每一筆照月份分段
  const byMonth = new Map<string, ListRowProps[]>()
  for (const [f, after] of shown) {
    const month = dayText(f.dayNumber).slice(0, 7)
    const row = ledgerRow(env, f, after, { withDay: true, withUnit: mixed })
    byMonth.set(month, [...(byMonth.get(month) ?? []), row])
  }
  const sections: Section[] = [...byMonth].map(([month, rows]) => ({
    heading: true,
    key: month,
    name: monthName(env, month),
    rows,
    ui: 'group',
  }))
  const path = book
    .chain(id)
    .slice(1)
    .reverse()
    .map((n) => n.name)
    .join(' / ')

  // 沒有可以列的：期間裡沒有交易，或這個科目還沒有交易
  const none = ends.length
    ? { name: say({ key: 'widgets.span.none' }) }
    : {
        name: say({ key: 'pages.panels.noEntries' }),
        note: say({ key: 'pages.panels.noEntriesNote' }),
      }
  return {
    actions: [edit],
    body: [
      {
        amount: card.amount,
        key: 'head',
        name: held
          ? say({ key: 'pages.panels.heldNow' })
          : dotted(env, [say({ key: 'pages.panels.reasonTotal' }), spanName(env, span)]),
        note: [
          path || say({ key: 'pages.top' }),
          ...(node.note ? [node.note] : []),
          ...(mixed
            ? [say({ key: 'pages.panels.mixed', params: { home: ledger.unit, units } })]
            : []),
        ],
        ui: 'total',
      },
      ...(ends.length ? [spanSwitch(env, span, 'ledger')] : []),
      ...(shown.length
        ? [
            {
              chart: {
                key: `ledger:${id}`,
                kind: held ? ('line' as const) : ('bars' as const),
                labels: cells.map((c) => label(c.key)),
                series: [{ name: node.name, ...(card.hue ? { hue: card.hue } : {}), values }],
                stacked: false,
                title: mixed ? `${unit} ${title}` : title,
                ...(at < 0 ? {} : { today: at }),
              },
              key: 'chart',
              ui: 'chart' as const,
            },
            ...sections,
          ]
        : [{ icon: 'ph:receipt' as const, key: 'empty', ...none, ui: 'empty' as const }]),
    ],
    key: `ledger:${id}`,
    lead: 'back',
    name: node.name,
    ...(open === 'span' ? { pop: spanPop(env, span, { ...state, card: 'ledger' }) } : {}),
  }
}

/**
 * 規則：有週期的規則一段、交易範本一段，各一張卡；有週期的規則時最上面是這個月要入帳的每一期的時間軸。
 * @param env 環境
 * @param state 收合的
 * @returns 一頁的屬性
 */
export function rulesPanel(env: Env, state: PanelState = {}): PageView {
  const { ledger, say } = env
  const { closed = [] } = state
  const cyclic = ledger.rules.filter((r) => r.phases.some((p) => p.rrule))
  const templates = ledger.rules.filter((r) => !r.phases.some((p) => p.rrule))
  const card = (r: (typeof ledger.rules)[number]): ListRowProps => ruleCard(env, r)
  const add = action(
    'new',
    say({ key: 'pages.panels.addRule' }),
    'ph:plus',
    { type: 'new' },
    {
      iconOnly: true,
      shortcut: shortcutOf('new'),
    },
  )
  const place = placeOf(env, 'rules')
  return {
    actions: [add],
    body: ledger.rules.length
      ? [
          ...(cyclic.length
            ? [
                {
                  key: 'monthHead',
                  name: say({ key: 'pages.panels.monthHead' }),
                  quiet: true,
                  ui: 'heading' as const,
                },
                { key: 'month', timeline: rulesTimeline(env), ui: 'timeline' as const },
                group('cycles', say({ key: 'pages.panels.cycles' }), closed, {
                  cards: cyclic.map(card),
                }),
              ]
            : []),
          ...(templates.length
            ? [
                group('templates', say({ key: 'pages.panels.templates' }), closed, {
                  cards: templates.map(card),
                }),
              ]
            : []),
        ]
      : [
          {
            action: lead(add),
            icon: 'ph:repeat',
            key: 'empty',
            name: say({ key: 'pages.panels.emptyRules' }),
            note: say({ key: 'pages.panels.emptyRulesNote' }),
            ui: 'empty',
          },
        ],
    icon: place.icon,
    key: 'rules',
    name: place.name,
  }
}

/**
 * 一條規則：最上面是規則的卡，下面每一期分成到期的、接下來與過去，接下來近的在上面、過去新的在上面；規則有不只一個階段時每一期的說明寫第幾個階段與週期，暫停的階段在它開始的那一天插一列；交易範本沒有每一期，列出每一個階段。
 * @param env 環境
 * @param id 規則的識別
 * @param state 收合的、往後看幾天與過去最多幾期
 * @returns 一頁的屬性
 */
export function rulePage(env: Env, id: string, state: PanelState = {}): PageView {
  const { book, ledger, say, today } = env
  const { closed = [], horizon = HORIZON, limit = LIMIT } = state
  const rule = ledger.rules.find((r) => r.id === id)
  const edit = action(
    'form',
    say({ key: 'pages.panels.editRule' }),
    'ph:pencil-simple',
    { id, type: 'form' },
    {
      iconOnly: true,
      shortcut: shortcutOf('form'),
    },
  )
  const base = {
    actions: [edit],
    key: `rule:${id}`,
    lead: 'back' as const,
    name: say({ key: 'pages.panels.rule' }),
  }
  if (!rule) return { ...base, body: [] }
  const t = dayNumber(today)
  const ps = periodsOf(book, rule, t, t + horizon)
  const due = ps.filter((p) => p.state === 'due')
  const ahead = ps.filter((p) => p.dayNumber > t).slice(0, AHEAD)
  const past = ps
    .filter((p) => p.dayNumber <= t && p.state !== 'due')
    .slice(-limit)
    .reverse()
  const cyclic = rule.phases.some((p) => p.rrule)
  const now = phaseOn(rule, today)
  const cur = now ? rule.phases.indexOf(now) : 0
  const head: ListRowProps = { ...ruleCard(env, rule) }
  delete head.on

  // 交易範本的每一個階段：現在的標現在、之後的寫之後、之前的淡掉
  const phases = rule.phases
    .map((ph, i): ListRowProps => ({
      key: ph.since,
      level: i === cur ? 'good' : 'neutral',
      name: say({ key: 'pages.panels.since', params: { day: fullDay(ph.since) } }),
      note: dotted(env, [
        say({ key: 'pages.panels.template' }),
        ph.note,
        ph.vars?.length ? say({ key: 'pages.panels.fill', params: { names: ph.vars } }) : undefined,
      ]),
      ...(ph.lines[0] ? templateAmount(env, ph.lines[0]) : {}),
      ...(i === cur
        ? { minor: say({ key: 'pages.panels.now' }) }
        : i > cur
          ? { minor: say({ key: 'pages.panels.later' }) }
          : { away: true }),
    }))
    .reverse()

  // 每一期的列：不只一個階段時說明寫第幾個階段與那一個階段的週期
  const many = rule.phases.length > 1
  const row = (p: (typeof ps)[number]): ListRowProps => {
    const r = periodRow(env, rule, p)
    return many
      ? {
          ...r,
          note: dotted(env, [
            say({ key: 'pages.panels.phase', params: { n: p.phaseIndex + 1 } }),
            cycleText(env, p.phase.rrule) ?? say({ key: 'widgets.rule.paused' }),
            r.note,
          ]),
        }
      : r
  }

  // 暫停的階段：在它開始的那一天插一列，照日子排進接下來或過去
  const pauses = cyclic
    ? rule.phases.flatMap((ph, i) => {
        if (ph.rrule) return []
        const d = dayNumber(ph.since)
        const pause: ListRowProps = {
          icon: 'ph:pause',
          key: `pause@${ph.since}`,
          name: say({ key: 'pages.panels.paused', params: { day: shortDay(ph.since, today) } }),
          note: say({ key: 'pages.panels.phase', params: { n: i + 1 } }),
          ...(d > t ? { away: true } : {}),
        }
        return [{ d, row: pause }]
      })
    : []
  const merged = (list: typeof ps, newest: boolean): ListRowProps[] =>
    [
      ...list.map((p) => ({ d: p.dayNumber, row: row(p) })),
      ...pauses.filter((x) => (newest ? x.d <= t : x.d > t)),
    ]
      .sort((a, c) => (newest ? c.d - a.d : a.d - c.d))
      .map((x) => x.row)
  return {
    ...base,
    body: [
      { key: 'head', rows: [head], ui: 'list' },
      ...(cyclic
        ? []
        : [group('phases', say({ key: 'pages.panels.phases' }), closed, { rows: phases })]),
      ...(due.length
        ? [group('due', say({ key: 'blocks.groups.due' }), closed, { rows: due.map(row) })]
        : []),
      ...(ahead.length || pauses.some((x) => x.d > t)
        ? [
            group('ahead', say({ key: 'pages.panels.ahead' }), closed, {
              rows: merged(ahead, false),
            }),
          ]
        : []),
      ...(past.length || pauses.some((x) => x.d <= t)
        ? [group('past', say({ key: 'pages.panels.past' }), closed, { rows: merged(past, true) })]
        : []),
    ],
  }
}

/**
 * 鏡頭庫：照用途分段，目標、燈號、預算、對帳點、純計算，沒有鏡頭的用途不列，最後是系統的、一開始收起，帶參數的內建鏡頭由市場那一頁照選的單位求值、不列；每一列寫用途與用在哪幾個面板，右邊照預設的視角寫一句，按一個打開它的檢視器。
 * @param env 環境
 * @param state 收合的與每一個面板
 * @returns 一頁的屬性
 */
export function lensesPanel(env: Env, state: PanelState & { boards?: Board[] } = {}): PageView {
  const { ledger, say } = env
  const { boards = [], closed = [] } = state
  const mine = ledger.lenses
  const row = (l: Lens): ListRowProps =>
    lensRow(env, l, {
      note: dotted(env, [
        useName(env, l),
        ...boards.filter((b) => b.cards.some((c) => c.lens === l.id)).map((b) => b.name),
      ]),
      value: previewOf(env, l),
    })
  const add = action(
    'new',
    say({ key: 'pages.panels.addLens' }),
    'ph:plus',
    { type: 'new' },
    {
      iconOnly: true,
      shortcut: shortcutOf('new'),
    },
  )
  const place = placeOf(env, 'lenses')
  return {
    actions: [add],
    body: [
      ...(mine.length
        ? lensSections(env)
            .filter(([, , ls]) => ls.length)
            .map(([k, name, ls]) => group(k, name, closed, { rows: ls.map(row) }))
        : [
            {
              action: lead(add),
              icon: 'ph:binoculars' as const,
              key: 'empty',
              name: say({ key: 'pages.panels.emptyLenses' }),
              note: say({ key: 'pages.panels.emptyLensesNote' }),
              ui: 'empty' as const,
            },
          ]),
      group(
        'system',
        say({ key: 'pages.uses.system' }),
        closed,
        { rows: systemLenses(env).map(row) },
        false,
      ),
    ],
    icon: place.icon,
    key: 'lenses',
    name: place.name,
  }
}

/**
 * 一個鏡頭的檢視器：往下一層的一頁，右邊是怎麼算與修改，系統的鏡頭不能修改；最上面釘住一排可以選的視角，下面是那一種視角的結果，接著寫用途，最下面是放在哪幾個面板，一個面板一顆可以開關的籤，島上那一個是釘選。
 * @param env 環境
 * @param id 鏡頭的識別
 * @param state 視角、開著的挑選、期間與每一個面板
 * @returns 一頁的屬性
 */
export function lensPage(
  env: Env,
  id: string,
  state: PanelState & { boards?: Board[] } = {},
): PageView {
  const { say } = env
  const { boards = [], open, spans = {}, tables = {}, view } = state
  const lens = env.all.find((l) => l.id === id)
  const how = action(
    'how',
    say({ key: 'pages.panels.how' }),
    'ph:function',
    { topic: id, type: 'how' },
    {
      iconOnly: true,
    },
  )
  if (!lens) return { actions: [how], body: [], key: `lens:${id}`, lead: 'back', name: id }
  const system = isSystemLens(id)
  const views = viewsOf(lens)
  const v = viewKeyOf(lens, view)
  const span = spans.lens
  const table = tables.lens
  const has = (b: Board): boolean => b.cards.some((c) => c.lens === id)

  // 視角的名稱與圖示照資訊卡換視角的那一排
  const choices =
    cardOf(env, { id: 'lens', lens: id, size: 'full', view: v }, { editing: true }).edit?.views ??
    []
  const options: ChoiceOption[] = views.map((k) => {
    const c = choices.find((x) => x.key === k)
    return {
      key: k,
      name: c?.name ?? k,
      ...(c?.icon ? { icon: c.icon } : {}),
      ...(k === v ? { selected: true } : {}),
      on: { press: { type: 'view', value: k } },
    }
  })
  return {
    actions: [
      how,
      ...(system
        ? []
        : [
            action(
              'form',
              say({ key: 'pages.panels.editLens' }),
              'ph:pencil-simple',
              { id, type: 'form' },
              {
                iconOnly: true,
                shortcut: shortcutOf('form'),
              },
            ),
          ]),
    ],
    body: [
      { key: 'view', name: say({ key: 'pages.panels.view' }), options, pin: true, ui: 'switch' },
      ...viewOf(env, lens, v, 'full', { card: 'lens', span, ...(table ? { table } : {}) }),
      {
        key: 'use',
        text: say({ key: 'pages.panels.use', params: { use: useName(env, lens) } }),
        ui: 'say',
      },
      choice(
        'places',
        say({ key: 'pages.panels.places' }),
        boards.map((b) =>
          option(
            b.id,
            b.id === PINNED_BOARD
              ? say({ key: 'pages.panels.pinnedOf', params: { name: b.name } })
              : b.name,
            has(b),
            { board: b.id, lens: id, type: 'place', value: !has(b) },
          ),
        ),
        { multi: true },
      ),
    ],
    key: `lens:${id}`,
    lead: 'back',
    name: lensName(env, lens),
    ...(open === 'span'
      ? { pop: spanPop(env, spanOf(env, lens, v, span), { ...state, card: 'lens' }) }
      : {}),
  }
}

/**
 * 面板：標題列右邊切換哪一個面板，下面是那一個面板的資訊卡排成的格子；頁首是編輯面板與新增面板，編輯中頁首多一顆只有圖示的刪除這個面板，內容多面板的名稱、每一張卡的換視角、換大小與移除，最下面加一張卡，島上那一個不能刪、只用四欄寬的大小。
 * @param env 環境
 * @param boards 每一個面板
 * @param state 看哪一個、編輯中、每一張卡看的期間與期間的挑選
 * @returns 一頁的屬性
 */
export function boardsPanel(env: Env, boards: Board[], state: PanelState = {}): PageView {
  const { say } = env
  const { board, editing = false, open, spanCard, spans = {}, tables = {} } = state
  const cur = boards.find((b) => b.id === board) ?? boards[0]
  const island = cur?.id === PINNED_BOARD
  const addCard = action('addCard', say({ key: 'pages.panels.addCard' }), 'ph:plus', {
    type: 'addCard',
    ...(cur ? { board: cur.id } : {}),
  })
  const actions: ActionProps[] = [
    ...(editing && cur && !island
      ? [
          action(
            'dropBoard',
            say({ key: 'pages.panels.dropBoard' }),
            'ph:trash',
            { type: 'dropBoard' },
            {
              iconOnly: true,
              kind: 'danger',
            },
          ),
        ]
      : []),
    modeAction(
      env,
      'editBoard',
      say({ key: 'pages.panels.editBoard' }),
      'ph:pencil-simple',
      { type: 'editBoard' },
      editing,
    ),
    action(
      'newBoard',
      say({ key: 'pages.panels.addBoard' }),
      'ph:plus',
      { type: 'newBoard' },
      {
        iconOnly: true,
        shortcut: shortcutOf('new'),
        ...inMode(editing),
      },
    ),
  ]
  const place = placeOf(env, 'boards')

  // 期間的挑選開著的那一張卡與它的鏡頭
  const picking = open === 'span' ? cur?.cards.find((c) => c.id === spanCard) : undefined
  const lens = picking && env.all.find((l) => l.id === picking.lens)
  return {
    actions,
    body: [
      ...(editing && cur
        ? [
            input('boardName', say({ key: 'pages.panels.boardName' }), cur.name, {
              event: { type: 'boardName' },
            }),
          ]
        : []),
      cur?.cards.length
        ? {
            cards: cur.cards.map((c) =>
              cardOf(env, c, {
                editing,
                span: spans[c.id],
                ...(tables[c.id] ? { table: tables[c.id] } : {}),
                ...(island ? { sizes: PINNED_SIZES } : {}),
              }),
            ),
            key: cur.id,
            reorder: { type: 'cardOrder' },
            ui: 'board',
            ...(editing ? { editing: true } : { hold: { type: 'editBoard' } }),
          }
        : {
            action: lead(addCard),
            icon: 'ph:squares-four',
            key: 'empty',
            name: say({ key: 'pages.panels.emptyBoard' }),
            note: say({ key: island ? 'pages.panels.emptyIsland' : 'pages.panels.emptyBoardNote' }),
            ui: 'empty',
          },
      ...(editing && cur
        ? [
            {
              actions: [addCard],
              key: 'boardActions',
              ui: 'buttons' as const,
            },
          ]
        : []),
    ],
    icon: place.icon,
    key: 'boards',
    name: place.name,
    pick: {
      key: 'board',
      name: say({ key: 'pages.panels.board' }),
      options: boards.map((b) =>
        option(b.id, b.name, b.id === cur?.id, { id: b.id, type: 'board' }),
      ),
    },
    ...(picking && lens
      ? {
          pop: spanPop(env, spanOf(env, lens, viewKeyOf(lens, picking.view), spans[picking.id]), {
            ...state,
            card: picking.id,
          }),
        }
      : {}),
  }
}

/**
 * 下一個編號：鍵最後的數字裡最大的加一，刪過的不會重複。
 * @param keys 每一個鍵
 * @returns 編號
 */
export function nextOf(keys: string[]): number {
  return Math.max(0, ...keys.map((k) => Number(/(\d+)$/.exec(k)?.[1] ?? 0))) + 1
}

/**
 * 面板的事件：切換、編輯、換視角與大小、移除一張卡、拖放排序、改名、新增與刪除面板；新增的面板是空的、在編輯中，島上那一個不能刪。
 * @param boards 每一個面板
 * @param page 面板那一頁的狀態
 * @param e 事件
 * @param env 環境
 * @returns 新的面板與那一頁的狀態，其餘的事件是沒有
 */
export function boardsEvent(
  boards: Board[],
  page: PanelState,
  e: AppEvent,
  env: Env,
): BoardsEventResult | undefined {
  const cur = (boards.find((b) => b.id === page.board) ?? boards[0])?.id
  const mine = (f: (b: Board) => Board): BoardsEventResult => ({
    boards: boards.map((b) => (b.id === cur ? f(b) : b)),
    page,
  })
  switch (e.type) {
    case 'board':
      return { boards, page: { ...page, board: e.id } }
    case 'editBoard':
      return { boards, page: { ...page, editing: !page.editing } }
    case 'card':
      return {
        boards: boards.map((b) => ({
          ...b,
          cards: e.remove
            ? b.cards.filter((c) => c.id !== e.id)
            : b.cards.map((c) =>
                c.id === e.id
                  ? {
                      ...c,
                      ...(e.view ? { view: e.view } : {}),
                      ...(e.size ? { size: e.size } : {}),
                    }
                  : c,
              ),
        })),
        page,
      }
    case 'cardOrder': {
      const order = e.order ?? []
      return mine((b) => ({
        ...b,
        cards: order.flatMap((k) => b.cards.filter((c) => c.id === k)),
      }))
    }
    case 'boardName':
      return mine((b) => ({ ...b, name: e.value ?? '' }))
    case 'newBoard': {
      const id = `board${nextOf(boards.map((b) => b.id))}`
      const name = env.say({ key: 'pages.panels.newBoard' })
      return {
        boards: [...boards, { cards: [], id, name }],
        page: { ...page, board: id, editing: true },
      }
    }
    case 'dropBoard':
      return cur === PINNED_BOARD
        ? { boards, page }
        : {
            boards: boards.filter((b) => b.id !== cur),
            page: { ...page, board: undefined, editing: false },
          }
    default:
      return undefined
  }
}

/**
 * 進展：最上面一張卡是時代與財務自由，燈號、任務、目標、成就卡、科技樹各一段，一開始只展開燈號與任務；燈號、任務、目標按了打開進展的詳細。
 * @param env 環境
 * @param state 收合的
 * @returns 一頁的屬性
 */
export function progressPanel(env: Env, state: PanelState = {}): PageView {
  const { evaluator, say, world } = env
  const { closed = [] } = state
  const lens = (id: string): Lens => evaluator.lensById(id)
  const place = placeOf(env, 'progress')
  return {
    actions: [],
    body: [
      { head: progressHead(env), key: 'head', ui: 'progress-head' },
      ...(world.signals.length
        ? [
            group('signals', say({ key: 'blocks.groups.signals' }), closed, {
              rows: world.signals.map((s) => toProgress('signal', signalRow(env, lens(s.id)))),
            }),
          ]
        : []),
      ...(world.tasks.length
        ? [
            group('tasks', say({ key: 'blocks.groups.tasks' }), closed, {
              rows: world.tasks.map((t) => toProgress('task', taskRow(env, lens(t.id), t))),
            }),
          ]
        : []),
      ...(world.goals.length
        ? [
            group(
              'goals',
              say({ key: 'pages.uses.goal' }),
              closed,
              {
                rows: world.goals.map((g) =>
                  toProgress(
                    'goal',
                    goalRow(env, lens(g.id), g, world.flags.find((f) => f.id === g.id)?.flag),
                  ),
                ),
              },
              false,
            ),
          ]
        : []),
      ...(world.cards.length
        ? [
            group(
              'cards',
              say({ key: 'pages.uses.card' }),
              closed,
              { prizes: world.cards.map((c) => prizeCard(env, lens(c.id), c)) },
              false,
            ),
          ]
        : []),
      group('tech', say({ key: 'widgets.techName' }), closed, { flow: techTree(env) }, false),
    ],
    icon: place.icon,
    key: 'progress',
    name: place.name,
  }
}

/**
 * 一份備份的卡：留下的那一刻讀不出來時，名稱寫時間不明，其餘照備份的卡。
 * @param env 環境
 * @param backup 一份備份，留下的那一刻讀不出來時是空字串
 * @param options 本裝置的名稱與今天
 * @returns 列的屬性
 */
export function backupRow(
  env: Env,
  backup: BackupView,
  options: BackupCardOptions = {},
): BackupRowProps {
  if (backup.at) return backupCard(env, backup, options)
  return {
    ...backupCard(env, { ...backup, at: env.now }, options),
    name: env.say({ key: 'pages.panels.undated' }),
  }
}

/**
 * 同步與備份：頁首一顆匯出與匯入；同步的狀態、一句同步會做什麼、儲存的地方，現在同步、現在備份、轉移到另一台裝置與從另一台裝置接收的按鈕，主要的那一顆照狀態，登入過期時是重新登入並同步、備份停用，正在同步、備份、登入或讀取儲存的地方時那一顆寫正在做、同步與備份都停用，最下面每一份備份一張卡，新的在上面，時間不明的照列出的順序排在後面。
 * @param env 環境
 * @param input 走了哪一條、有沒有還沒上傳的修改、每一份備份、時區、收合的、本裝置、上次同步的那一刻、今天、儲存的地方的名稱、正在做的那一件事與登入過期了沒有
 * @returns 一頁的屬性
 */
export function syncPanel(env: Env, input: SyncPanelInput): PageView {
  const { say } = env
  const { backups = [], closed = [], dirty = false, last, me, route, target, today, tz } = input
  const { doing, expired = false } = input
  const sorted = [...backups].reverse().sort(newestFirst)
  const place = placeOf(env, 'sync')
  const held = doing ? { disabled: true } : {}
  const syncing = doing && doing !== 'backup' ? say({ key: `pages.app.doing.${doing}` }) : undefined
  const backing = doing === 'backup' ? say({ key: 'pages.app.doing.backup' }) : undefined
  return {
    actions: [
      action(
        'transfer',
        say({ key: 'pages.panels.transfer' }),
        'ph:export',
        { type: 'open', what: 'transfer' },
        {
          iconOnly: true,
        },
      ),
    ],
    body: [
      {
        key: 'state',
        rows: [syncRow(env, route, dirty, { expired, last, today, tz })],
        ui: 'list',
      },
      { key: 'say', text: say({ key: 'pages.panels.syncSay' }), ui: 'say' },
      {
        key: 'where',
        rows: [press('target', say({ key: 'pages.panels.target' }), target ?? '-', 'target')],
        ui: 'card',
      },
      {
        actions: [
          expired
            ? action(
                'sync',
                syncing ?? say({ key: 'pages.panels.loginSync' }),
                'ph:sign-in',
                { type: 'login' },
                { kind: 'primary', ...held },
              )
            : route === 'needsChoice'
              ? action(
                  'sync',
                  syncing ?? say({ key: 'pages.panels.choose' }),
                  'ph:git-merge',
                  { type: 'sync' },
                  { kind: 'primary', ...held },
                )
              : action(
                  'sync',
                  syncing ?? say({ key: 'pages.panels.syncNow' }),
                  'ph:arrows-clockwise',
                  { type: 'sync' },
                  { ...(dirty ? { kind: 'primary' as const } : {}), ...held },
                ),
          action(
            'backup',
            backing ?? say({ key: 'pages.panels.backupNow' }),
            'ph:cloud-arrow-up',
            { type: 'backup' },
            expired ? { disabled: true } : held,
          ),
          action('handoff', say({ key: 'pages.panels.handoff' }), 'ph:paper-plane-tilt', {
            type: 'open',
            what: 'handoff',
          }),
          action('receive', say({ key: 'pages.panels.receive' }), 'ph:tray-arrow-down', {
            type: 'open',
            what: 'receive',
          }),
        ],
        key: 'do',
        ui: 'buttons',
      },
      sorted.length
        ? group('backups', say({ key: 'pages.panels.backups' }), closed, {
            cards: sorted.map((b) => backupRow(env, b, { me, today })),
          })
        : {
            icon: 'ph:clock-counter-clockwise',
            key: 'empty',
            name: say({ key: 'pages.panels.emptyBackups' }),
            note: say({ key: 'pages.panels.emptyBackupsNote' }),
            ui: 'empty',
          },
    ],
    icon: place.icon,
    key: 'sync',
    name: place.name,
  }
}

/**
 * 單位與資料源：頁首右邊一顆新增，按了開出新增單位與新增資料源的選單；啟用的資料源有讀不到的時候最上面一段提醒，有單位指到市場時一排切換鈕，接著單位一段與照順位的資料源一段；排序的模式裡資料源可以拖放。
 * @param env 環境
 * @param state 每一個資料源最近一次詢問的結果、收合的、選取的單位、選取的市場、開著的選單與排序的模式
 * @returns 一頁的屬性
 */
export function unitsPanel(env: Env, state: PanelState = {}): PageView {
  const { ledger, say } = env
  const { asked = {}, closed = [], market, menu, selected, sorting = false } = state
  const sources = [...ledger.sources].sort((a, b) => a.rank - b.rank)
  const markets = [
    ...new Set(ledger.units.flatMap((u) => (u.market === undefined ? [] : [u.market]))),
  ]
  const failing = sources.filter((s) => s.on && asked[s.key]?.ok === false)
  const place = placeOf(env, 'units')
  return {
    actions: [
      ...(sources.length > 1 ? [sortAction(env, sorting)] : []),
      action(
        'new',
        say({ key: 'pages.panels.add' }),
        'ph:plus',
        { id: 'new', type: 'menu' },
        {
          iconOnly: true,
          shortcut: shortcutOf('new'),
          ...inMode(sorting),
        },
      ),
    ],
    body: [
      ...(failing.length
        ? [
            {
              key: 'failing',
              rows: failing.map((s): ListRowProps => ({
                key: `failing-${s.key}`,
                level: 'serious',
                name: say({ key: 'pages.panels.failing', params: { key: s.key } }),
                note: asked[s.key]?.why ?? say({ key: 'pages.panels.failingNote' }),
                on: { press: { key: s.key, type: 'source' } },
              })),
              ui: 'list' as const,
            },
          ]
        : []),
      ...(markets.length
        ? [
            {
              key: 'market',
              name: say({ key: 'pages.panels.market' }),
              options: [
                {
                  key: 'all',
                  name: say({ key: 'pages.panels.all' }),
                  ...(market ? {} : { selected: true }),
                  on: { press: { key: null, type: 'market' as const } },
                },
                ...markets.map((m) => ({
                  key: m,
                  name: marketName(env, m),
                  ...(m === market ? { selected: true } : {}),
                  on: { press: { key: m, type: 'market' as const } },
                })),
              ],
              ui: 'switch' as const,
            },
          ]
        : []),
      group('units', say({ key: 'pages.panels.units' }), closed, {
        rows: ledger.units
          .filter((u) => !market || u.market === market)
          .map((u) => unitRow(env, u, { selected })),
      }),
      ...(sources.length
        ? [
            group('sources', say({ key: 'pages.panels.sources' }), closed, {
              rows: sources.map((s) => ({
                ...sourceRow(env, s, asked[s.key], env.today),
                ...(sorting ? { drag: say({ key: 'pages.panels.dragRank' }) } : {}),
              })),
              ...(sorting ? { reorder: { type: 'reorder', what: 'source' } } : {}),
            }),
          ]
        : [
            {
              icon: 'ph:plugs' as const,
              key: 'empty',
              name: say({ key: 'pages.panels.emptySources' }),
              note: say({ key: 'pages.panels.emptySourcesNote' }),
              ui: 'empty' as const,
            },
          ]),
    ],
    icon: place.icon,
    key: 'units',
    name: place.name,
    ...(menu === 'new'
      ? {
          pop: {
            anchor: 'new',
            body: [
              {
                items: [
                  {
                    icon: 'ph:coins',
                    name: say({ key: 'pages.panels.addUnit' }),
                    on: { press: { kind: 'unit', type: 'new' } },
                  },
                  {
                    icon: 'ph:plugs',
                    name: say({ key: 'pages.panels.addSource' }),
                    on: { press: { kind: 'source', type: 'new' } },
                  },
                ],
                key: 'newItems',
                name: say({ key: 'pages.panels.add' }),
                ui: 'menu',
              },
            ],
            dismiss: { id: null, type: 'menu' },
            key: 'newMenu',
            name: say({ key: 'pages.panels.add' }),
          },
        }
      : {}),
  }
}

/**
 * 一個單位的 K 線中心：往下一層的一頁，標題列返回與修改這個單位；最上面寫現在一個值多少歸帳的單位，指到市場時下面是一開始的長度與指標的 K 線，還在問時是讀取中，畫不出來時寫原因，接著是價格怎麼來的一串箭頭；歸帳的單位只寫一個值 1。
 * @param env 環境
 * @param code 單位的代號
 * @param live 畫面上的 K 棒，沒有打開 K 線時是沒有
 * @returns 一頁的屬性
 */
export function unitPage(env: Env, code: string, live?: LiveBars): PageView {
  const { ledger, say } = env
  const unit = ledger.units.find((u) => u.code === code)
  return {
    actions: [
      action(
        'form',
        say({ key: 'pages.panels.editUnit' }),
        'ph:pencil-simple',
        { code, type: 'form' },
        {
          iconOnly: true,
          shortcut: shortcutOf('form'),
        },
      ),
    ],
    body: [
      priceSection(env, code),
      ...klineSections(env, code, KLINE_GRAIN, KLINE_SHOWN, live),
      ...routeSections(env, code),
    ],
    key: `unit:${code}`,
    lead: 'back',
    name: unit ? dotted(env, [unit.code, unit.name]) : code,
  }
}

/**
 * 市場那一頁選的單位：選取的那一個還換得到價格時是它，其餘是換得到價格的第一個。
 * @param env 環境
 * @param state 選取的單位
 * @returns 單位的代號，沒有換得到價格的單位時是沒有
 */
export function marketUnitOf(env: Env, state: PanelState = {}): string | undefined {
  const priced = pricedUnits(env)
  return priced.find((u) => u.code === state.selected)?.code ?? priced[0]?.code
}

/**
 * 市場：帳本裡換得到價格的單位一排切換鈕，下面是選的那一個現在的價格、價格怎麼來的、一根多長的切換鈕、畫面上問到的 K 棒與指標鏡頭的結果畫成的 K 線、指標的開關與這個單位的燈號；沒有換得到價格的單位時是空的狀態。
 * @param env 環境
 * @param state 選取的單位、一根多長、開著的指標與收合的
 * @param live 畫面上的 K 棒，沒有打開 K 線時是沒有
 * @returns 一頁的屬性
 */
export function marketPanel(env: Env, state: PanelState = {}, live?: LiveBars): PageView {
  const { say } = env
  const priced = pricedUnits(env)
  const code = marketUnitOf(env, state)
  const place = placeOf(env, 'market')
  const base = { actions: [], icon: place.icon, key: place.key, name: place.name }
  if (code === undefined)
    return {
      ...base,
      body: [
        {
          icon: place.icon,
          key: 'empty',
          name: say({ key: 'pages.panels.emptyMarket' }),
          note: say({ key: 'pages.panels.emptyMarketNote' }),
          ui: 'empty',
        },
      ],
    }
  return {
    ...base,
    body: [
      {
        key: 'unit',
        name: say({ key: 'pages.panels.marketUnit' }),
        options: priced.map((u) =>
          option(u.code, u.code, u.code === code, { code: u.code, type: 'unit' }),
        ),
        pin: true,
        ui: 'switch',
      },
      priceSection(env, code),
      ...routeSections(env, code),
      ...marketSections(env, code, state, live),
    ],
  }
}

/**
 * 排好之後的寫入：資料源的順位照排好的順序由 1 起；科目在每一個上層底下照排到的先後，沒排到的留在原本的位置，先後變了的那一個上層底下 rank 由 1 起；順位沒有變的不寫。
 * @param env 環境
 * @param what 科目或資料源
 * @param order 由上到下的鍵
 * @returns 每一個修改的寫入
 */
export function reorderWrites(env: Env, what: 'node' | 'source', order: string[]): WriteAction[] {
  const { book, ledger } = env
  if (what === 'source')
    return order.flatMap((key, i): WriteAction[] => {
      const s = ledger.sources.find((x) => x.key === key)
      return s && s.rank !== i + 1
        ? [{ body: { ...s, rank: i + 1 }, kind: 'source', write: 'update' }]
        : []
    })

  // 科目：每一個上層底下排到的那幾個照排好的先後放回它們原本佔的位置
  const moved = order.flatMap((id) => {
    const n = book.nodes.get(id)
    return n ? [n] : []
  })
  const ups = [...new Set(moved.map((n) => n.up))]
  return ups.flatMap((up) => {
    const now = book.kidsOf(up)
    const mine = moved.filter((n) => n.up === up)
    const slots = now.flatMap((n, i) => (mine.some((m) => m.id === n.id) ? [i] : []))
    const next = [...now]
    slots.forEach((slot, k) => {
      const n = mine[k]
      if (n) next[slot] = n
    })
    if (next.every((n, i) => n.id === now[i]?.id)) return []
    return next.flatMap((n, i): WriteAction[] => {
      const stored = storedNode(env, n.id)
      return stored && stored.rank !== i + 1
        ? [{ body: { ...stored, rank: i + 1 }, kind: 'node', write: 'update' }]
        : []
    })
  })
}

/**
 * 一頁自己記著的狀態照事件換：收合、換哪一邊、換月份、換看法、選一天、選取一個單位、市場、頁首的選單、排序的模式、結果的表的排序與選取、拖放之後的順序、K 線的長度與指標，與期間的挑選。
 * @param s 狀態
 * @param e 事件
 * @returns 新的狀態
 */
export function panelEvent(s: PanelState, e: AppEvent): PanelState {
  const toggle = (id: string | undefined): PanelState => ({
    ...s,
    selected: id === undefined || s.selected === id ? undefined : id,
  })
  switch (e.type) {
    case 'fold': {
      const closed = s.closed ?? []
      return {
        ...s,
        closed: closed.includes(e.id) ? closed.filter((x) => x !== e.id) : [...closed, e.id],
      }
    }
    case 'side':
      return { ...s, side: e.value }
    case 'month':
      return { ...s, month: e.value }
    case 'view':
      return { ...s, view: e.value }

    // 選一天：自訂的期間正在選一頭時填進那一頭，其餘是選那一天；跳到哪一天的月曆選了之後換成日曆
    case 'day': {
      const value = e.value
      if (value === undefined) return s
      if (s.spanEdge) {
        const card = s.spanCard
        const sp = card === undefined ? undefined : s.spans?.[card]
        if (card === undefined || !sp) return { ...s, spanEdge: undefined }
        const next =
          s.spanEdge === 'since'
            ? { since: value, until: value > sp.until ? value : sp.until }
            : { since: value < sp.since ? value : sp.since, until: value }
        return { ...s, spanEdge: undefined, spans: { ...s.spans, [card]: next } }
      }
      return {
        ...s,
        day: value,
        ...(s.open === 'month'
          ? { month: value.slice(0, 7), open: undefined, view: 'calendar' }
          : {}),
      }
    }
    case 'unit':
      return toggle(e.code)
    case 'market':
      return { ...s, market: e.key ?? undefined }
    case 'reorder':
      return { ...s, order: e.order }

    // 排序：按結果的表的欄名時記在那一張卡，同一欄再按一次換方向，換一欄時名稱由小到大、數字由大到小；其餘是排序的模式
    case 'sort': {
      const { card, column } = e
      if (card === undefined || column === undefined) return { ...s, sorting: !s.sorting }
      const was = s.tables?.[card]
      const first = column === 0 ? 'ascending' : 'descending'
      const flipped = was?.dir === 'ascending' ? 'descending' : 'ascending'
      const dir = was?.sort === column ? flipped : first
      return { ...s, tables: { ...s.tables, [card]: { ...was, dir, sort: column } } }
    }

    // 按結果的表的一列：選取那一列，再按一次取消
    case 'row': {
      const was = s.tables?.[e.card]
      const selected = was?.selected === e.row ? undefined : e.row
      return { ...s, tables: { ...s.tables, [e.card]: { ...was, selected } } }
    }
    case 'menu':
      return { ...s, menu: e.id ?? undefined }
    case 'new':
      return { ...s, menu: undefined }

    // 市場的 K 線：換一根多長，主圖的指標開或關，副圖換成一個指標或沒有
    case 'set': {
      const value = typeof e.value === 'string' ? e.value : ''
      const shown = s.shown ?? KLINE_SHOWN
      const panels = INDICATORS.filter((x) => x.place === 'panel').map((x) => x.lens)
      if (e.field === 'grain')
        return { ...s, grain: KLINE_GRAINS.find(([g]) => g === value)?.[0] ?? s.grain }
      if (e.field === 'shown')
        return {
          ...s,
          shown: shown.includes(value) ? shown.filter((x) => x !== value) : [...shown, value],
        }
      if (e.field !== 'panel') return s
      const rest = shown.filter((x) => !panels.includes(x))
      return { ...s, shown: panels.includes(value) ? [...rest, value] : rest }
    }

    // 期間：上一段與下一段帶著哪一張卡；彈出的挑選裡選的照開著的那一張，選完收起
    case 'span': {
      const card = e.card ?? s.spanCard
      const spans = card === undefined ? s.spans : { ...s.spans, [card]: e.value ?? null }
      return e.card
        ? { ...s, spans }
        : {
            ...s,
            open: e.custom ? s.open : undefined,
            spanCustom: Boolean(e.custom),
            spanEdge: undefined,
            spans,
          }
    }
    case 'open':
      if (e.what === 'span')
        return {
          ...s,
          open: s.open === 'span' && s.spanCard === e.card ? undefined : 'span',
          spanCard: e.card,
          spanEdge: undefined,
        }
      if (e.what === 'since' || e.what === 'until') {
        const edge = e.what === 'since' ? 'since' : 'until'
        return { ...s, spanEdge: s.spanEdge === edge ? undefined : edge }
      }
      if (e.what === 'month') return { ...s, open: s.open === 'month' ? undefined : 'month' }
      return s
    default:
      return s
  }
}
