/** 視角：一個鏡頭的結果畫成什麼樣子，照輸出的形狀與目標值給可以選的視角，交出那一種要的幾段；資訊卡是一個鏡頭、一個視角與一個大小 */

import type { CardEvent } from '@/types/app'
import type { ByKey, DateSpan, FormulaTree, FormulaValue, Lens, Level } from '@/types/lens'
import type { IconId, MenuEntry, RulerItem } from '@/types/parts'
import type { ConvertError } from '@/types/result'
import type { PeriodSection, Section } from '@/types/sections'
import type {
  CardEdit,
  CardOfOptions,
  EntryRowProps,
  Env,
  InfoCardProps,
  OutputShape,
  ResultCell,
  ResultRowView,
  ResultTableProps,
  ViewOfOptions,
} from '@/types/widgets'
import type { CardSize, StoredCard, ViewKey } from '@/types/world'

import { LINE_KINDS } from '@/constants/lens'
import { PINNED_SIZES } from '@/constants/seeds'
import { dayNumber, dayOf, dayText, isDayText } from '@/utils/ledger/date'
import { minus, plus, sumOf, times } from '@/utils/ledger/decimal'
import { isFiniteNumber } from '@/utils/ledger/value'
import { ev, isTrue, treeOf } from '@/utils/lens/formula'
import { isCutKey, keyName, sourcesOf } from '@/utils/lens/lensSpec'

import { figureCard } from './cards'
import { cellOf, columnSum, pickOf, resultTable, seriesChart } from './charts'
import { entryCard } from './rows'
import {
  daysOf,
  failOf,
  kindName,
  lensName,
  moneyText,
  monthEnd,
  monthName,
  monthPlus,
  newestFirst,
  rangeText,
  rowName,
} from './shared'

/** 每一種視角的圖示 */
const VIEW_ICONS: Record<ViewKey, IconId> = {
  area: 'ph:wave-sine',
  bars: 'ph:chart-bar',
  entries: 'ph:receipt',
  figure: 'ph:hash',
  flow: 'ph:flow-arrow',
  heatmap: 'ph:calendar-dots',
  line: 'ph:chart-line-up',
  periods: 'ph:chart-bar-horizontal',
  pie: 'ph:chart-pie-slice',
  ranking: 'ph:list-numbers',
  report: 'ph:file-text',
  ring: 'ph:circle-notch',
  ruler: 'ph:ruler',
  segments: 'ph:rows',
  spark: 'ph:chart-line',
  table: 'ph:table',
  waterfall: 'ph:steps',
}

/** 資訊卡的大小，由小到大：小、小・橫、小・直、中、大、寬、滿版 */
const SIZES: CardSize[] = ['s', 'w', 't', 'm', 'l', 'xl', 'full']

/** 每一種視角能用的大小，第一個是預設：數字與走勢是小的，有軸的圖與偏離尺至少四欄寬，錢的流向、報表與交易清單要大 */
const VIEW_SIZES: Record<ViewKey, CardSize[]> = {
  area: ['m', 'w', 'l', 'xl', 'full'],
  bars: ['m', 'w', 'l', 'xl', 'full'],
  entries: ['full', 'xl'],
  figure: ['s', 'w'],
  flow: ['l', 'xl'],
  heatmap: ['l', 'm', 'xl', 'full'],
  line: ['m', 'w', 'l', 'xl', 'full'],
  periods: ['w', 'm', 'xl'],
  pie: ['m', 't', 'l'],
  ranking: ['m', 't', 'l'],
  report: ['full', 'xl'],
  ring: ['s', 'l'],
  ruler: ['m', 'l', 'xl'],
  segments: ['w', 'm'],
  spark: ['s', 'w'],
  table: ['full', 'm', 'l', 'xl'],
  waterfall: ['m', 'l', 'xl', 'full'],
}

/** 每一種形狀可以選的視角，第一個是預設 */
const BY_SHAPE: Record<OutputShape, ViewKey[]> = {
  groups: ['pie', 'ranking', 'segments', 'table'],
  matrix: ['bars', 'line', 'area', 'pie', 'ranking', 'segments', 'table'],
  series: ['spark', 'bars', 'line', 'area', 'periods', 'table'],
  value: ['figure'],
}

/** 取持有的量的算式：報表裡只有一種外幣的列寫成那一種貨幣 */
const HOLDINGS = ['worth()', 'balance()']

/** 偏離尺的預設的容許：條件讀不出區間時，目標的上下取 0.05 與目標的兩成中較小的 */
const RULER_BAND = { points: 0.05, share: 0.2 }

/** 偏離尺由條件找區間：往兩邊找的第一步、最遠找到離目標多遠、找到之後二分幾次與兩端取到小數第幾位；比例在 0 到 1 之間，最遠是整個範圍 */
const RULER_SEARCH = { digits: 9, first: 1 / 1024, halvings: 40, reach: 1 }

/**
 * 鏡頭的分組與分段的鍵的名稱。
 * @param lens 鏡頭
 * @returns 每一個鍵的名稱
 */
function keysOf(lens: Lens): string[] {
  return (lens.by ?? []).map(keyName)
}

