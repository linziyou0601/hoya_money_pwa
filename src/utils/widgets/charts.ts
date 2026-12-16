/** 表與圖：分了組或分了段的鏡頭，結果畫成一張表或一張圖，這個月要入帳的每一期的時間軸，與一個單位的 K 線 */

import type { Bar } from '@/types/fact'
import type { DateSpan, Grain, Lens } from '@/types/lens'
import type {
  KlineBar,
  KlineLine,
  KlineMark,
  KlineProps,
  MoneyKind,
  ShownHue,
  TimelineEvent,
  TimelineProps,
} from '@/types/parts'
import type { Cell, ConvertError, ResultRow } from '@/types/result'
import type {
  Env,
  KlineIndicator,
  ResultCell,
  ResultTableOptions,
  ResultTableProps,
  SeriesChartProps,
} from '@/types/widgets'

import { INDICATORS, KLINE_BARS, KLINE_GRAINS, KLINE_TRADES } from '@/constants/kline'
import { LINE_KINDS } from '@/constants/lens'
import { bucketStart, dayNumber, dayText } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { isFiniteNumber } from '@/utils/ledger/value'
import { mergeErrors } from '@/utils/lens/evaluator'
import { isCutKey, keyName } from '@/utils/lens/lensSpec'
import { kindOfLens } from '@/utils/lens/valueKind'
import { monthShort } from '@/utils/parts/format'
import { periodsOf } from '@/utils/write/rule'

import { priceRoute } from './flows'
import { periodRow } from './rows'
import {
  barsEvaluator,
  dotted,
  failOf,
  fullDay,
  kindName,
  lensName,
  monthEnd,
  shortDay,
  spanText,
} from './shared'

/** 分組的鍵：表的第一欄的欄名照它 */
const GROUP_KEYS = ['level', 'node', 'tag', 'unit', 'kind'] as const

/** 種類的色系：和數字的顏色同一組，流入、流出與轉移各是那一種流向，兌換與重新分類當成轉移 */
const KIND_HUE: Record<string, MoneyKind> = {
  exchange: 'transfer',
  inflow: 'inflow',
  outflow: 'outflow',
  regroup: 'transfer',
  transfer: 'transfer',
}

/**
 * 分組的鍵：鏡頭的分段以外的鍵。
 * @param lens 鏡頭
 * @returns 每一個鍵的名稱
 */
function groupKeys(lens: Lens): string[] {
  return (lens.by ?? []).map(keyName).filter((k) => !isCutKey(k))
}

/**
 * 每一段的名稱：都是整個月時寫年月，在同一年裡只寫幾月；其餘寫那一段的第一天，在同一年裡只寫月與日。
 * @param env 環境
 * @param cells 每一段
 * @returns 每一段的名稱
 */
function namesOf(env: Env, cells: Cell[]): string[] {
  const full = cells.map(spanText)
  const starts = cells.map((c) => dayText(c.since))
  const oneYear = (xs: string[]): boolean => xs.every((t) => t.slice(0, 4) === xs[0]?.slice(0, 4))
  if (cells.length && full.every((t) => /^\d{4}\/\d{2}$/.test(t))) {
    if (!oneYear(full)) return full
    return full.map((t) => {
      const month = Number(t.slice(5))
      const name = monthShort(env.locale, Number(t.slice(0, 4)), month)
      return env.say({ key: 'parts.chart.month', params: { month, name } })
    })
  }
  return starts.map((d) => (oneYear(starts) ? shortDay(d) : fullDay(d)))
}

/**
 * 一列的色系：列是種類時是那一種的，是科目時是那個科目的徽章的。
 * @param env 環境
 * @param id 列的識別
 * @returns 色系，沒有時是沒有
 */
function hueOf(env: Env, id: string): ShownHue | undefined {
  return KIND_HUE[id] ?? env.book.badgeOf(id.split('|')[0] ?? '')?.hue
}

