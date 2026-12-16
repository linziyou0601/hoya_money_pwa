/** write.ts 的測試：識別、寫得進去的例子與資料源、島嶼幣的單位刪不掉、入帳、標籤改名、刪除標籤、刪除規則、甲乙之間的轉移與併入，與一串寫入、併入、標籤改名、科目的順序、入帳和刪除規則的性質，與照寫入的動作分派 */

import { describe, expect, it } from 'vitest'

import type { Entry, Ledger } from '@/types/ledger'
import type { ConnectedSource } from '@/types/market'
import type { AddResult, ItemKind, WriteResult } from '@/types/write'

import examples from '@/__fixtures__/examples.json'
import { examplePlugs } from '@/__fixtures__/plugs'
import { pick, randomOf } from '@/__fixtures__/random'
import { randomRuleCase } from '@/__fixtures__/ruleLedger'
import { say } from '@/__fixtures__/say'
import {
  forced,
  problemTexts,
  randomEveryWrite,
  recheck,
  wholeProblemsOf,
  WRITE_LEDGER,
  WRITE_TAGS,
  type WriteImpl,
  writeKindOf,
  written,
} from '@/__fixtures__/writeLedger'
import { BUILTIN } from '@/constants/builtinLenses'
import { KINDS } from '@/constants/write'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber, dayOf, dayText } from '@/utils/ledger/date'
import { connect, listOf, marketOf } from '@/utils/ledger/market'
import { message } from '@/utils/ledger/message'
import { minorOf } from '@/utils/ledger/minor'
import { linesFacts } from '@/utils/ledger/posting'
import { isRecord } from '@/utils/ledger/value'
import { makeEvaluator } from '@/utils/lens/evaluator'

import { problemsOf } from '../check'
import { duesOf, periodsOf, plannedOf } from '../rule'
import {
  add,
  createId,
  isBetween,
  mergeNode,
  realize,
  remove,
  removeRule,
  removeTag,
  renameTag,
  update,
  writeOf,
} from '../write'

/** 新增與修改科目，與整本的檢查 */
interface RankImpl {
  /** 新增 */
  add: WriteImpl['add']
  /** 修改 */
  update: WriteImpl['update']
  /** 整本的檢查 */
  whole: (ledger: Ledger) => string[]
}

/** 規則的例子 */
const L4 = examples.examples4

/** 寫入的例子 */
const X = examples.examples5

/** 寫入的例子的帳本 */
const BASE = WRITE_LEDGER

/** 原來的帳本寫成的字：寫入之後拿來比，原來的帳本不動 */
const FROZEN = JSON.stringify(BASE)

/** 今天 */
const TODAY = dayNumber(X.today)

/** 每一種狀態在例子裡的名稱 */
const STATES: Record<string, string> = L4.states

/** 真的寫入 */
const REAL: WriteImpl = { add, mergeNode, remove, removeRule, renameTag, update }

/** 一串寫入的性質跑幾本帳，每一本四十步：每一步重新檢查整本帳，跑滿三百本時整個 utils 一起跑接近十秒，修改時只檢查寫的那一樣在第 103 本找得到反例 */
const SEQUENCE_SEEDS = 200

/** 併入與標籤改名的性質跑幾本帳：每一本先隨機寫入幾步，跑滿四千本時整個 utils 一起跑接近十秒 */
const MERGE_SEEDS = 2500

/** 科目的順序的性質跑幾本帳 */
const RANK_SEEDS = 400

/** 入帳的性質跑幾本帳：入帳前後各展開一次預計的交易，跑滿三千本時整個 utils 一起跑會超過十秒 */
const REALIZE_SEEDS = 1200

/** 刪除規則的性質跑幾本帳 */
const REMOVE_RULE_SEEDS = 3000

/** 順序收下的數字 */
const GOOD_RANKS = [0, 1, 3, -2, 2.5, -0.125, 1e6]

/** 順序退回的值 */
const BAD_RANKS: unknown[] = ['1', '', null, true, false, NaN, Infinity, -Infinity, [1], { n: 1 }]

/** 例子登記的實作 */
const { plugsOf } = examplePlugs()

/**
 * 寫入收下的帳本，交回問題時拋出錯誤。
 * @param r 寫入的結果
 * @returns 新的帳本
 * @throws 寫入交回問題時
 */
function acceptedLedgerOf(r: AddResult | WriteResult): Ledger {
  if ('problems' in r) throw new Error(`refused: ${r.problems.map(say).join()}`)
  return r.ledger
}

/**
 * 寫得進去的例子依序寫入。
 * @returns 每一步的問題與之後交易的筆數，與最後的帳本
 */
function okRun(): { steps: Array<[string[], number]>; ledger: Ledger } {
  let ledger = BASE
  const steps = X.ok.map((o): [string[], number] => {
    const r = written(ledger, writeKindOf(o.kind), o.body, o.op)
    if ('ledger' in r) ledger = r.ledger
    return [problemTexts(r), ledger.entries.length]
  })
  return { ledger, steps }
}

/**
 * 一條規則的一期在今天的狀態。
 * @param ledger 帳本
 * @param ruleId 規則的識別
 * @param day 那一期的日
 * @param today 今天
 * @returns 狀態在例子裡的名稱，沒有那一期時是沒有
 */
function periodStateOf(
  ledger: Ledger,
  ruleId: string,
  day: string,
  today: string,
): string | undefined {
  const rule = ledger.rules.find((r) => r.id === ruleId)
  if (!rule) return undefined
  const t = dayNumber(today)
  const periods = periodsOf(bookOf(ledger, X.tz), rule, t, Math.max(t, dayNumber(day)))
  const period = periods.find((p) => dayText(p.dayNumber) === day)
  return period && STATES[period.state]
}

/**
 * 每一種東西有幾樣的內容不同了，由前後兩本帳比出來。
 * @param a 之前
 * @param b 之後
 * @param kinds 看哪幾種
 * @returns 種類 → 改了幾樣
 */