/**
 * 鏡頭每月一段：報表有期間的切換、預設看今年的那一種。
 * @param lens 鏡頭
 * @returns 每月一段時是 true
 */
function isMonthly(lens: Lens): boolean {
  return keysOf(lens).includes('month')
}

/**
 * 帳本最早的一筆交易在哪一天。
 * @param env 環境
 * @returns 由 1970-01-01 起第幾天，沒有交易時是 Infinity
 */
function firstDay(env: Env): number {
  return Math.min(...env.ledger.entries.map((e) => dayNumber(dayOf(e.at, env.tz))))
}

/**
 * 每一組在今天所在的那一段的值：只有分組的取那一個值；由大到小，是 0 的不列。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 每一組的名稱、色系與值的絕對值
 */
function groupsNow(
  env: Env,
  lens: Lens,
): Array<{ name: string; hue?: ResultRowView['hue']; value: number }> {
  return groupsSigned(env, lens, false)
    .map((x) => ({ ...x, value: Math.abs(x.value) }))
    .sort((a, b) => b.value - a.value)
}

/**
 * 每一組在今天所在的那一段帶正負的值，是 0 的不列；錢的流向與瀑布圖的組名不寫種類那一段。
 * @param env 環境
 * @param lens 鏡頭
 * @param plain 組名不寫種類那一段
 * @returns 每一組的名稱、色系與值
 */
function groupsSigned(
  env: Env,
  lens: Lens,
  plain = true,
): Array<{ name: string; hue?: ResultRowView['hue']; value: number }> {
  const result = env.evaluator.resultOf(lens)
  const at = result.todayIndex >= 0 ? result.todayIndex : (result.rows[0]?.cells.length ?? 1) - 1
  const kinds = LINE_KINDS.map((k) => kindName(env, k))
  const bare = (name: string): string =>
    name
      .split(' / ')
      .filter((x) => !kinds.includes(x))
      .join(' / ') || name
  return resultTable(env, lens, { last: Infinity })
    .rows.map((row) => ({
      name: plain ? bare(row.name) : row.name,
      ...(row.hue ? { hue: row.hue } : {}),
      value: result.rows.find((x) => x.id === row.key)?.value[at] ?? 0,
    }))
    .filter((x) => x.value)
}

/**
 * 上期結轉：同一個鏡頭去掉時間的分段、期間是第一欄以前的全部；到那時的值得到上一期的期末，加總的值得到以前的合計。
 * @param env 環境
 * @param lens 鏡頭
 * @param since 第一欄的起點
 * @returns 列的識別 → 值與換不了的原因，第一欄以前沒有交易時是沒有
 */
function carryOf(
  env: Env,
  lens: Lens,
  since: number,
): Map<string, { value: number | undefined; fail: ConvertError | undefined }> | undefined {
  const first = firstDay(env)
  if (!Number.isFinite(first) || first >= since) return undefined
  const result = env.evaluator.resultOf({
    ...lens,
    by: (lens.by ?? []).filter((b) => !isCutKey(b)),
    id: `${lens.id}~carry~${since}`,
    range: { span: { since: dayText(first), until: dayText(since - 1) } },
  })
  return new Map(result.rows.map((row) => [row.id, { fail: row.errors[0], value: row.value[0] }]))
}

/**
 * 寫成自己的幣別的列：取的是持有、照科目或層分組時，那一列底下的持有只有一種單位、是法幣、和鏡頭的單位不同，那一列寫成那一種貨幣的餘額。
 * @param env 環境
 * @param lens 鏡頭
 * @param pick 取哪幾段
 * @param since 上期結轉的起點，沒有上期結轉時是沒有
 * @returns 列的識別 → 每一格
 */
function ownOf(
  env: Env,
  lens: Lens,
  pick: number[],
  since: number | undefined,
): Map<string, ResultCell[]> {
  const by = lens.by ?? []
  const group = by.filter((b) => ['node', 'level'].includes(keyName(b)))
  const out = new Map<string, ResultCell[]>()
  if (
    typeof lens.take !== 'string' ||
    !HOLDINGS.includes(lens.take.replace(/\s/g, '')) ||
    group.length !== 1
  )
    return out

  // 每一列每一種單位的餘額，與第一欄以前的餘額
  const time = by.filter((b) => isCutKey(b))
  const hold = { ...lens, take: 'balance()' }
  const keys: ByKey[] = [...group, 'unit']
  const result = env.evaluator.resultOf({ ...hold, by: [...keys, ...time], id: `${lens.id}~own` })
  const before =
    since === undefined
      ? undefined
      : env.evaluator.resultOf({
          ...hold,
          by: keys,
          id: `${lens.id}~own~${since}`,
          range: { span: { since: dayText(firstDay(env)), until: dayText(since - 1) } },
        })
  const units = new Map<
    string,
    Array<{ unit: string; values: number[]; carry: number | undefined }>
  >()
  for (const row of result.rows) {
    const [key = '', unit = ''] = row.id.split('|')
    const values = pick.map((i) => row.value[i] ?? NaN)
    const carry = before?.rows.find((x) => x.id === row.id)?.value[0]
    if ([...values, carry].some((x) => isFiniteNumber(x) && x !== 0))
      units.set(key, [...(units.get(key) ?? []), { carry, unit, values }])
  }

  // 只有一種法幣、和鏡頭的單位不同的列
  const fiat = (code: string): boolean =>
    env.ledger.units.find((u) => u.code === code)?.market === 'fiat'
  const cell = (x: number | undefined, unit: string): ResultCell =>
    isFiniteNumber(x) ? { decimals: env.book.decimalsOf(unit) ?? 0, unit, value: x } : null
  for (const [key, [one, ...more]] of units)
    if (one && !more.length && one.unit !== lens.in && fiat(one.unit))
      out.set(key, [
        ...(since === undefined ? [] : [cell(one.carry, one.unit)]),
        ...one.values.map((x) => cell(x, one.unit)),
      ])
  return out
}

