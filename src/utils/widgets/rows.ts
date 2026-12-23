/** 清單裡的一列：交易的卡、科目的卡、分類帳、規則與每一期、鏡頭的結果與變嚴重的、同步、備份、單位與資料源，每一個函式交出畫成一列要的屬性 */

import type { ProgressItemEvent, ProgressKind } from '@/types/app'
import type { Book } from '@/types/book'
import type { LineFact } from '@/types/fact'
import type { SyncRoute } from '@/types/file'
import type {
  Entry,
  Hue,
  LedgerNode,
  LedgerSettings,
  Line,
  Rule,
  Source,
  TemplateLine,
  Unit,
} from '@/types/ledger'
import type { DateSpan, Lens, Level, LineKind } from '@/types/lens'
import type { Message } from '@/types/message'
import type { MoneyKind } from '@/types/parts'
import type { Cell, LensResult, ResultRow } from '@/types/result'
import type { PeriodState, PlannedEntry, RulePeriod } from '@/types/rule'
import type {
  BackupCardOptions,
  BackupRowProps,
  BackupView,
  DiffRowProps,
  EntryCardOptions,
  EntryRowProps,
  Env,
  Face,
  GoalRowProps,
  LedgerRowOptions,
  LedgerRowProps,
  LensRowOptions,
  LensRowProps,
  NodeCardOptions,
  NodeRowProps,
  NodeSide,
  NodeSums,
  PeriodRowProps,
  RuleCardOptions,
  RuleRowProps,
  SignalRowProps,
  SourceAsk,
  SourceRowProps,
  SyncRowOptions,
  SyncRowProps,
  TaskRowProps,
  TemplateAmount,
  UnitRowOptions,
  UnitRowProps,
  UnitSum,
} from '@/types/widgets'
import type { Flag, LensState, Task } from '@/types/world'
import type { ItemKind, ItemOf, WriteKind } from '@/types/write'

import { SEVERITY } from '@/constants/lens'
import { clockOf, dayNumber, dayOf, dayText } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { MessageError } from '@/utils/ledger/message'
import { isFiniteNumber } from '@/utils/ledger/value'
import { hasParams } from '@/utils/lens/lensSpec'
import { kindOfLens } from '@/utils/lens/valueKind'
import { amountText } from '@/utils/parts/format'
import { periodsOf, plannedOf } from '@/utils/write/rule'

import {
  amountOf,
  bookedDay,
  countOf,
  cycleText,
  dotted,
  faceOf,
  failName,
  fullDay,
  kindName,
  lensName,
  levelName,
  lookOf,
  marketName,
  mergeKey,
  moneyText,
  monthSpan,
  nameOf,
  ownFace,
  pathName,
  percentText,
  priceDecimals,
  pricingText,
  reasonOf,
  roundTo,
  shortDay,
  unitFace,
} from './shared'

/** 每一期的狀態的標籤的色系，預計的沒有色系 */
const PERIOD_HUE: Record<PeriodState, Hue | undefined> = {
  done: 'green',
  due: 'yellow',
  planned: undefined,
  skipped: 'ink',
}

/** 同步走了每一條的等級 */
const SYNC_LEVEL: Record<SyncRoute, Level> = {
  adoptRemote: 'good',
  choseLocal: 'good',
  choseRemote: 'good',
  interrupted: 'serious',
  needsChoice: 'warning',
  same: 'good',
  tooManyRetries: 'serious',
  upload: 'good',
}

/** 差在哪一邊的色系 */
const DIFF_HUE = { both: 'yellow', local: 'sky', remote: 'violet' } as const

/** 備份是誰存的的圖示：本裝置、其他裝置、沒有記 */
const BACKUP_ICON = {
  mine: 'ph:device-mobile',
  none: 'ph:clock-counter-clockwise',
  theirs: 'ph:devices',
} as const

/** 預計的交易：同一本書記著展開得最遠的那一次，要的日子在裡面時不重算 */
const PLANNED = new WeakMap<Book, { today: number; to: number; out: { entries: PlannedEntry[] } }>()

/**
 * 明細的種類換成數字的顏色：兌換與重新歸類是轉移的顏色。
 * @param kind 明細的種類
 * @returns 數字的種類
 */
function moneyKindOf(kind: LineKind): MoneyKind {
  return kind === 'outflow' || kind === 'inflow' ? kind : 'transfer'
}

/**
 * 預計的交易：照核心的 plannedOf，同一天以前的每一期和展開到哪一天無關，所以展開得遠的那一次可以沿用。
 * @param book 帳本的書
 * @param today 今天，由 1970-01-01 起第幾天
 * @param day 要的那一天
 * @returns 每一筆預計的交易
 */
function plannedFor(book: Book, today: number, day: number): PlannedEntry[] {
  const hit = PLANNED.get(book)
  if (hit && hit.today === today && hit.to >= day) return hit.out.entries
  const to = Math.max(day, today)
  const out = plannedOf(book, today, to)
  PLANNED.set(book, { out, to, today })
  return out.entries
}

/**
 * 預計的那一期算出來的第一筆明細。
 * @param env 環境
 * @param rule 規則
 * @param day 那一期的日，由 1970-01-01 起第幾天
 * @returns 明細，算不出來時是沒有
 */
function plannedLine(env: Env, rule: Rule, day: number): Line | undefined {
  const id = `${rule.id}@${dayText(day)}`
  return plannedFor(env.book, dayNumber(env.today), day).find((e) => e.id === id)?.lines[0]
}

/**
 * 一個鏡頭的數寫成字：金額照單位的小數位數，其餘照給的位數。
 * @param env 環境
 * @param lens 鏡頭
 * @param value 數值
 * @param decimals 數的小數位數，金額照單位
 * @returns 字
 */
function countText(env: Env, lens: Lens, value: number, decimals: number): string {
  return kindOfLens(lens, env.all).value === 'money'
    ? moneyText(env, value, env.book.decimalsOf(lens.in) ?? 0)
    : amountText(value, env.locale, decimals)
}

