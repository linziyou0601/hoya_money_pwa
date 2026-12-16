/** 推導圖：由左到右一欄一欄的圖，科技樹與怎麼算交出推導圖的屬性；價格怎麼來的是一條直線，交出一串箭頭的屬性 */

import type { PriceStep } from '@/types/book'
import type { Lens, Where } from '@/types/lens'
import type { ChainProps, ChainStation, FlowLink, FlowNode, FlowProps, IconId } from '@/types/parts'
import type { Env, HowOptions, HowTopic, HowView, ListRowProps, RouteStop } from '@/types/widgets'

import { CONFIG, LADDER, TASKS } from '@/constants/world'
import { dayNumber } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { linesFacts } from '@/utils/ledger/posting'
import { isFiniteNumber } from '@/utils/ledger/value'
import { isSystemLens, keyName, readsOf } from '@/utils/lens/lensSpec'
import { isMatch } from '@/utils/lens/match'
import { amountText } from '@/utils/parts/format'
import { rungs } from '@/utils/world/ladder'

import { lensFormula, testText } from './formula'
import {
  cellsText,
  dotted,
  kindName,
  lensName,
  levelName,
  lookOf,
  marketName,
  moneyText,
  nameOf,
  percentText,
  priceDecimals,
  pricingText,
  shortDay,
} from './shared'

/** 科技樹每一個節點的鍵：提示裡怎麼讓它亮照它 */
const TECH_KEYS = [
  'entry',
  'expense',
  'income',
  'refund',
  'reimburse',
  'note',
  'future',
  'custom',
  'split',
  'fee',
  'tag',
  'tags',
  'on',
  'transfer',
  'exchange',
  'debt',
  'repay',
  'lend',
  'writeoff',
  'unit',
  'foreign',
  'account',
  'crypto',
  'stock',
  'invest',
  'sell',
  'index',
  'markets',
  'pricing',
  'source',
  'url',
  'tree',
  'badge',
  'archive',
  'worth',
  'nodeNote',
  'rule',
  'template',
  'realize',
  'phases',
  'until',
  'ruleLines',
  'ruleTag',
  'ruleBadge',
  'vars',
  'formula',
  'lineName',
  'pmt',
  'billVars',
  'lens',
  'budget',
  'goal',
  'flag',
  'wonder',
  'checkpoint',
  'signal',
  'group',
  'cut',
  'range',
  'every',
  'test',
  'ownTask',
  'ownCard',
  'tagLens',
  'dues',
  'chain',
  'cost',
  'asif',
  'inUnit',
  'lensBadge',
  'params',
  'board',
  'bars',
  'indicator',
  'barSignal',
  'screen',
  'surface',
  'colors',
  'style',
  'sky',
  'keeper',
  'wear',
  'island',
  'freedom',
  'buffer',
  'fog',
] as const

/** 科技樹每一個節點的圖示 */
const TECH_ICONS: Record<(typeof TECH_KEYS)[number], IconId> = {
  entry: 'ph:pencil-simple-line',
  expense: 'ph:shopping-cart',
  income: 'ph:briefcase',
  refund: 'ph:arrow-u-up-left',
  reimburse: 'ph:receipt-x',
  note: 'ph:note-pencil',
  future: 'ph:calendar-plus',
  custom: 'ph:sliders',
  split: 'ph:arrows-split',
  fee: 'ph:receipt',
  tag: 'ph:tag',
  tags: 'ph:tag-chevron',
  on: 'ph:calendar-check',
  transfer: 'ph:arrows-left-right',
  exchange: 'ph:currency-circle-dollar',
  debt: 'ph:hand-coins',
  repay: 'ph:handshake',
  lend: 'ph:hand-arrow-up',
  writeoff: 'ph:eraser',
  unit: 'ph:coins',
  foreign: 'ph:globe-hemisphere-west',
  account: 'ph:bank',
  crypto: 'ph:currency-btc',
  stock: 'ph:chart-line-up',
  invest: 'ph:trend-up',
  sell: 'ph:trend-down',
  index: 'ph:chart-bar',
  markets: 'ph:globe',
  pricing: 'ph:tag-simple',
  source: 'ph:database',
  url: 'ph:link',
  tree: 'ph:tree-structure',
  badge: 'ph:seal',
  archive: 'ph:archive',
  worth: 'ph:scales',
  nodeNote: 'ph:notepad',
  rule: 'ph:repeat',
  template: 'ph:copy',
  realize: 'ph:check-square',
  phases: 'ph:stairs',
  until: 'ph:calendar-x',
  ruleLines: 'ph:list-bullets',
  ruleTag: 'ph:bookmark-simple',
  ruleBadge: 'ph:seal-check',
  vars: 'ph:hash',
  formula: 'ph:function',
  lineName: 'ph:text-aa',
  pmt: 'ph:percent',
  billVars: 'ph:invoice',
  lens: 'ph:binoculars',
  budget: 'ph:wallet',
  goal: 'ph:flag',
  flag: 'ph:flag-pennant',
  wonder: 'ph:sparkle',
  checkpoint: 'ph:flag-checkered',
  signal: 'ph:traffic-signal',
  group: 'ph:squares-four',
  cut: 'ph:scissors',
  range: 'ph:arrows-out-line-horizontal',
  every: 'ph:arrows-clockwise',
  test: 'ph:check-circle',
  ownTask: 'ph:list-checks',
  ownCard: 'ph:cards',
  tagLens: 'ph:funnel',
  dues: 'ph:calendar-dots',
  chain: 'ph:link-simple',
  cost: 'ph:money',
  asif: 'ph:magic-wand',
  inUnit: 'ph:swap',
  lensBadge: 'ph:sticker',
  params: 'ph:brackets-curly',
  board: 'ph:layout',
  bars: 'ph:chart-line',
  indicator: 'ph:wave-sine',
  barSignal: 'ph:lightning',
  screen: 'ph:monitor',
  surface: 'ph:paint-roller',
  colors: 'ph:palette',
  style: 'ph:buildings',
  sky: 'ph:cloud-sun',
  keeper: 'ph:user-circle',
  wear: 'ph:t-shirt',
  island: 'ph:island',
  freedom: 'ph:bird',
  buffer: 'ph:lifebuoy',
  fog: 'ph:cloud-fog',
}

