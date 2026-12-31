/** 挑選：由一堆東西裡選一個、選一天、選一段期間、定一個週期、選標籤與徽章，改徽章的一樣；每一個函式由現在的狀態交出畫它要的屬性，每一個可以按的帶著按了要發出的事件，這裡不記狀態 */

import type { BadgePart, ReplayState } from '@/types/app'
import type { Badge, Hue, Line } from '@/types/ledger'
import type { DateSpan } from '@/types/lens'
import type { IconId, IconMeta } from '@/types/parts'
import type {
  BadgeFace,
  BadgePickerOptions,
  BadgePickerProps,
  BadgeSummary,
  BadgeTile,
  CalendarOfOptions,
  CalendarPickProps,
  ChoiceOption,
  CycleParts,
  CyclePickerProps,
  Env,
  IconGroup,
  IconItem,
  IconSetGroup,
  IconSetKey,
  ListRowProps,
  ReplayProps,
  SearchListOptions,
  SearchListProps,
  SpanPickerOptions,
  SpanPickerProps,
  SuggestItem,
  TagPickerProps,
} from '@/types/widgets'

import { BADGE_BASE_KEYS, BADGE_TRIM_KEYS } from '@/constants/badges'
import { ICON_CATEGORIES } from '@/constants/icons'
import { HUES } from '@/constants/palette'
import { REPEATS, WEEK } from '@/constants/write'
import { dayOf } from '@/utils/ledger/date'

import {
  cycleParts,
  cycleRule,
  cycleText,
  daysOf,
  faceOf,
  fullDay,
  lookOf,
  monthEnd,
  monthName,
  monthPlus,
  monthSpan,
  pathOf,
  rangeText,
  shiftsOf,
  unitFace,
  weekdayName,
  weekStartOf,
} from './shared'

/** 週期的頻率，第一個是不重複 */
const FREQS = ['none', ...REPEATS] as const

/** 遇到週末怎麼辦 */
const WEEKENDS = ['none', 'before', 'after'] as const

/** 還沒有徽章時由這一個開始：圓底的圓、中性的顏色 */
const PLAIN: Badge = { hue: 'ink', main: 'ph:circle' }

/** 期間的挑選預設的幾種 */
const PRESETS = ['month', 'last', 'three', 'year', 'lastYear', 'all'] as const

/** 一年的毫秒數 */
const YEAR_MS = 365 * 86_400_000

/**
 * 徽章的樣子：沒有主體時畫名稱的第一個字。
 * @param badge 徽章，各欄可以沒有
 * @param name 名稱
 * @returns 徽章與色系
 */
function faceWith(badge: Partial<Badge>, name: string | undefined): Omit<BadgeFace, 'name'> {
  const face = lookOf({ ...badge, hue: badge.hue ?? 'ink' })
  return face.badge.main || name === undefined ? face : { ...face, badge: { ...face.badge, name } }
}

/**
 * 科目的樹：兩邊的科目都列，從那一端帳戶在前，到那一端分類在前；每多一層往右縮一格，說明是它在樹裡的位置，有下層的也可以選。
 * @param env 環境
 * @param end 哪一端
 * @returns 每一個科目的列
 */
export function nodeTree(env: Env, end: 'from' | 'to'): ListRowProps[] {
  const { book } = env
  const kids = (up: string | null): ReturnType<typeof book.kidsOf> =>
    book.kidsOf(up).filter((n) => !n.hidden)
  const first = (id: string): boolean => book.isHeld(id) === (end === 'from')
  const roots = kids(null)
    .map((n, i) => ({ i, n }))
    .sort((a, b) => Number(first(b.n.id)) - Number(first(a.n.id)) || a.i - b.i)
  const out: ListRowProps[] = []
  const walk = (id: string, name: string, depth: number): void => {
    out.push({
      key: id,
      ...faceOf(book, id),
      name,
      note: pathOf(env.book, id),
      ...(depth ? { depth } : {}),
      on: { press: { id, type: 'pick', what: end } },
    })
    for (const k of kids(id)) walk(k.id, k.name, depth + 1)
  }
  for (const { n } of roots) walk(n.id, n.name, 0)
  return out
}