/**
 * 一個鏡頭的值寫成字：金額照單位的小數位數並在單位和歸帳的單位不同時寫出單位，其餘最多兩位小數。
 * @param env 環境
 * @param lens 鏡頭
 * @param value 數值
 * @returns 字，沒有值時是 -
 */
function valueText(env: Env, lens: Lens, value: number): string {
  if (!isFiniteNumber(value)) return env.say({ key: 'parts.empty' })
  if (kindOfLens(lens, env.all).value !== 'money') return countOf(env, value)
  const text = moneyText(env, value, env.book.decimalsOf(lens.in) ?? 0)
  return lens.in === env.ledger.unit ? text : `${text} ${lens.in}`
}

/**
 * 一列每一段的識別：最後一天；一筆事實一段時先照那一筆交易、單位與日子認，再照它的第幾段認，沒有交易的是那一天與單位。
 * @param row 結果的一列
 * @returns 每一段的識別，照段的先後，先認的在前
 */
function cellKeysOf(row: ResultRow): string[][] {
  const seen = new Map<string, number>()
  return row.cells.map(({ fact, until }) => {
    if (!fact) return [String(until)]
    const key = JSON.stringify([
      'entry' in fact ? fact.entry : until,
      'unit' in fact ? fact.unit : '',
    ])
    const n = seen.get(key) ?? 0
    seen.set(key, n + 1)
    return [`${key}@${until}`, `${key}#${n}`]
  })
}

/**
 * 一段的哪幾樣換不了匯率：整段的值，與拿來比的每一欄。
 * @param row 結果的一列
 * @param at 第幾段
 * @returns 每一樣換不換得了，接成一句
 */
function failsOf(row: ResultRow, at: number): string {
  const others = Object.values(row.columns).filter((column) => column !== row.value)
  return [row.errors[at] === undefined, ...others.map((x) => isFiniteNumber(x[at]))].join()
}

/**
 * 一個鏡頭的一列在一筆交易都沒有時，那一段的等級。
 * @param env 環境
 * @param lens 鏡頭
 * @param row 列的識別，每一列各有目標值時取那一列的
 * @param cell 那一段，期間照它的起訖
 * @returns 等級，沒有成立的條件時是沒有
 */
function emptyLevelOf(env: Env, lens: Lens, row: string, cell: Cell): Level | undefined {
  const aim = typeof lens.aim === 'object' ? (lens.aim[row] ?? lens.aim) : lens.aim
  const range = { span: { since: dayText(cell.since), until: dayText(cell.until) } }
  return env.evaluator.resultOf({ ...lens, aim, by: undefined, range, where: { any: [] } }).level
}

/**
 * 變嚴重的一列：鏡頭與那一列的名稱、等級，一筆事實一段時多寫那一天，有目標值時多寫走到百分之幾與長條；值在有目標值或只算一欄時寫，算幾欄互相比的看不出是哪一欄。
 * @param env 環境
 * @param lens 鏡頭
 * @param row 結果的那一列
 * @param at 第幾段
 * @returns 列的屬性，按了打開鏡頭
 */
function worseRow(env: Env, lens: Lens, row: ResultRow, at: number): LensRowProps {
  const name = lensName(env, lens)
  const level = row.levels[at] ?? 'neutral'
  const value = row.value[at] ?? NaN
  const aim = typeof lens.aim === 'object' ? lens.aim[row.id] : lens.aim
  const ratio = isFiniteNumber(aim) && aim > 0 && value >= 0 ? value / aim : undefined
  const single = Object.keys(row.columns).length === 1
  const cell = row.cells[at]
  return {
    key: `${lens.id}|${row.id}|${at}`,
    ...ownFace({ ...lens, name }),
    ...(ratio === undefined ? {} : { meter: { level, value: Math.min(1, ratio) } }),
    name: dotted(env, [name, row.label]),
    note: dotted(env, [
      cell?.fact && shortDay(dayText(cell.until), env.today),
      levelName(env, level),
      ratio === undefined ? undefined : percentText(env, ratio),
    ]),
    on: { press: { id: lens.id, type: 'lens' } },
    ...(ratio !== undefined || single ? { value: valueText(env, lens, value) } : {}),
  }
}

/**
 * 交易的卡：清單的那一天是發生的那一天時，卡上是整筆交易；是歸帳的那一天時，卡上是歸帳在那一天的那幾筆明細。
 * @param env 環境
 * @param entry 交易
 * @param options 選取的交易、清單的那一天與說明寫日期
 * @returns 列的屬性
 */