/** 怎麼算的每一個主題：資源格是頂列的四格，其餘是島上的東西 */
const HOW_TOPICS: HowTopic[] = [
  'resources',
  'land',
  'era',
  'freedom',
  'lighthouse',
  'flags',
  'boats',
]

/** 分段與分組的鍵 */
const BY_KEYS = [
  'day',
  'week',
  'month',
  'year',
  'every',
  'entry',
  'level',
  'node',
  'tag',
  'unit',
  'kind',
] as const

/** 鏡頭的推導圖的來源的圖示：照讀哪一種明細或結果 */
const SOURCE_ICONS: Record<string, IconId> = {
  'src:dues': 'ph:calendar-dots',
  'src:held': 'ph:bank',
  'src:lines': 'ph:list-bullets',
  'src:reason': 'ph:tag',
  'src:results': 'ph:binoculars',
  'src:shows': 'ph:binoculars',
}

/** 換算時查價格的圖示：照市場，定價是標籤 */
const PRICE_ICONS: Record<string, IconId> = {
  crypto: 'ph:currency-btc',
  fiat: 'ph:currency-circle-dollar',
  pricing: 'ph:tag-simple',
  tw: 'ph:chart-line-up',
  us: 'ph:chart-line-up',
}

/** 鏡頭的推導圖的每一步的圖示 */
const STEP_ICONS = {
  by: 'ph:squares-four',
  convert: 'ph:arrows-left-right',
  goal: 'ph:flag',
  lens: 'ph:binoculars',
  level: 'ph:traffic-signal',
  price: 'ph:storefront',
  where: 'ph:funnel',
} satisfies Record<string, IconId>

/**
 * 市場上的東西的鍵讀回市場與代號。
 * @param stop 換算路上的一站：帳本裡的單位是代號，帳本外的是 @ 加上市場與代號
 * @returns 市場與代號，帳本裡的單位是沒有
 */
function thingOf(stop: string): { market: string; symbol: string } | undefined {
  if (!stop.startsWith('@')) return undefined
  const thing: unknown = JSON.parse(stop.slice(1))
  return Array.isArray(thing)
    ? { market: String(thing[0] ?? ''), symbol: String(thing[1] ?? '') }
    : undefined
}

/**
 * 一段價格由哪裡來：問市場的寫市場的名稱與價格的日，定價寫由哪一天起。
 * @param env 環境
 * @param step 換算路上的一站
 * @param market 問哪一個市場
 * @returns 字
 */
function fromText(env: Env, step: PriceStep, market: string | undefined): string {
  if (step.by === 'market')
    return [
      market === undefined ? '' : marketName(env, market),
      step.day ? shortDay(step.day, env.today) : '',
    ]
      .filter(Boolean)
      .join(' ')
  return pricingText(env, step.day)
}

/**
 * 篩選裡寫的那一端：帳戶那一端或收入與支出那一端。
 * @param where 篩選
 * @returns 帳戶那一端是 true，收入與支出那一端是 false，沒有寫時是沒有
 */
function heldOf(where: Where | undefined): boolean | undefined {
  if (!where) return undefined
  if (typeof where.held === 'boolean') return where.held
  for (const w of [...(where.all ?? []), ...(where.any ?? [])]) {
    const held = heldOf(w)
    if (held !== undefined) return held
  }
  return undefined
}

/**
 * 一個鏡頭讀的鏡頭：它讀的鏡頭與讀結果時篩選指到的鏡頭，不重複。
 * @param lens 鏡頭
 * @returns 鏡頭的識別
 */