/**
 * 可以選的單位：代號與名稱。
 * @param env 環境
 * @returns 每一個單位的列
 */
export function unitItems(env: Env): ListRowProps[] {
  return env.ledger.units.map((u) => ({
    key: u.code,
    ...unitFace(u, env.locale),
    name: u.code,
    note: u.name,
    on: { press: { id: u.code, type: 'pick', what: 'unit' } },
  }))
}

/**
 * 搜尋清單：搜尋框與每一個項目，選取的那一個標選取。
 * @param env 環境
 * @param items 每一個項目
 * @param options 提示、關鍵字與選取的那一個
 * @returns 搜尋清單的屬性
 */
export function searchList(
  env: Env,
  items: ListRowProps[],
  options: SearchListOptions = {},
): SearchListProps {
  const { hint = env.say({ key: 'widgets.search' }), picked, query = '' } = options
  return {
    hint,
    items: items.map((it) => (it.key === picked ? { ...it, selected: true } : it)),
    query,
  }
}

/**
 * 月曆：一週由帳本的設定開始；有交易的日子有記號，發生的那一天與歸帳的那一天都算。
 * @param env 環境
 * @param options 翻到哪一個月與選取的那一天
 * @returns 月曆的屬性
 */
export function calendarOf(env: Env, options: CalendarOfOptions = {}): CalendarPickProps {
  const { ledger, today, tz } = env
  const { month = today.slice(0, 7), picked } = options
  const marks = [...new Set(ledger.entries.flatMap((e) => daysOf(e, tz, env.book)))]
    .filter((d) => d.slice(0, 7) === month)
    .sort()
  return {
    marks,
    month: Number(month.slice(5, 7)),
    on: {
      next: { type: 'month', value: monthPlus(month, 1) },
      nextYear: { type: 'month', value: monthPlus(month, 12) },
      pick: { type: 'day' },
      prev: { type: 'month', value: monthPlus(month, -1) },
      prevYear: { type: 'month', value: monthPlus(month, -12) },
    },
    ...(picked ? { picked } : {}),
    today,
    weekStart: weekStartOf(ledger.week),
    year: Number(month.slice(0, 4)),
  }
}

/**
 * 徽章的挑選：現在的樣子，主體的圖示與色系、底形、裝飾、輔色各一片格子，每一格是選了它之後的樣子；沒有自己的徽章時現在的樣子是上層的；輔色在沒有裝飾時淡掉、不能按。
 * @param env 環境
 * @param badge 自己的徽章，沒有填寫時是沒有
 * @param options 名稱與上層的徽章
 * @returns 徽章的挑選的屬性
 */