export function entryCard(env: Env, entry: Entry, options: EntryCardOptions = {}): EntryRowProps {
  const { book, ledger, tz } = env
  const { day, selected, withDay } = options
  const at = dayOf(entry.at, tz)
  const booked = (line: Line): string => bookedDay(line, at, book)
  const on = { press: { id: entry.id, type: 'entry' as const } }

  // 這張卡算哪幾筆明細：清單的那一天和發生的那一天不同時，只算歸帳在那一天的
  const moved = day !== undefined && day !== at
  const lines = moved ? entry.lines.filter((line) => booked(line) === day) : entry.lines

  // 一組一組的明細：合併的鍵相同的合成一組，數字照十進位相加
  const byKey = new Map<string, { line: Line; outs: number[]; ins: number[] }>()
  for (const line of lines) {
    const group = byKey.get(mergeKey(line)) ?? { ins: [], line, outs: [] }
    group.outs.push(line.amount)
    group.ins.push(line.toAmount ?? line.amount)
    byKey.set(mergeKey(line), group)
  }
  const groups = [...byKey.values()].map(({ ins, line, outs }) => ({
    amount: sumOf(outs),
    from: line.from,
    kind: book.kindOf(line),
    tags: line.tags ?? [],
    to: line.to,
    toAmount: sumOf(ins),
    toUnit: line.toUnit ?? line.unit,
    unit: line.unit,
  }))
  const [first] = groups
  if (!first)
    return {
      amount: { decimals: 0, value: 0 },
      key: entry.id,
      minor: '',
      name: entry.note,
      on,
    }

  // 來去的理由那一端與帳戶那一端，徽章是規則的或來去的理由的
  const reason = reasonOf(book, first)
  const account = first.kind === 'inflow' ? first.to : first.from
  const rule = entry.rule ? ledger.rules.find((r) => r.id === entry.rule) : undefined
  const look = rule?.badge ? lookOf(rule.badge) : faceOf(book, reason ?? first.to)

  // 數字的單位：幾種單位混在一起時每一筆照發生那一天的價格看成歸帳的單位，有一筆看不成時只算第一組
  const mixed = groups.some(
    (g) => g.unit !== first.unit || (groups.length > 1 && g.toUnit !== g.unit),
  )
  const worth = (amount: number, unit: string, otherAmount: number, otherUnit: string): number =>
    mixed
      ? book.valueIn(
          { amount, dayNumber: dayNumber(at), otherAmount, otherUnit, unit },
          ledger.unit,
        )
      : amount
  const sides = groups.map((g) => ({
    ...g,
    got: worth(g.toAmount, g.toUnit, g.amount, g.unit),
    spent: worth(g.amount, g.unit, g.toAmount, g.toUnit),
  }))
  const seen = !mixed || sides.every((g) => Number.isFinite(g.spent) && Number.isFinite(g.got))
  const counted = seen ? sides : sides.slice(0, 1)
  const unit = mixed && seen ? ledger.unit : first.unit

  // 數字：種類都相同時是合計、照種類上色，其餘是帳戶那一端動了多少、沒有顏色
  const same = counted.every((g) => g.kind === first.kind)
  const total = roundTo(
    sumOf(
      counted.map((g) =>
        same
          ? first.kind === 'inflow'
            ? g.got
            : g.spent
          : (g.to === account ? g.got : 0) - (g.from === account ? g.spent : 0),
      ),
    ),
    unit,
    book,
  )
  const amount = amountOf(
    same && first.kind === 'outflow' ? -total : total,
    unit,
    book,
    ledger.unit,
    {
      ...(same ? { kind: moneyKindOf(first.kind) } : {}),
      ...(same && first.kind === 'inflow' ? { signed: true } : {}),
    },
  )

  // 另一種日子：卡在發生的那一天時寫歸帳的日，卡在歸帳的那一天時寫發生的日；一個月接一個月時寫分幾個月
  const all = [...new Set(entry.lines.map(booked))].sort()
  const others = all.filter((d) => d !== at)
  const monthOf = (d: string): number => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7))
  const monthly =
    all.length > 1 &&
    all.every(
      (d, i) =>
        i === 0 || (d.slice(8) === all[0]?.slice(8) && monthOf(d) === monthOf(all[i - 1] ?? d) + 1),
    )
  const [other] = others
  const when = moved
    ? env.say({ key: 'widgets.entry.happened', params: { day: shortDay(at, day) } })
    : other === undefined
      ? undefined
      : monthly
        ? env.say({ key: 'widgets.entry.spread', params: { n: all.length } })
        : others.length === 1
          ? env.say({ key: 'widgets.entry.booked', params: { day: shortDay(other, at) } })
          : env.say({ key: 'widgets.entry.bookedDays', params: { n: others.length } })

  // 帳戶：不只一個時第一個後面寫加幾個，轉帳寫兩端
  const accounts = new Set(groups.map((g) => (g.kind === 'inflow' ? g.to : g.from)))
  const accountText = reason
    ? accounts.size > 1
      ? env.say({
          key: 'widgets.entry.plus',
          params: { n: accounts.size - 1, name: nameOf(book, account) },
        })
      : nameOf(book, account)
    : env.say({
        key: 'widgets.pair',
        params: { from: nameOf(book, first.from), to: nameOf(book, first.to) },
      })

  // 名稱：來去的理由，沒有時是種類；兌換寫換成的數字與單位，幾組時寫等幾筆
  const kind = kindName(env, first.kind)
  const base = reason
    ? pathName(book, reason)
    : groups.length === 1 && first.toUnit !== first.unit
      ? env.say({
          key: 'widgets.entry.got',
          params: {
            amount: moneyText(
              env,
              roundTo(first.toAmount, first.toUnit, book),
              book.decimalsOf(first.toUnit) ?? 0,
            ),
            kind,
            unit: first.toUnit,
          },
        })
      : kind
  const name =
    groups.length > 1
      ? env.say({ key: 'widgets.entry.more', params: { n: groups.length, name: base } })
      : base

  // 說明：日期、備註與每一個標籤
  const tags = [...new Set(groups.flatMap((g) => g.tags))]
  const note = [
    dotted(env, [withDay ? shortDay(at) : undefined, entry.note]),
    ...tags.map((tag) => env.say({ key: 'widgets.tag', params: { tag } })),
  ]
    .filter(Boolean)
    .join(' ')
  return {
    key: moved ? `${entry.id}@${day}` : entry.id,
    ...look,
    name,
    ...(note ? { note } : {}),
    amount,
    minor: dotted(env, [accountText, when]),
    ...(entry.id === selected ? { selected: true } : {}),
    on,
  }
}

/**
 * 每一個科目的數字：持有的科目是現在的餘額與現值，來去的理由是一段期間的合計。
 * @param env 環境
 * @param side 哪一邊
 * @param span 來去的理由看哪一段期間，預設這個月，null 是全部
 * @returns 每一個科目每一種單位的數字，與連同底下的合計
 */