/**
 * 一列的名稱：種類寫成名稱，沒有標籤的那一組寫沒有標籤；沒有分組的鏡頭只有一列，是鏡頭的名稱。
 * @param env 環境
 * @param row 結果的一列
 * @param lens 鏡頭
 * @returns 名稱
 */
function labelOf(env: Env, row: ResultRow, lens: Lens): string {
  const keys = groupKeys(lens)
  if (!keys.length) return lensName(env, lens)
  const ids = row.id.split('|')
  return row.label
    .split(' / ')
    .map((name, i) => {
      const kind = keys[i] === 'kind' ? LINE_KINDS.find((k) => k === ids[i]) : undefined
      if (kind) return kindName(env, kind)
      return keys[i] === 'tag' && !name ? env.say({ key: 'widgets.table.noTag' }) : name
    })
    .join(' / ')
}

/**
 * 值的小數位數：金額照單位，其餘的數是 0。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 小數位數
 */
function decimalsOf(env: Env, lens: Lens): number {
  return kindOfLens(lens, env.all).value === 'money' ? (env.book.decimalsOf(lens.in) ?? 0) : 0
}

/**
 * 同一根的記號併成一個：名稱與說明以間隔號相接，每一個都是同一邊的買賣時是那一邊，其餘照第一個有色系的。
 * @param env 環境
 * @param marks 每一個記號
 * @returns 一根一個記號，照第一次出現的順序
 */
function sameBar(env: Env, marks: KlineMark[]): KlineMark[] {
  const byBar = new Map<number, KlineMark[]>()
  for (const m of marks) byBar.set(m.at, [...(byBar.get(m.at) ?? []), m])
  return [...byBar].map(([at, group]) => {
    const trades = new Set(group.map((m) => m.trade))
    const [trade] = trades.size === 1 ? [...trades] : []
    const hue = group.find((m) => m.hue)?.hue
    const note = dotted(
      env,
      group.map((m) => m.note),
    )
    return {
      at,
      name: dotted(
        env,
        group.map((m) => m.name),
      ),
      ...(note ? { note } : {}),
      ...(trade ? { trade } : hue ? { hue } : {}),
    }
  })
}

/**
 * 取哪幾段：給了期間時取和那一段期間重疊的每一段，沒有給時取最後幾段。
 * @param cells 每一段
 * @param options 最多幾段與期間
 * @param options.last 最多幾段，預設 6
 * @param options.span 期間
 * @returns 每一段的索引
 */
export function pickOf(cells: Cell[], options: { last?: number; span?: DateSpan } = {}): number[] {
  const { last = 6, span } = options
  const all = cells.map((_, i) => i)
  if (!span) return all.slice(Math.max(0, cells.length - last))
  const since = dayNumber(span.since)
  const until = dayNumber(span.until)
  return all.filter(
    (i) => (cells[i]?.until ?? -Infinity) >= since && (cells[i]?.since ?? Infinity) <= until,
  )
}

/**
 * 表的一格：換不了的那一格帶著錯誤與核心交出的原因，合計用。
 * @param env 環境
 * @param value 數值
 * @param decimals 小數位數
 * @param fail 換不了的原因
 * @param unit 看的單位
 * @returns 一格，沒有值時是 null
 */
export function cellOf(
  env: Env,
  value: number | null | undefined,
  decimals: number,
  fail: ConvertError | undefined,
  unit: string,
): ResultCell {
  if (fail) return { error: failOf(env, fail, unit), fail, value: NaN }
  return isFiniteNumber(value) ? { decimals, value } : null
}

/**
 * 一欄的合計：有一格換不了時合計也換不了，原因合起來；其餘沒有值的當零。
 * @param env 環境
 * @param cells 那一欄的每一格
 * @param decimals 小數位數
 * @param unit 看的單位
 * @returns 一格
 */
