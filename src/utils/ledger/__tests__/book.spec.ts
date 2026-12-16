/** book.ts 的測試：例子的每一個科目與下層、單位與換算，隨機的樹的繼承、類別、下層，隨機的單位的單價與換算，明細的種類 */

import { describe, expect, it } from 'vitest'

import type { Book } from '@/types/book'
import type { Badge, BadgeBase, BadgeTrim, Hue, Ledger, LedgerNode, Line } from '@/types/ledger'
import type { KeptMarket, MarketReader } from '@/types/market'

import examples from '@/__fixtures__/examples.json'
import { intBetween, pick, type Random, randomOf } from '@/__fixtures__/random'
import { randomDay, randomLedger, randomLine } from '@/__fixtures__/randomLedger'
import { emptyLedger, lensLedger, lensMarket, TZ } from '@/__fixtures__/smallLedger'

import { barsBook, bookOf, thingKey } from '../book'
import { dayNumber, dayText } from '../date'
import { spread } from '../line'
import { keptOf } from '../market'
import { linesFacts } from '../posting'

/** 科目的樹的繼承的做法：帳本與科目的識別 → 那一樣 */
interface Inheritance {
  /** 計入比例 */
  ratioOf: (ledger: Ledger, id: string) => number | undefined
  /** 持有 */
  isHeld: (ledger: Ledger, id: string) => boolean
  /** 預設的單位 */
  unitOf: (ledger: Ledger, id: string) => string | undefined
  /** 徽章 */
  badgeOf: (ledger: Ledger, id: string) => unknown
}

/** 一本有單位與記下來的市場的帳 */
interface Priced {
  /** 帳本 */
  ledger: Ledger
  /** 記下來的市場 */
  kept: KeptMarket[]
  /** 讀記下來的市場的帳本的書 */
  book: Book
}

/** 換算的做法：帳、a、c 與第幾天 → 一個 a 值多少 c */
type PriceOf = (priced: Priced, a: string, c: string, day: number) => number

/** 科目與單位的例子 */
const X = examples.examples2

/** 色系的名稱 */
const HUES: Hue[] = [
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'teal',
  'sky',
  'blue',
  'violet',
  'pink',
  'ink',
]

/** 徽章的底形 */
const BASES: BadgeBase[] = [
  'none',
  'circle',
  'square',
  'diamond',
  'pentagon',
  'hex',
  'octagon',
  'shield',
  'scallop',
  'burst',
  'gear',
  'banner',
  'leaf',
]

/** 徽章的裝飾 */
const TRIMS: BadgeTrim[] = [
  'none',
  'ring',
  'double',
  'dashed',
  'pip',
  'star',
  'check',
  'lock',
  'crown',
  'ribbon',
  'laurel',
  'sparkle',
]

/** 例子畫的每一個科目：識別 → 計入比例、持有、類別、預設的單位與徽章 */
const NODE_DRAWN = new Map(Object.entries(X.nodeDrawn))

/** 例子的記下來的市場 */
const KEPT: KeptMarket[] = X.market.map((r) => ({
  ...r,
  values: r.values.map(([day, value]) => [String(day), Number(value)]),
}))

/** 例子的帳本 */
const LEDGER: Ledger = {
  entries: X.worth.entries,
  lenses: [],
  level: 2,
  nodes: X.nodes.map((n) => ({ ...n, badge: badgeOf(n.badge) })),
  rules: [],
  sources: [],
  unit: X.unit,
  units: X.units,
  week: 'MO',
}

/** 例子的帳本的書，讀記下來的市場 */
const BOOK = bookOf(LEDGER, X.tz, keptOf(KEPT))

/** 下層的表：上層、帳本裡的順序、下層 */
const KIDS_TABLE: Array<[string | null, string, string]> = [
  [null, '資產、支出、社團公費 rank 1、期初', '社團公費、資產、支出、期初'],
  ['assets', '銀行、合資的房子 rank 2、往來 rank 1', '往來、合資的房子、銀行'],
  ['expense', '餐飲 rank 3、押金 rank 3', '餐飲、押金'],
  ['bank', '-', '-'],
]

/** 明細的種類：從那一端持有、到那一端持有、單位相同 → 種類 */
const KINDS: Array<[boolean, boolean, boolean, string]> = [
  [true, true, true, 'transfer'],
  [true, true, false, 'exchange'],
  [true, false, true, 'outflow'],
  [true, false, false, 'outflow'],
  [false, true, true, 'inflow'],
  [false, true, false, 'inflow'],
  [false, false, true, 'regroup'],
  [false, false, false, 'regroup'],
]

/**
 * 例子寫的徽章換成徽章：色系、底形與裝飾照名稱找。
 * @param raw 例子寫的徽章
 * @returns 徽章，沒有寫或色系不在清單裡時是沒有
 */
function badgeOf(
  raw: { base?: string; hue: string; main: string; trim?: string } | undefined,
): Badge | undefined {
  const hue = HUES.find((h) => h === raw?.hue)
  const base = BASES.find((b) => b === raw?.base)
  const trim = TRIMS.find((t) => t === raw?.trim)
  return raw && hue && { hue, main: raw.main, ...(base ? { base } : {}), ...(trim ? { trim } : {}) }
}