/**
 * 每一列的目標比例：目標值是列的識別對數字，有分組，每一個目標都在 0 到 1 之間；目標值的鍵都是日期時是每一段的目標。
 * @param lens 鏡頭
 * @returns 列的識別 → 目標，鏡頭沒有每一列的目標比例時是沒有
 */
function rowAims(lens: Lens): Record<string, number> | undefined {
  const aim = lens.aim
  if (typeof aim !== 'object') return undefined
  const ids = Object.keys(aim)
  const grouped = keysOf(lens).some((k) => !isCutKey(k))
  const shares = Object.values(aim).every((v) => isFiniteNumber(v) && v >= 0 && v <= 1)
  return grouped && ids.length && !ids.every(isDayText) && shares ? aim : undefined
}

/**
 * 偏離尺的一列容許的區間：值換到目標的兩邊時，條件判定的等級和值在目標上時相同的那一段；往兩邊各找到等級換掉的地方，條件讀那一列的其他欄，用到合計或一段裡的量、有一邊找不到時是沒有。
 * @param lens 鏡頭
 * @param target 目標
 * @param column 那一列今天那一段的一欄的值，沒有那一欄時是沒有
 * @returns 下限與上限，條件讀不出區間時是沒有
 */
function bandOf(
  lens: Lens,
  target: number,
  column: (name: string) => number | undefined,
): [number, number] | undefined {
  const tests = (lens.test ?? []).map(([t, level]): [FormulaTree, Level] => [treeOf(t), level])
  if (!tests.length) return undefined
  const levelAt = (value: number): Level | undefined => {
    const get = (name: string): FormulaValue | undefined =>
      name === 'value' ? value : name === 'aim' ? target : column(name)
    return tests.find(([t]) => isTrue(ev(t, { get })))?.[1]
  }

  // 往一邊找：由一小步起加倍到等級換掉，再二分到換掉的那一點
  const edge = (dir: 1 | -1, base: Level | undefined): number | undefined => {
    let inside = 0
    let outside = RULER_SEARCH.first
    while (levelAt(target + dir * outside) === base) {
      inside = outside
      outside *= 2
      if (outside > RULER_SEARCH.reach) return undefined
    }
    for (let k = 0; k < RULER_SEARCH.halvings; k++) {
      const mid = (inside + outside) / 2
      if (levelAt(target + dir * mid) === base) inside = mid
      else outside = mid
    }
    return +(target + dir * inside).toFixed(RULER_SEARCH.digits)
  }
  try {
    const base = levelAt(target)
    const low = edge(-1, base)
    const high = edge(1, base)
    return low === undefined || high === undefined ? undefined : [low, high]
  } catch {
    return undefined
  }
}

/**
 * 偏離尺的每一列：目標值裡的每一列在今天那一段的值，沒有交易的列是 0，換算不了的列不畫；容許的區間照條件，讀不出時照預設；色系是那一列的科目的徽章的。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 每一列
 */
function rulerItems(env: Env, lens: Lens): RulerItem[] {
  const result = env.evaluator.resultOf(lens)
  return Object.entries(rowAims(lens) ?? {}).flatMap(([id, target]): RulerItem[] => {
    const row = result.rows.find((r) => r.id === id)
    const at = result.todayIndex >= 0 ? result.todayIndex : (row?.cells.length ?? 1) - 1
    const now = row ? row.value[at] : 0
    if (!isFiniteNumber(now)) return []
    const d = Math.min(RULER_BAND.points, times(Math.abs(target), RULER_BAND.share))
    const [low, high] = bandOf(lens, target, (name) => row?.columns[name]?.[at]) ?? [
      minus(target, d),
      plus(target, d),
    ]
    const hue = env.book.badgeOf(id.split('|')[0] ?? '')?.hue
    return [
      {
        high,
        low,
        name: row?.label ?? rowName(env.book, id),
        now,
        target,
        ...(hue ? { hue } : {}),
      },
    ]
  })
}

/**
 * 表不寫名稱：卡的標題列與檢視器的標題已經寫了鏡頭的名稱。
 * @param table 結果的表的屬性
 * @returns 沒有名稱的表
 */
function unnamed(table: ResultTableProps): ResultTableProps {
  const { name, ...rest } = table
  return name === undefined ? table : rest
}