export function columnSum(
  env: Env,
  cells: ResultCell[],
  decimals: number,
  unit: string,
): ResultCell {
  const fail = mergeErrors(cells.map((c) => c?.fail))
  if (fail) return cellOf(env, NaN, decimals, fail, unit)
  return { decimals, value: sumOf(cells.map((c) => c?.value ?? 0)) }
}

/**
 * 結果的表：列是組、欄是段；每一段都是 0 的列不列，留著的列除外；不只一列時最下面是合計；排序依據的欄 0 是名稱，其餘是第幾段。
 * @param env 環境
 * @param lens 鏡頭
 * @param options 最多幾段、排序、選取的列、留著的列、期間與哪一張卡
 * @returns 結果的表的屬性
 */
export function resultTable(
  env: Env,
  lens: Lens,
  options: ResultTableOptions = {},
): ResultTableProps {
  const { card = 'lens', dir = 'descending', keep, last = 6, selected, sort, span } = options
  const result = env.evaluator.resultOf(lens)
  const cells = result.rows[0]?.cells ?? []
  const pick = pickOf(cells, { last, span })
  const d = decimalsOf(env, lens)
  const group = GROUP_KEYS.find((k) => k === groupKeys(lens)[0])

  // 每一列：取那幾段的值與換不了的原因
  let rows = result.rows
    .map((row) => ({
      fails: pick.map((i) => row.errors[i]),
      key: row.id,
      name: labelOf(env, row, lens),
      values: pick.map((i) => row.value[i]).map((v) => (isFiniteNumber(v) ? v : null)),
    }))
    .filter((x) => x.values.some((v) => v) || x.fails.some(Boolean) || keep?.has(x.key))

  // 排序：名稱照字，其餘照那一段的值，沒有值的排最後
  if (sort !== undefined) {
    const sign = dir === 'ascending' ? 1 : -1
    rows = [...rows].sort((a, b) =>
      sort === 0
        ? sign * a.name.localeCompare(b.name, env.locale)
        : sign * ((a.values[sort - 1] ?? -Infinity) - (b.values[sort - 1] ?? -Infinity) || 0),
    )
  }
  const cell = (x: (typeof rows)[number], k: number): ResultCell =>
    cellOf(env, x.values[k], d, x.fails[k], lens.in)
  return {
    head: [
      env.say({ key: group ? `widgets.table.groups.${group}` : 'widgets.table.name' }),
      ...namesOf(
        env,
        pick.flatMap((i) => cells[i] ?? []),
      ),
    ],
    key: lens.id,
    name: lensName(env, lens),
    on: { sort: { card, type: 'sort' } },
    rows: rows.map((x) => {
      const hue = hueOf(env, x.key)
      return {
        cells: x.values.map((_, k) => cell(x, k)),
        key: x.key,
        name: x.name,
        ...(hue ? { hue } : {}),
        ...(x.key === selected ? { selected: true } : {}),
        on: { press: { card, row: x.key, type: 'row' } },
      }
    }),
    ...(rows.length > 1
      ? {
          total: {
            cells: pick.map((_, k) =>
              columnSum(
                env,
                rows.map((x) => cell(x, k)),
                d,
                lens.in,
              ),
            ),
            name: env.say({ key: 'widgets.table.total' }),
          },
        }
      : {}),
    ...(sort !== undefined ? { dir, sort } : {}),
  }
}

/**
 * 每一段的圖：分了組的一組一個數列、長條疊起來，照種類分組的並排；沒有分組的是一個數列；每一段都是 0 的組不畫。
 * @param env 環境
 * @param lens 鏡頭
 * @param options 哪一種圖與最多幾段
 * @param options.kind 長條或折線，預設長條
 * @param options.last 最多幾段，預設 12
 * @returns 每一段的圖的屬性
 */