/**
 * 四捨五入到六位小數。
 * @param x 數字
 * @returns 六位小數的數字
 */
function r6(x: number): number {
  return Math.round(x * 1e6) / 1e6
}

/**
 * 由早到晚、日不重複的幾個日。
 * @param random 亂數的來源
 * @param n 最多幾個
 * @returns 日期
 */
function randomDays(random: Random, n: number): string[] {
  return [...new Set(Array.from({ length: n }, () => randomDay(random)))].sort()
}

/**
 * 0.001 到 1000 之間的值，四位有效數字。
 * @param random 亂數的來源
 * @returns 值
 */
function randomValue(random: Random): number {
  return Number((10 ** (random() * 6 - 3)).toPrecision(4))
}

/**
 * 一棵隨機的樹：每一個科目的上層是前面的某一個或沒有，計入比例、預設的單位、徽章隨機填寫。
 * @param random 亂數的來源
 * @returns 有新台幣與美元的帳本
 */
function randomTree(random: Random): Ledger {
  const ledger = emptyLedger()
  ledger.units.push({ code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' })
  for (let i = 0, n = intBetween(random, 1, 14); i < n; i++)
    ledger.nodes.push({
      id: `n${i}`,
      name: `科目 ${i}`,
      up: i && random() < 0.8 ? `n${intBetween(random, 0, i - 1)}` : null,
      ...(random() < 0.25 ? { worth: pick(random, [0, 0.5, 1]) } : {}),
      ...(random() < 0.25 ? { unit: pick(random, ['TWD', 'USD']) } : {}),
      ...(random() < 0.25 ? { badge: { hue: 'teal', main: `icon${i}` } } : {}),
    })
  return ledger
}

/**
 * 往上的路，和書的 chain 不同的一條路。
 * @param ledger 帳本
 * @param id 科目的識別
 * @returns 由自己到最上層的每一個科目
 */
function ledgerPathOf(ledger: Ledger, id: string): LedgerNode[] {
  const by = new Map(ledger.nodes.map((n) => [n.id, n]))
  const path: LedgerNode[] = []
  for (
    let n = by.get(id);
    n && path.length <= ledger.nodes.length;
    n = n.up ? by.get(n.up) : undefined
  )
    path.push(n)
  return path
}

/**
 * 一本有單位與記下來的市場的帳：指到市場的單位、記下來的價格、以前面的單位計價的自訂單位。
 * @param seed 種子
 * @param loops 記下來的市場的計價可以繞圈
 * @returns 帳與接著用的亂數
 */
function pricedFor(seed: number, loops: boolean): Priced & { random: Random } {
  const random = randomOf(seed)
  const ledger = emptyLedger()
  const kept: KeptMarket[] = []
  const things = ['TWD']

  // 指到市場的單位：代號是大寫的字母
  for (let i = 0, n = intBetween(random, 1, 5); i < n; i++) {
    const symbol = `AA${'BCDEFGH'[i] ?? ''}`
    ledger.units.push({ code: symbol, decimals: 2, market: 'fiat', name: symbol, symbol })
    things.push(symbol)
  }

  // 記下來的市場：每一個東西以另一個東西計價，不能繞圈時指向前面的或帳本裡沒有的
  const outside = ['XXA', 'XXB']
  for (const [i, symbol] of [...things, ...outside].entries()) {
    if (random() < 0.25) continue
    const pool = loops
      ? [...things, ...outside].filter((s) => s !== symbol)
      : [
          ...things.slice(0, Math.min(i, things.length)),
          ...outside.slice(0, Math.max(0, i - things.length)),
        ]
    if (!pool.length) continue
    const values = randomDays(random, intBetween(random, 1, 6)).map((d): [string, number] => [
      d,
      randomValue(random),
    ])
    kept.push({
      market: 'fiat',
      quote: { market: 'fiat', symbol: pick(random, pool) },
      symbol,
      values,
    })
  }

  // 自訂的單位：以前面的任何一個單位計價
  for (let i = 0, n = intBetween(random, 0, 5); i < n; i++) {
    const pricing = randomDays(random, intBetween(random, 1, 4)).map((d, k) => ({
      ...(k || random() < 0.5 ? { since: d } : {}),
      value: randomValue(random),
      quote: pick(
        random,
        ledger.units.map((u) => u.code),
      ),
    }))
    ledger.units.push({ code: `P${i}`, decimals: 0, name: `P${i}`, pricing })
  }
  return { book: bookOf(ledger, 'UTC', keptOf(kept)), kept, ledger, random }
}

/**
 * 一路走下去的每一站要乘多少：故意弄壞的換算用它重寫。
 * @param book 帳本的書
 * @param code 單位的代號
 * @param day 第幾天
 * @returns 站 → 由起點換到這一站要乘多少
 */
function routeFor(book: Book, code: string, day: number): Map<string, number> {
  const route = new Map([[code, 1]])
  let stop = code
  let factor = 1
  for (
    let s = book.stepOf(stop, day);
    s && s.value > 0 && !route.has(s.next);
    s = book.stepOf(stop, day)
  ) {
    factor *= s.value
    stop = s.next
    route.set(stop, factor)
  }
  return route
}

/**
 * 兩邊的數字到九位有效數字都相同。
 * @param a 數字
 * @param b 數字
 * @returns 相同時是 true
 */
function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b))
}