export function sumsOf(
  env: Env,
  side: NodeSide = 'held',
  span: DateSpan | null = monthSpan(env.today.slice(0, 7)),
): NodeSums {
  const { book, evaluator, ledger } = env
  const held = side === 'held'
  const result = evaluator.resultOf(
    held
      ? {
          by: ['node', 'unit'],
          id: 'nodes:held',
          in: ledger.unit,
          name: 'nodes:held',
          take: { q: 'quantity(amount)', w: 'worth()' },
          where: { held: true },
        }
      : {
          by: ['node', 'unit'],
          id: 'nodes:reason',
          in: ledger.unit,
          name: 'nodes:reason',
          range: span ? { span } : { all: {} },
          take: { q: 'quantity(amount)', w: 'sum(amount)' },
          where: { held: false },
        },
  )

  // 每一個科目每一種單位：整個期間一段
  const own = new Map<string, UnitSum[]>()
  for (const row of result.rows) {
    const [node = '', unit = ''] = row.id.split('|')
    const sums = own.get(node) ?? []
    sums.push({ q: row.columns.q?.[0] ?? 0, unit, w: row.columns.w?.[0] ?? 0 })
    own.set(node, sums)
  }

  // 列出的是沒有封存的下層，合計連同封存的；餘額看成歸帳的單位，不乘計入比例
  const kids = (id: string): LedgerNode[] => book.kidsOf(id).filter((n) => !n.hidden)
  const under = (id: string): string[] => [id, ...book.below(id)]
  const today = dayNumber(env.today)
  const inHome = (u: UnitSum): number =>
    u.unit === ledger.unit ? u.q : u.q * (book.priceOf(u.unit, ledger.unit, today) || NaN)
  return {
    balanceOf: (id) => sumOf(under(id).flatMap((x) => (own.get(x) ?? []).map(inHome))),
    kids,
    own,
    worthOf: (id) => sumOf(under(id).flatMap((x) => (own.get(x) ?? []).map((u) => u.w))),
  }
}

/**
 * 科目的卡：有下層的寫連同底下的合計，帳戶寫餘額、來去的理由寫流到它的；別的單位各一個標籤。
 * @param env 環境
 * @param node 科目
 * @param sums 每一個科目的數字
 * @param options 哪一邊、樹裡的第幾層與選取的科目
 * @returns 列的屬性
 */
export function nodeCard(
  env: Env,
  node: LedgerNode,
  sums: NodeSums,
  options: NodeCardOptions = {},
): NodeRowProps {
  const { book, ledger } = env
  const { depth, selected, side = 'held' } = options
  const home = ledger.unit
  const mine = (sums.own.get(node.id) ?? []).filter((u) => u.q !== 0 || u.w !== 0)

  // 主要的單位：科目預設的單位，沒有時是第一個有數字的；有下層的寫連同底下的合計
  const folded = sums.kids(node.id).length > 0
  const main = folded
    ? undefined
    : (mine.find((u) => u.unit === (book.unitOf(node.id) ?? home)) ?? mine[0])
  const rest = folded ? [] : mine.filter((u) => u !== main)

  // 帳戶照正負上色；來去的理由流到它的是支出、負的，流出來的是收入、帶正號
  const shown = (value: number, unit: string): NodeRowProps['amount'] =>
    side === 'held'
      ? amountOf(value, unit, book, home, { balance: true })
      : amountOf(
          -value,
          unit,
          book,
          home,
          value > 0 ? { kind: 'outflow' } : value < 0 ? { kind: 'inflow', signed: true } : {},
        )
  const sum = side === 'held' ? sums.balanceOf(node.id) : sums.worthOf(node.id)
  const amount = folded
    ? Number.isFinite(sum)
      ? shown(roundTo(sum, home, book), home)
      : {
          error: {
            name: failName(env),
            tip: [env.say({ key: 'widgets.node.under', params: { unit: home } })],
          },
          value: NaN,
        }
    : shown(main?.q ?? 0, main?.unit ?? home)

  // 最後一行靠右：別的單位各一個標籤；主要的單位和歸帳的單位不同時寫大約值多少，正負和上面的數字相同，換不了時寫無法換算
  const foot = rest.length
    ? {
        chips: rest.map((u) => ({
          name: `${moneyText(env, u.q, book.decimalsOf(u.unit) ?? 0)} ${u.unit}`,
        })),
      }
    : main && main.unit !== home
      ? {
          minor: Number.isFinite(main.w)
            ? env.say({
                key: 'widgets.node.about',
                params: {
                  amount: moneyText(
                    env,
                    roundTo(side === 'held' ? main.w : -main.w, home, book),
                    book.decimalsOf(home) ?? 0,
                  ),
                  unit: home,
                },
              })
            : failName(env),
        }
      : {}
  return {
    key: node.id,
    ...faceOf(book, node.id),
    name: node.name,
    ...(node.note ? { note: node.note } : {}),
    amount,
    ...foot,
    ...(depth ? { depth } : {}),
    ...(node.id === selected ? { selected: true } : {}),
    on: { press: { id: node.id, type: 'node' } },
  }
}

/**
 * 分類帳的列：名稱是對方的科目；帳戶寫動了多少與之後的餘額，來去的理由寫流到它的與累計；今天之後的淡掉。
 * @param env 環境
 * @param end 一端
 * @param balance 這一端之後的餘額
 * @param options 說明寫日期與餘額寫幣別
 * @returns 列的屬性
 */
export function ledgerRow(
  env: Env,
  end: LineFact,
  balance: number,
  options: LedgerRowOptions = {},
): LedgerRowProps {
  const { book, ledger, today } = env
  const { withDay, withUnit } = options
  const decimals = book.decimalsOf(end.unit) ?? 0
  const unit = withUnit ? ` ${end.unit}` : ''

  // 說明：那一端的日、備註與每一個標籤
  const note = dotted(env, [
    withDay ? shortDay(end.day, today) : undefined,
    end.note,
    ...end.tags.map((tag) => env.say({ key: 'widgets.tag', params: { tag } })),
  ])

  // 數字：帳戶的正負照這一端、顏色照那一筆明細的種類；來去的理由和交易的卡同一種寫法
  const tail = book.isHeld(end.node)
    ? {
        amount: amountOf(end.amount, end.unit, book, ledger.unit, {
          kind: moneyKindOf(end.kind),
          signed: true,
        }),
        minor: env.say({
          key: 'widgets.ledger.balance',
          params: { amount: `${moneyText(env, balance, decimals)}${unit}` },
        }),
      }
    : {
        amount: amountOf(
          -end.amount,
          end.unit,
          book,
          ledger.unit,
          end.amount > 0 ? { kind: 'outflow' } : { kind: 'inflow', signed: true },
        ),
        minor: env.say({
          key: 'widgets.ledger.running',
          params: { amount: `${moneyText(env, -balance, decimals)}${unit}` },
        }),
      }
  return {
    key: `${end.entry}|${end.node}|${end.day}|${end.amount}`,
    ...faceOf(book, end.other),
    name: book.isHeld(end.other) ? nameOf(book, end.other) : pathName(book, end.other),
    ...(note ? { note } : {}),
    ...tail,
    ...(end.dayNumber > dayNumber(today) ? { away: true } : {}),
    on: { press: { id: end.entry, type: 'entry' } },
  }
}