/**
 * 編輯一張卡的幾樣：換視角、換大小與移除，大小只列這個視角能用的。
 * @param env 環境
 * @param card 卡
 * @param views 可以選的視角
 * @param only 這個地方能用的大小
 * @returns 編輯的幾樣
 */
function editOf(
  env: Env,
  card: StoredCard,
  views: ViewKey[],
  only: CardSize[] | undefined,
): CardEdit {
  return {
    remove: {
      icon: 'ph:minus',
      key: 'remove',
      kind: 'danger',
      name: env.say({ key: 'widgets.board.remove' }),
      on: { press: { id: card.id, remove: true, type: 'card' } },
    },
    sizes: SIZES.filter(
      (k) => VIEW_SIZES[card.view].includes(k) && (!only || only.includes(k)),
    ).map((k) => ({
      key: k,
      name: env.say({ key: `widgets.sizes.${k}` }),
      ...(k === card.size ? { selected: true } : {}),
      on: { press: { id: card.id, size: k, type: 'card' } },
    })),
    views: views.map((v) => ({
      icon: VIEW_ICONS[v],
      key: v,
      name: env.say({ key: `widgets.views.${v}` }),
      ...(v === card.view ? { selected: true } : {}),
      on: { press: { id: card.id, type: 'card', view: v } },
    })),
  }
}

/**
 * 樣子的下拉：不只一個的視角與大小才列，視角與大小之間一條線；每一項附上選了它要送的事件。
 * @param edit 編輯一張卡的幾樣，沒有編輯時是沒有
 * @returns 下拉的每一項，與同一個位置選了它要送的事件，分隔線沒有事件
 */
export function looksOf(edit: CardEdit | undefined): {
  events: Array<CardEvent | undefined>
  items: MenuEntry[]
} {
  const views = edit && edit.views.length > 1 ? edit.views : []
  const sizes = edit && edit.sizes.length > 1 ? edit.sizes : []
  const line = views.length > 0 && sizes.length > 0
  return {
    events: [
      ...views.map((v) => v.on.press),
      ...(line ? [undefined] : []),
      ...sizes.map((x) => x.on.press),
    ],
    items: [
      ...views.map((v) => ({ current: v.selected, icon: v.icon, name: v.name })),
      ...(line ? ['-' as const] : []),
      ...sizes.map((x) => ({ current: x.selected, name: x.name })),
    ],
  }
}

/**
 * 一張卡的大小：要的那一種這個視角能用就用，不能用時取這個視角第一個能用的。
 * @param view 視角
 * @param size 要的大小
 * @param only 這個地方能用的大小，沒有給時不限
 * @returns 大小
 */
export function sizeOf(view: ViewKey, size: CardSize, only?: CardSize[]): CardSize {
  const ok = VIEW_SIZES[view].filter((k) => !only || only.includes(k))
  return ok.includes(size) ? size : (ok[0] ?? only?.[0] ?? 'm')
}

/**
 * 輸出的形狀：沒有分組也沒有分段是一個值，只有分段是每一段一個值，只有分組是每一組一個值，分組與分段都有是每一組每一段一個值。
 * @param lens 鏡頭
 * @returns 形狀
 */
export function shapeOf(lens: Lens): OutputShape {
  const keys = keysOf(lens)
  const cut = keys.some(isCutKey)
  const group = keys.some((k) => !isCutKey(k))
  return cut ? (group ? 'matrix' : 'series') : group ? 'groups' : 'value'
}

/**
 * 可以選的視角：照輸出的形狀；有目標值的多進度環排第一，每一列各有目標比例的多偏離尺排第一，每天一段的多熱度月曆，照科目或類別分組的多報表、瀑布圖與錢的流向，讀明細的最後多交易清單。
 * @param lens 鏡頭
 * @returns 每一個視角，第一個是預設
 */
export function viewsOf(lens: Lens): ViewKey[] {
  const shape = shapeOf(lens)
  const keys = keysOf(lens)
  const tree = keys.includes('node') || keys.includes('level')
  return [
    ...new Set<ViewKey>([
      ...(isFiniteNumber(lens.aim) ? ['ring' as const] : []),
      ...(rowAims(lens) ? ['ruler' as const] : []),
      ...BY_SHAPE[shape],
      ...(shape === 'series' && keys.includes('day') ? ['heatmap' as const] : []),
      ...((shape === 'groups' || shape === 'matrix') && tree
        ? (['report', 'waterfall', 'flow'] as const)
        : []),
      ...(sourcesOf(lens.from).includes('lines') ? ['entries' as const] : []),
    ]),
  ]
}

/**
 * 一個鏡頭用哪一個視角：要的那一個這個鏡頭能用就用，不能用時取第一個。
 * @param lens 鏡頭
 * @param wanted 要的視角
 * @returns 視角
 */
export function viewKeyOf(lens: Lens, wanted?: string): ViewKey {
  const views = viewsOf(lens)
  return views.find((k) => k === wanted) ?? views[0] ?? 'figure'
}