function inputsOf(lens: Lens): string[] {
  return [
    ...new Set([...readsOf(lens), ...(lens.from === 'results' ? (lens.where?.lenses ?? []) : [])]),
  ]
}

/**
 * 一個鏡頭讀的明細：預計的一端、別的鏡頭的結果，或帳戶、分類那一邊的明細。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 節點的鍵與名稱
 */
function sourceOf(env: Env, lens: Lens): [string, string] {
  const held = heldOf(lens.where)
  if (lens.from === 'dues') return ['src:dues', env.say({ key: 'widgets.how.sources.dues' })]
  if (lens.from === 'results')
    return lens.where?.shows
      ? [
          'src:shows',
          env.say({ key: 'widgets.how.sources.shows', params: { list: lens.where.shows } }),
        ]
      : ['src:results', env.say({ key: 'widgets.how.sources.results' })]
  if (held === true) return ['src:held', env.say({ key: 'widgets.how.sources.held' })]
  if (held === false) return ['src:reason', env.say({ key: 'widgets.how.sources.reason' })]
  return ['src:lines', env.say({ key: 'widgets.how.sources.lines' })]
}

/**
 * 節點的排法：有上游的照最長的那一條上游路排欄，沒有上游的放在它最左的下游前一欄；同一欄照出現的順序由上往下，每一欄對著節點最多的那一欄置中。
 * @param keys 每一個節點的鍵
 * @param links 每一條連線
 * @returns 鍵 → 第幾欄與第幾列
 */
function placeOf(keys: string[], links: FlowLink[]): Map<string, { column: number; row: number }> {
  const ups = (k: string): string[] => links.filter((l) => l.to === k).map((l) => l.from)
  const downs = (k: string): string[] => links.filter((l) => l.from === k).map((l) => l.to)
  const depth = new Map<string, number>()
  const dep = (k: string): number => {
    const known = depth.get(k)
    if (known !== undefined) return known
    depth.set(k, 0)
    const u = ups(k)
    const d = u.length ? 1 + Math.max(...u.map(dep)) : 0
    depth.set(k, d)
    return d
  }
  keys.forEach(dep)
  for (const k of keys)
    if (!ups(k).length && downs(k).length)
      depth.set(k, Math.max(0, Math.min(...downs(k).map((x) => depth.get(x) ?? 0)) - 1))

  // 每一欄照出現的順序，對著最高的那一欄置中
  const columns = new Map<number, string[]>()
  for (const k of keys) {
    const column = depth.get(k) ?? 0
    columns.set(column, [...(columns.get(column) ?? []), k])
  }
  const tallest = Math.max(...[...columns.values()].map((v) => v.length))
  const at = new Map<string, { column: number; row: number }>()
  for (const [column, ks] of columns)
    ks.forEach((k, i) => at.set(k, { column, row: i + (tallest - ks.length) / 2 }))
  return at
}

/**
 * 一個單位換到另一個單位的每一站：走到會合的站，再沿著另一個單位那一條路倒著走回它；除了起點，每一站帶著換到這一站的那一段與問哪一個市場。
 * @param env 環境
 * @param code 起點的單位
 * @param target 換到的單位
 * @param day 哪一天，由 1970-01-01 起第幾天
 * @returns 每一站，換不到時只有起點
 */
function routeOf(env: Env, code: string, target: string, day: number): RouteStop[] {
  const { book, ledger } = env
  const marketOf = (stop: string): string | undefined =>
    thingOf(stop)?.market ?? ledger.units.find((u) => u.code === stop)?.market

  // 一路走下去：除了起點，每一站記下由前一站換過來的那一段
  const walk = (start: string): Array<{ stop: string; from?: string; step?: PriceStep }> => {
    const out: Array<{ stop: string; from?: string; step?: PriceStep }> = [{ stop: start }]
    for (let stop = start; ;) {
      const step = book.stepOf(stop, day)
      if (!step || !(step.value > 0) || out.some((x) => x.stop === step.next)) return out
      out.push({ from: stop, step, stop: step.next })
      stop = step.next
    }
  }

  // 起點走到會合的站，再沿著另一個單位那一條路倒著走回來
  const mine = walk(code)
  const theirs = walk(target)
  const at = book.meetOf(code, target, day)
  const meet = mine.findIndex((x) => x.stop === at)
  const back = theirs.findIndex((y) => y.stop === at)
  if (meet < 0) return [{ stop: code }]
  return [
    ...mine.slice(0, meet + 1).map((x) => ({
      stop: x.stop,
      ...(x.step && x.from !== undefined ? { market: marketOf(x.from), step: x.step } : {}),
    })),
    ...theirs
      .slice(0, Math.max(0, back))
      .map((y, j) => {
        const step = theirs[j + 1]?.step
        return { stop: y.stop, ...(step ? { market: marketOf(y.stop), step } : {}) }
      })
      .reverse(),
  ]
}