function countChanged(a: Ledger, b: Ledger, kinds: ItemKind[]): Record<string, number> {
  return Object.fromEntries(
    kinds.map((kind) => {
      const { key, list } = KINDS[kind]
      const before: unknown = a[list]
      const after: unknown = b[list]
      const olds = Array.isArray(before) ? before : []
      const changed = (Array.isArray(after) ? after : []).filter((y) => {
        const x = olds.find((o) => isRecord(o) && isRecord(y) && o[key] === y[key])
        return x !== undefined && JSON.stringify(x) !== JSON.stringify(y)
      })
      return [kind, changed.length]
    }),
  )
}

/**
 * 明細與交易各少了幾筆。
 * @param a 之前
 * @param b 之後
 * @returns 明細與交易少了的筆數
 */
function droppedOf(a: Ledger, b: Ledger): { lines: number; entries: number } {
  const lines = (l: Ledger): number => l.entries.reduce((n, e) => n + e.lines.length, 0)
  return { entries: a.entries.length - b.entries.length, lines: lines(a) - lines(b) }
}

/**
 * 每一個科目、每一個單位的餘額。
 * @param ledger 帳本
 * @returns 「科目|單位」→ 餘額
 */
function balances(ledger: Ledger): Map<string, number> {
  const out = new Map<string, number>()
  for (const f of linesFacts(bookOf(ledger, X.tz))) {
    const k = `${f.node}|${f.unit}`
    out.set(k, (out.get(k) ?? 0) + f.amount)
  }
  return out
}

/**
 * 一個科目的新台幣的餘額。
 * @param ledger 帳本
 * @param node 科目
 * @returns 餘額
 */
function balance(ledger: Ledger, node: string): number {
  return balances(ledger).get(`${node}|TWD`) ?? 0
}

/**
 * 帳本裡一個鏡頭今天的值，預計的一端照規則展開。
 * @param ledger 帳本
 * @param id 鏡頭的識別
 * @returns 值，帳本裡沒有那個鏡頭時是 NaN
 */
function lensValue(ledger: Ledger, id: string): number {
  const lens = ledger.lenses.find((l) => l.id === id)
  if (!lens) return NaN
  const book = bookOf(ledger, X.tz)
  return makeEvaluator(book, [], TODAY, (h) => duesOf(book, TODAY, h)).resultOf(lens).value
}

/**
 * 帳本裡每一樣東西都通過檢查。
 * @param ledger 帳本
 * @returns 都通過時是 true
 */
function allPass(ledger: Ledger): boolean {
  return (['entry', 'node', 'unit', 'source', 'rule', 'lens'] as const).every((kind) => {
    const list: unknown = ledger[KINDS[kind].list]
    return (Array.isArray(list) ? list : []).every((x) => !problemsOf(ledger, kind, x).length)
  })
}

/**
 * 指到一個科目的每一處：下層、明細的兩端、範本的兩端與算式、鏡頭的篩選。
 * @param ledger 帳本
 * @param id 科目的識別
 * @returns 每一處
 */