export function seriesChart(
  env: Env,
  lens: Lens,
  options: { kind?: 'bars' | 'line'; last?: number } = {},
): SeriesChartProps {
  const { kind = 'bars', last = 12 } = options
  const result = env.evaluator.resultOf(lens)
  const cells = result.rows[0]?.cells ?? []
  const from = Math.max(0, cells.length - last)
  const keys = groupKeys(lens)
  const grouped = keys.length > 0
  const rows = result.rows.filter((row) =>
    row.value.slice(from).some((v) => isFiniteNumber(v) && v !== 0),
  )
  return {
    key: lens.id,
    kind,
    labels: namesOf(env, cells.slice(from)),
    series: rows.map((row) => {
      const hue = grouped ? hueOf(env, row.id) : lens.badge?.hue
      return {
        name: labelOf(env, row, lens),
        ...(hue ? { hue } : {}),
        values: row.value.slice(from).map((v) => (isFiniteNumber(v) ? v : NaN)),
      }
    }),
    stacked: grouped && kind === 'bars' && !keys.includes('kind'),
    title: lensName(env, lens),
    ...(result.todayIndex >= from ? { today: result.todayIndex - from } : {}),
  }
}

/**
 * 這個月要入帳的每一期：每一條有週期的規則在這個月的每一期一件事，數字與色系照每一期的列；跳過的不畫；入帳時才填參數的沒有數字，提示寫入帳時填寫。
 * @param env 環境
 * @param month 哪一個月，年-月，預設這個月
 * @returns 時間軸的屬性
 */
export function rulesTimeline(env: Env, month = env.today.slice(0, 7)): TimelineProps {
  const { book, ledger, today } = env
  const from = `${month}-01`
  const to = monthEnd(month)
  const events: TimelineEvent[] = ledger.rules
    .filter((r) => r.phases.some((p) => p.rrule))
    .flatMap((rule) =>
      periodsOf(book, rule, dayNumber(today), dayNumber(to))
        .filter(
          (p) =>
            p.dayNumber >= dayNumber(from) && p.dayNumber <= dayNumber(to) && p.state !== 'skipped',
        )
        .map((p) => {
          const row = periodRow(env, rule, p)
          const value = row.amount?.value
          const line = p.phase.lines[0]
          const inflow =
            line &&
            book.kindOf({ amount: 0, from: line.from, to: line.to, unit: line.unit }) === 'inflow'
          return {
            day: dayText(p.dayNumber),
            name: rule.name,
            ...(typeof value === 'number'
              ? { value }
              : {
                  kind: inflow ? 'inflow' : 'outflow',
                  note: env.say({ key: 'widgets.timeline.later' }),
                }),
            ...(row.hue ? { hue: row.hue } : {}),
          }
        }),
    )
  return {
    events,
    from,
    lines: 'faint',
    title: env.say({ key: 'widgets.timeline.title' }),
    to,
    today,
  }
}

/**
 * 一個單位的 K 線：K 棒與開著的指標的鏡頭照那個單位問到的每一天一根、照一根多長求值，畫那一種長度的最後幾根；主圖的指標的欄是線，成交量的指標是每一根的成交量，副圖的指標的欄是副圖的線，開著的指標那幾欄是 1 的最後一根是記號，自己的買賣記在那一天所在的那一根，那一天沒有 K 棒時不記，同一根的記號併成一個。
 * @param env 環境
 * @param code 單位的代號
 * @param daily 那個單位問到的每一天一根
 * @param grain 一根多長
 * @param shown 開著的指標的鏡頭
 * @returns K 線的屬性，一根多長不在可以選的清單或 K 棒不到兩根時是沒有
 */