/**
 * 報表：欄名不能排序，照科目樹的最上層分段，段與段裡的每一列都照科目樹的先後，每一段先一列小計再列它底下的每一列；有分段時最前面多一欄上期結轉；最後一列合計，全是帳戶寫淨值，全是收入與支出寫本期損益。
 * @param env 環境
 * @param lens 鏡頭
 * @param options 最多幾段、期間、選取的列與哪一張卡
 * @param options.last 最多幾段，預設 6
 * @param options.span 期間
 * @param options.selected 選取的列
 * @param options.card 哪一張卡，預設檢視器的那一張
 * @returns 結果的表的屬性
 */
export function reportTable(
  env: Env,
  lens: Lens,
  options: { last?: number; span?: DateSpan; selected?: string; card?: string } = {},
): ResultTableProps {
  const { book } = env
  const { card = 'lens', last = 6, selected, span } = options
  const cells = env.evaluator.resultOf(lens).rows[0]?.cells ?? []
  const pick = pickOf(cells, { last, span })
  const timed = keysOf(lens).some((k) => isCutKey(k))

  // 上期結轉：第一欄以前有交易時多一欄，有結轉的列留著
  const since = timed ? cells[pick[0] ?? 0]?.since : undefined
  const carry = since === undefined ? undefined : carryOf(env, lens, since)
  const keep = new Set(
    [...(carry ?? [])]
      .filter(([, x]) => (isFiniteNumber(x.value) && x.value !== 0) || x.fail)
      .map(([k]) => k),
  )
  const base = resultTable(env, lens, { card, keep, last, selected, span })
  const dd = base.rows[0]?.cells.find(Boolean)?.decimals ?? 0
  const table = carry
    ? {
        ...base,
        head: [base.head[0] ?? '', env.say({ key: 'widgets.report.carry' }), ...base.head.slice(1)],
        rows: base.rows.map((row) => ({
          ...row,
          cells: [
            cellOf(env, carry.get(row.key)?.value, dd, carry.get(row.key)?.fail, lens.in),
            ...row.cells,
          ],
        })),
      }
    : base

  // 照科目樹的最上層分段，照科目樹的順序
  const own = ownOf(env, lens, pick, carry ? since : undefined)
  const sections: Array<{ key: string; name: string; rows: ResultRowView[] }> = []
  for (const row of table.rows) {
    const root = book.nodes.has(row.key) ? book.chain(row.key).at(-1) : undefined
    const key = root?.id ?? '-'
    const section = sections.find((s) => s.key === key)
    if (section) section.rows.push(row)
    else
      sections.push({
        key,
        name: root?.name ?? env.say({ key: 'widgets.report.other' }),
        rows: [row],
      })
  }
  const order = book.kidsOf(null).map((n) => n.id)
  sections.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))

  // 一段裡的每一列也照科目樹由上到下的先後，科目以外的列接在後面
  const placed = new Map(book.below(null).map((id, i) => [id, i]))
  for (const s of sections)
    s.rows.sort((a, b) => (placed.get(a.key) ?? Infinity) - (placed.get(b.key) ?? Infinity))

  // 小計與合計：照鏡頭的單位
  const d = table.rows[0]?.cells.find(Boolean)?.decimals ?? 0
  const sum = (rows: ResultRowView[]): ResultCell[] =>
    table.head.slice(1).map((_, i) =>
      columnSum(
        env,
        rows.map((r) => r.cells[i] ?? null),
        d,
        lens.in,
      ),
    )
  const held = sections.every((s) => s.key !== '-' && book.isHeld(s.key))
  const flows = sections.every((s) => s.key !== '-' && !book.isHeld(s.key))
  return {
    ...table,
    fixed: true,
    rows: sections.flatMap((s) => [
      {
        cells: sum(s.rows),
        depth: 0,
        key: `section:${s.key}`,
        name: s.name,
        on: s.rows[0]?.on ?? { press: { card, row: s.key, type: 'row' } },
      },
      ...s.rows.map((r) => ({ ...r, cells: own.get(r.key) ?? r.cells, depth: 1 })),
    ]),
    total: {
      cells: sum(table.rows),
      name: env.say({
        key: held ? 'widgets.report.net' : flows ? 'widgets.report.profit' : 'widgets.table.total',
      }),
    },
  }
}

/**
 * 期間的名稱：整年寫哪一年，整月寫哪一年哪一月，其餘寫起訖；沒有期間是全部。
 * @param env 環境
 * @param span 期間
 * @returns 名稱
 */
export function spanName(env: Env, span: DateSpan | null | undefined): string {
  if (!span) return env.say({ key: 'widgets.span.all' })
  const year = span.since.slice(0, 4)
  if (span.since === `${year}-01-01` && span.until === `${year}-12-31`)
    return env.say({ key: 'widgets.span.year', params: { year } })
  if (
    span.since.endsWith('-01') &&
    span.since.slice(0, 7) === span.until.slice(0, 7) &&
    span.until === monthEnd(span.since.slice(0, 7))
  )
    return monthName(env, span.since.slice(0, 7))
  return rangeText(span.since, span.until)
}

/**
 * 往前或往後一段：整月對齊的照幾個月移，其餘照幾天移。
 * @param span 期間
 * @param dir 1 往後，-1 往前
 * @returns 期間
 */