function pointsTo(ledger: Ledger, id: string): string[] {
  const reads = (amount: number | string): boolean =>
    typeof amount === 'string' && amount.includes(`balance("${id}")`)
  return [
    ...ledger.nodes.filter((n) => n.up === id).map((n) => `科目 ${n.id} 的上層`),
    ...ledger.entries
      .filter((e) => e.lines.some((l) => l.from === id || l.to === id))
      .map((e) => `交易 ${e.id}`),
    ...ledger.rules
      .filter((r) =>
        r.phases.some((p) => p.lines.some((l) => l.from === id || l.to === id || reads(l.amount))),
      )
      .map((r) => `規則 ${r.id}`),
    ...ledger.lenses
      .filter((l) => /"(under|against)":\[[^\]]*"/.test(JSON.stringify(l.where ?? {})))
      .filter((l) => JSON.stringify(l.where).includes(`"${id}"`))
      .map((l) => `鏡頭 ${l.id}`),
  ]
}

/**
 * 甲併入乙之後的餘額對不對：甲是 0，乙是甲乙的合計，其他科目不變。
 * @param before 之前的餘額
 * @param after 之後的餘額
 * @param from 甲
 * @param to 乙
 * @returns 每一個餘額都對時是 true
 */
function sumsHold(
  before: Map<string, number>,
  after: Map<string, number>,
  from: string,
  to: string,
): boolean {
  return [...new Set([...before.keys(), ...after.keys()])].every((k) => {
    const [node, unit] = k.split('|')
    const want =
      node === from
        ? 0
        : node === to
          ? (before.get(k) ?? 0) + (before.get(`${from}|${unit}`) ?? 0)
          : (before.get(k) ?? 0)
    return Math.abs((after.get(k) ?? 0) - want) < 1e-9
  })
}

/**
 * 例子的帳本裡每一對科目都併一次。
 * @param dropBetween 中間的轉移一起刪除
 * @returns 併了幾對、不併的那幾對，與併了卻不對的那幾對
 */
function everyPair(dropBetween: boolean): { merged: number; refused: string[]; wrong: string[] } {
  const before = balances(BASE)
  const refused: string[] = []
  const wrong: string[] = []
  let merged = 0
  for (const a of BASE.nodes)
    for (const b of BASE.nodes) {
      if (a.id === b.id) continue
      const r = mergeNode(BASE, a.id, b.id, { dropBetween })
      const pair = `${a.id}→${b.id}`
      if ('problems' in r) {
        refused.push(pair)
        continue
      }
      merged++
      const ok =
        allPass(r.ledger) &&
        !r.ledger.nodes.some((n) => n.id === a.id) &&
        sumsHold(before, balances(r.ledger), a.id, b.id) &&
        !pointsTo(r.ledger, a.id).length
      if (!ok) wrong.push(pair)
    }
  return { merged, refused, wrong }
}

/**
 * 一串寫入：任何一串寫入之後帳本裡每一樣東西都通過檢查，被退回的寫入交出問題、不交出帳本，原來的帳本一個字都不變。
 * @param impl 要檢查的寫入
 * @returns 第一個反例，都成立時是沒有
 */
function sequenceCounterexample(impl: WriteImpl): string | undefined {
  for (let seed = 1; seed <= SEQUENCE_SEEDS; seed++) {
    const random = randomOf(seed)
    let ledger = BASE
    for (let step = 0; step < 40; step++) {
      const before = JSON.stringify(ledger)
      const made = randomEveryWrite(ledger, random, impl, step)
      if (!made) continue
      const [what, r] = made
      if (JSON.stringify(ledger) !== before) return `種子 ${seed}：${what}改到了原來的帳本`
      if ('problems' in r) {
        if ('ledger' in r || !r.problems.length) return `種子 ${seed}：${what}交出問題又交出帳本`
        continue
      }

      // 收下的帳本整本重新檢查一次
      const wrong = recheck(r.ledger)
      if (wrong.length) return `種子 ${seed} 第 ${step + 1} 步：${what}之後，${wrong[0]}`
      ledger = r.ledger
    }
  }
  return undefined
}

/**
 * 每一個科目、每一個單位的餘額，以最小單位的整數相加。
 * @param ledger 帳本
 * @returns 「科目|單位」→ 最小單位的整數
 */
function minorBalances(ledger: Ledger): Map<string, bigint> {
  const out = new Map<string, bigint>()
  const decimals = new Map(ledger.units.map((u) => [u.code, u.decimals]))
  for (const f of linesFacts(bookOf(ledger, 'UTC'))) {
    const k = `${f.node}|${f.unit}`
    const minor = minorOf(f.amount, decimals.get(f.unit) ?? 0) ?? NaN
    out.set(k, (out.get(k) ?? 0n) + BigInt(minor))
  }
  return out
}

/**
 * 併入：甲不在帳本裡，沒有一處指到甲，乙每一個單位的餘額是原來甲與乙的合計，別的科目的餘額不變。
 * @param merge 要檢查的併入
 * @returns 第一個反例，都成立時是沒有
 */
function mergeNodeCounterexample(merge: WriteImpl['mergeNode']): string | undefined {
  for (let seed = 1; seed <= MERGE_SEEDS; seed++) {
    const random = randomOf(seed)
    let ledger = BASE
    for (let k = 0; k < 6; k++) {
      const made = randomEveryWrite(ledger, random, REAL, k)
      if (made && 'ledger' in made[1]) ledger = made[1].ledger
    }
    const from = pick(random, ledger.nodes).id
    const to = pick(random, ledger.nodes).id
    const dropBetween = random() < 0.5
    const r = merge(ledger, from, to, { dropBetween })
    if ('problems' in r) continue

    // 甲不在了，沒有一處指到甲
    const where = `種子 ${seed}：${from} 併入 ${to}`
    if (r.ledger.nodes.some((n) => n.id === from)) return `${where}之後甲還在`
    const left = pointsTo(r.ledger, from)
    if (left.length) return `${where}之後還有地方指到甲：${left.join('、')}`

    // 餘額是甲乙的合計
    const a = minorBalances(ledger)
    const b = minorBalances(r.ledger)
    const want = new Map<string, bigint>()
    for (const [k, v] of a) {
      const [node, unit] = k.split('|')
      const key = `${node === from ? to : node}|${unit}`
      want.set(key, (want.get(key) ?? 0n) + v)
    }
    for (const k of new Set([...want.keys(), ...b.keys()]))
      if ((want.get(k) ?? 0n) !== (b.get(k) ?? 0n)) return `${where}之後 ${k} 的餘額不對`
  }
  return undefined
}

/**
 * 帳本裡的每一個標籤：明細、範本的明細與鏡頭的篩選。
 * @param ledger 帳本
 * @returns 每一個標籤，重複的每一次都列出
 */
function tagsIn(ledger: Ledger): string[] {
  const where = ledger.lenses.flatMap((l) =>
    [...JSON.stringify(l.where ?? {}).matchAll(/"tags":\[([^\]]*)\]/g)].flatMap((m): string[] =>
      JSON.parse(`[${m[1] ?? ''}]`),
    ),
  )
  return [
    ...ledger.entries.flatMap((e) => e.lines.flatMap((l) => l.tags ?? [])),
    ...ledger.rules.flatMap((r) => r.phases.flatMap((p) => p.lines.flatMap((l) => l.tags ?? []))),
    ...where,
  ]
}

/**
 * 標籤以外的帳本寫成的字：交易與規則少了標籤欄，加上科目與單位。
 * @param ledger 帳本
 * @returns 一段字
 */
function untaggedText(ledger: Ledger): string {
  const bare = (line: object): Record<string, unknown> =>
    Object.fromEntries(Object.entries(line).filter(([k]) => k !== 'tags'))
  return JSON.stringify([
    ledger.entries.map((e) => ({ ...e, lines: e.lines.map(bare) })),
    ledger.rules.map((r) => ({
      ...r,
      phases: r.phases.map((p) => ({ ...p, lines: p.lines.map(bare) })),
    })),
    ledger.nodes,
    ledger.units,
  ])
}

/**
 * 標籤改名：舊的名稱在帳本裡一處都不剩，原來帶舊的或新的名稱的明細現在都帶新的，標籤以外的都不變。
 * @param rename 要檢查的標籤改名
 * @returns 第一個反例，都成立時是沒有
 */