/**
 * 一條規則的樣子：自己的徽章，沒有時是現在那個階段第一筆明細的來去的理由的。
 * @param book 帳本的書
 * @param rule 規則
 * @returns 徽章與色系
 */
export function ruleFace(book: Book, rule: Rule): Face {
  if (rule.badge) return lookOf(rule.badge)
  const line = rule.phases.at(-1)?.lines[0]
  return line
    ? faceOf(book, reasonOf(book, { from: line.from, to: line.to, unit: line.unit }) ?? line.to)
    : ownFace(rule)
}

/**
 * 範本的數字：寫的數字照種類上色，流出是負的；用算式的寫「算式」。
 * @param env 環境
 * @param line 範本的明細，或算好的明細
 * @returns 數字，或一句字
 */
export function templateAmount(env: Env, line: Line | TemplateLine): TemplateAmount {
  if (typeof line.amount !== 'number') return { value: env.say({ key: 'widgets.rule.formula' }) }
  const kind = env.book.kindOf({ ...line, amount: line.amount })
  return {
    amount: amountOf(
      kind === 'outflow' ? -line.amount : line.amount,
      line.unit,
      env.book,
      env.ledger.unit,
      { kind: moneyKindOf(kind), ...(kind === 'inflow' ? { signed: true } : {}) },
    ),
  }
}

/**
 * 規則的卡：說明是週期、下一期與結束的日子，交易範本寫第一筆明細的兩端；用算式的寫最近一期算出來的數字；有到期的多一個標籤。
 * @param env 環境
 * @param rule 規則
 * @param options 往後看幾天
 * @returns 列的屬性
 */
export function ruleCard(env: Env, rule: Rule, options: RuleCardOptions = {}): RuleRowProps {
  const { book, today } = env
  const { horizon = 366 } = options
  const now = dayNumber(today)
  const periods = periodsOf(book, rule, now, now + horizon)
  const dues = periods.filter((p) => p.state === 'due')
  const next = periods.find((p) => p.state === 'planned')
  const phase = rule.phases.at(-1)
  const first = phase?.lines[0]

  // 說明：週期、下一期、結束的日子，最後一個階段沒有週期的是暫停；交易範本寫第一筆明細的兩端
  const template = !rule.phases.some((p) => p.rrule)
  const note = template
    ? first
      ? env.say({
          key: 'widgets.pair',
          params: { from: nameOf(book, first.from), to: nameOf(book, first.to) },
        })
      : ''
    : dotted(env, [
        cycleText(env, phase?.rrule) ?? env.say({ key: 'widgets.rule.paused' }),
        next
          ? env.say({
              key: 'widgets.rule.next',
              params: { day: shortDay(dayText(next.dayNumber), today) },
            })
          : undefined,
        rule.until
          ? env.say({ key: 'widgets.rule.until', params: { day: shortDay(rule.until, today) } })
          : undefined,
      ])

  // 數字：範本是算式時寫最近一期算出來的，和每一期的列相同
  const upcoming = periods.find((p) => p.state === 'due' || p.state === 'planned')
  const shown =
    first && typeof first.amount !== 'number' && upcoming
      ? (plannedLine(env, rule, upcoming.dayNumber) ?? first)
      : first
  return {
    key: rule.id,
    ...ruleFace(book, rule),
    name: rule.name,
    ...(note ? { note } : {}),
    ...(shown ? templateAmount(env, shown) : {}),
    ...(dues.length
      ? {
          chips: [
            {
              hue: 'yellow',
              name: env.say({ key: 'widgets.rule.due', params: { n: dues.length } }),
              tip: [
                env.say({ key: 'widgets.rule.dueTip' }),
                ...dues.map((p) => fullDay(dayText(p.dayNumber))),
              ],
            },
          ],
        }
      : {}),
    on: { press: { id: rule.id, type: 'rule' } },
  }
}

/**
 * 每一期的列：名稱是那一期的日，標籤是狀態；已實現的數字是對到的那一筆記的、按了打開那一筆的收據，其餘按了入帳那一期，還沒成為交易的標還沒成立。
 * @param env 環境
 * @param rule 規則
 * @param period 一期
 * @returns 列的屬性
 */
export function periodRow(env: Env, rule: Rule, period: RulePeriod): PeriodRowProps {
  const { ledger, today } = env
  const day = dayText(period.dayNumber)
  const [entryId] = period.entries
  const entry = ledger.entries.find((e) => e.id === entryId)
  const hue = PERIOD_HUE[period.state]

  // 數字：已實現的寫對到的那一筆記的；其餘寫範本的，範本是算式時到期與預計的寫算出來的
  const template = period.phase.lines[0]
  const first =
    period.state === 'done' && entry
      ? entry.lines[0]
      : template &&
          typeof template.amount !== 'number' &&
          (period.state === 'due' || period.state === 'planned')
        ? (plannedLine(env, rule, period.dayNumber) ?? template)
        : template

  // 說明：對到的那一筆的備註，對到不只一筆時寫對到幾筆
  const note = dotted(env, [
    entry?.note,
    period.entries.length > 1
      ? env.say({ key: 'widgets.period.matched', params: { n: period.entries.length } })
      : undefined,
  ])
  return {
    key: `${rule.id}@${day}`,
    ...ruleFace(env.book, rule),
    name: shortDay(day, today),
    ...(note ? { note } : {}),
    ...(first ? templateAmount(env, first) : {}),
    chips: [{ name: env.say({ key: `widgets.period.${period.state}` }), ...(hue ? { hue } : {}) }],
    ...(period.state === 'planned' ? { away: true } : {}),
    ...(period.state === 'done' ? {} : { ghost: true }),
    on: {
      press:
        period.state === 'done' && entryId !== undefined
          ? { id: entryId, type: 'entry' }
          : { day, rule: rule.id, type: 'realize' },
    },
  }
}