/**
 * 下層的表：每一個上層的下層和表上的相同。
 * @param kidsOf 要檢查的下層
 * @returns 第一個不相同的上層，每一列都相同時是沒有
 */
function kidsTableCounterexample(kidsOf: (up: string | null) => LedgerNode[]): string | undefined {
  const names = (list: LedgerNode[]): string => list.map((n) => n.name).join('、') || '-'
  const row = KIDS_TABLE.find(([up, , drawn]) => names(kidsOf(up)) !== drawn)
  return row && (row[0] ?? '沒有')
}

/**
 * 繼承：計入比例、預設的單位、徽章是自己填寫的，沒有填寫時是上層的，持有的科目是計入比例有值的。
 * @param impl 要檢查的繼承
 * @returns 第一個反例，每一棵樹都成立時是沒有
 */
function inheritCounterexample(impl: Inheritance): string | undefined {
  for (let seed = 1; seed <= 3000; seed++) {
    const ledger = randomTree(randomOf(seed))
    const by = new Map(ledger.nodes.map((n) => [n.id, n]))
    const want = (id: string, key: 'badge' | 'unit' | 'worth'): unknown => {
      const n = by.get(id)
      return n?.[key] !== undefined ? n[key] : n?.up ? want(n.up, key) : undefined
    }
    for (const n of ledger.nodes) {
      const got = [
        impl.ratioOf(ledger, n.id),
        impl.unitOf(ledger, n.id),
        impl.badgeOf(ledger, n.id),
      ]
      const wanted = [want(n.id, 'worth'), want(n.id, 'unit'), want(n.id, 'badge')]
      if (JSON.stringify(got) !== JSON.stringify(wanted))
        return `種子 ${seed} 的 ${n.id}：交出 ${JSON.stringify(got)}`
      if (impl.isHeld(ledger, n.id) !== (want(n.id, 'worth') !== undefined))
        return `種子 ${seed} 的 ${n.id}：持有不對`
    }
  }
  return undefined
}

/**
 * 類別：交出的是自己或自己的上層，深度是層與自己的深度裡小的那一個，再取一次交出同一個，層多一的類別在它底下。
 * @param groupOf 要檢查的類別
 * @returns 第一個反例，每一棵樹都成立時是沒有
 */
function groupNodeCounterexample(
  groupOf: (ledger: Ledger, id: string, level: number) => LedgerNode | undefined,
): string | undefined {
  for (let seed = 1; seed <= 3000; seed++) {
    const ledger = randomTree(randomOf(seed))
    const depth = (id: string): number => ledgerPathOf(ledger, id).length
    for (const n of ledger.nodes)
      for (let level = 1; level <= 6; level++) {
        const path = ledgerPathOf(ledger, n.id)
        const g = groupOf(ledger, n.id, level)
        const where = `種子 ${seed} 的類別 ${n.id}、${level}`
        if (!g || !path.some((x) => x.id === g.id)) return `${where}：交出 ${g?.id ?? '沒有'}`
        if (depth(g.id) !== Math.min(level, depth(n.id))) return `${where}：深度 ${depth(g.id)}`
        if (groupOf(ledger, g.id, level)?.id !== g.id) return `${where}：再取一次變了`
        const deeper = groupOf(ledger, n.id, level + 1)
        if (!deeper || !ledgerPathOf(ledger, deeper.id).some((x) => x.id === g.id))
          return `${where}：層多一的類別不在它底下`
      }
  }
  return undefined
}

/**
 * 下層：上層是它的科目每一個列出一次，照 rank 由小到大，rank 相同時照帳本裡的順序，沒有填寫 rank 的排在後面。
 * @param kidsOf 要檢查的下層
 * @returns 第一個反例，每一棵樹都成立時是沒有
 */
function kidsCounterexample(
  kidsOf: (ledger: Ledger, up: string | null) => LedgerNode[],
): string | undefined {
  for (let seed = 1; seed <= 3000; seed++) {
    const random = randomOf(seed)
    const tree = randomTree(random).nodes

    // 帳本裡的順序打亂，一半的科目填寫 rank，值有重複、負的與小數
    const nodes = tree
      .map((n): [number, LedgerNode] => [
        random(),
        random() < 0.5 ? { ...n, rank: pick(random, [-1, 0, 0, 1, 1, 2, 2.5, 10]) } : n,
      ])
      .sort((a, b) => a[0] - b[0])
      .map((x) => x[1])
    const ledger = { ...emptyLedger(), nodes }
    for (const up of [null, ...nodes.map((n) => n.id)]) {
      // 手寫的定義：一個一個插進去，填寫了 rank 的插在第一個 rank 比它大或沒有填寫的前面
      const want: LedgerNode[] = []
      for (const n of nodes.filter((x) => x.up === up)) {
        const at =
          n.rank === undefined
            ? -1
            : want.findIndex(
                (x) => x.rank === undefined || (n.rank !== undefined && x.rank > n.rank),
              )
        want.splice(at < 0 ? want.length : at, 0, n)
      }
      const got = kidsOf(ledger, up).map((n) => n.id)
      if (JSON.stringify(got) !== JSON.stringify(want.map((n) => n.id)))
        return `種子 ${seed} 的下層 ${up ?? '沒有'}：交出 ${JSON.stringify(got)}`
    }
  }
  return undefined
}