function renameCounterexample(rename: WriteImpl['renameTag']): string | undefined {
  for (let seed = 1; seed <= MERGE_SEEDS; seed++) {
    const random = randomOf(seed)
    let ledger = BASE
    for (let k = 0; k < 8; k++) {
      const made = randomEveryWrite(ledger, random, REAL, k)
      if (made && 'ledger' in made[1]) ledger = made[1].ledger
    }
    const from = pick(random, WRITE_TAGS)
    const to = pick(random, WRITE_TAGS)
    if (from === to) continue
    const r = rename(ledger, from, to)
    const where = `種子 ${seed}：${from} 改名成 ${to}`
    if ('problems' in r) return `${where}交回問題`

    // 舊的不剩，帶其中一個的明細都帶新的
    const before = tagsIn(ledger)
    const after = tagsIn(r.ledger)
    if (after.includes(from)) return `${where}之後帳本裡還有 ${from}`
    const lines = (l: Ledger): Entry['lines'] => l.entries.flatMap((e) => e.lines)
    const hadEither = lines(ledger).filter((l) =>
      (l.tags ?? []).some((t) => t === from || t === to),
    ).length
    const hasNew = lines(r.ledger).filter((l) => (l.tags ?? []).includes(to)).length
    if (hadEither !== hasNew) return `${where}：原來 ${hadEither} 筆，現在 ${hasNew} 筆`

    // 別的標籤與標籤以外的都不變
    const others = JSON.stringify(before.filter((t) => t !== from && t !== to).sort())
    if (others !== JSON.stringify(after.filter((t) => t !== to).sort()))
      return `${where}之後別的標籤變了`
    if (untaggedText(ledger) !== untaggedText(r.ledger)) return `${where}之後標籤以外的地方變了`
  }
  return undefined
}

/**
 * 科目的順序：rank 是數字的新增與修改都收，收下的帳本整本合格、rank 照寫的留著，rank 是其他的值時交回「順序必須是數字」、不交出帳本，原來的帳本不變。
 * @param impl 要檢查的新增、修改與整本的檢查
 * @returns 第一個反例，都成立時是沒有
 */
function rankCounterexample(impl: RankImpl): string | undefined {
  for (let seed = 1; seed <= RANK_SEEDS; seed++) {
    const random = randomOf(seed * 17 + 3)
    let ledger = BASE
    for (let step = 0; step < 6; step++) {
      const isNew = random() < 0.5
      const good = random() < 0.5
      const rank: unknown = pick(random, good ? GOOD_RANKS : BAD_RANKS)
      const base: Record<string, unknown> = isNew
        ? {
            id: `r${seed}_${step}`,
            name: '新的科目',
            up: pick(random, [null, ...ledger.nodes.map((n) => n.id)]),
          }
        : { ...pick(random, ledger.nodes) }
      const body: Record<string, unknown> = { ...base, rank }
      const before = JSON.stringify(ledger.nodes)
      const r = (isNew ? impl.add : impl.update)(ledger, 'node', body)
      const where = `種子 ${seed} 第 ${step + 1} 步，${isNew ? '新增' : '修改'} rank ${String(rank)}`
      if (JSON.stringify(ledger.nodes) !== before) return `${where}：改到了原來的帳本`

      // 收下的整本合格、rank 照寫的留著，退回的交回順序的問題
      if (good) {
        if ('problems' in r) return `${where}：被退回`
        const wrong = impl.whole(r.ledger)
        if (wrong.length) return `${where}：收下之後 ${wrong[0]}`
        if (r.ledger.nodes.find((n) => n.id === body.id)?.rank !== rank)
          return `${where}：帳本裡的 rank 和寫進去的不同`
        ledger = r.ledger
      } else if (!('problems' in r) || !r.problems.map(say).includes('順序必須是數字'))
        return `${where}：交出新的帳本`
    }
  }
  return undefined
}

/**
 * 入帳：任何一期入帳之後，那一期是已實現、對到的是這一筆，其餘每一期對到的交易與狀態都不變；入帳的是到期或預計的一期時，其餘預計的交易都不變。
 * @param impl 要檢查的入帳
 * @returns 第一個反例，都成立時是沒有
 */
function realizeCounterexample(impl: typeof realize): string | undefined {
  for (let seed = 1; seed <= REALIZE_SEEDS; seed++) {
    const { horizon, ledger, random, rule, today, tz } = randomRuleCase(seed)
    const t = dayNumber(today)
    const h = dayNumber(horizon)
    const before = periodsOf(bookOf(ledger, tz), rule, t, h)
    const open = before.filter(
      (p) => p.state !== 'done' && !p.phase.vars?.length && p.dayNumber <= h,
    )
    if (!open.length) continue
    const p = pick(random, open)
    const day = dayText(p.dayNumber)
    const r = impl(ledger, tz, 'r', day, today)
    const where = `種子 ${seed}：${tz}，${day} 那一期入帳`
    if ('problems' in r) return `${where}交回問題`
    const added = add(ledger, 'entry', r)
    if ('problems' in added) return `${where}，新增時交回問題 ${added.problems.map(say).join()}`

    // 那一期是已實現，對到這一筆
    const after = periodsOf(bookOf(added.ledger, tz), rule, t, h)
    const mine = after.find((x) => x.dayNumber === p.dayNumber)
    if (mine?.state !== 'done' || JSON.stringify(mine.entries) !== JSON.stringify([added.id]))
      return `${where}之後那一期是 ${mine?.state ?? '沒有'}`

    // 其餘每一期與預計的交易都不變
    const rest = (ps: typeof before): string =>
      JSON.stringify(
        ps
          .filter((x) => x.dayNumber !== p.dayNumber && x.dayNumber <= h)
          .map((x) => [x.dayNumber, x.entries, x.state]),
      )
    if (rest(before) !== rest(after)) return `${where}之後別的期變了`
    if (p.state !== 'skipped') {
      const lines = (l: Ledger): string =>
        JSON.stringify(
          plannedOf(bookOf(l, tz), t, h)
            .entries.filter((e) => e.id !== `r@${day}`)
            .map((e) => [e.id, e.lines]),
        )
      if (lines(ledger) !== lines(added.ledger)) return `${where}之後其餘預計的交易變了`
    }
  }
  return undefined
}

/**
 * 刪除規則：規則不在帳本裡，原來帶戳記的交易都還在、只少了戳記，其餘的交易不變。
 * @param impl 要檢查的刪除規則
 * @returns 第一個反例，都成立時是沒有
 */