/**
 * 到期的：到今天為止還沒有入帳的每一期，名稱是規則的名稱、說明寫是哪一天的那一期，按了入帳那一期。
 * @param env 環境
 * @returns 每一期的列
 */
export function dueRows(env: Env): PeriodRowProps[] {
  const { book, ledger, today } = env
  const now = dayNumber(today)
  return ledger.rules.flatMap((rule) =>
    periodsOf(book, rule, now, now)
      .filter((p) => p.state === 'due')
      .map((p) => ({
        ...periodRow(env, rule, p),
        name: rule.name,
        note: env.say({
          key: 'widgets.period.dueNote',
          params: { day: shortDay(dayText(p.dayNumber), today) },
        }),
      })),
  )
}

/**
 * 進展的一列：燈號、任務、目標在進展與任務追蹤裡按了打開進展的詳細。
 * @param kind 任務、目標或燈號
 * @param row 列的屬性
 * @returns 列的屬性，按了打開進展的詳細
 */
export function toProgress<T extends SignalRowProps | TaskRowProps | GoalRowProps>(
  kind: ProgressKind,
  row: T,
): T & { on: { press: ProgressItemEvent } } {
  return { ...row, on: { press: { id: row.key, type: 'progressItem', what: kind } } }
}

/**
 * 燈號的列：等級的色點、名稱、現在的值與等級的名稱；照參數求值的燈號由呼叫的地方交進結果，鏡頭的檢視器沒有參數，按了不打開。
 * @param env 環境
 * @param lens 鏡頭
 * @param seen 照參數求值的結果，沒有時用環境的求值算、按了打開鏡頭
 * @returns 列的屬性
 */
export function signalRow(env: Env, lens: Lens, seen?: LensResult): SignalRowProps {
  const result = seen ?? env.evaluator.resultOf(lens)
  const level = result.level ?? 'neutral'
  return {
    key: lens.id,
    level,
    name: lensName(env, lens),
    note: levelName(env, level) ?? env.say({ key: 'widgets.signal.none' }),
    ...(seen ? {} : { on: { press: { id: lens.id, type: 'lens' as const } } }),
    value: valueText(env, lens, result.value),
  }
}

/**
 * 任務的列：這一期成立了沒有、還差多少、熟練與連續幾期。
 * @param env 環境
 * @param lens 鏡頭
 * @param task 世界裡的那一個任務
 * @returns 列的屬性
 */
export function taskRow(env: Env, lens: Lens, task: Task): TaskRowProps {
  const { done, left, open, progress, skill, streak = 0, times = 0 } = task
  const decimals = env.book.decimalsOf(lens.in) ?? 0
  const note = !open
    ? env.say({ key: 'widgets.task.closed' })
    : done
      ? env.say({ key: 'widgets.task.done' })
      : isFiniteNumber(left)
        ? env.say({ key: 'widgets.left', params: { amount: countText(env, lens, left, decimals) } })
        : env.say({ key: 'widgets.task.undone' })
  return {
    key: lens.id,
    ...ownFace({ ...lens, name: lensName(env, lens) }),
    name: lensName(env, lens),
    note,
    ...(open
      ? {
          chips: [
            {
              hue: 'ink',
              name: env.say({ key: 'widgets.task.skill', params: { n: skill } }),
              tip: [
                env.say({ key: 'widgets.task.skillName' }),
                env.say({ key: 'widgets.task.times', params: { n: times } }),
              ],
            },
            ...(streak > 1
              ? [
                  {
                    hue: 'orange' as const,
                    name: env.say({ key: 'widgets.task.streak', params: { n: streak } }),
                  },
                ]
              : []),
          ],
        }
      : {}),
    meter: {
      value: !open ? 0 : done ? 1 : (progress ?? 0),
      ...(open && done ? { level: 'good' } : {}),
    },
    ...(open ? {} : { away: true }),
    on: { press: { id: lens.id, type: 'lens' } },
  }
}

/**
 * 目標的列：現在的值、目標值、還差多少，還沒達成時說明的最前面寫旗的狀態；還差多少與走到哪裡讀世界交出的。
 * @param env 環境
 * @param lens 鏡頭
 * @param goal 世界裡的那一個目標
 * @param flag 旗的狀態，淨值以外的目標沒有旗
 * @returns 列的屬性
 */
export function goalRow(env: Env, lens: Lens, goal: LensState, flag?: Flag['flag']): GoalRowProps {
  const { book, ledger } = env
  const decimals = book.decimalsOf(lens.in) ?? 0
  const value = isFiniteNumber(goal.value) ? goal.value : 0
  const aim = isFiniteNumber(lens.aim) ? lens.aim : 0
  const note = goal.done
    ? env.say({ key: 'widgets.goal.done' })
    : dotted(env, [
        flag === undefined || flag === 'reached'
          ? undefined
          : env.say({ key: `widgets.goal.${flag}` }),
        env.say({
          key: 'widgets.left',
          params: { amount: countText(env, lens, goal.left ?? 0, decimals) },
        }),
      ])
  return {
    key: lens.id,
    ...ownFace({ ...lens, name: lensName(env, lens) }),
    name: lensName(env, lens),
    note,
    amount: amountOf(value, lens.in, book, ledger.unit),
    minor: env.say({
      key: 'widgets.goal.aim',
      params: { amount: countText(env, lens, aim, decimals) },
    }),
    meter: { value: goal.done ? 1 : (goal.progress ?? 0), ...(goal.done ? { level: 'good' } : {}) },
    on: { press: { id: lens.id, type: 'lens' } },
  }
}

/**
 * 變嚴重的每一列：帳本裡有判定的鏡頭與開啟的燈號，每一列今天所在的那一段和之前的同一段比，一筆事實一段時每一段都比；之前沒有那一段時和一筆交易都沒有時比。
 * @param before 之前的環境
 * @param after 之後的環境
 * @returns 每一列，嚴重的在前；換不了匯率、之前還沒有等級而判定裡有良好、判定算不出來的鏡頭不列
 */