export function badgePicker(
  env: Env,
  badge: Badge | undefined,
  options: BadgePickerOptions,
): BadgePickerProps {
  const { inherited, name } = options
  const now: Partial<Badge> = badge ?? inherited ?? {}
  const hueName = (h: Hue): string => env.say({ key: `widgets.hues.${h}` })

  // 一格：選了它之後的徽章，現在的那一格標選取
  const tile = (
    part: 'base' | 'hue' | 'secondary' | 'trim',
    key: string,
    label: string,
    next: Partial<Badge>,
    selected: boolean,
  ): BadgeTile => ({
    key,
    name: label,
    ...faceWith(next, name),
    ...(selected ? { selected: true } : {}),
    on: { press: { part, type: 'badge', value: key } },
  })
  const hues = HUES.map(({ name: h }) =>
    tile('hue', h, hueName(h), { ...now, hue: h }, (now.hue ?? 'ink') === h),
  )
  const bases = BADGE_BASE_KEYS.map((b) =>
    tile(
      'base',
      b,
      env.say({ key: `widgets.badgeBases.${b}` }),
      { ...now, base: b },
      (now.base ?? 'circle') === b,
    ),
  )
  const trims = BADGE_TRIM_KEYS.map((t) =>
    tile(
      'trim',
      t,
      env.say({ key: `widgets.badgeTrims.${t}` }),
      { ...now, trim: t },
      (now.trim ?? 'none') === t,
    ),
  )

  // 輔色：第一格是同主色；沒有裝飾時淡掉、不能按
  const trimmed = Boolean(now.trim && now.trim !== 'none')
  const seconds = [
    tile(
      'secondary',
      'none',
      env.say({ key: 'widgets.badge.sameHue' }),
      { ...now, secondary: undefined },
      now.secondary === undefined,
    ),
    ...HUES.map(({ name: h }) =>
      tile('secondary', h, hueName(h), { ...now, secondary: h }, now.secondary === h),
    ),
  ].map((t) => (trimmed ? t : { ...t, away: true, on: undefined }))
  return {
    clear: {
      disabled: !now.main,
      icon: 'ph:text-aa',
      name: env.say({ key: 'widgets.badge.clear' }),
      on: { press: { part: 'main', type: 'badge', value: null } },
    },
    face: { ...faceWith(now, name), name: name ?? '' },
    groups: [
      { key: 'hue', name: env.say({ key: 'widgets.badge.hue' }), tiles: hues },
      { key: 'base', name: env.say({ key: 'widgets.badge.base' }), tiles: bases },
      { key: 'trim', name: env.say({ key: 'widgets.badge.trim' }), tiles: trims },
      {
        key: 'secondary',
        name: env.say({ key: trimmed ? 'widgets.badge.secondary' : 'widgets.badge.secondaryOff' }),
        ...(trimmed ? {} : { away: true }),
        tiles: seconds,
      },
    ],
    ...(inherited
      ? {
          inherit: {
            disabled: !badge,
            icon: 'ph:arrow-elbow-left-up',
            name: env.say({ key: 'widgets.badge.inherit' }),
            on: { press: { field: 'badge', type: 'inherit' } },
          },
        }
      : {}),
    main: {
      icon: 'ph:image',
      name: env.say({ key: now.main ? 'widgets.badge.change' : 'widgets.badge.pick' }),
      on: { press: { type: 'open', what: 'icon' } },
    },
  }
}

/**
 * 徽章的摘要：表單裡徽章那一欄，現在的樣子與一句話：色系、底形、裝飾，有輔色時多寫輔色；沒有自己的徽章時寫沿用上層的或預設的。
 * @param env 環境
 * @param badge 自己的徽章，沒有填寫時是沒有
 * @param options 名稱與上層的徽章
 * @returns 現在的樣子與一句話
 */
export function badgeSummary(
  env: Env,
  badge: Badge | undefined,
  options: BadgePickerOptions,
): BadgeSummary {
  const { inherited, name } = options
  const now: Partial<Badge> = badge ?? inherited ?? {}
  const hue = now.hue ?? 'ink'
  const trim = now.trim ?? 'none'
  const base = now.base ?? 'circle'
  const parts = [
    env.say({ key: `widgets.hues.${hue}` }),
    env.say({ key: `widgets.badgeBases.${base}` }),
    env.say({ key: `widgets.badgeTrims.${trim}` }),
    ...(trim !== 'none' && now.secondary
      ? [
          env.say({
            key: 'widgets.badge.secondaryIs',
            params: { hue: env.say({ key: `widgets.hues.${now.secondary}` }) },
          }),
        ]
      : []),
  ].join(env.say({ key: 'widgets.dot' }))
  return {
    face: { ...faceWith(now, name), name: name ?? '' },
    text: badge
      ? parts
      : env.say({
          key: inherited ? 'widgets.badge.inherited' : 'widgets.badge.preset',
          params: { text: parts },
        }),
  }
}

/**
 * 改徽章的一樣：沒有徽章時由圓底的圓、中性的顏色開始；預設的寫法不存：圓底、沒有裝飾與同主色的輔色；不用圖示時主體清掉，畫名稱的第一個字。
 * @param badge 現在的徽章，沒有時是沒有
 * @param part 哪一樣
 * @param value 值，清掉是 null
 * @returns 新的徽章
 */