function removeRuleCounterexample(impl: WriteImpl['removeRule']): string | undefined {
  for (let seed = 1; seed <= REMOVE_RULE_SEEDS; seed++) {
    const { ledger } = randomRuleCase(seed)
    const r = impl(ledger, 'r')
    if ('problems' in r) return `種子 ${seed}：交回問題`
    if (r.ledger.rules.length) return `種子 ${seed}：規則還在`
    const want = ledger.entries.map((e) =>
      Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'rule')),
    )
    if (JSON.stringify(r.ledger.entries) !== JSON.stringify(want))
      return `種子 ${seed}：交易變成 ${JSON.stringify(r.ledger.entries).slice(0, 120)}`
  }
  return undefined
}

/**
 * 照帳本裡的資料源問一次今天的美元，看是誰回答的。
 * @param ledger 帳本
 * @returns 回答的資料源的鍵與價格，沒有人回答時都是 null
 */
async function who(ledger: Ledger): Promise<{ by: string | null; value: number | null }> {
  const plugs = plugsOf()
  let by: string | null = null
  const connected = connect(listOf(ledger.sources, plugs), plugs).map((c): ConnectedSource => {
    if (!('price' in c) || !c.price) return c
    const ask = c.price
    return {
      ...c,
      price: async (...args) => {
        const a = await ask(...args)
        if (a && by === null) by = c.key
        return a
      },
    }
  })
  const today = examples.examples2.today
  const answer = await marketOf(connected).price('fiat', 'USD', today, today)
  return { by, value: answer?.values.at(-1)?.[1] ?? null }
}