/**
 * 單價是那一天以前最近的一筆：指到市場的單位讀記下來的市場，自訂的單位讀定價，那一天以前都沒有時是沒有。
 * @param stepValue 要檢查的單價：帳、單位的代號與日期 → 值
 * @returns 第一個反例，每一本帳都成立時是沒有
 */
function stepCounterexample(
  stepValue: (priced: Priced, code: string, day: string) => number | undefined,
): string | undefined {
  for (let seed = 1; seed <= 3000; seed++) {
    const priced = pricedFor(seed, true)
    for (const u of priced.ledger.units)
      for (let k = 0; k < 4; k++) {
        const record = priced.kept.find((r) => r.symbol === u.symbol)
        const day = k
          ? randomDay(priced.random)
          : (u.pricing?.find((p) => p.since)?.since ??
            record?.values[0]?.[0] ??
            randomDay(priced.random))

        // 手寫的定義：全部看過一遍，留下日不晚於那一天的最後一筆
        const rows = u.market
          ? (record?.values ?? [])
          : (u.pricing ?? []).map((p): [string, number] => [p.since ?? '0000-00-00', p.value])
        const want = rows
          .filter(([d]) => d <= day)
          .sort((a, b) => (a[0] < b[0] ? -1 : 1))
          .at(-1)?.[1]
        const got = stepValue(priced, u.code, day)
        if (got !== want) return `種子 ${seed} 的 ${u.code} 在 ${day}：應該是 ${want}，交出 ${got}`
      }
  }
  return undefined
}

/**
 * 換算：自己換自己是 1，換算是 0 以上的有限的數，正反方向走得到走不到相同，走得到時換過去再換回來是 1、正反方向走的段數相同。
 * @param priceOf 要檢查的換算
 * @returns 第一個反例，每一本帳都成立時是沒有
 */
function priceCounterexample(priceOf: PriceOf): string | undefined {
  for (let seed = 1; seed <= 4000; seed++) {
    const priced = pricedFor(seed, true)
    const codes = priced.ledger.units.map((u) => u.code)
    const day = dayNumber(randomDay(priced.random))
    for (const a of codes)
      for (const c of codes) {
        const p = priceOf(priced, a, c, day)
        const q = priceOf(priced, c, a, day)
        const where = `種子 ${seed}、${dayText(day)}：換算 ${a} 到 ${c} 是 ${p}，反過來是 ${q}`
        if (a === c) {
          if (p !== 1) return where
          continue
        }
        if (!(p >= 0) || !Number.isFinite(p) || (p === 0) !== (q === 0)) return where
        if (p && !close(p * q, 1)) return where
        if (priced.book.hopsOf(a, c, day) !== priced.book.hopsOf(c, a, day))
          return `${where}，段數不同`
      }
  }
  return undefined
}

/**
 * 計價沒有繞圈時，經過第三個單位和直接換相同，一個單位的單價等於它換成計價的單位的值。
 * @param priceOf 要檢查的換算
 * @returns 第一個反例，每一本帳都成立時是沒有
 */
function chainCounterexample(priceOf: PriceOf): string | undefined {
  for (let seed = 1; seed <= 3000; seed++) {
    const priced = pricedFor(seed, false)
    const codes = priced.ledger.units.map((u) => u.code)
    const day = dayNumber(randomDay(priced.random))
    const p = (a: string, c: string): number => priceOf(priced, a, c, day)
    for (const a of codes)
      for (const b of codes) {
        const ab = p(a, b)
        if (!ab) continue
        for (const c of codes) {
          const bc = p(b, c)
          const ac = p(a, c)
          if (bc && (!ac || !close(ab * bc, ac)))
            return `種子 ${seed}：${a} 到 ${b} 到 ${c} 是 ${ab * bc}，直接是 ${ac}`
        }
      }

    // 單價和換算相同
    for (const u of priced.ledger.units) {
      const s = priced.book.stepOf(u.code, day)
      if (s && !s.next.startsWith('@') && !close(p(u.code, s.next), s.value))
        return `種子 ${seed}：${u.code} 的單價是 ${s.value} 個 ${s.next}`
    }
  }
  return undefined
}

/**
 * 種類只由兩端持有不持有、單位相不相同決定：每一種組合換科目與其他欄位。
 * @param kindOf 要檢查的種類：帳本與明細 → 種類
 * @returns 第一個反例，每一種組合都成立時是沒有
 */