export function shiftSpan(span: DateSpan, dir: 1 | -1): DateSpan {
  if (span.since.endsWith('-01') && span.until === monthEnd(span.until.slice(0, 7))) {
    const months =
      (Number(span.until.slice(0, 4)) - Number(span.since.slice(0, 4))) * 12 +
      Number(span.until.slice(5, 7)) -
      Number(span.since.slice(5, 7)) +
      1
    return {
      since: `${monthPlus(span.since.slice(0, 7), months * dir)}-01`,
      until: monthEnd(monthPlus(span.until.slice(0, 7), months * dir)),
    }
  }
  const n = (dayNumber(span.until) - dayNumber(span.since) + 1) * dir
  return { since: dayText(dayNumber(span.since) + n), until: dayText(dayNumber(span.until) + n) }
}

/**
 * 期間的切換：上一段、名稱、下一段，名稱按了開期間的挑選；全部的沒有上一段與下一段。
 * @param env 環境
 * @param span 期間，全部是 null
 * @param card 哪一張卡
 * @returns 一段
 */
export function spanSwitch(env: Env, span: DateSpan | null, card: string): PeriodSection {
  return {
    key: 'span',
    name: spanName(env, span),
    on: {
      ...(span
        ? {
            next: { card, type: 'span', value: shiftSpan(span, 1) },
            prev: { card, type: 'span', value: shiftSpan(span, -1) },
          }
        : {}),
      open: { card, type: 'open', what: 'span' },
    },
    ui: 'period',
  }
}

/**
 * 一個視角看哪一段期間：選了的照選的；沒有選時報表每月一段的看今年，交易清單看現在的數字算到的那一段，分段的鏡頭是今天所在的那一段、其餘是鏡頭自己的期間。
 * @param env 環境
 * @param lens 鏡頭
 * @param view 視角
 * @param span 選的期間：沒有選是 undefined，全部是 null
 * @returns 期間，看全部時是沒有
 */
export function spanOf(
  env: Env,
  lens: Lens,
  view: ViewKey,
  span?: DateSpan | null,
): DateSpan | null {
  if (span !== undefined) return span
  if (view === 'report' && isMonthly(lens)) {
    const year = env.today.slice(0, 4)
    return { since: `${year}-01-01`, until: `${year}-12-31` }
  }
  if (view !== 'entries') return null

  // 交易清單：不分段也沒有期間的鏡頭看全部
  const cut = keysOf(lens).some((k) => isCutKey(k))
  if (!cut && (!lens.range || 'all' in lens.range)) return null

  // 其餘看今天所在的那一段，沒有時是鏡頭的期間
  const result = env.evaluator.resultOf(lens)
  const now = dayNumber(env.today)
  const at =
    result.rows[0]?.cells[result.todayIndex] ??
    result.periods.find((p) => p.since <= now && now <= p.until) ??
    result.periods[0]
  return at && Number.isFinite(at.since) && Number.isFinite(at.until)
    ? { since: dayText(at.since), until: dayText(at.until) }
    : null
}

/**
 * 一個視角的內容：幾段，小的卡只放數字或小的圖，大的放完整的圖與表；報表與交易清單照期間，沒有選時照各自預設的；表照記著的欄排、標出選取的列，報表只標出選取的列。
 * @param env 環境
 * @param lens 鏡頭
 * @param view 視角
 * @param size 大小
 * @param options 報表與交易清單看哪一段期間、哪一張卡與表記著的排序與選取
 * @returns 每一段
 */