describe('write.ts', () => {
  describe('createId', () => {
    it('產生一萬次 → 每一次都不同，寫法是第 4 版的 UUID', () => {
      const ids = Array.from({ length: 10000 }, createId)
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      expect([new Set(ids).size, ids.every((x) => uuid.test(x))]).toEqual([10000, true])
    })
  })

  describe('add', () => {
    it('寫得進去的例子依序寫入 → 每一步都收下，交易的筆數和例子相同', () => {
      expect(okRun().steps).toEqual(X.ok.map((o) => [[], o.count]))
    })

    it('新增時沒給識別 → 產生一個 UUID，交回來，帳本裡最後一筆是它', () => {
      const r = add(BASE, 'entry', {
        at: '2026-12-07T03:00:00.000Z',
        lines: [{ amount: 1, from: 'bank', to: 'fun', unit: 'TWD' }],
        note: '沒給識別',
      })
      if ('problems' in r) throw new Error('refused')
      expect([/^[0-9a-f-]{36}$/.test(r.id), r.ledger.entries.at(-1)?.id === r.id]).toEqual([
        true,
        true,
      ])
    })

    it('資料源經過新增、修改、刪除的每一步 → 問題與誰回答今天的美元和例子相同', async () => {
      const W = examples.examples2.sources.writes
      let ledger = BASE
      for (const step of W.steps) {
        const r =
          step.op === 'add'
            ? add(ledger, 'source', step.body)
            : step.op === 'update'
              ? update(ledger, 'source', step.body)
              : remove(ledger, 'source', String(step.body))
        if ('ledger' in r) ledger = r.ledger
        expect([step.say, { problems: problemTexts(r), ...(await who(ledger)) }]).toEqual([
          step.say,
          step.drawn,
        ])
      }

      // 最後的清單，每一筆都通過檢查，交易的筆數沒有變
      expect(listOf(ledger.sources, plugsOf())).toEqual(W.listAfter)
      expect([
        ledger.sources.every((s) => !problemsOf(ledger, 'source', s).length),
        ledger.entries.length,
      ]).toEqual([true, BASE.entries.length])
    })

    it('rank 是數字的新增與修改 → 都收下，rank 照寫的留著，其他的值交回順序的問題', () => {
      expect(rankCounterexample({ add, update, whole: wholeProblemsOf })).toBeUndefined()
    })

    it('不檢查順序 → 找得到反例', () => {
      const loose =
        (write: WriteImpl['update']): WriteImpl['update'] =>
        (ledger, kind, body) => {
          const r = write(ledger, kind, body)
          const onlyRank = 'problems' in r && r.problems.every((p) => say(p) === '順序必須是數字')
          return onlyRank && kind !== 'ledger' ? { ledger: forced(ledger, kind, body) } : r
        }
      const looseAdd: WriteImpl['add'] = (ledger, kind, body) => {
        const r = loose(update)(ledger, kind, body)
        return 'problems' in r ? r : { id: '', ledger: r.ledger }
      }
      expect(
        rankCounterexample({ add: looseAdd, update: loose(update), whole: wholeProblemsOf }),
      ).toBeDefined()
    })

    it('順序只收整數 → 找得到反例', () => {
      const whole = (rank: unknown): boolean =>
        typeof rank !== 'number' || !Number.isFinite(rank) || Number.isInteger(rank)
      const intAdd: WriteImpl['add'] = (ledger, kind, body) =>
        kind === 'node' && isRecord(body) && !whole(body.rank)
          ? { problems: [message('problems.rankNumber')] }
          : add(ledger, kind, body)
      const intUpdate: WriteImpl['update'] = (ledger, kind, body) =>
        kind === 'node' && isRecord(body) && !whole(body.rank)
          ? { problems: [message('problems.rankNumber')] }
          : update(ledger, kind, body)
      expect(
        rankCounterexample({ add: intAdd, update: intUpdate, whole: wholeProblemsOf }),
      ).toBeDefined()
    })
  })

  describe('update', () => {
    it('寫得進去的例子做完 → 交易是新的內容，設定改了，科目帶著最後寫進去的 rank', () => {
      const { ledger } = okRun()
      const last = X.ok.filter((o) => o.kind === 'node').at(-1)?.body
      const rank = isRecord(last) ? last.rank : undefined
      const id = isRecord(last) ? last.id : undefined
      expect([
        ledger.entries.find((e) => e.id === 't1')?.note,
        ledger.level,
        ledger.nodes.find((n) => n.id === id)?.rank,
      ]).toEqual(['改過的備註', 1, rank])
    })

    it('隨機的一串寫入 → 每一步之後整本合格，退回的不交出帳本，原來的帳本不變', () => {
      expect(sequenceCounterexample(REAL)).toBeUndefined()
    })

    it('修改時只檢查寫的那一樣 → 找得到反例', () => {
      const narrow: WriteImpl['update'] = (ledger, kind, body) => {
        if (kind === 'ledger') return update(ledger, kind, body)
        const problems = problemsOf(ledger, kind, body)
        return problems.length ? { problems } : { ledger: forced(ledger, kind, body) }
      }
      expect(sequenceCounterexample({ ...REAL, update: narrow })).toBeDefined()
    })
  })

  describe('remove', () => {
    it('沒有被用到的科目 → 新增之後可以刪除', () => {
      const r = add(BASE, 'node', { id: 'tmp', name: '暫時的科目', up: 'assets' })
      const ledger = acceptedLedgerOf(r)
      const r2 = remove(ledger, 'node', 'tmp')
      expect([
        ledger.nodes.length - BASE.nodes.length,
        acceptedLedgerOf(r2).nodes.length - BASE.nodes.length,
      ]).toEqual([1, 0])
    })

    it('對著內建的鏡頭刪除島嶼幣的新台幣 → 交回設定還用到它，帳本不動', () => {
      const ledger: Ledger = {
        ...BASE,
        entries: [],
        lenses: [],
        nodes: [],
        rules: [],
        unit: 'USD',
        units: BASE.units.filter((u) => u.code === 'USD' || u.code === 'TWD'),
      }
      const r = remove(ledger, 'unit', 'TWD', BUILTIN)
      expect('problems' in r ? r.problems.map(say) : r).toEqual(['仍有其他項目在使用它：設定'])
    })

    it('刪除時不看誰還用到 → 找得到反例', () => {
      const careless: WriteImpl['remove'] = (ledger, kind, id) => {
        const { key, list } = KINDS[kind]
        const items: unknown = ledger[list]
        const kept = (Array.isArray(items) ? items : []).filter((x) => isRecord(x) && x[key] !== id)
        return { ledger: { ...ledger, [list]: kept } }
      }
      expect(sequenceCounterexample({ ...REAL, remove: careless })).toBeDefined()
    })

    it('新增、修改、刪除、入帳與併入做完 → 原來的帳本一個字都不變', () => {
      okRun()
      remove(BASE, 'unit', 'TWD')
      mergeNode(BASE, 'fun', 'fee', { dropBetween: true })
      renameTag(BASE, '生活開銷', '家用')
      realize(BASE, X.tz, 'gym', '2026-12-01', X.today)
      expect(JSON.stringify(BASE)).toBe(FROZEN)
    })
  })

  describe('realize', () => {
    for (const c of X.realize)
      it(`${c.say} → 交易的內容和例子相同，新增之後那一期是已實現`, () => {
        const e = realize(BASE, X.tz, c.rule, c.day, c.today)
        if ('problems' in e) throw new Error('refused')
        expect({ at: e.at, lines: e.lines, note: e.note, rule: e.rule }).toEqual(c.drawn)
        const r = add(BASE, 'entry', e)
        if ('problems' in r) throw new Error('refused')
        expect([
          periodStateOf(r.ledger, c.rule, c.day, c.today),
          dayOf(e.at, X.tz) === c.day,
          'id' in e,
          BASE.entries.every((x) => x.id !== r.id),
        ]).toEqual([c.state, true, false, true])
      })

    it(`${X.params.say} → 明細照參數算，新增之後那一期是已實現`, () => {
      const P = X.params
      const rule = L4.params.rule
      const ledger = acceptedLedgerOf(add(BASE, 'rule', rule))
      const e = realize(ledger, X.tz, rule.id, P.day, P.today, P.params)
      if ('problems' in e) throw new Error('refused')
      const after = acceptedLedgerOf(add(ledger, 'entry', e))
      expect([e.lines, periodStateOf(after, rule.id, P.day, P.day)]).toEqual([
        P.drawn.lines,
        '已實現',
      ])
    })

    // 入帳交回問題的每一個例子
    for (const c of X.realizeProblems)
      it(`${c.say} → 交回的問題和例子相同，帳本不動`, () => {
        const ledger = acceptedLedgerOf(add(BASE, 'rule', L4.params.rule))
        const frozen = JSON.stringify(ledger)
        const r = realize(ledger, X.tz, c.rule, c.day, X.params.today, c.params)
        expect([problemTexts(r), JSON.stringify(ledger) === frozen]).toEqual([c.problems, true])
      })

    it('健身房 12/01 那一期入帳之後 → 預計的交易裡沒有那一期', () => {
      const c = X.realize[0]
      if (!c) throw new Error('missing case')
      const e = realize(BASE, X.tz, c.rule, c.day, c.today)
      if ('problems' in e) throw new Error('refused')
      const after = acceptedLedgerOf(add(BASE, 'entry', e))
      const ids = (l: Ledger): string[] =>
        plannedOf(bookOf(l, X.tz), TODAY, dayNumber('2027-01-31')).entries.map((x) => x.id)
      expect([ids(BASE).includes('gym@2026-12-01'), ids(after).includes('gym@2026-12-01')]).toEqual(
        [true, false],
      )
    })

    it('隨機的規則任何一期入帳 → 那一期已實現，其餘的期與預計的交易不變', () => {
      expect(realizeCounterexample(realize)).toBeUndefined()
    })

    it('入帳交出的交易不帶戳記 → 找得到反例', () => {
      const unstamped: typeof realize = (...args) => {
        const r = realize(...args)
        return 'problems' in r ? r : { at: r.at, lines: r.lines, note: r.note }
      }
      expect(realizeCounterexample(unstamped)).toBeDefined()
    })
  })

  describe('renameTag', () => {
    it(`${X.rename.say} → 改到幾筆和例子相同，舊的標籤一個都不剩`, () => {
      const c = X.rename
      const after = acceptedLedgerOf(renameTag(BASE, c.from, c.to))
      expect([
        countChanged(BASE, after, ['entry', 'rule', 'lens']),
        JSON.stringify(after).includes(JSON.stringify(c.from)),
      ]).toEqual([c.changed, false])
    })

    it('讀這個標籤的鏡頭 → 篩選一起換，算出來的數字不變', () => {
      const c = X.rename
      const after = acceptedLedgerOf(renameTag(BASE, c.from, c.to))
      const lens = after.lenses.find((l) => l.id === c.lens)
      expect([
        JSON.stringify(lens?.where).includes(JSON.stringify(c.to)),
        lensValue(after, c.lens),
      ]).toEqual([true, c.value])
    })

    it(`${X.rename.merge.say} → 和例子相同`, () => {
      const c = X.rename
      const one = acceptedLedgerOf(
        add(BASE, 'entry', {
          at: '2026-12-07T03:00:00.000Z',
          id: 'm1',
          lines: [{ amount: 10, from: 'bank', tags: c.merge.tags, to: 'util', unit: 'TWD' }],
          note: '兩個標籤',
        }),
      )
      const after = acceptedLedgerOf(renameTag(one, c.from, c.to))
      expect(after.entries.find((e) => e.id === 'm1')?.lines[0]?.tags).toEqual(c.merge.drawn)
    })

    it('隨機的帳本與標籤 → 舊的名稱一處都不剩，帶其中一個的明細都帶新的，標籤以外的不變', () => {
      expect(renameCounterexample(renameTag)).toBeUndefined()
    })

    it('鏡頭的篩選不一起換 → 找得到反例', () => {
      const partial: WriteImpl['renameTag'] = (ledger, from, to) => {
        const r = renameTag(ledger, from, to)
        return 'problems' in r ? r : { ledger: { ...r.ledger, lenses: ledger.lenses } }
      }
      expect(renameCounterexample(partial)).toBeDefined()
    })
  })

  describe('removeTag', () => {
    it('鏡頭的篩選讀那個標籤 → 交回問題寫出是哪一個鏡頭，帳本不動', () => {
      const c = X.rename
      const r = removeTag(BASE, c.from)
      expect([problemTexts(r)[0]?.startsWith(`鏡頭 ${c.lens}：`), 'ledger' in r]).toEqual([
        true,
        false,
      ])
    })

    it('沒有鏡頭讀的標籤 → 明細移除它，只剩它的沒有標籤欄，交易都留著', () => {
      const one = acceptedLedgerOf(
        add(BASE, 'entry', {
          at: '2026-12-07T03:00:00.000Z',
          id: 't1',
          lines: [{ amount: 10, from: 'bank', tags: ['臨時', '家用'], to: 'util', unit: 'TWD' }],
          note: '兩個標籤',
        }),
      )
      const two = acceptedLedgerOf(
        add(one, 'entry', {
          at: '2026-12-07T04:00:00.000Z',
          id: 't2',
          lines: [{ amount: 20, from: 'bank', tags: ['臨時'], to: 'util', unit: 'TWD' }],
          note: '只有它',
        }),
      )
      const after = acceptedLedgerOf(removeTag(two, '臨時'))
      const line = (id: string): Entry['lines'][number] | undefined =>
        after.entries.find((e) => e.id === id)?.lines[0]
      const only = line('t2')
      expect([
        line('t1')?.tags,
        only !== undefined && 'tags' in only,
        after.entries.length,
        countChanged(two, after, ['entry', 'rule', 'lens']),
      ]).toEqual([['家用'], false, two.entries.length, { entry: 2, lens: 0, rule: 0 }])
    })
  })

  describe('removeRule', () => {
    it(`${X.removeRule.say} → 交易都留著，戳記移除，規則不在了`, () => {
      const c = X.removeRule
      const after = acceptedLedgerOf(removeRule(BASE, c.rule))
      expect([
        countChanged(BASE, after, ['entry']).entry,
        after.rules.some((r) => r.id === c.rule),
        after.entries.length,
        after.entries.filter((e) => e.rule === c.rule).length,
      ]).toEqual([c.detached, false, c.entries, 0])
    })

    it('不在帳本裡的規則 → 交回規則不存在', () => {
      expect(problemTexts(removeRule(BASE, 'nowhere'))).toEqual(['規則不存在：nowhere'])
    })

    it('隨機的規則 → 刪除之後規則不在，帶戳記的交易都還在、只少了戳記', () => {
      expect(removeRuleCounterexample(removeRule)).toBeUndefined()
    })

    it('刪除規則時不移除戳記 → 找得到反例', () => {
      const keep: WriteImpl['removeRule'] = (ledger, id) => ({
        ledger: { ...ledger, rules: ledger.rules.filter((r) => r.id !== id) },
      })
      expect(removeRuleCounterexample(keep)).toBeDefined()
    })
  })

  describe('isBetween', () => {
    it('兩端是甲與乙、哪一邊都可以、沒有換單位 → 算中間的轉移，換了單位或有一端是別的科目時不算', () => {
      const between = isBetween('bank', 'payable')
      const line = { amount: 100, from: 'bank', to: 'payable', unit: 'TWD' }
      expect([
        between(line),
        between({ ...line, from: 'payable', to: 'bank' }),
        between({ ...line, toAmount: 3, toUnit: 'USD' }),
        between({ ...line, toAmount: 100, toUnit: 'TWD' }),
        between({ ...line, to: 'fun' }),
      ]).toEqual([true, true, false, true, false])
    })
  })

  describe('mergeNode', () => {
    it(`${X.merge.say} → 之前與之後的餘額、鏡頭與改了幾筆和例子相同`, () => {
      const M = X.merge
      const after = acceptedLedgerOf(mergeNode(BASE, M.from, M.to))
      expect({
        fee: balance(BASE, 'fee'),
        fun: balance(BASE, 'fun'),
        q1: lensValue(BASE, 'q1'),
      }).toEqual(M.before)
      expect([
        countChanged(BASE, after, ['node', 'entry', 'rule', 'lens']),
        droppedOf(BASE, after),
      ]).toEqual([M.changed, { entries: 0, lines: 0 }])
      expect({ fee: balance(after, 'fee'), q1: lensValue(after, 'q1') }).toEqual(M.after)
    })

    it(`${X.merge.formula.say} → 範本的算式和例子相同`, () => {
      const f = X.merge.formula
      const after = acceptedLedgerOf(mergeNode(BASE, f.from, f.to))
      const rule = after.rules.find((r) => r.id === f.rule)
      expect(rule?.phases[0]?.lines[0]?.amount).toBe(f.amount)
    })

    it(`${X.merge.refused.say} → 沒有併入，交回的問題和例子相同`, () => {
      const R = X.merge.refused
      expect(problemTexts(mergeNode(BASE, R.from, R.to))).toEqual(R.problems)
    })

    it(`${X.merge.self.say} → 沒有併入，交回的問題和例子相同`, () => {
      const S = X.merge.self
      expect(S.cases.map(([a, b]) => problemTexts(mergeNode(BASE, String(a), String(b))))).toEqual(
        S.cases.map((c) => c[2]),
      )
    })

    it(`${X.merge.refused.more.say} → 沒有併入，交回的問題和例子相同`, () => {
      const R = X.merge.refused
      const ledger = acceptedLedgerOf(add(BASE, 'entry', R.more.add))
      expect(problemTexts(mergeNode(ledger, R.from, R.to))).toEqual(R.more.problems)
    })

    it(`${X.merge.template.say} → 沒有併入，交回的問題和例子相同`, () => {
      const t = X.merge.template
      const ledger = acceptedLedgerOf(
        add(BASE, 'rule', {
          id: 'x',
          name: '新的規則',
          phases: [
            {
              lines: [{ amount: 500, from: t.from, to: t.to, unit: 'TWD' }],
              rrule: 'FREQ=MONTHLY',
              since: '2026-12-01',
            },
          ],
        }),
      )
      expect(problemTexts(mergeNode(ledger, t.from, t.to))).toEqual(t.problems)
    })

    it(`${X.merge.pairs.say} → 併了與不併的對數和例子相同，併了的都對`, () => {
      const { merged, refused, wrong } = everyPair(false)
      expect([{ merged, refused: refused.length }, wrong]).toEqual([
        { merged: X.merge.pairs.merged, refused: X.merge.pairs.refused },
        [],
      ])
    })

    it(`${X.merge.between.say} → 刪除的筆數和例子相同，餘額是兩個的合計`, () => {
      const B = X.merge.between
      const after = acceptedLedgerOf(mergeNode(BASE, B.from, B.to, { dropBetween: true }))
      expect([
        droppedOf(BASE, after),
        BASE.entries.length - after.entries.length,
        balance(after, B.to) === balance(BASE, B.from) + balance(BASE, B.to),
      ]).toEqual([B.dropped, B.fewer, true])
    })

    it('每一對都一起刪除中間的轉移再併一次 → 不併的剛好是有規則的範本連著甲乙的那幾對，併了的都對', () => {
      const templated = new Set(
        BASE.rules.flatMap((r) =>
          r.phases.flatMap((p) =>
            p.lines.flatMap((l) => [`${l.from}→${l.to}`, `${l.to}→${l.from}`]),
          ),
        ),
      )
      const { refused, wrong } = everyPair(true)
      const missed = [...templated].filter((x) => {
        const [a, b] = x.split('→')
        return a !== b && !refused.includes(x)
      })
      expect([refused.length, refused.every((x) => templated.has(x)), missed, wrong]).toEqual([
        X.merge.between.refused,
        true,
        [],
        [],
      ])
    })

    it('隨機的帳本與甲乙 → 甲不在了、沒有一處指到甲，乙的餘額是甲乙的合計', () => {
      expect(mergeNodeCounterexample(mergeNode)).toBeUndefined()
    })

    it('規則的範本不改指到乙 → 找得到反例', () => {
      const partial: WriteImpl['mergeNode'] = (ledger, from, to, options) => {
        const r = mergeNode(ledger, from, to, options)
        return 'problems' in r ? r : { ledger: { ...r.ledger, rules: ledger.rules } }
      }
      expect(mergeNodeCounterexample(partial)).toBeDefined()
    })
  })

  describe('writeOf', () => {
    it('每一種寫入的動作 → 和直接呼叫那一種寫入的結果相同', () => {
      const node = { id: 'tmp', name: '暫時的科目', up: 'assets' }
      const settings = { level: BASE.level, unit: BASE.unit, week: 'SU' as const }
      expect([
        writeOf(BASE, { body: node, kind: 'node', write: 'add' }),
        writeOf(BASE, { body: settings, kind: 'ledger', write: 'add' }),
        writeOf(BASE, { body: settings, kind: 'ledger', write: 'update' }),
        writeOf(BASE, { id: 'TWD', kind: 'unit', write: 'remove' }),
        writeOf(BASE, { id: X.removeRule.rule, kind: 'rule', write: 'removeRule' }),
        writeOf(BASE, { from: X.merge.from, kind: 'node', to: X.merge.to, write: 'merge' }),
        writeOf(BASE, { from: X.rename.from, to: X.rename.to, write: 'renameTag' }),
        writeOf(BASE, { tag: X.rename.from, write: 'removeTag' }),
      ]).toEqual([
        add(BASE, 'node', node),
        update(BASE, 'ledger', settings),
        update(BASE, 'ledger', settings),
        remove(BASE, 'unit', 'TWD'),
        removeRule(BASE, X.removeRule.rule),
        mergeNode(BASE, X.merge.from, X.merge.to),
        renameTag(BASE, X.rename.from, X.rename.to),
        removeTag(BASE, X.rename.from),
      ])
    })

    it('刪除帳本的設定 → 交回找不到的問題', () => {
      expect(writeOf(BASE, { id: 'x', kind: 'ledger', write: 'remove' })).toEqual({
        problems: [message('problems.itemMissing', { id: 'x', kind: 'ledger' })],
      })
    })
  })
})