export function badgeWith(badge: Badge | undefined, part: BadgePart, value: string | null): Badge {
  const next: Badge = { ...(badge ?? PLAIN) }
  const hue = HUES.find((h) => h.name === value)?.name
  const base = BADGE_BASE_KEYS.find((b) => b === value && b !== 'circle')
  const trim = BADGE_TRIM_KEYS.find((t) => t === value && t !== 'none')
  if (part === 'main') next.main = value ?? undefined
  if (part === 'hue' && hue) next.hue = hue
  if (part === 'secondary') next.secondary = hue
  if (part === 'base') next.base = base
  if (part === 'trim') next.trim = trim

  // 沒有值的不存
  if (next.main === undefined) delete next.main
  if (next.secondary === undefined) delete next.secondary
  if (next.base === undefined) delete next.base
  if (next.trim === undefined) delete next.trim
  return next
}

/**
 * 可以選的圖示：第一格是不用圖示，沒有主體時它選取；其餘一格一個圖示，名稱是去掉圖示集的名稱。
 * @param env 環境
 * @param icons 每一個圖示
 * @param picked 現在的主體
 * @returns 每一格
 */
export function iconItems(env: Env, icons: IconId[], picked?: string): IconItem[] {
  return [
    {
      icon: 'ph:text-aa',
      key: 'none',
      name: env.say({ key: 'widgets.badge.clear' }),
      ...(picked ? {} : { selected: true }),
      on: { press: { part: 'main', type: 'badge', value: null } },
    },
    ...icons.map((id) => ({
      icon: id,
      key: id,
      name: id.slice(id.indexOf(':') + 1),
      ...(id === picked ? { selected: true } : {}),
      on: { press: { part: 'main' as const, type: 'badge' as const, value: id } },
    })),
  ]
}

/**
 * 挑圖示時的每一個分類：自己的圖示在最前面，Phosphor 的每一個圖示放在它所屬的分類裡照分類的順序的第一個，都不屬於的放在系統；每一個圖示帶著搜尋用的標籤，沒有圖示的分類不列。
 * @param env 環境
 * @param own 自己的每一個圖示的說明
 * @param meta Phosphor 的每一個圖示的說明
 * @returns 每一個分類：鍵、名稱與每一個圖示
 */
export function iconSetsOf(env: Env, own: IconMeta[], meta: IconMeta[]): IconSetGroup[] {
  const home = (categories: string[]): IconSetKey =>
    ICON_CATEGORIES.find(([category]) => categories.includes(category))?.[1] ?? 'system'
  const icon = (set: string, m: IconMeta): { id: IconId; tags: string } => ({
    id: `${set}:${m.name}`,
    tags: m.tags.join(' '),
  })
  const mine: IconSetGroup = {
    icons: own.map((m) => icon('hoya', m)),
    key: 'own',
    name: env.say({ key: 'widgets.iconSets.own' }),
  }
  return [
    mine,
    ...ICON_CATEGORIES.map(([, key]) => ({
      icons: meta.filter((m) => home(m.categories) === key).map((m) => icon('ph', m)),
      key,
      name: env.say({ key: `widgets.iconSets.${key}` }),
    })),
  ].filter((set) => set.icons.length)
}

/**
 * 可以選的圖示照分類：第一段的第一格是不用圖示，每一格的搜尋連標籤一起比。
 * @param env 環境
 * @param sets 每一個分類：鍵、名稱與每一個圖示
 * @param picked 現在的主體
 * @returns 每一段
 */
export function iconGroups(env: Env, sets: IconSetGroup[], picked?: string): IconGroup[] {
  const [none] = iconItems(env, [], picked)
  return sets.map((set, i) => ({
    items: [
      ...(i === 0 && none ? [none] : []),
      ...set.icons.flatMap((x) =>
        iconItems(env, [x.id], picked)
          .slice(1)
          .map((item) => ({ ...item, ...(x.tags ? { tags: x.tags } : {}) })),
      ),
    ],
    key: set.key,
    name: set.name,
  }))
}

/**
 * 週期的挑選：頻率五選一，每幾個一次用減與加，每週多一排星期幾，每年多一片幾月，每月與選了幾月的每年多一片幾號，選了幾號再多一排遇到週末；每一個可以按的帶著按了之後的週期。
 * @param env 環境
 * @param rrule 現在的週期
 * @returns 週期的挑選的屬性
 */