export function worseRows(before: Env, after: Env): LensRowProps[] {
  const today = dayNumber(after.today)
  const good = SEVERITY.indexOf('good')
  const ids = new Set([
    ...after.ledger.lenses.filter((l) => l.test && !hasParams(l)).map((l) => l.id),
    ...after.world.signals.filter((s) => s.open).map((s) => s.id),
  ])

  // 一個鏡頭變嚴重的每一列與它在嚴重的先後裡的位置，越嚴重越小
  const worseIn = (lens: Lens): Array<[number, LensRowProps]> => {
    // 之後不良好的每一段，沒有時不用算之前的
    const bad = after.evaluator.resultOf(lens).rows.flatMap((row) => {
      const places = row.cells.flatMap((cell, i) => {
        const rank = SEVERITY.indexOf(row.levels[i] ?? 'neutral')
        const here = cell.fact ?? (cell.since <= today && today <= cell.until)
        return here && rank >= 0 && rank < good && isFiniteNumber(row.value[i])
          ? [{ cell, i, rank }]
          : []
      })
      return places.length ? [{ places, row }] : []
    })
    if (!bad.length) return []

    // 和之前的同一段比：換不換得了匯率和之前不同時不比；之前沒有等級時，判定裡沒有良好的當成良好
    const past = new Map(before.evaluator.resultOf(lens).rows.map((row) => [row.id, row]))
    const graded = lens.test?.some(([, level]) => level === 'good')
    return bad.flatMap(({ places, row }) => {
      const was = past.get(row.id)
      const keys = cellKeysOf(row)
      const spots = new Map(was && cellKeysOf(was).flatMap((all, i) => all.map((key) => [key, i])))
      return places.flatMap(({ cell, i, rank }): Array<[number, LensRowProps]> => {
        const at = keys[i]?.map((key) => spots.get(key)).find((x) => x !== undefined)
        const known = was && at !== undefined
        if (known && failsOf(was, at) !== failsOf(row, i)) return []
        const level = known ? was.levels[at] : emptyLevelOf(before, lens, row.id, cell)
        const from = SEVERITY.indexOf(level ?? 'neutral')
        if (from < 0 && graded) return []
        return rank < (from < 0 ? good : from) ? [[rank, worseRow(after, lens, row, i)]] : []
      })
    })
  }
  return [...ids]
    .flatMap((id) => {
      try {
        return worseIn(after.evaluator.lensById(id))
      } catch (e) {
        if (!(e instanceof MessageError)) throw e
        return []
      }
    })
    .sort(([a], [b]) => a - b)
    .map(([, row]) => row)
}

/**
 * 同步的狀態：走了哪一條的名稱、等級與說明；本裝置有還沒上傳的修改時是注意；同步交回讀不出遠端的問題時是嚴重，說明寫那一句；儲存的地方的登入過期時寫需要重新登入。
 * @param env 環境
 * @param route 走了哪一條，或同步交回的問題，沒有同步過時是沒有
 * @param dirty 本裝置有還沒上傳的修改
 * @param options 上次同步的那一刻、時區、今天與登入過期了沒有
 * @returns 列的屬性
 */
export function syncRow(
  env: Env,
  route: SyncRoute | { problem: Message } | undefined,
  dirty: boolean,
  options: SyncRowOptions = {},
): SyncRowProps {
  const { expired = false, last, today, tz = env.tz } = options
  const [name, level, note] = expired
    ? [
        env.say({ key: 'widgets.sync.expired.name' }),
        dirty ? ('warning' as const) : ('neutral' as const),
        env.say({ key: 'widgets.sync.expired.note' }),
      ]
    : route === undefined
      ? [
          env.say({ key: 'widgets.sync.never.name' }),
          'neutral' as const,
          env.say({ key: 'widgets.sync.never.note' }),
        ]
      : typeof route === 'object'
        ? [env.say({ key: 'widgets.sync.unreadable' }), 'serious' as const, env.say(route.problem)]
        : [
            env.say({ key: `widgets.sync.routes.${route}.name` }),
            SYNC_LEVEL[route],
            env.say({ key: `widgets.sync.routes.${route}.note` }),
          ]
  const waiting = dirty && level === 'good'
  return {
    key: 'sync',
    level: waiting ? 'warning' : level,
    name: waiting ? env.say({ key: 'widgets.sync.waiting.name' }) : name,
    note: waiting ? env.say({ key: 'widgets.sync.waiting.note' }) : note,
    value: levelName(env, waiting ? 'warning' : level) ?? env.say({ key: 'parts.empty' }),
    ...(last
      ? {
          minor: env.say({
            key: 'widgets.sync.last',
            params: { day: shortDay(dayOf(last, tz), today), time: clockOf(last, tz) },
          }),
        }
      : {}),
    on: { press: { type: 'sync' } },
  }
}

/**
 * 差在哪一筆：徽章是種類的名稱，說明是種類，交易多寫發生的那一天；標籤與色系照差在哪一邊。這一列沒有事件。
 * @param env 環境
 * @param kind 種類，帳本的設定是 ledger
 * @param local 本裝置的那一筆，沒有時是沒有
 * @param remote 雲端的那一筆，沒有時是沒有
 * @returns 列的屬性
 */
export function diffRow(
  env: Env,
  kind: WriteKind,
  local: ItemOf[ItemKind] | LedgerSettings | undefined,
  remote: ItemOf[ItemKind] | LedgerSettings | undefined,
): DiffRowProps {
  const item = local ?? remote
  const where = local && remote ? 'both' : local ? 'local' : 'remote'
  const kindText = env.say({ key: `items.names.${kind}` })

  // 名稱：交易是備註，設定是設定的那幾樣，其餘是名稱或鍵；說明：種類，交易多寫發生的那一天
  const id =
    !item || kind === 'ledger'
      ? ''
      : 'id' in item
        ? item.id
        : 'code' in item
          ? item.code
          : 'key' in item
            ? item.key
            : ''
  const name =
    kind === 'ledger' || !item
      ? env.say({ key: 'widgets.diff.settings' })
      : 'note' in item && 'at' in item
        ? item.note || env.say({ key: 'widgets.diff.noNote' })
        : 'name' in item
          ? item.name
          : id
  const note =
    item && 'at' in item ? dotted(env, [kindText, fullDay(dayOf(item.at, env.tz))]) : kindText
  return {
    badge: { name: kindText },
    chips: [{ hue: DIFF_HUE[where], name: env.say({ key: `widgets.diff.${where}` }) }],
    hue: DIFF_HUE[where],
    key: `${kind}:${id}`,
    name,
    note,
  }
}