/**
 * 科技樹：上層在左、下層在右，一層一欄；每一個節點和它的第一個下層同一列，其餘的下層往下排；亮了的實心，提示寫名稱、怎麼讓它亮、它開啟的內建的任務、亮了沒有。
 * @param env 環境
 * @returns 推導圖的屬性
 */
export function techTree(env: Env): FlowProps {
  const tech = env.world.tech
  const kids = (up: string | null): typeof tech => tech.filter((t) => t.up === up)
  const nodes: FlowNode[] = []
  const links: FlowLink[] = []
  let next = 0

  // 一個節點開啟的每一個內建的任務寫成一句
  const opens = (key: string): string[] =>
    TASKS.filter((task) => task.node === key).flatMap((task) => {
      const lens = env.all.find((l) => l.id === task.id)
      return lens
        ? [env.say({ key: 'widgets.techOpens', params: { name: lensName(env, lens) } })]
        : []
    })

  // 排一層：沒有下層的節點佔下一列，有下層的節點和它的第一個下層同一列
  const place = (up: string | null, column: number): void => {
    for (const t of kids(up)) {
      const row = next
      if (kids(t.key).length) place(t.key, column + 1)
      else next++
      const name = env.say({ key: t.name })
      const hint = TECH_KEYS.find((k) => k === t.key)
      nodes.push({
        column,
        ...(hint ? { icon: TECH_ICONS[hint] } : {}),
        key: t.key,
        name,
        row,
        ...(t.lit ? { lit: true } : {}),
        tip: [
          name,
          hint ? env.say({ key: `widgets.tech.${hint}` }) : '',
          ...opens(t.key),
          env.say({ key: t.lit ? 'widgets.techLit' : 'widgets.techDark' }),
        ],
      })
      if (up !== null) links.push({ from: up, to: t.key })
    }
  }
  place(null, 0)
  const order = new Map(tech.map((t, i) => [t.key, i]))
  return {
    links,
    name: env.say({ key: 'widgets.techName' }),
    nodes: nodes.sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0)),
  }
}

/**
 * 價格怎麼來的：一個單位今天換成歸帳的單位的每一站，一站接一站；每一站的值是一個這個單位等於那一站多少，說明是換到那一站的價格由哪裡來。
 * @param env 環境
 * @param code 單位的代號
 * @returns 一串箭頭的屬性，歸帳的單位與換不到歸帳的單位時是沒有
 */
export function priceRoute(env: Env, code: string): ChainProps | undefined {
  const { book, ledger } = env
  const home = ledger.unit
  const d = dayNumber(env.today)
  if (code === home || !(book.priceOf(code, home, d) > 0)) return undefined

  // 一站的名稱與全名：帳本外的站寫在它的鍵裡
  const stopName = (stop: string): string => thingOf(stop)?.symbol ?? stop
  const fullName = (stop: string): string | undefined =>
    thingOf(stop)?.market ?? ledger.units.find((u) => u.code === stop)?.name

  // 每一站與換到那一站的價格由哪裡來
  const stops = routeOf(env, code, home, d).map((x) => ({
    stop: x.stop,
    ...(x.step ? { note: fromText(env, x.step, x.market) } : {}),
  }))
  const stations: ChainStation[] = stops.map((x, i) => {
    const value = i ? book.priceOf(code, x.stop, d) : 1
    const decimals = priceDecimals(book, x.stop, value)
    const tip = [stopName(x.stop), fullName(x.stop), x.note].filter((t) => t !== undefined)
    return {
      key: x.stop,
      name: stopName(x.stop),
      value: i ? amountText(value, env.locale, decimals) : '1',
      ...(x.note ? { note: x.note } : {}),
      tip,
    }
  })
  return { name: env.say({ key: 'widgets.route', params: { code, home } }), stations }
}

/**
 * 篩選寫成一句話：帳戶那一端、收入與支出那一端、種類、在哪個科目底下、標籤、讀哪幾個鏡頭；都要成立的用且，有一個成立的用或。
 * @param env 環境
 * @param where 篩選
 * @param nodeName 科目的識別 → 名稱
 * @param lensTitle 鏡頭的識別 → 名稱
 * @returns 字
 */