export function cyclePicker(env: Env, rrule: string | undefined): CyclePickerProps {
  const c = cycleParts(rrule)
  const to = (change: Partial<CycleParts>): { press: { type: 'cycle'; value?: string } } => {
    const value = cycleRule({
      ...c,
      ...change,
      ...(change.freq && change.freq !== c.freq ? { rest: {} } : {}),
    })
    return { press: { type: 'cycle', ...(value === undefined ? {} : { value }) } }
  }
  const freq = REPEATS.find((f) => f === c.freq)
  const dated = c.freq === 'MONTHLY' || (c.freq === 'YEARLY' && c.bymonth !== null)

  // 換到那一號：選了的取消，回到照開始的那一天；不能提前或延後的那一號回到不調整
  const dayTo = (key: string): Partial<CycleParts> =>
    c.monthday === key
      ? { monthday: null, weekend: 'none' }
      : {
          monthday: key,
          weekend: c.weekend !== 'none' && !shiftsOf(key)[c.weekend] ? 'none' : c.weekend,
        }
  const option = (
    key: string,
    name: string,
    selected: boolean,
    change: Partial<CycleParts>,
  ): ChoiceOption => ({
    key,
    name,
    ...(selected ? { selected: true } : {}),
    on: to(change),
  })
  const monthday = c.monthday
  return {
    text: cycleText(env, rrule) ?? env.say({ key: 'widgets.cycle.freqs.none' }),
    freqs: {
      options: FREQS.map((f) => ({
        key: f,
        name: env.say({ key: `widgets.cycle.freqs.${f}` }),
        on: to({ freq: f }),
      })),
      picked: c.freq,
    },
    ...(freq
      ? {
          every: {
            less: {
              disabled: c.interval <= 1,
              name: env.say({ key: 'widgets.cycle.less' }),
              on: to({ interval: c.interval - 1 }),
            },
            more: {
              disabled: c.interval >= 99,
              name: env.say({ key: 'widgets.cycle.more' }),
              on: to({ interval: c.interval + 1 }),
            },
            text:
              c.interval === 1
                ? env.say({ key: `widgets.cycle.every.${freq}` })
                : env.say({ key: `widgets.cycle.many.${freq}`, params: { n: c.interval } }),
          },
        }
      : {}),
    ...(c.freq === 'WEEKLY'
      ? {
          weekdays: WEEK.map((k) =>
            option(k, weekdayName(env, k, 'narrow'), c.byday.includes(k), {
              byday: c.byday.includes(k) ? c.byday.filter((d) => d !== k) : [...c.byday, k],
            }),
          ),
        }
      : {}),
    ...(c.freq === 'YEARLY'
      ? {
          months: Array.from({ length: 12 }, (_, i) => String(i + 1)).map((k) =>
            option(
              k,
              env.say({ key: 'widgets.cycle.month', params: { month: k } }),
              c.bymonth === k,
              c.bymonth === k ? { bymonth: null, monthday: null, weekend: 'none' } : { bymonth: k },
            ),
          ),
        }
      : {}),
    ...(dated
      ? {
          monthdays: [
            ...Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)]),
            ['-1', env.say({ key: 'widgets.cycle.monthEnd' })],
          ].map(([k = '', name = '']) => option(k, name, monthday === k, dayTo(k))),
        }
      : {}),
    ...(dated && monthday && !c.strict
      ? {
          weekend: {
            options: WEEKENDS.map((k) => ({
              key: k,
              name: env.say({ key: `widgets.cycle.weekend.${k}` }),
              ...(k !== 'none' && !shiftsOf(monthday)[k] ? { disabled: true } : {}),
              on: to({ weekend: k }),
            })),
            picked: c.weekend,
          },
        }
      : {}),
  }
}

/**
 * 備註的建議：用過的備註，分類與帳戶相同的在前面、越久以前越少；打了字時只留含有那幾個字的，和現在的備註一樣的不列；按了填進備註。
 * @param env 環境
 * @param entry 這一筆交易的備註與明細
 * @param entry.note 備註
 * @param entry.lines 明細
 * @param options 最多幾個
 * @param options.most 最多幾個，預設 5
 * @returns 每一顆建議的籤
 */