export function viewOf(
  env: Env,
  lens: Lens,
  view: ViewKey,
  size: CardSize = 'm',
  options: ViewOfOptions = {},
): Section[] {
  const { card = 'lens', span, table: kept } = options
  const small = size === 's' || size === 'w'
  const wide = size === 'full' || size === 'xl'
  const last = wide ? 12 : view === 'periods' ? (size === 'w' ? 3 : 4) : 6
  const title = lensName(env, lens)
  const compact = small ? { compact: true } : {}
  switch (view) {
    case 'figure':
      return [
        {
          cards: [{ ...figureCard(env, lens), inline: true, ...compact }],
          key: 'figure',
          ui: 'figures',
        },
      ]

    // 進度環：名稱只給螢幕閱讀器，下面一行是現在與目標，超過目標時是實際的幾成
    case 'ring': {
      const result = env.evaluator.resultOf(lens)
      const value = result.value
      const aim = isFiniteNumber(lens.aim) ? lens.aim : 0
      const d = env.book.decimalsOf(lens.in) ?? 0
      const note = isFiniteNumber(value)
        ? env.say({
            key: 'widgets.ring.note',
            params: { aim: moneyText(env, aim, d), now: moneyText(env, value, d) },
          })
        : env.say({ key: 'widgets.ring.empty' })
      return [
        {
          key: 'ring',
          plot: {
            kind: 'progress',
            name: title,
            quiet: true,
            value: isFiniteNumber(value) && aim ? Math.max(0, value / aim) : 0,
            ...(size === 's' ? {} : { note }),
            ...(result.level ? { level: result.level } : {}),
            ...(size === 'full' || size === 'l' ? { large: true } : {}),
          },
          ui: 'plot',
        },
      ]
    }

    // 偏離尺：每一列今天的值對它的目標，看離目標多遠
    case 'ruler':
      return [
        { key: 'ruler', plot: { items: rulerItems(env, lens), kind: 'ruler', title }, ui: 'plot' },
      ]

    // 數字與走勢：小的卡不寫底下那一句
    case 'spark': {
      const chart = seriesChart(env, lens, { last: 12 })
      const { note, ...bare } = figureCard(env, lens)
      const hue = chart.series[0]?.hue
      return [
        {
          cards: [
            { ...bare, ...(size === 's' || !note ? {} : { note }), inline: true, ...compact },
          ],
          key: 'figure',
          ui: 'figures',
        },
        {
          key: 'spark',
          plot: {
            kind: 'spark',
            title,
            values: chart.series[0]?.values ?? [],
            ...(hue ? { hue } : {}),
          },
          ui: 'plot',
        },
      ]
    }
    case 'bars':
    case 'line':
      return [{ chart: seriesChart(env, lens, { kind: view, last }), key: view, ui: 'chart' }]
    case 'area': {
      const chart = seriesChart(env, lens, { last })
      return [
        {
          key: 'area',
          plot: {
            kind: 'area',
            labels: chart.labels,
            net: chart.series.length > 1,
            series: chart.series,
            title,
          },
          ui: 'plot',
        },
      ]
    }

    // 熱度月曆：取到今天為止最近的幾週
    case 'heatmap': {
      const result = env.evaluator.resultOf(lens)
      const row = result.rows[0]
      const cells = row?.cells ?? []
      const end = result.todayIndex >= 0 ? result.todayIndex + 1 : cells.length
      const from = Math.max(0, end - 7 * (size === 'full' ? 53 : size === 'xl' ? 35 : 17))
      const start = cells[from]
      return [
        {
          key: 'heatmap',
          plot: {
            from: start ? dayText(start.since) : env.today,
            kind: 'heatmap',
            title,
            values: (row?.value ?? [])
              .slice(from, end)
              .map((v) => (isFiniteNumber(v) ? Math.abs(v) : 0)),
          },
          ui: 'plot',
        },
      ]
    }

    // 期間條：一段一欄，今天那一段選取，完整的數字在提示
    case 'periods': {
      const chart = seriesChart(env, lens, { last })
      return [
        {
          key: 'periods',
          plot: {
            items: chart.labels.map((name, i) => ({
              name,
              value: chart.series[0]?.values[i] ?? 0,
              ...(i === chart.today ? { selected: true } : {}),
            })),
            kind: 'periods',
            title,
          },
          ui: 'plot',
        },
      ]
    }

    // 瀑布圖：收入由大到小，支出負得多的先，最後一步是合計
    case 'waterfall': {
      const xs = groupsSigned(env, lens)
      const up = xs.filter((x) => x.value > 0).sort((a, b) => b.value - a.value)
      const down = xs.filter((x) => x.value < 0).sort((a, b) => a.value - b.value)
      return [
        {
          key: 'waterfall',
          plot: {
            kind: 'waterfall',
            steps: [
              ...[...up, ...down].map((x) => ({ name: x.name, value: x.value })),
              {
                name: env.say({ key: 'widgets.table.total' }),
                total: true,
                value: sumOf(xs.map((x) => x.value)),
              },
            ],
            title,
          },
          ui: 'plot',
        },
      ]
    }

    // 錢的流向：收入流進中間，再流到每一項支出
    case 'flow': {
      const xs = groupsSigned(env, lens)
      const d = env.book.decimalsOf(lens.in) ?? 0
      const item = (x: {
        name: string
        value: number
      }): { name: string; value: number; text: string } => ({
        name: x.name,
        text: moneyText(env, Math.abs(x.value), d),
        value: Math.abs(x.value),
      })
      const big = (a: { value: number }, b: { value: number }): number => b.value - a.value
      return [
        {
          key: 'flow',
          plot: {
            ins: xs
              .filter((x) => x.value > 0)
              .map(item)
              .sort(big),
            kind: 'sankey',
            middle: env.say({ key: 'widgets.flowMiddle' }),
            name: title,
            outs: xs
              .filter((x) => x.value < 0)
              .map(item)
              .sort(big),
          },
          ui: 'plot',
        },
      ]
    }

    // 圓餅：放不下的併成其他
    case 'pie': {
      const xs = groupsNow(env, lens)
      const n = size === 'full' ? Infinity : size === 'l' ? 7 : 4
      const rest = xs.slice(n)
      return [
        {
          key: 'pie',
          plot: {
            kind: 'pie',
            slices: [
              ...xs.slice(0, n),
              ...(rest.length
                ? [
                    {
                      name: env.say({ key: 'widgets.other' }),
                      value: sumOf(rest.map((x) => x.value)),
                    },
                  ]
                : []),
            ],
            title,
          },
          ui: 'plot',
        },
      ]
    }
    case 'ranking':
      return [
        {
          key: 'ranking',
          plot: {
            items: groupsNow(env, lens).slice(0, size === 'full' ? 12 : size === 'm' ? 5 : 8),
            kind: 'ranking',
            title,
          },
          ui: 'plot',
        },
      ]
    case 'segments':
      return [
        {
          key: 'segments',
          plot: { kind: 'segments', parts: groupsNow(env, lens), title },
          ui: 'plot',
        },
      ]

    // 報表：每月一段的多一段期間的切換
    case 'report': {
      const at = spanOf(env, lens, view, span)
      const table = reportTable(env, lens, {
        card,
        last,
        ...(at ? { span: at } : {}),
        ...(kept?.selected === undefined ? {} : { selected: kept.selected }),
      })
      return [
        ...(isMonthly(lens) ? [spanSwitch(env, at, card)] : []),
        { key: 'report', table: unnamed(table), ui: 'table' },
      ]
    }

    // 交易清單：期間的切換，下面是篩選留下的交易，照月份分段、新的在上面；一筆交易列在它落在期間裡的每一天，發生的那一天畫整筆，歸帳的那一天畫歸帳在那一天的明細
    case 'entries': {
      const at = spanOf(env, lens, view, span)
      const listed = env.evaluator
        .entriesOf(lens.where, at ? { span: at } : undefined)
        .flatMap((entry) =>
          daysOf(entry, env.tz, env.book)
            .filter((day) => !at || (day >= at.since && day <= at.until))
            .map((day) => ({ day, entry })),
        )
        .sort((a, b) => b.day.localeCompare(a.day) || newestFirst(a.entry, b.entry))
      const byMonth = new Map<string, EntryRowProps[]>()
      for (const { day, entry } of listed) {
        const month = day.slice(0, 7)
        const card = entryCard(env, entry, { day, withDay: true })
        byMonth.set(month, [...(byMonth.get(month) ?? []), card])
      }
      return [
        spanSwitch(env, at, card),
        ...[...byMonth].map(([month, cards]): Section => ({
          cards,
          count: cards.length,
          heading: true,
          key: month,
          name: monthName(env, month),
          ui: 'group',
        })),
        ...(byMonth.size
          ? []
          : [{ key: 'empty', name: env.say({ key: 'widgets.span.none' }), ui: 'empty' as const }]),
      ]
    }
    default:
      return [
        { key: 'table', table: unnamed(resultTable(env, lens, { card, last, ...kept })), ui: 'table' },
      ]
  }
}