export function whereText(
  env: Env,
  where: Where | undefined,
  nodeName: (id: string) => string,
  lensTitle: (id: string) => string,
): string {
  const all = env.say({ key: 'widgets.where.all' })
  if (!where) return all
  if (where.all)
    return where.all
      .map((w) => whereText(env, w, nodeName, lensTitle))
      .join(env.say({ key: 'widgets.where.and' }))
  if (where.any)
    return where.any
      .map((w) => whereText(env, w, nodeName, lensTitle))
      .join(env.say({ key: 'widgets.where.or' }))
  const out = [
    ...(where.held === true ? [env.say({ key: 'widgets.where.held' })] : []),
    ...(where.held === false ? [env.say({ key: 'widgets.where.reason' })] : []),
    ...(where.kinds
      ? [
          env.say({
            key: 'widgets.where.kinds',
            params: { list: where.kinds.map((k) => kindName(env, k)) },
          }),
        ]
      : []),
    ...(where.under
      ? [env.say({ key: 'widgets.where.under', params: { list: where.under.map(nodeName) } })]
      : []),
    ...(where.tags
      ? [
          env.say({
            key: 'widgets.where.tags',
            params: {
              list: where.tags.map((tag) => env.say({ key: 'widgets.tag', params: { tag } })),
            },
          }),
        ]
      : []),
    ...(where.lenses
      ? [env.say({ key: 'widgets.where.lenses', params: { list: where.lenses.map(lensTitle) } })]
      : []),
    ...(where.shows
      ? [env.say({ key: 'widgets.where.shows', params: { list: where.shows } })]
      : []),
  ]
  return out.join(env.say({ key: 'widgets.comma' })) || all
}

/**
 * 怎麼算：鏡頭的節點照它讀的鏡頭往上游展開到帳本的明細，島嶼的換算是中間的節點，結果在最右邊；明細的第一列是選取的節點，其餘每一列是它的一個輸入；收起的節點上游只屬於它的那一枝不畫。
 * @param env 環境
 * @param topic 主題或鏡頭的識別
 * @param options 選取的節點與檔案裡的狀態
 * @returns 名稱、推導圖、明細與代入數字的算式
 */
