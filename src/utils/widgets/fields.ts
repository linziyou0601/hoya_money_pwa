/** 表單的一欄：記帳單由上到下的每一塊，表頭、明細的清單、從與到、整筆的問題，與表頭和從、到用的數字那一條、日期那幾格；每一個函式由記帳單畫出來的樣子取出那一塊要的屬性 */

import type { SheetButton, SheetEnd, SheetField, SheetView } from '@/types/app'
import type { Book } from '@/types/book'
import type { ActionProps } from '@/types/page'
import type {
  AmountBarRow,
  DateCell,
  EndCell,
  EndRowProps,
  EntryHeadProps,
  Env,
  LinesListProps,
  NoteFieldProps,
  PathLines,
  PressOn,
} from '@/types/widgets'

import { LINE_KINDS } from '@/constants/lens'
import { sumOf } from '@/utils/ledger/decimal'
import { amountText } from '@/utils/parts/format'

import { formulaText } from './formula'
import { dotted, fullDay, kindName, moneyText } from './shared'

/** 表頭下面一句裡幾樣之間的全形空白 */
const GAP = '　'

/** 明細的清單下面的動作：分攤、合併、合併選了的、刪除這一筆 */
const LINE_ACTIONS = ['spread', 'merge', 'mergePicked', 'remove']

/**
 * 表單裡的一欄。
 * @param v 記帳單畫出來的樣子
 * @param key 鍵
 * @returns 那一欄，沒有時是沒有
 */
function fieldOf(v: SheetView, key: string): SheetField | undefined {
  return v.form.find((x): x is SheetField => x.ui === 'field' && x.key === key)
}

/**
 * 表單裡的一端。
 * @param v 記帳單畫出來的樣子
 * @param key 哪一端
 * @returns 那一端，沒有時是沒有
 */
function endOf(v: SheetView, key: 'from' | 'to'): SheetEnd | undefined {
  return v.form.find((x): x is SheetEnd => x.ui === 'end' && x.key === key)
}

/**
 * 表單裡的一顆按鈕。
 * @param v 記帳單畫出來的樣子
 * @param key 鍵
 * @returns 那一顆，沒有時是沒有
 */
function buttonOf(v: SheetView, key: string): SheetButton | undefined {
  return v.form.find((x): x is SheetButton => x.ui === 'button' && x.key === key)
}

/**
 * 一欄按了發出的事件：沒有寫按了的事件時打開那一欄的挑選。
 * @param field 一欄
 * @returns 事件
 */
function pressOf(field: SheetField): PressOn {
  return { press: field.on.press ?? { type: 'open', what: field.key } }
}

/**
 * 備註：打字發出修改備註的事件。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 備註的屬性
 */
function noteField(env: Env, v: SheetView): NoteFieldProps {
  return {
    hint: env.say({ key: 'widgets.sheet.noteHint' }),
    name: env.say({ key: 'widgets.sheet.note' }),
    on: { change: { type: 'note' } },
    value: v.head.find((x) => x.key === 'note')?.value ?? '',
  }
}

/**
 * 一個科目的兩行：只有最上層時沒有上一行；底下的層少時上一行是最上層、下一行是其餘的；層多時上一行是最上層與中間的層，下一行是上一層與名稱。
 * @param book 帳本的書
 * @param id 科目的識別
 * @returns 上一行與下一行
 */
export function pathLines(book: Book, id: string): PathLines {
  const [root, ...rest] = book
    .chain(id)
    .slice()
    .reverse()
    .map((n) => n.name)
  if (root === undefined) return [null, id]
  if (!rest.length) return [null, root]
  return rest.length <= 2
    ? [root, rest.join(' - ')]
    : [[root, ...rest.slice(0, -2)].join(' › '), rest.slice(-2).join(' - ')]
}

/**
 * 表頭：總金額是每一筆明細照單位分開的合計，第一個單位寫成大的數字，其餘的單位與換成的寫在下面一句；日期與時間兩顆小籤；備註。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 表頭的屬性
 */