/**
 * 一張資訊卡：按了打開那個鏡頭的檢視器，旁邊一顆怎麼算；鏡頭不見了時寫這個鏡頭已經刪除；視角與大小不能用時用預設的；編輯中多換視角、換大小與移除。
 * @param env 環境
 * @param card 卡
 * @param options 編輯中、能用的大小、報表看哪一段期間與表記著的排序與選取
 * @returns 資訊卡的屬性
 */
export function cardOf(env: Env, card: StoredCard, options: CardOfOptions = {}): InfoCardProps {
  const { editing = false, sizes, span, table } = options
  const lens = env.all.find((l) => l.id === card.lens)
  if (!lens)
    return {
      body: [{ key: 'missing', text: env.say({ key: 'widgets.board.missingNote' }), ui: 'say' }],
      key: card.id,
      missing: true,
      name: env.say({ key: 'widgets.board.missing' }),
      size: sizeOf('figure', card.size, sizes),
      ...(editing ? { edit: editOf(env, card, [], sizes) } : {}),
    }
  const view = viewKeyOf(lens, card.view)
  const size = sizeOf(view, card.size, sizes)
  return {
    body: viewOf(env, lens, view, size, { card: card.id, span, ...(table ? { table } : {}) }),
    key: card.id,
    name: lensName(env, lens),
    ...(lens.badge ? { badge: lens.badge } : {}),
    on: { how: { topic: lens.id, type: 'how' }, press: { id: lens.id, type: 'lens' } },
    size,
    view,
    ...(editing ? { edit: editOf(env, { ...card, size, view }, viewsOf(lens), sizes) } : {}),
  }
}

/**
 * 釘在任務追蹤的資訊卡：只用四欄寬的那幾種大小。
 * @param env 環境
 * @param card 卡
 * @returns 資訊卡的屬性
 */
export function pinnedCardOf(env: Env, card: StoredCard): InfoCardProps {
  return cardOf(env, card, { sizes: PINNED_SIZES })
}

/**
 * 鏡頭的預覽：鏡頭庫的每一列右邊寫的一句，一個值寫數字，每一段寫今天那一段，分組寫前幾名。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 字，沒有值時是 -
 */
export function previewOf(env: Env, lens: Lens): string {
  const result = env.evaluator.resultOf(lens)
  const shape = shapeOf(lens)
  const empty = env.say({ key: 'parts.empty' })
  if (shape === 'value' || shape === 'series') {
    const k = result.todayIndex >= 0 ? result.todayIndex : -1
    const value = shape === 'value' ? result.value : result.rows[0]?.value.at(k)
    const fail = shape === 'value' ? result.error : result.rows[0]?.errors.at(k)
    if (isFiniteNumber(value)) return moneyText(env, value, env.book.decimalsOf(lens.in) ?? 0)
    return failOf(env, fail, lens.in)?.name ?? empty
  }
  return (
    groupsNow(env, lens)
      .slice(0, 3)
      .map((x) => x.name)
      .join(env.say({ key: 'common.listSeparator' })) || empty
  )
}