export function howOf(env: Env, topic: HowTopic | string, options: HowOptions = {}): HowView {
  const { evaluator, ledger, world } = env
  const { selected, state = {} } = options
  const d = env.book.decimalsOf(ledger.unit) ?? 0
  const config = { ...CONFIG, ...state.config }
  const money = (v: number): string | undefined =>
    Number.isFinite(v) ? moneyText(env, v, d) : undefined
  const lensOf = (id: string): Lens => evaluator.lensById(id)
  const valueOf = (id: string): number => evaluator.resultOf(lensOf(id)).value
  const title = (id: string): string => {
    const known = env.all.find((l) => l.id === id)
    return known ? lensName(env, known) : id
  }
  const say = env.say
  // 鏡頭的推導圖的每一個節點帶圖示，島上那幾樣東西的推導圖是小圓
  const iconic = !HOW_TOPICS.some((t) => t === topic)
  const nodes = new Map<
    string,
    {
      name: string
      value?: string
      formula: string
      source: string
      worked?: string
      icon?: IconId
    }
  >()
  const links: FlowLink[] = []
  const results: string[] = []

  // 加一個節點與一條連線
  const add = (
    key: string,
    node: {
      name: string
      value?: string
      formula: string
      source: string
      worked?: string
      icon?: IconId
    },
  ): string => {
    if (!nodes.has(key)) nodes.set(key, node)
    return key
  }
  const link = (from: string, to: string): void => {
    if (!links.some((l) => l.from === from && l.to === to)) links.push({ from, to })
  }
  const end = (key: string): string => {
    results.push(key)
    return key
  }

  // 一個鏡頭讀的帳本的明細：每一個鏡頭的推導圖的節點帶圖示
  const entries = (l: Lens): string => {
    const [k, name] = sourceOf(env, l)
    return add(k, {
      formula: say({ key: 'widgets.how.entries' }),
      name,
      source: say({ key: 'widgets.how.ledger' }),
      ...(iconic ? { icon: SOURCE_ICONS[k] ?? STEP_ICONS.lens } : {}),
    })
  }

  // 一個鏡頭與它的上游：它讀的鏡頭，或帳本的明細
  const lens = (id: string, value?: string): string => {
    if (nodes.has(id)) return id
    const l = lensOf(id)
    const reads = inputsOf(l)
    const icon = iconic ? ((l.badge && lookOf(l.badge).badge.main) ?? STEP_ICONS.lens) : undefined
    add(id, {
      formula: lensFormula(env, l),
      name: lensName(env, l),
      source: say({ key: isSystemLens(id) ? 'widgets.how.builtin' : 'widgets.how.own' }),
      ...(value !== undefined ? { value } : {}),
      ...(icon ? { icon } : {}),
    })
    if (reads.length) for (const r of reads) link(lens(r), id)
    else link(entries(l), id)
    return id
  }

  // 島嶼的換算、配置與梯子
  const part = (
    key: string,
    name: string,
    value: string,
    formula: string,
    ins: string[] = [],
    worked?: string,
  ): string => {
    add(key, {
      formula,
      name,
      source: say({ key: 'widgets.how.island' }),
      value,
      ...(worked ? { worked } : {}),
    })
    for (const i of ins) link(i, key)
    return key
  }
  const setting = (key: string, name: string, value: string): string =>
    add(key, {
      formula: say({ key: 'widgets.how.config' }),
      name,
      source: say({ key: 'widgets.how.setting' }),
      value,
    })
  const monthsText = (v: number): string =>
    say({ key: 'widgets.how.months', params: { n: amountText(v, env.locale, 1) } })
  const wan = (v: number): string => {
    const known = say({
      key: 'widgets.how.tenThousand',
      params: { k: amountText(v / 1000, env.locale), n: amountText(v / 10000, env.locale) },
    })
    return v % 10000 === 0 ? known : amountText(v, env.locale)
  }
  const ladder = (): string =>
    add('ladder', {
      formula: say({
        key: 'widgets.how.ladderNote',
        params: { base: wan(LADDER.base), per: LADDER.per, steps: LADDER.steps },
      }),
      name: say({ key: 'widgets.how.ladder' }),
      source: say({ key: 'widgets.how.ladderSource' }),
      value: wan(LADDER.base),
    })
  const progressWorked = (): string =>
    `${monthsText(world.freedom.months)} ÷ ${say({ key: 'widgets.how.months', params: { n: config.freedom } })} = ${percentText(env, world.freedom.progress)}`
  const freedomLens = (): string => {
    const k = lens(
      '@freedom',
      say({ key: 'widgets.how.months', params: { n: Math.floor(world.freedom.months) } }),
    )
    const node = nodes.get(k)
    if (node)
      node.worked = `${money(valueOf('@netWorth')) ?? ''} ÷ ${money(valueOf('@outAvg')) ?? ''} = ${monthsText(world.freedom.months)}`
    return k
  }
  const inflow = sumOf(world.boats.filter((b) => b.kind === 'inflow').map((b) => b.amount))
  const outflow = sumOf(world.boats.filter((b) => b.kind === 'outflow').map((b) => b.amount))
  const assets = (lands: string): string =>
    part(
      'assets',
      say({ key: 'widgets.tiles.assets' }),
      money(world.land.assets) ?? '',
      say({ key: 'widgets.how.notes.assets' }),
      [lands],
    )
  const owed = (lands: string): string =>
    part(
      'owed',
      say({ key: 'widgets.tiles.debts' }),
      money(world.land.owed) ?? '',
      say({ key: 'widgets.how.notes.owed' }),
      [lands],
    )

  // 每一個主題
  if (topic === 'resources') {
    const lands = lens('@lands')
    const boats = lens('@boats')
    end(lens('@netWorth', money(valueOf('@netWorth'))))
    end(assets(lands))
    end(owed(lands))
    const i = part(
      'inflow',
      say({ key: 'widgets.how.names.inflow' }),
      money(inflow) ?? '',
      say({ key: 'widgets.how.notes.inflow' }),
      [boats],
    )
    const o = part(
      'outflow',
      say({ key: 'widgets.how.names.outflow' }),
      money(outflow) ?? '',
      say({ key: 'widgets.how.notes.outflow' }),
      [boats],
    )
    end(
      part(
        'balance',
        say({ key: 'widgets.tiles.month' }),
        money(inflow - outflow) ?? '',
        say({ key: 'widgets.how.notes.balance' }),
        [i, o],
        `${money(inflow) ?? ''} - ${money(outflow) ?? ''} = ${money(inflow - outflow) ?? ''}`,
      ),
    )
  } else if (topic === 'land') {
    const lands = lens('@lands')
    const a = assets(lands)
    const o = owed(lands)
    const cells = part(
      'cells',
      say({ key: 'widgets.how.names.cells' }),
      cellsText(env, world.land.cells),
      say({ key: 'widgets.how.notes.cells' }),
      [a, ladder()],
    )
    const ratio = part(
      'ratio',
      say({ key: 'widgets.how.names.ratio' }),
      percentText(env, world.land.ratio),
      say({ key: 'widgets.how.notes.ratio' }),
      [o, a],
      world.land.assets > 0
        ? `${money(world.land.owed) ?? ''} ÷ ${money(world.land.assets) ?? ''} = ${percentText(env, world.land.ratio)}`
        : say({ key: 'widgets.how.notes.noAssets' }),
    )
    end(
      part(
        'sunk',
        say({ key: 'widgets.how.names.sunk' }),
        cellsText(env, world.land.sunk),
        say({ key: 'widgets.how.notes.sunk' }),
        [cells, ratio],
        say({
          key: 'widgets.how.notes.sunkWorked',
          params: {
            cells: cellsText(env, world.land.cells),
            exact: cellsText(env, world.land.cells * world.land.ratio, 1),
            ratio: percentText(env, world.land.ratio),
            sunk: cellsText(env, world.land.sunk),
          },
        }),
      ),
    )
  } else if (topic === 'era') {
    // 來源照每個月底的淨值、梯子、緩衝的順序排
    const monthly = lens('@worthMonthly')
    const steps = ladder()
    const buffer = setting(
      'buffer',
      say({ key: 'widgets.how.names.buffer' }),
      percentText(env, config.buffer),
    )
    end(
      part(
        'era',
        say({ key: 'widgets.era.name' }),
        say({ key: 'widgets.how.eraValue', params: { n: world.era.era } }),
        say({ key: 'widgets.how.notes.era' }),
        [monthly, steps, buffer],
      ),
    )
    end(
      part(
        'reached',
        say({ key: 'widgets.how.names.reached' }),
        say({ key: 'widgets.how.count', params: { n: world.era.reached.length } }),
        say({ key: 'widgets.how.notes.reached' }),
        [monthly, steps],
      ),
    )
  } else if (topic === 'freedom') {
    const months = freedomLens()
    const aim = setting(
      'aim',
      say({ key: 'widgets.how.names.aim' }),
      say({ key: 'widgets.how.months', params: { n: config.freedom } }),
    )
    end(
      part(
        'progress',
        say({ key: 'widgets.how.names.progress' }),
        percentText(env, world.freedom.progress),
        say({ key: 'widgets.how.notes.progress' }),
        [months, aim],
        progressWorked(),
      ),
    )
  } else if (topic === 'lighthouse') {
    const days = lens(
      '@bookDays',
      say({
        key: 'widgets.how.days',
        params: { n: amountText(valueOf('@bookDays') || 0, env.locale) },
      }),
    )
    const monthly = lens('@worthMonthly')
    const months = freedomLens()
    const era = part(
      'era',
      say({ key: 'widgets.era.name' }),
      say({ key: 'widgets.how.eraValue', params: { n: world.era.era } }),
      say({ key: 'widgets.how.notes.eraPlain' }),
      [monthly],
    )
    const progress = part(
      'progress',
      say({ key: 'widgets.how.names.freedomProgress' }),
      percentText(env, world.freedom.progress),
      say({ key: 'widgets.how.notes.progress' }),
      [months],
      progressWorked(),
    )
    end(
      part(
        'floors',
        say({ key: 'widgets.detail.floorsName' }),
        say({ key: 'widgets.detail.floors', params: { n: world.lighthouse.floors } }),
        say({ key: 'widgets.how.notes.floors', params: { list: rungs(20) } }),
        [days],
      ),
    )
    end(
      part(
        'room',
        say({ key: 'widgets.detail.roomName' }),
        say({ key: 'widgets.detail.roomKind', params: { n: world.lighthouse.room } }),
        say({ key: 'widgets.how.notes.room' }),
        [era],
      ),
    )
    end(
      part(
        'light',
        say({ key: 'widgets.detail.light' }),
        percentText(env, world.lighthouse.light),
        say({ key: 'widgets.how.names.freedomProgress' }),
        [progress],
      ),
    )
  } else if (topic === 'flags') {
    const ins = world.goals.filter((g) => g.main).map((g) => lens(g.id, money(g.aim)))
    end(
      part(
        'flags',
        say({ key: 'widgets.how.names.flags' }),
        say({ key: 'widgets.how.flags', params: { n: world.flags.length } }),
        say({ key: 'widgets.how.notes.flags' }),
        ins,
      ),
    )
  } else if (topic === 'boats') {
    const boats = lens('@boats')
    end(
      part(
        'boats',
        say({ key: 'widgets.how.names.boats' }),
        say({ key: 'widgets.how.boats', params: { n: world.boats.length } }),
        say({ key: 'widgets.how.notes.boats' }),
        [boats],
      ),
    )
  } else if (env.all.some((x) => x.id === topic)) {
    // 任何一個鏡頭：來源、篩選、換算、分段與分組、算式、結果，有判定時多一個等級；每一步帶圖示
    const l = lensOf(topic)
    const result = evaluator.resultOf(l)
    const reads = inputsOf(l)
    const step = (
      key: string,
      name: string,
      value: string | undefined,
      formula: string,
      ins: string[],
      icon: IconId,
    ): string => {
      add(key, {
        formula,
        icon,
        name,
        source: say({ key: 'widgets.how.definition' }),
        ...(value !== undefined ? { value } : {}),
      })
      for (const i of ins) link(i, key)
      return key
    }

    // 來源：讀的每一個鏡頭，或帳本的明細
    const src = reads.length ? reads.map((x) => lens(x)) : [entries(l)]
    const where = step(
      'where',
      say({ key: 'widgets.how.names.where' }),
      whereText(env, l.where, (id) => nameOf(env.book, id), title),
      say({ key: 'widgets.how.notes.where' }),
      src,
      STEP_ICONS.where,
    )

    // 換算：讀明細的鏡頭篩到看的單位以外的單位時，每一個市場或定價的價格各是一個來源，匯進換算
    const today = dayNumber(env.today)
    const units =
      reads.length || l.from !== undefined
        ? []
        : [
            ...new Set(
              linesFacts(env.book)
                .filter((fact) => isMatch(env.book, l.where, fact))
                .map((fact) => fact.unit),
            ),
          ].filter((u) => u !== l.in)
    const prices = new Map<string, string[]>()
    for (const u of units)
      for (const stop of routeOf(env, u, l.in, today))
        if (stop.step) {
          const kind = stop.step.by === 'pricing' ? 'pricing' : (stop.market ?? 'pricing')
          prices.set(kind, [...new Set([...(prices.get(kind) ?? []), u])])
        }
    const converted = units.length
      ? step(
          'convert',
          say({ key: 'widgets.how.names.convert', params: { unit: l.in } }),
          units.join(say({ key: 'common.listSeparator' })),
          say({ key: 'widgets.how.notes.convert' }),
          [
            where,
            ...[...prices].map(([kind, codes]) =>
              add(`price:${kind}`, {
                formula: say({ key: 'widgets.how.notes.price' }),
                icon: PRICE_ICONS[kind] ?? STEP_ICONS.price,
                name:
                  kind === 'pricing'
                    ? say({ key: 'widgets.how.names.pricing' })
                    : say({
                        key: 'widgets.how.names.price',
                        params: { name: marketName(env, kind) },
                      }),
                source: say({ key: 'widgets.how.ledger' }),
                value: codes.join(say({ key: 'common.listSeparator' })),
              }),
            ),
          ],
          STEP_ICONS.convert,
        )
      : where

    // 分段與分組
    const by = (l.by ?? []).length
      ? step(
          'by',
          say({ key: 'widgets.how.names.by' }),
          (l.by ?? [])
            .map((k) => {
              const name = BY_KEYS.find((x) => x === keyName(k))
              return name ? say({ key: `widgets.how.by.${name}` }) : keyName(k)
            })
            .join(say({ key: 'common.listSeparator' })),
          say({ key: 'widgets.how.notes.by' }),
          [converted],
          STEP_ICONS.by,
        )
      : converted

    // 結果：鏡頭的徽章，沒有徽章時是望遠鏡
    const rows = result.rows.length
    const cells = result.rows[0]?.cells.length ?? 0
    const value = isFiniteNumber(result.value)
      ? (money(result.value) ?? '')
      : say({ key: 'widgets.how.shape', params: { cells, rows } })
    const done = end(
      step(
        `lens:${topic}`,
        lensName(env, l),
        value,
        lensFormula(env, l),
        [by],
        (l.badge && lookOf(l.badge).badge.main) ?? STEP_ICONS.lens,
      ),
    )

    // 等級：結果與目標一起匯進判定
    if (l.test) {
      const goal =
        l.aim === undefined
          ? []
          : [
              step(
                'goal',
                say({ key: 'widgets.how.names.goal' }),
                typeof l.aim === 'number' ? money(l.aim) : undefined,
                say({ key: 'widgets.how.notes.goal' }),
                [],
                STEP_ICONS.goal,
              ),
            ]
      end(
        step(
          'level',
          say({ key: 'widgets.how.names.level' }),
          (result.level ? levelName(env, result.level) : undefined) ??
            say({ key: 'widgets.signal.none' }),
          l.test
            .map(([cond, level]) =>
              say({
                key: 'widgets.how.test',
                params: { cond: testText(env, cond), level: levelName(env, level) ?? level },
              }),
            )
            .join(say({ key: 'widgets.comma' })),
          [done, ...goal],
          STEP_ICONS.level,
        ),
      )
    }
  }

  // 每一個節點的欄與列
  const keys = [...nodes.keys()]
  const at = placeOf(keys, links)
  const pick =
    selected !== undefined && keys.includes(selected) ? selected : (results[0] ?? keys[0] ?? '')
  const known = HOW_TOPICS.find((t) => t === topic)
  const name = say({
    key: 'widgets.how.title',
    params: { name: known ? say({ key: `widgets.how.topics.${known}` }) : title(topic) },
  })
  const flow: FlowProps = {
    heads: [say({ key: 'widgets.how.heads.from' }), say({ key: 'widgets.how.heads.to' })],
    links,
    name,
    nodes: keys.map((k) => {
      const n = nodes.get(k)
      return {
        key: k,
        ...(at.get(k) ?? { column: 0, row: 0 }),
        name: n?.name ?? k,
        ...(n?.value !== undefined ? { value: n.value } : {}),
        ...(n?.icon ? { icon: n.icon } : {}),
        on: { press: { key: k, type: 'node' } },
      }
    }),
    picked: pick,
  }

  // 明細：選取的節點與它的每一個輸入
  const rowOf = (k: string, first: boolean): ListRowProps => {
    const n = nodes.get(k)
    return {
      key: k,
      name: n?.name ?? k,
      ...(n?.value !== undefined ? { value: n.value } : {}),
      note: first ? (n?.formula ?? '') : dotted(env, [n?.source, n?.formula]),
      ...(first && n ? { minor: n.source } : {}),
      on: { press: { key: k, type: 'node' } },
    }
  }
  const worked = nodes.get(pick)?.worked
  return {
    flow,
    name,
    rows: [
      rowOf(pick, true),
      ...links.filter((l) => l.to === pick).map((l) => rowOf(l.from, false)),
    ],
    ...(worked ? { worked } : {}),
  }
}