export function entryHead(env: Env, v: SheetView): EntryHeadProps {
  const rows = v.rows
  const sums = new Map<string, { values: number[]; decimals: number; unit: string }>()
  for (const r of rows) {
    const sum = sums.get(r.tail.unit) ?? {
      decimals: r.tail.decimals,
      unit: r.tail.unit,
      values: [],
    }
    sum.values.push(r.tail.value)
    sums.set(r.tail.unit, sum)
  }
  const [first, ...rest] = [...sums.values()].map((s) => ({
    decimals: s.decimals,
    unit: s.unit,
    value: sumOf(s.values),
  }))
  const more = [
    ...rest.map((s) =>
      env.say({
        key: 'widgets.sheet.plus',
        params: { amount: moneyText(env, s.value, s.decimals), unit: s.unit },
      }),
    ),
    ...rows.flatMap((r) =>
      r.toTail
        ? [
            env.say({
              key: 'widgets.sheet.into',
              params: {
                amount: moneyText(env, r.toTail.value ?? 0, r.toTail.decimals),
                unit: r.toTail.unit,
              },
            }),
          ]
        : [],
    ),
  ]
  return {
    name:
      rows.length <= 1
        ? env.say({ key: 'widgets.sheet.total' })
        : env.say({ key: 'widgets.sheet.totalOf', params: { n: rows.length } }),
    note: noteField(env, v),
    ...(more.length ? { sub: more.join(GAP) } : {}),
    total: first ?? { decimals: 0, unit: env.ledger.unit, value: 0 },
    when: dateCells(env, v)
      .filter((c) => c.key === 'day' || c.key === 'time')
      .map((c) => ({
        icon: c.key === 'day' ? 'ph:calendar-blank' : 'ph:clock',
        key: c.key,
        name: c.value,
        on: c.on,
      })),
  }
}

/**
 * 從與到：選了科目的那一端下面一行是數字與幣別；到那一端沒有自己的單位時和從那一端同一個幣別、數字連動，換了幣別之後是流入的數字。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 兩端
 */
export function endRows(env: Env, v: SheetView): EndRowProps[] {
  const bar = amountBar(env, v)
  const [out] = bar
  const into = bar.find((r) => r.key === 'toAmount')

  // 數字那一格：打好的照單位的小數位數，還在打的時候是畫面上的算式
  const shown = (r: AmountBarRow): string => {
    const value = fieldOf(v, r.key)?.value ?? ''
    const n = Number(value)
    return value !== '' && Number.isFinite(n) && String(n) === value
      ? moneyText(env, n, env.book.decimalsOf(r.unit.name) ?? 0)
      : r.text
  }
  const num = (r: AmountBarRow): EndCell => ({ field: r.key, on: r.on, text: shown(r) })
  const foot = (k: 'from' | 'to', o: AmountBarRow): { amount: EndCell; unit: EndCell } =>
    k === 'from' || !into
      ? {
          amount: num(o),
          unit: {
            field: k === 'from' ? 'unit' : 'toUnit',
            name: o.unit.name,
            on: k === 'from' ? o.unit.on : { press: { type: 'open', what: 'toUnit' } },
          },
        }
      : { amount: num(into), unit: { field: 'toUnit', name: into.unit.name, on: into.unit.on } }
  return (['from', 'to'] as const).flatMap((k) => {
    const end = endOf(v, k)
    if (!end) return []
    const id = v.ids[k]
    const [top, main] = id === undefined ? [null, end.value] : pathLines(env.book, id)
    const f = id !== undefined && out ? foot(k, out) : undefined
    const problem = [
      end.problem,
      f ? (k === 'to' && into ? into : k === 'from' ? out : undefined)?.problem : undefined,
    ]
      .filter(Boolean)
      .join(env.say({ key: 'widgets.comma' }))
    return [
      {
        key: k,
        main,
        side: end.label,
        top: top ? dotted(env, [end.label, top]) : end.label,
        ...(end.badge ? { badge: end.badge, hue: end.hue } : {}),
        ...(end.empty ? { empty: true } : {}),
        ...(problem ? { problem } : {}),
        ...f,
        on: end.on,
      },
    ]
  })
}

/**
 * 數字那一條：兩邊的單位不同時是流出與流入兩列，只有一列時不寫名稱；還在打的時候是畫面上的算式，其餘是存下來的數字加上千分位。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 每一列
 */
export function amountBar(env: Env, v: SheetView): AmountBarRow[] {
  const row = (key: 'amount' | 'toAmount', unitKey: string): AmountBarRow => {
    const f = fieldOf(v, key)
    const u = fieldOf(v, unitKey)
    const value = f?.value ?? ''
    const n = Number(value)
    const problem = [f?.problem, u?.problem].filter(Boolean).join(env.say({ key: 'widgets.comma' }))
    return {
      key,
      label: f?.label ?? '',
      on: f ? pressOf(f) : { press: { type: 'open', what: key } },
      text:
        value === ''
          ? '0'
          : Number.isFinite(n) && String(n) === value
            ? amountText(n, env.locale, (value.split('.')[1] ?? '').length)
            : formulaText(value),
      unit: {
        name: u?.label ?? '',
        on: u ? pressOf(u) : { press: { type: 'open', what: unitKey } },
      },
      ...(problem ? { problem } : {}),
    }
  }
  return fieldOf(v, 'toAmount')
    ? [row('amount', 'unit'), row('toAmount', 'toUnit')]
    : [{ ...row('amount', 'unit'), quiet: true }]
}