export function noteSuggestions(
  env: Env,
  entry: { note?: string; lines?: Array<Partial<Line>> },
  options: { most?: number } = {},
): SuggestItem[] {
  const { most = 5 } = options
  const { book, ledger, today } = env
  const now = Date.parse(`${today}T00:00:00Z`)
  const line = entry.lines?.[0] ?? {}
  const typed = (entry.note ?? '').trim()
  const reasonSide = (l: Partial<Line>): string | undefined =>
    l.to !== undefined && book.isHeld(l.to) ? l.from : l.to
  const heldSide = (l: Partial<Line>): string | undefined =>
    l.from !== undefined && book.isHeld(l.from) ? l.from : l.to

  // 分數：用過一次一分，分類相同乘三、帳戶相同乘二，每過一年少一半
  const score = new Map<string, number>()
  for (const e of ledger.entries) {
    const note = e.note.trim()
    const [l] = e.lines
    if (!note || !l || note === typed || (typed && !note.includes(typed))) continue
    const age = Math.max(0, (now - Date.parse(e.at)) / YEAR_MS)
    const weight =
      (line.to !== undefined && reasonSide(l) === reasonSide(line) ? 3 : 1) *
      (line.from !== undefined && heldSide(l) === heldSide(line) ? 2 : 1)
    score.set(note, (score.get(note) ?? 0) + weight * 0.5 ** age)
  }
  return [...score]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, most)
    .map(([note]) => ({ key: note, name: note, on: { press: { type: 'note', value: note } } }))
}

/**
 * 用過的標籤：交易的明細、規則的範本明細與鏡頭的篩選裡的標籤，和標籤改名的範圍相同。
 * @param env 環境
 * @returns 標籤 → 用過幾次
 */
export function tagUses(env: Env): Map<string, number> {
  const used = new Map<string, number>()
  const count = (tags: string[] | undefined): void => {
    for (const t of tags ?? []) used.set(t, (used.get(t) ?? 0) + 1)
  }
  for (const e of env.ledger.entries) for (const l of e.lines) count(l.tags)
  for (const r of env.ledger.rules) for (const p of r.phases) for (const l of p.lines) count(l.tags)
  for (const l of env.ledger.lenses) count(l.where?.tags)
  return used
}

/**
 * 標籤的挑選：選了的標籤，與用過的標籤，用得多的在前面、照關鍵字篩選；打了還沒有的標籤時最前面多一個新增它的；按了發出選了之後的每一個。
 * @param env 環境
 * @param tags 選了的標籤
 * @param options 關鍵字
 * @param options.query 關鍵字，預設是空的
 * @returns 標籤的挑選的屬性
 */
export function tagPicker(
  env: Env,
  tags: string[],
  options: { query?: string } = {},
): TagPickerProps {
  const { query = '' } = options
  const used = tagUses(env)
  const word = query.trim().replace(/^#/, '')
  const toggle = (t: string): { press: { type: 'tags'; value: string[] } } => ({
    press: { type: 'tags', value: tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t] },
  })
  const known = [...used]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .filter(([t]) => t.includes(word))
  return {
    hint: env.say({ key: 'widgets.tags.hint' }),
    on: { change: { type: 'tags' }, query: { type: 'query' } },
    query,
    suggestions: [
      ...(word && !used.has(word) && !tags.includes(word)
        ? [
            {
              icon: 'ph:plus' as const,
              key: `new:${word}`,
              name: env.say({
                key: 'widgets.tags.add',
                params: { tag: env.say({ key: 'widgets.tag', params: { tag: word } }) },
              }),
              on: toggle(word),
            },
          ]
        : []),
      ...known.map(([t, n]) => ({
        count: n,
        key: t,
        name: env.say({ key: 'widgets.tag', params: { tag: t } }),
        ...(tags.includes(t) ? { selected: true } : {}),
        on: toggle(t),
      })),
    ],
    tags,
  }
}