/**
 * 備份的卡：名稱是當地的日期與時間，說明寫本裝置或其他裝置存的，數字下面寫幾筆交易；整張不能按，右邊是還原與刪除這一份。
 * @param env 環境
 * @param backup 一份備份
 * @param options 本裝置的名稱與今天
 * @returns 列的屬性
 */
export function backupCard(
  env: Env,
  backup: BackupView,
  options: BackupCardOptions = {},
): BackupRowProps {
  const { me, today } = options
  const day = dayOf(backup.at, env.tz)
  const from = backup.device === undefined ? 'none' : backup.device === me ? 'mine' : 'theirs'
  return {
    act: [
      {
        name: env.say({ key: 'widgets.backup.restore' }),
        on: { press: { key: backup.key, type: 'restore' } },
      },
      {
        icon: 'ph:trash',
        iconOnly: true,
        kind: 'danger',
        name: env.say({ key: 'widgets.backup.drop' }),
        on: { press: { key: backup.key, type: 'dropBackup' } },
      },
    ],
    badge: { main: BACKUP_ICON[from] },
    hue: from === 'mine' ? 'sky' : 'ink',
    key: backup.key,
    minor: env.say({
      key: 'widgets.backup.entries',
      params: { count: amountText(backup.entries, env.locale), n: backup.entries },
    }),
    name: `${today ? shortDay(day, today) : fullDay(day)} ${clockOf(backup.at, env.tz)}`,
    ...(from === 'none' ? {} : { note: env.say({ key: `widgets.backup.${from}` }) }),
  }
}

/**
 * 單位的列：代號、名稱、今天一個值多少歸帳的單位與價格由哪裡來；歸帳的單位寫它是歸帳的單位。
 * @param env 環境
 * @param unit 單位
 * @param options 選取的單位
 * @returns 列的屬性
 */
export function unitRow(env: Env, unit: Unit, options: UnitRowOptions = {}): UnitRowProps {
  const { book, ledger, today } = env
  const home = ledger.unit
  const mine = unit.code === home
  const day = dayNumber(today)
  const price = mine ? 0 : book.priceOf(unit.code, home, day)

  // 價格由哪裡來：指到市場的寫市場的名稱，有定價的寫今天以前最近一筆定價的日
  const step = mine ? undefined : book.stepOf(unit.code, day)
  const from =
    unit.market !== undefined
      ? marketName(env, unit.market)
      : step?.by === 'pricing'
        ? pricingText(env, step.day)
        : undefined
  const tail = mine
    ? {}
    : price
      ? {
          amount: {
            decimals: priceDecimals(book, home, price),
            unit: home,
            value: price,
          },
          ...(from ? { minor: from } : {}),
        }
      : { minor: env.say({ key: 'widgets.unit.noPrice' }), value: env.say({ key: 'parts.empty' }) }
  return {
    key: unit.code,
    ...unitFace(unit, env.locale),
    name: unit.code,
    note: dotted(env, [unit.name, mine ? env.say({ key: 'widgets.unit.home' }) : undefined]),
    ...tail,
    ...(unit.code === options.selected ? { selected: true } : {}),
    on: { press: { code: unit.code, type: 'unit' } },
  }
}

/**
 * 資料源的列：讀到了是良好、讀不到是嚴重並寫原因，還沒詢問與停用的是中性，停用的淡掉。
 * @param env 環境
 * @param source 資料源
 * @param asked 最近一次詢問的結果，沒有詢問過時是沒有
 * @param today 今天，有它時讀到的日寫短的
 * @returns 列的屬性
 */
export function sourceRow(
  env: Env,
  source: Source,
  asked?: SourceAsk,
  today?: string,
): SourceRowProps {
  const level = !source.on || !asked ? 'neutral' : asked.ok ? 'good' : 'serious'
  const note = !source.on
    ? env.say({ key: 'widgets.source.off' })
    : !asked
      ? env.say({ key: 'widgets.source.never' })
      : asked.ok
        ? env.say({
            key: 'widgets.source.read',
            params: { day: today ? shortDay(asked.day, today) : fullDay(asked.day) },
          })
        : asked.why
          ? env.say({ key: 'widgets.source.failWhy', params: { why: asked.why } })
          : env.say({ key: 'widgets.source.fail' })
  return {
    key: source.key,
    level,
    name: source.key,
    note,
    value: env.say({ key: 'widgets.source.rank', params: { n: source.rank } }),
    ...(source.on ? {} : { away: true }),
    on: { press: { key: source.key, type: 'source' } },
  }
}

/**
 * 鏡頭的一列：徽章、名稱、說明與右邊一句照給的；有目標值的多一條走到哪裡的長條，照鏡頭判定的等級上色；按了打開它的檢視器。
 * @param env 環境
 * @param lens 鏡頭
 * @param options 說明、右邊的一句與選取的鏡頭
 * @returns 列的屬性
 */
export function lensRow(env: Env, lens: Lens, options: LensRowOptions = {}): LensRowProps {
  const { note, selected, value } = options
  const result = env.evaluator.resultOf(lens)
  const aim = isFiniteNumber(lens.aim) && lens.aim ? lens.aim : undefined
  return {
    key: lens.id,
    ...ownFace({ ...lens, name: lensName(env, lens) }),
    name: lensName(env, lens),
    ...(note ? { note } : {}),
    ...(value !== undefined ? { value } : {}),
    ...(aim !== undefined && isFiniteNumber(result.value)
      ? {
          meter: {
            value: Math.max(0, Math.min(1, result.value / aim)),
            ...(result.level ? { level: result.level } : {}),
          },
        }
      : {}),
    ...(lens.id === selected ? { selected: true } : {}),
    on: { press: { id: lens.id, type: 'lens' } },
  }
}