export function unitKline(
  env: Env,
  code: string,
  daily: Bar[],
  grain: Grain,
  shown: string[],
): KlineProps | undefined {
  const spec = KLINE_GRAINS.find(([g]) => g === grain)
  if (!spec) return undefined
  const [, count, key] = spec
  const seen = barsEvaluator(env, code, daily, grain)
  const rowOf = (id: string): ResultRow | undefined =>
    seen.resultOf(seen.lensById(id), { unit: code }).rows[0]

  // K 棒：最後幾根，名稱是那一根的第一天，月 K 寫年與月
  const bars = rowOf(KLINE_BARS)
  const cells = (bars?.cells ?? []).slice(-count)
  const from = (bars?.cells.length ?? 0) - cells.length
  const tail = (values: number[] | undefined): number[] =>
    cells.map((_, i) => values?.[from + i] ?? NaN)
  const [o, h, l, c] = ['o', 'h', 'l', 'c'].map((k) => tail(bars?.columns[k]))
  const candles: KlineBar[] = cells.map((cell, i) => ({
    c: c?.[i] ?? NaN,
    h: h?.[i] ?? NaN,
    l: l?.[i] ?? NaN,
    label:
      grain === 'month' ? fullDay(dayText(cell.since)).slice(0, 7) : shortDay(dayText(cell.since)),
    o: o?.[i] ?? NaN,
  }))
  if (candles.length < 2) return undefined

  // 開著的指標：每一欄取最後幾根，沒有值的是 null
  const on = INDICATORS.filter((x) => shown.includes(x.lens))
  const rows = new Map(on.map((x) => [x.lens, rowOf(x.lens)]))
  const linesOf = (x: KlineIndicator): KlineLine[] =>
    x.lines.map((line) => ({
      hue: line.hue,
      name: env.say(line.name),
      values: tail(rows.get(x.lens)?.columns[line.column]).map((v) =>
        isFiniteNumber(v) ? v : null,
      ),
    }))
  const volumes = on.filter((x) => x.place === 'volume').flatMap((x) => linesOf(x)[0]?.values ?? [])
  const panel = on.find((x) => x.place === 'panel')

  // 記號：開著的指標那幾欄是 1 的最後一根
  const marks: KlineMark[] = on.flatMap((x) =>
    x.marks.flatMap((m) => {
      const at = tail(rows.get(x.lens)?.columns[m.column]).lastIndexOf(1)
      return at < 0 ? [] : [{ at, hue: m.hue, name: env.say(m.name), note: env.say(m.note) }]
    }),
  )

  // 自己的買賣：數量多了是買進、少了是賣出
  const starts = cells.map((cell) => cell.since)
  const trades = env.evaluator.resultOf(env.evaluator.lensById(KLINE_TRADES), { unit: code })
  for (const row of trades.rows)
    row.cells.forEach((cell, i) => {
      const quantity = row.value[i] ?? 0
      const at = starts.indexOf(bucketStart(cell.since, grain, env.ledger.week))
      const note = cell.fact && 'note' in cell.fact ? cell.fact.note : ''
      if (at < 0 || !quantity) return
      marks.push({
        at,
        name: env.say({ key: quantity > 0 ? 'pages.panels.buy' : 'pages.panels.sell' }),
        ...(note ? { note } : {}),
        trade: quantity > 0 ? 'buy' : 'sell',
      })
    })

  // 名稱：一根多長，換得到歸帳的單位時寫以哪一個單位計價
  const name = env.say({ key })
  const quote = priceRoute(env, code)?.stations[1]?.name
  const shownVolume = volumes.some((v) => (v ?? 0) > 0)
  return {
    candles: shownVolume ? candles.map((x, i) => ({ ...x, v: volumes[i] ?? 0 })) : candles,
    lines: on.filter((x) => x.place === 'main').flatMap(linesOf),
    marks: sameBar(env, marks),
    ...(panel && {
      panel: {
        lines: linesOf(panel),
        name: lensName(env, seen.lensById(panel.lens)),
        ...(panel.range && { range: panel.range }),
        ...(panel.bounds && { bounds: panel.bounds }),
      },
    }),
    title: env.say(
      quote
        ? { key: 'pages.panels.klineIn', params: { code, grain: name, quote } }
        : { key: 'pages.panels.kline', params: { code, grain: name } },
    ),
    volume: shownVolume,
  }
}