/**
 * 月份的回放：帳本最早的一筆交易那一個月到這個月，每一個月一格，一年的第一格寫年份；正在看的月份沒有給時是這個月；按一格看那一個月，按播放或暫停。
 * @param env 環境
 * @param options 正在看的月份與播放中
 * @returns 月份的回放的屬性
 */
export function replayOf(env: Env, options: Partial<ReplayState> = {}): ReplayProps {
  const { month, playing = false } = options
  const now = env.today.slice(0, 7)
  const first = env.ledger.entries.map((e) => dayOf(e.at, env.tz).slice(0, 7)).sort()[0] ?? now
  const at = month ?? now
  const keys: string[] = []
  for (let key = first; key <= now; key = monthPlus(key, 1)) keys.push(key)
  return {
    label: monthName(env, at),
    months: keys.map((key, i) => ({
      full: monthName(env, key),
      key,
      name: String(Number(key.slice(5, 7))),
      ...(key.endsWith('-01') || i === 0 ? { year: key.slice(0, 4) } : {}),
      ...(key === at ? { selected: true } : {}),
      ...(key === now ? { current: true } : {}),
      on: { press: { month: key, type: 'month' } },
    })),
    name: env.say({ key: 'widgets.replay' }),
    on: { play: { type: playing ? 'pause' : 'play' } },
    playing,
  }
}

/**
 * 期間的挑選：預設的幾段期間與自訂；和現在的期間相同的那一個選取，都不相同或正在自訂時選取的是自訂，多一排起訖。
 * @param env 環境
 * @param span 現在的期間，全部是沒有
 * @param options 今天與正在自訂
 * @returns 期間的挑選的屬性
 */
export function spanPicker(
  env: Env,
  span: DateSpan | null | undefined,
  options: SpanPickerOptions,
): SpanPickerProps {
  const { custom = false, today } = options
  const month = today.slice(0, 7)
  const year = Number(today.slice(0, 4))
  const values: Record<(typeof PRESETS)[number], DateSpan | null> = {
    all: null,
    last: monthSpan(monthPlus(month, -1)),
    lastYear: { since: `${year - 1}-01-01`, until: `${year - 1}-12-31` },
    month: monthSpan(month),
    three: { since: `${monthPlus(month, -2)}-01`, until: monthEnd(month) },
    year: { since: `${year}-01-01`, until: `${year}-12-31` },
  }
  const same = (a: DateSpan | null, b: DateSpan | null): boolean =>
    (a?.since ?? null) === (b?.since ?? null) && (a?.until ?? null) === (b?.until ?? null)
  const hit = custom ? undefined : PRESETS.find((k) => same(values[k], span ?? null))
  const shown = span ?? monthSpan(month)
  return {
    options: [
      ...PRESETS.map((k) => ({
        key: k,
        name: env.say({ key: `widgets.span.presets.${k}` }),
        ...(hit === k ? { selected: true } : {}),
        on: { press: { type: 'span' as const, value: values[k] } },
      })),
      {
        key: 'custom',
        name: env.say({ key: 'widgets.span.presets.custom' }),
        ...(hit ? {} : { selected: true }),
        on: { press: { custom: true, type: 'span', value: shown } },
      },
    ],
    text: span ? rangeText(span.since, span.until) : env.say({ key: 'widgets.span.all' }),
    ...(hit
      ? {}
      : {
          custom: {
            since: {
              name: env.say({ key: 'widgets.span.since' }),
              on: { press: { type: 'open', what: 'since' } },
              value: fullDay(shown.since),
            },
            until: {
              name: env.say({ key: 'widgets.span.until' }),
              on: { press: { type: 'open', what: 'until' } },
              value: fullDay(shown.until),
            },
          },
        }),
  }
}

/**
 * 自訂的期間換一頭：新的起點晚於終點或新的終點早於起點時，另一頭換成同一天。
 * @param span 現在的期間
 * @param edge 換哪一頭
 * @param day 那一天
 * @returns 新的期間
 */
export function spanWith(span: DateSpan, edge: 'since' | 'until', day: string): DateSpan {
  return edge === 'since'
    ? { since: day, until: day > span.until ? day : span.until }
    : { since: day < span.since ? day : span.since, until: day }
}