/**
 * 日期那幾格：日期、時間、歸帳的日期與標籤；歸帳的日期沒有填寫時寫和日期相同、標籤沒有時寫沒有，字是淡的。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 每一格
 */
export function dateCells(env: Env, v: SheetView): DateCell[] {
  const head = (key: string): SheetField | undefined => v.head.find((x) => x.key === key)
  const open = (what: string): PressOn => ({ press: { type: 'open', what } })
  const day = head('day')
  const on = fieldOf(v, 'on')
  const tags = fieldOf(v, 'tags')
  return [
    {
      key: 'day',
      label: env.say({ key: 'widgets.sheet.day' }),
      on: open('day'),
      value: fullDay(day?.value ?? ''),
      ...(day?.problem ? { problem: day.problem } : {}),
    },
    {
      key: 'time',
      label: env.say({ key: 'widgets.sheet.time' }),
      on: open('time'),
      value: head('time')?.value ?? '',
    },
    {
      key: 'on',
      label: env.say({ key: 'widgets.sheet.on' }),
      on: on ? pressOf(on) : open('on'),
      ...(on?.value
        ? { value: fullDay(on.value) }
        : { faint: true, value: env.say({ key: 'widgets.sheet.sameDay' }) }),
      ...(on?.problem ? { problem: on.problem } : {}),
    },
    {
      key: 'tags',
      label: env.say({ key: 'widgets.sheet.tags' }),
      on: open('tags'),
      ...(tags?.value
        ? {
            value: tags.value
              .split(' ')
              .map((tag) => env.say({ key: 'widgets.tag', params: { tag } }))
              .join(' '),
          }
        : { faint: true, value: env.say({ key: 'widgets.sheet.noTags' }) }),
      ...(tags?.problem ? { problem: tags.problem } : {}),
    },
  ]
}

/**
 * 明細的清單：每一組明細一列，目前這一組標選取，說明是兩端、歸帳的日或由哪一個月起與標籤，兌換的數字下面寫換成多少；下面是新增、分攤或合併與刪除。
 * @param env 環境
 * @param v 記帳單畫出來的樣子
 * @returns 每一列與動作
 */
export function linesList(env: Env, v: SheetView): LinesListProps {
  const kinds = LINE_KINDS.map((k) => kindName(env, k))
  const act = (x: SheetButton): ActionProps => ({
    ...(x.key ? { key: x.key } : {}),
    name: x.label ?? x.title ?? '',
    ...(x.icon ? { icon: x.icon } : {}),
    ...(x.kind ? { kind: x.kind } : {}),
    ...(x.disabled ? { disabled: true } : {}),
    on: x.on,
  })

  // 說明：兩端，接著歸帳的日或由哪一個月起與標籤，種類不寫
  const restOf = (note: string): string[] =>
    note
      .split(GAP)
      .filter((s) => s && !kinds.includes(s))
      .map((s) =>
        s
          .replace(/(\d{4})-(\d{2})-(\d{2})/g, (day) =>
            env.say({ key: 'widgets.entry.booked', params: { day: fullDay(day) } }),
          )
          .replace(/(\d{4})-(\d{2})(?!-)/, '$1/$2'),
      )
  return {
    actions: [act(v.add), ...LINE_ACTIONS.flatMap((k) => buttonOf(v, k) ?? []).map(act)],
    rows: v.rows.map((r, i) => {
      const note = dotted(env, [
        r.pair.from && r.pair.to
          ? env.say({ key: 'widgets.pair', params: { from: r.pair.from, to: r.pair.to } })
          : undefined,
        ...restOf(r.note),
      ])
      return {
        amount: { decimals: r.tail.decimals, unit: r.tail.unit, value: r.tail.value },
        key: String(i),
        name: r.title,
        ...(r.badge ? { badge: r.badge } : {}),
        ...(r.hue ? { hue: r.hue } : {}),
        ...(note ? { note } : {}),
        ...(r.toTail
          ? {
              minor: env.say({
                key: 'widgets.sheet.into',
                params: {
                  amount: amountText(r.toTail.value ?? 0, env.locale, r.toTail.decimals),
                  unit: r.toTail.unit,
                },
              }),
            }
          : {}),
        ...(r.selected ? { selected: true } : {}),
        on: r.on,
      }
    }),
  }
}

/**
 * 整筆的問題：寫入交回來、放不到任何一格旁邊的那幾句，照交回來的順序。
 * @param v 記帳單畫出來的樣子
 * @returns 每一句問題
 */
export function problemLines(v: SheetView): string[] {
  return v.problems
}
