/** 帳本的書：一本帳本加上索引、科目的樹、單價與換算、明細的種類，一本帳本建一次，與 K 棒照日曆的粒度合成的書 */

import type { Book, PriceStep } from '@/types/book'
import type { BarFact } from '@/types/fact'
import type { Ledger, LedgerNode, PricingStep } from '@/types/ledger'
import type { Grain } from '@/types/lens'
import type { MarketReader, Quote } from '@/types/market'

import { bucketStart, dayNumber, dayOf, dayText, isDayText } from './date'
import { over, plus, times } from './decimal'
import { partitionPoint } from './sorted'

/** 沒有接市場：市場上的每一樣東西都沒有價格、沒有 K 棒 */
const NO_MARKET: MarketReader = { price: () => undefined }

/**
 * 同一段的兩根 K 棒接成一根：開與那一根算哪一天照前一根，高取較高的、低取較低的，收照後一根，成交量有記的相加。
 * @param before 前一根
 * @param after 後一根
 * @returns 接成的一根
 */
function joined(before: BarFact, after: BarFact): BarFact {
  return {
    ...before,
    close: after.close,
    high: Math.max(before.high, after.high),
    low: Math.min(before.low, after.low),
    ...(after.volume === undefined ? {} : { volume: plus(before.volume ?? 0, after.volume) }),
  }
}

/**
 * 市場上的東西當成表的鍵。
 * @param thing 指到市場的單位，或以什麼計價
 * @returns 市場與代號寫成的字，沒有指到市場時是沒有
 */
export function thingKey(thing: Partial<Quote>): string | undefined {
  return thing.market !== undefined ? JSON.stringify([thing.market, thing.symbol]) : undefined
}

/**
 * 建一本帳本的書。
 * @param ledger 帳本
 * @param tz 時區
 * @param market 讀價格與 K 棒的市場
 * @returns 帳本的書
 */