function kindCounterexample(kindOf: (ledger: Ledger, line: Line) => string): string | undefined {
  for (let seed = 1; seed <= 300; seed++) {
    const random = randomOf(seed)
    const ledger = randomLedger(random)
    const held = bookOf(ledger, 'UTC').isHeld
    const of = (h: boolean): string =>
      pick(
        random,
        ledger.nodes.filter((n) => held(n.id) === h),
      ).id

    // 同一種組合裡，科目、數字、歸帳的日期、標籤任意
    for (const [hf, ht, same, want] of KINDS) {
      const base = randomLine(random, ledger)
      const other = ledger.units.find((u) => u.code !== base.unit)?.code ?? base.unit
      const line: Line = {
        ...base,
        from: of(hf),
        to: of(ht),
        toAmount: same ? undefined : 1,
        toUnit: same ? undefined : other,
      }
      if (same && line.from === line.to) continue
      const got = kindOf(ledger, line)
      if (got !== want)
        return `從${hf ? '持有' : '來去的理由'}到${ht ? '持有' : '來去的理由'}、單位${same ? '相同' : '不同'}：交出 ${got}`
    }
  }
  return undefined
}

describe('book.ts', () => {
  describe('thingKey', () => {
    it('指到市場 → 市場與代號寫成的字', () => {
      expect(thingKey({ market: 'fiat', symbol: 'USD' })).toBe('["fiat","USD"]')
    })

    it('沒有指到市場 → 沒有', () => {
      expect(thingKey({})).toBeUndefined()
    })
  })

  describe('bookOf', () => {
    for (const n of X.nodes)
      it(`${n.name} → 計入比例、持有、每一層的類別、預設的單位與徽章和例子畫的相同`, () => {
        expect({
          badge: BOOK.badgeOf(n.id) ?? null,
          groups: [1, 2, 3].map((level) => BOOK.groupOf(n.id, level)?.id),
          held: BOOK.isHeld(n.id),
          ratio: BOOK.ratioOf(n.id) ?? null,
          unit: BOOK.unitOf(n.id) ?? null,
        }).toEqual(NODE_DRAWN.get(n.id))
      })

    // 下層的表的每一列
    for (const [up, have, drawn] of KIDS_TABLE)
      it(`下層 ${up ?? '沒有'} → 帳本裡的順序與照 rank 排的下層和表上的相同`, () => {
        const mine = LEDGER.nodes.filter((n) => n.up === up)
        expect(
          mine.map((n) => n.name + (n.rank === undefined ? '' : ` rank ${n.rank}`)).join('、') ||
            '-',
        ).toBe(have)
        expect(
          BOOK.kidsOf(up)
            .map((n) => n.name)
            .join('、') || '-',
        ).toBe(drawn)
      })

    it('下層不看 rank → 下層的表測得出來', () => {
      expect(kidsTableCounterexample((up) => LEDGER.nodes.filter((n) => n.up === up))).toBeDefined()
    })

    it('下層 rank 一樣時照識別 → 下層的表測得出來', () => {
      const byId = (up: string | null): LedgerNode[] => {
        const mine = LEDGER.nodes.filter((n) => n.up === up)
        const ranked = mine
          .filter((n) => n.rank !== undefined)
          .sort((a, c) => (a.rank ?? 0) - (c.rank ?? 0) || (a.id < c.id ? -1 : 1))
        return [...ranked, ...mine.filter((n) => n.rank === undefined)]
      }
      expect(kidsTableCounterexample(byId)).toBeDefined()
    })

    it('下層沒有填寫 rank 的排在前面 → 下層的表測得出來', () => {
      const unrankedFirst = (up: string | null): LedgerNode[] => {
        const mine = LEDGER.nodes.filter((n) => n.up === up)
        return [
          ...mine.filter((n) => n.rank === undefined),
          ...mine.filter((n) => n.rank !== undefined).sort((a, c) => (a.rank ?? 0) - (c.rank ?? 0)),
        ]
      }
      expect(kidsTableCounterexample(unrankedFirst)).toBeDefined()
    })

    it('照 rank 排的下層 → 下層的表每一列都相同', () => {
      expect(kidsTableCounterexample(BOOK.kidsOf)).toBeUndefined()
    })

    it('底下每一層 → 每一個科目接著它底下的每一個，先後照下層的順序；整棵樹是帳本的每一個科目各一次', () => {
      const all = BOOK.below(null)
      const top = BOOK.kidsOf(null)[0]
      const first = top ? BOOK.kidsOf(top.id)[0] : undefined
      expect([
        [...all].sort(),
        all[0],
        all[1],
        top ? BOOK.below(top.id).every((id) => BOOK.chain(id).some((n) => n.id === top.id)) : false,
      ]).toEqual([
        BOOK.ledger.nodes.map((n) => n.id).sort(),
        top?.id,
        first?.id ?? BOOK.kidsOf(null)[1]?.id,
        true,
      ])
    })

    it('種類照持有變 → 例子的明細的種類和畫的相同', () => {
      expect(X.worth.entries.flatMap((e) => e.lines).map((l) => BOOK.kindOf(l))).toEqual(
        X.worth.drawn.kinds,
      )
    })

    it('例子的帳本過帳 → 一筆明細恰好兩端', () => {
      expect(linesFacts(BOOK).length).toBe(X.worth.entries.flatMap((e) => e.lines).length * 2)
    })

    it('例子的單位 → 只用單位的欄位，指到市場的沒有定價，市場與代號一起填寫', () => {
      expect([...new Set(X.units.flatMap((u) => Object.keys(u)))].sort()).toEqual([
        'code',
        'decimals',
        'market',
        'name',
        'pricing',
        'symbol',
      ])
      expect(
        LEDGER.units.filter(
          (u) =>
            (u.market === undefined) !== (u.symbol === undefined) ||
            (u.market !== undefined && u.pricing !== undefined),
        ),
      ).toEqual([])
    })

    it('例子的定價 → 計價的單位都在帳本裡', () => {
      const quotes = LEDGER.units.flatMap((u) => (u.pricing ?? []).map((p) => p.quote))
      expect(quotes.filter((q) => !BOOK.units.has(q))).toEqual([])
    })

    it('小數位數 → 和單位寫的相同，帳本裡沒有的單位是沒有', () => {
      for (const u of LEDGER.units) expect(BOOK.decimalsOf(u.code)).toBe(u.decimals)
      expect(BOOK.decimalsOf('NOPE')).toBeUndefined()
    })

    it('100 美元分攤三期 → 用單位的小數位數', () => {
      const lines = spread(
        { amount: 100, from: 'bank', to: 'food', unit: 'USD' },
        '2026-12',
        3,
        BOOK.decimalsOf,
      )
      expect(lines?.map((l) => l.amount)).toEqual([33.33, 33.33, 33.34])
    })

    // 換算的每一個例子
    for (const r of X.rates)
      it(`換算 ${r.a} 到 ${r.c} 在 ${r.day}，${r.say} → 和例子畫的相同`, () => {
        expect(r6(BOOK.priceOf(r.a, r.c, dayNumber(r.day)))).toBe(r.drawn)
      })

    it('單價讀哪裡 → 指到市場的讀記下來的市場，自訂的讀定價，沒有填寫日期的定價由一開始適用', () => {
      const asked: Array<[string, string]> = [
        ['0050', '2026-11-29'],
        ['USD', '2026-12-07'],
        ['POINT', '2026-11-15'],
        ['POINT', '2026-12-07'],
        ['GIFT', '2026-01-01'],
      ]
      expect(
        asked.map(([c, d]) => {
          const s = BOOK.stepOf(c, dayNumber(d))
          return [s?.by, s?.day, s?.value]
        }),
      ).toEqual([
        ['market', '2026-11-28', 148],
        ['market', '2026-12-05', 31],
        ['pricing', '2026-10-01', 0.5],
        ['pricing', '2026-12-01', 0.4],
        ['pricing', null, 2],
      ])
    })

    it('第一筆定價以前 → 沒有單價', () => {
      expect(BOOK.stepOf('POINT', dayNumber('2026-09-30'))).toBeUndefined()
    })

    it('沒有接市場 → 有定價的單位換得動，指到市場的走不到', () => {
      const alone = bookOf(LEDGER, X.tz)
      expect(
        ['USD', 'POINT', '0050'].map((c) => r6(alone.priceOf(c, 'TWD', dayNumber(X.today)))),
      ).toEqual([0, 0.4, 0])
    })

    it('市場有 K 棒 → 指到市場的單位的每一根照日期排好，帶著那一根算哪一天', () => {
      const market: MarketReader = {
        bars: (m, s) =>
          m === 'us' && s === 'ACME'
            ? [
                { close: 2, high: 2, low: 1, open: 1, t: '2026-12-02' },
                { close: 1, high: 1, low: 1, open: 1, t: '2026-12-01' },
              ]
            : [],
        price: () => undefined,
      }
      const bars = bookOf(LEDGER, X.tz, market).bars
      expect([...bars.keys()]).toEqual(['ACME'])
      expect(bars.get('ACME')?.map((b) => [b.day, b.dayNumber, b.src, b.unit])).toEqual([
        ['2026-12-01', dayNumber('2026-12-01'), 'bars', 'ACME'],
        ['2026-12-02', dayNumber('2026-12-02'), 'bars', 'ACME'],
      ])
    })

    it('隨機的樹 → 計入比例、預設的單位、徽章都是自己的或上層的，持有是計入比例有值', () => {
      const real: Inheritance = {
        badgeOf: (l, id) => bookOf(l, 'UTC').badgeOf(id),
        isHeld: (l, id) => bookOf(l, 'UTC').isHeld(id),
        ratioOf: (l, id) => bookOf(l, 'UTC').ratioOf(id),
        unitOf: (l, id) => bookOf(l, 'UTC').unitOf(id),
      }
      expect(inheritCounterexample(real)).toBeUndefined()
    })

    it('計入比例取最上層填寫的 → 找得到反例', () => {
      expect(
        inheritCounterexample({
          badgeOf: (l, id) => bookOf(l, 'UTC').badgeOf(id),
          isHeld: (l, id) => bookOf(l, 'UTC').isHeld(id),
          ratioOf: (l, id) =>
            ledgerPathOf(l, id)
              .map((n) => n.worth)
              .filter((w) => w !== undefined)
              .at(-1),
          unitOf: (l, id) => bookOf(l, 'UTC').unitOf(id),
        }),
      ).toBeDefined()
    })

    it('持有只看自己有沒有填寫 → 找得到反例', () => {
      expect(
        inheritCounterexample({
          badgeOf: (l, id) => bookOf(l, 'UTC').badgeOf(id),
          isHeld: (l, id) => l.nodes.find((n) => n.id === id)?.worth !== undefined,
          ratioOf: (l, id) => bookOf(l, 'UTC').ratioOf(id),
          unitOf: (l, id) => bookOf(l, 'UTC').unitOf(id),
        }),
      ).toBeDefined()
    })

    it('隨機的樹與層 → 類別在往上的路上，深度是層與自己的深度裡小的', () => {
      expect(
        groupNodeCounterexample((l, id, level) => bookOf(l, 'UTC').groupOf(id, level)),
      ).toBeUndefined()
    })

    it('類別由自己往上數 → 找得到反例', () => {
      expect(
        groupNodeCounterexample((l, id, level) => {
          const p = ledgerPathOf(l, id)
          return p[Math.min(level, p.length) - 1]
        }),
      ).toBeDefined()
    })

    it('隨機的樹與 rank → 下層照 rank 由小到大，一樣時照帳本裡的順序，沒有填寫的在後面', () => {
      expect(kidsCounterexample((l, up) => bookOf(l, 'UTC').kidsOf(up))).toBeUndefined()
    })

    it('下層不看 rank → 找得到反例', () => {
      expect(kidsCounterexample((l, up) => l.nodes.filter((n) => n.up === up))).toBeDefined()
    })

    it('下層沒有填寫 rank 的排在前面 → 找得到反例', () => {
      expect(
        kidsCounterexample((l, up) => {
          const kids = bookOf(l, 'UTC').kidsOf(up)
          return [
            ...kids.filter((n) => n.rank === undefined),
            ...kids.filter((n) => n.rank !== undefined),
          ]
        }),
      ).toBeDefined()
    })

    it('下層 rank 一樣時照識別 → 找得到反例', () => {
      expect(
        kidsCounterexample((l, up) => {
          const mine = l.nodes.filter((n) => n.up === up)
          return [
            ...mine
              .filter((n) => n.rank !== undefined)
              .sort((a, c) => (a.rank ?? 0) - (c.rank ?? 0) || (a.id < c.id ? -1 : 1)),
            ...mine.filter((n) => n.rank === undefined),
          ]
        }),
      ).toBeDefined()
    })

    it('下層沒有填寫 rank 的當成 0 → 找得到反例', () => {
      expect(
        kidsCounterexample((l, up) =>
          l.nodes.filter((n) => n.up === up).sort((a, c) => (a.rank ?? 0) - (c.rank ?? 0)),
        ),
      ).toBeDefined()
    })

    it('隨機的單位與記下來的市場 → 單價是那一天以前最近的一筆', () => {
      expect(
        stepCounterexample((p, code, day) => p.book.stepOf(code, dayNumber(day))?.value),
      ).toBeUndefined()
    })

    it('單價取那一天以後最早的一筆 → 找得到反例', () => {
      expect(
        stepCounterexample((p, code, day) => {
          const u = p.ledger.units.find((x) => x.code === code)
          const rows = u?.market
            ? (p.kept.find((r) => r.symbol === u.symbol)?.values ?? [])
            : (u?.pricing ?? []).map((x): [string, number] => [x.since ?? '0000-00-00', x.value])
          return rows.filter(([d]) => d >= day).sort((a, b) => (a[0] < b[0] ? -1 : 1))[0]?.[1]
        }),
      ).toBeDefined()
    })

    it('沒有填寫日期的定價不算 → 找得到反例', () => {
      expect(
        stepCounterexample((p, code, day) => {
          const units = p.ledger.units.map((x) =>
            x.code === code && x.pricing ? { ...x, pricing: x.pricing.filter((s) => s.since) } : x,
          )
          return bookOf({ ...p.ledger, units }, 'UTC', keptOf(p.kept)).stepOf(code, dayNumber(day))
            ?.value
        }),
      ).toBeDefined()
    })

    it('隨機的單位與繞圈的市場 → 換算是 1、0 以上、正反方向走得到走不到相同，換過去再換回來是 1', () => {
      expect(priceCounterexample((p, a, c, day) => p.book.priceOf(a, c, day))).toBeUndefined()
    })

    it('換算取 a 那一邊先到的站 → 找得到反例', () => {
      expect(
        priceCounterexample((p, a, c, day) => {
          if (a === c) return 1
          const ra = routeFor(p.book, a, day)
          const rc = routeFor(p.book, c, day)
          for (const [stop, fa] of ra) if (rc.has(stop)) return fa / (rc.get(stop) ?? NaN)
          return 0
        }),
      ).toBeDefined()
    })

    it('換算走最少段，一樣少時取 a 那一邊先到的站 → 找得到反例', () => {
      expect(
        priceCounterexample((p, a, c, day) => {
          if (a === c) return 1
          const ra = routeFor(p.book, a, day)
          const rc = routeFor(p.book, c, day)
          const kc = [...rc.keys()]
          let best: [number, number] | undefined
          let i = 0
          for (const [stop, fa] of ra) {
            const j = kc.indexOf(stop)
            if (j >= 0 && (!best || i + j < best[0])) best = [i + j, fa / (rc.get(stop) ?? NaN)]
            i++
          }
          return best ? best[1] : 0
        }),
      ).toBeDefined()
    })

    it('隨機的單位與沒有繞圈的市場 → 經過第三個單位和直接換相同，單價和換算相同', () => {
      expect(chainCounterexample((p, a, c, day) => p.book.priceOf(a, c, day))).toBeUndefined()
    })

    it('換算只走一段 → 找得到反例', () => {
      expect(
        chainCounterexample((p, a, c, day) => {
          if (a === c) return 1
          const s = p.book.stepOf(a, day)
          const t = p.book.stepOf(c, day)
          return s?.next === c ? s.value : t?.next === a ? 1 / t.value : 0
        }),
      ).toBeDefined()
    })

    it('換算逆著走的時候不取倒數 → 找得到反例', () => {
      expect(
        chainCounterexample((p, a, c, day) => {
          const t = p.book.stepOf(c, day)
          return t?.next === a ? t.value : p.book.priceOf(a, c, day)
        }),
      ).toBeDefined()
    })

    it('兩端持有不持有與單位相不相同的每一種組合 → 種類和表上的相同', () => {
      expect(kindCounterexample((l, line) => bookOf(l, 'UTC').kindOf(line))).toBeUndefined()
    })

    it('流入與流出對調 → 找得到反例', () => {
      const swap: Record<string, string> = { inflow: 'outflow', outflow: 'inflow' }
      expect(
        kindCounterexample((l, line) => {
          const kind = bookOf(l, 'UTC').kindOf(line)
          return swap[kind] ?? kind
        }),
      ).toBeDefined()
    })

    it('種類不分單位 → 找得到反例', () => {
      expect(
        kindCounterexample((l, line) => {
          const kind = bookOf(l, 'UTC').kindOf(line)
          return kind === 'exchange' ? 'transfer' : kind
        }),
      ).toBeDefined()
    })
  })

  describe('barsBook', () => {
    // ACME 每一天的 K 棒由 10/20 的星期二到 11/28 的星期六
    const daily = bookOf(lensLedger(), TZ, lensMarket())

    it('週 → 一週一根，開是第一根的開、高低是最高最低、收是最後一根的收、成交量相加，算那一週的星期一', () => {
      const weekly = barsBook(daily, 'week').bars.get('ACME') ?? []
      expect(
        weekly.map((b) => [b.day, b.t, b.dayNumber, b.open, b.high, b.low, b.close, b.volume]),
      ).toEqual(
        [
          ['2026-10-19', 99, 107, 98, 105, 6150],
          ['2026-10-26', 105, 113, 102, 112, 7630],
          ['2026-11-02', 112, 116, 107, 114, 8120],
          ['2026-11-09', 114, 119, 112, 116, 8610],
          ['2026-11-16', 116, 123, 115, 122, 9100],
          ['2026-11-23', 122, 129, 121, 128, 8190],
        ].map(([day, ...rest]) => [day, day, dayNumber(String(day)), ...rest]),
      )
    })

    it('月 → 一個月一根，算那個月的 1 號；沒有成交量的單位合成之後也沒有', () => {
      const monthly = barsBook(daily, 'month')
      expect([
        (monthly.bars.get('ACME') ?? []).map((b) => [b.day, b.open, b.close]),
        (monthly.bars.get('USD') ?? []).map((b) => [b.day, b.close, b.volume]),
      ]).toEqual([
        [
          ['2026-10-01', 99, 110],
          ['2026-11-01', 110, 128],
        ],
        [
          ['2026-09-01', 32, undefined],
          ['2026-10-01', 32.4, undefined],
          ['2026-11-01', 31.5, undefined],
          ['2026-12-01', 31, undefined],
        ],
      ])
    })

    it('日 → 每一根和原來的相同；K 棒以外的和原來的書相同', () => {
      const same = barsBook(daily, 'day')
      expect([
        same.bars.get('ACME'),
        same.ledger === daily.ledger,
        same.priceOf('ACME', 'TWD', dayNumber('2026-11-28')),
      ]).toEqual([
        daily.bars.get('ACME'),
        true,
        daily.priceOf('ACME', 'TWD', dayNumber('2026-11-28')),
      ])
    })
  })
})