export function bookOf(ledger: Ledger, tz: string, market: MarketReader = NO_MARKET): Book {
  const nodes = new Map(ledger.nodes.map((n) => [n.id, n]))
  const units = new Map(ledger.units.map((u) => [u.code, u]))

  // 由自己往上到最上層
  const chain = (id: string): LedgerNode[] => {
    const out: LedgerNode[] = []
    for (let n = nodes.get(id); n; n = n.up === null ? undefined : nodes.get(n.up)) out.push(n)
    return out
  }
  const ratioOf = (id: string): number | undefined =>
    chain(id).find((n) => n.worth !== undefined)?.worth
  const isHeld = (id: string): boolean => ratioOf(id) !== undefined

  // K 棒：指到市場的單位向市場詢問，市場沒有 K 棒時是空的，照日期排序
  const bars = new Map<string, BarFact[]>()
  for (const u of ledger.units) {
    if (u.market === undefined || u.symbol === undefined) continue
    const list = (market.bars?.(u.market, u.symbol) ?? []).map((bar): BarFact => {
      const day = isDayText(bar.t) ? bar.t : dayOf(bar.t, tz)
      return { ...bar, day, dayNumber: dayNumber(day), src: 'bars', unit: u.code }
    })
    if (list.length)
      bars.set(
        u.code,
        list.sort((a, c) => a.dayNumber - c.dayNumber),
      )
  }

  // 下層：第一次詢問時排一次，照 rank 由小到大，沒有填寫的排在填寫了的後面，其餘照帳本裡的順序
  let kids: Map<string | null, LedgerNode[]> | undefined
  const kidsOf = (up: string | null): LedgerNode[] => {
    if (!kids) {
      kids = new Map()
      for (const n of ledger.nodes) {
        const list = kids.get(n.up)
        if (list) list.push(n)
        else kids.set(n.up, [n])
      }
      for (const list of kids.values())
        list.sort(
          (a, c) =>
            Number(a.rank === undefined) - Number(c.rank === undefined) ||
            (a.rank ?? 0) - (c.rank ?? 0),
        )
    }
    return [...(kids.get(up) ?? [])]
  }

  // 底下每一層：一個科目接著它底下的每一個，再接下一個
  const below = (up: string | null): string[] => kidsOf(up).flatMap((n) => [n.id, ...below(n.id)])

  // 換算路上的一站：帳本裡的單位是代號，帳本外的是 @ 加上市場上的東西的鍵
  const byThing = new Map<string, string>()
  for (const u of ledger.units) {
    const key = thingKey(u)
    if (key !== undefined) byThing.set(key, u.code)
  }
  const stopOf = (quote: Quote): string => {
    const key = thingKey(quote) ?? ''
    return byThing.get(key) ?? `@${key}`
  }
  const thingOf = (stop: string): Quote | undefined => {
    const unit = units.get(stop)
    if (unit)
      return unit.market !== undefined && unit.symbol !== undefined
        ? { market: unit.market, symbol: unit.symbol }
        : undefined
    const thing: unknown = stop.startsWith('@') ? JSON.parse(stop.slice(1)) : undefined
    return Array.isArray(thing) && typeof thing[0] === 'string' && typeof thing[1] === 'string'
      ? { market: thing[0], symbol: thing[1] }
      : undefined
  }

  // 定價先排好：每一個單位照由哪一天起，沒有填寫日期的在最前面
  const pricing = new Map<string, Array<[number, PricingStep]>>()
  for (const u of ledger.units) {
    if (!u.pricing?.length) continue
    const list = u.pricing.map((p): [number, PricingStep] => [
      p.since === undefined ? -Infinity : dayNumber(p.since),
      p,
    ])
    pricing.set(
      u.code,
      list.sort((a, c) => a[0] - c[0]),
    )
  }

  // 單價：指到市場的單位與帳本外的站問市場那一天的價格，沒有指到市場的單位讀那一天以前最近的定價
  const stepOf = (stop: string, day: number): PriceStep | undefined => {
    const thing = thingOf(stop)
    if (thing) {
      const text = dayText(day)
      const answer = market.price(thing.market, thing.symbol, text, text)
      const last = answer?.values.at(-1)
      return answer && last
        ? { by: 'market', day: last[0], next: stopOf(answer.quote), value: last[1] }
        : undefined
    }

    // 定價裡那一天以前最近的一筆
    const list = pricing.get(stop)
    if (!list) return undefined
    const lo = partitionPoint(list.length, (i) => (list[i]?.[0] ?? Infinity) <= day)
    const p = list[lo - 1]?.[1]
    return p && { by: 'pricing', day: p.since ?? null, next: p.quote, value: p.value }
  }

  // 一路走下去：每一站記下由起點換到這一站要乘多少，同一個單位在同一天的路走過一次就留著
  const routes = new Map<string, Map<string, number>>()
  const routeOf = (code: string, day: number): Map<string, number> => {
    const key = `${day}\u0000${code}`
    const known = routes.get(key)
    if (known) return known
    const out = new Map([[code, 1]])
    let stop = code
    let factor = 1
    for (let s = stepOf(stop, day); s && s.value > 0 && !out.has(s.next); s = stepOf(stop, day)) {
      factor = times(factor, s.value)
      stop = s.next
      out.set(stop, factor)
    }
    routes.set(key, out)
    return out
  }

  // 會合的站：兩邊都到得了的站裡，兩邊合起來走最少段的，一樣少時取代號排在前面的
  const meetingOf = (
    a: string,
    c: string,
    day: number,
  ): { stop: string; hops: number } | undefined => {
    const stops = [...routeOf(c, day).keys()]
    let best: { stop: string; hops: number } | undefined
    let i = 0
    for (const stop of routeOf(a, day).keys()) {
      const j = stops.indexOf(stop)
      const hops = i + j
      if (j >= 0 && (!best || hops < best.hops || (hops === best.hops && stop < best.stop)))
        best = { hops, stop }
      i++
    }
    return best
  }
  const hopsOf = (a: string, c: string, day: number): number =>
    a === c ? 0 : (meetingOf(a, c, day)?.hops ?? Infinity)
  const priceOf = (a: string, c: string, day: number): number => {
    if (a === c) return 1
    const m = meetingOf(a, c, day)
    return m ? over(routeOf(a, day).get(m.stop) ?? NaN, routeOf(c, day).get(m.stop) ?? NaN) : 0
  }

  // 交出帳本的書
  return {
    badgeOf: (id) => chain(id).find((n) => n.badge !== undefined)?.badge,
    bars,
    below,
    chain,
    dayOf: (at) => dayOf(at, tz),
    decimalsOf: (code) => units.get(code)?.decimals,
    groupOf: (id, level) => {
      const c = chain(id)
      return c.length <= level ? c[0] : c[c.length - level]
    },
    hopsOf,
    isHeld,
    kidsOf,
    kindOf: (line) => {
      const from = isHeld(line.from)
      const to = isHeld(line.to)
      const same = !line.toUnit || line.toUnit === line.unit
      if (from && to) return same ? 'transfer' : 'exchange'
      if (from) return 'outflow'
      return to ? 'inflow' : 'regroup'
    },
    ledger,
    level: ledger.level,
    market,
    meetOf: (a, c, day) => (a === c ? a : meetingOf(a, c, day)?.stop),
    nodes,
    priceOf,
    ratioOf,
    stepOf,
    tz,
    under: (id, ids) => chain(id).some((n) => ids.includes(n.id)),
    unitOf: (id) => chain(id).find((n) => n.unit !== undefined)?.unit,
    units,
    valueIn: (end, unit) => {
      if (end.unit === unit) return end.amount

      // 這一端與另一端的數字裡取離那個單位最近的，一樣近時取這一端自己的
      const other =
        end.otherUnit !== undefined &&
        end.otherAmount !== undefined &&
        end.otherUnit !== end.unit &&
        hopsOf(end.otherUnit, unit, end.dayNumber) < hopsOf(end.unit, unit, end.dayNumber)
      const [amount, code] = other
        ? [end.otherAmount ?? NaN, end.otherUnit ?? '']
        : [end.amount, end.unit]
      return code === unit ? amount : times(amount, priceOf(code, unit, end.dayNumber) || NaN)
    },
  }
}

/**
 * K 棒照日曆的粒度合成的書：每一個單位一段一根，開是那一段第一根的開、高是最高、低是最低、收是最後一根的收，成交量有記的相加，那一根算那一段的第一天；週由帳本的一週的開始算起。
 * @param book 帳本的書
 * @param grain 日曆的粒度
 * @returns 帳本的書，K 棒以外和原來的相同
 */
export function barsBook(book: Book, grain: Grain): Book {
  const bars = new Map<string, BarFact[]>()
  for (const [code, list] of book.bars) {
    const merged = new Map<number, BarFact>()
    for (const bar of list) {
      const start = bucketStart(bar.dayNumber, grain, book.ledger.week)
      const known = merged.get(start)
      const day = dayText(start)
      merged.set(start, known ? joined(known, bar) : { ...bar, day, dayNumber: start, t: day })
    }
    bars.set(code, [...merged.values()])
  }
  return { ...book, bars }
}
