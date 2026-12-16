/** check.ts 的測試：例子的每一條檢查、鏡頭的單位、交易到規則的例子都通過、帳本的鍵、對著內建的鏡頭時島嶼幣的單位要在帳本裡、整本的檢查沿用的結果、有幾樣與誰還用到，與不繞圈、寫入收的鏡頭求值一定有結果 */

import { describe, expect, it } from 'vitest'

import type { Ledger, LedgerNode } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { AddResult, ItemKind, LedgerProblem, WriteKind, WriteResult } from '@/types/write'

import examples from '@/__fixtures__/examples.json'
import { intBetween, pick, type Random, randomOf } from '@/__fixtures__/random'
import { say } from '@/__fixtures__/say'
import {
  copied,
  emptyLedger,
  EXAMPLE_LENSES,
  EXTRA_LENSES,
  TODAY as LENS_TODAY,
  TZ as LENS_TZ,
  lensLedger,
  lensMarket,
  USER_LENSES,
} from '@/__fixtures__/smallLedger'
import {
  forced,
  itemKindOf,
  problemTexts,
  randomEveryWrite,
  recheck,
  wholeProblemsOf,
  WRITE_KINDS,
  WRITE_LEDGER,
  type WriteImpl,
  writeKindOf,
  written,
} from '@/__fixtures__/writeLedger'
import { BUILTIN } from '@/constants/builtinLenses'
import { KINDS, LEDGER_KEYS, SETTINGS } from '@/constants/write'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber, dayText } from '@/utils/ledger/date'
import { message } from '@/utils/ledger/message'
import { isRecord } from '@/utils/ledger/value'
import { makeEvaluator } from '@/utils/lens/evaluator'
import { hasParams } from '@/utils/lens/lensSpec'

import {
  bodyIdOf,
  countedOf,
  itemIdOf,
  itemNameOf,
  itemsOf,
  ledgerProblems,
  problemsOf,
  usersOf,
} from '../check'
import { duesOf } from '../rule'
import { add, mergeNode, remove, removeRule, renameTag, update } from '../write'

/** 新增或修改一個科目或單位的寫入 */
type NodeUnitWrite = (
  ledger: Ledger,
  op: 'add' | 'update',
  kind: 'node' | 'unit',
  body: Record<string, unknown>,
) => AddResult | WriteResult

/** 寫入的例子 */
const X = examples.examples5

/** 寫入的例子的帳本 */
const BASE = WRITE_LEDGER

/** 例子的動作的名稱 */
const ACTS: Record<string, string> = { add: '新增', update: '修改' }

/** 每一種東西的名稱 */
const NAMES: Record<WriteKind, string> = {
  entry: '交易',
  ledger: '設定',
  lens: '鏡頭',
  node: '科目',
  rule: '規則',
  source: '資料源',
  unit: '單位',
}

/** 改寫過的問題：例子裡的字 → 現在的字 */
const REWRITTEN: Array<[RegExp | string, string]> = [
  ['，例如 2026-10-07T16:30:00.000Z', ' YYYY-MM-DDTHH:mm:ss.sssZ'],
  ['，例如 2026-10-08', ' YYYY-MM-DD'],
  ['市場不在清單：', '市場的鍵必須是小寫的識別：'],
  ['名稱不在清單：intrest', '名稱不在清單：intrest，位置 0'],
  ['必須是 1 到 9999 的整數', '必須是介於 1 到 9999 的整數'],
  ['上層繞回自己', '上層不能是自己或自己底下的科目'],
  [/（位置 (\d+)）/g, '，位置 $1'],
]

/** 型別寫明、例子沒有的檢查：說明、種類、內容與交回的問題 */
const TYPED: Array<[string, WriteKind, Record<string, unknown>, string[]]> = [
  ['交易的識別是數字', 'entry', { ...validEntryOf(), id: 5 }, ['識別必須是字串']],
  ['交易的備註是數字', 'entry', { ...validEntryOf(), note: 5 }, ['備註必須是字串']],
  ['科目的識別是數字', 'node', { id: 5, name: '新的科目', up: 'assets' }, ['識別必須是字串']],
  ['科目的名稱是數字', 'node', { id: 'n9', name: 5, up: 'assets' }, ['名稱必須是字串']],
  [
    '科目的封存是字串',
    'node',
    { hidden: 'yes', id: 'n9', name: '新的科目', up: 'assets' },
    ['封存必須是「是」或「否」'],
  ],
  [
    '徽章的底形不在清單',
    'node',
    nodeWith({ base: 'blob', hue: 'teal', main: 'ph:bank' }),
    ['徽章：底形不在清單：blob'],
  ],
  [
    '徽章的主體沒有寫圖示集',
    'node',
    nodeWith({ hue: 'teal', main: 'bank' }),
    ['徽章：主體必須是「圖示集:名稱」的寫法：bank'],
  ],
  [
    '徽章的主色不在色票',
    'node',
    nodeWith({ hue: 'gold', main: 'ph:bank' }),
    ['徽章：主色不在清單：gold'],
  ],
  [
    '徽章的輔色不在色票',
    'node',
    nodeWith({ hue: 'teal', main: 'ph:bank', secondary: 'gold' }),
    ['徽章：輔色不在清單：gold'],
  ],
  [
    '徽章的裝飾不在清單',
    'node',
    nodeWith({ hue: 'teal', main: 'ph:bank', trim: 'halo' }),
    ['徽章：裝飾不在清單：halo'],
  ],
  ['單位的代號是數字', 'unit', { code: 5, decimals: 0, name: '點數' }, ['代號必須是字串']],
  ['單位的代號只有空白', 'unit', { code: ' ', decimals: 0, name: '點數' }, ['代號必須填寫']],
  [
    '指到市場的單位的市場是空的',
    'unit',
    { code: 'APP', decimals: 0, market: '', name: 'AppLovin', symbol: 'APP' },
    ['市場必須填寫'],
  ],
  [
    '指到市場的單位的市場上的代號是空的',
    'unit',
    { code: 'APP', decimals: 0, market: 'us', name: 'AppLovin', symbol: '' },
    ['市場上的代號必須填寫'],
  ],
  ['單位的名稱是數字', 'unit', { code: 'PT', decimals: 0, name: 5 }, ['名稱必須是字串']],
  ['規則的識別是數字', 'rule', { ...monthlyRuleOf(), id: 5 }, ['識別必須是字串']],
  ['規則的名稱是數字', 'rule', { ...monthlyRuleOf(), name: 5 }, ['名稱必須是字串']],
  [
    '階段的參數有數字',
    'rule',
    monthlyRuleOf({ vars: ['kwh', 5] }),
    ['第 1 個階段：參數的名稱必須是字串的清單'],
  ],
  [
    '範本的明細取的名字是數字',
    'rule',
    monthlyRuleOf({}, { name: 5 }),
    ['第 1 個階段第 1 筆明細：取的名字必須是字串'],
  ],
  [
    '鏡頭的識別是數字',
    'lens',
    { id: 5, in: 'TWD', name: '測試', take: 'sum(amount)' },
    ['識別必須是字串'],
  ],
  [
    '鏡頭的名稱是數字',
    'lens',
    { id: 'z', in: 'TWD', name: 5, take: 'sum(amount)' },
    ['名稱必須是字串'],
  ],
  [
    '鏡頭的 take 是數字',
    'lens',
    { id: 'z', in: 'TWD', name: '測試', take: 5 },
    ['take 必須是一句算式，或名稱對算式'],
  ],
]

/** 刪除時還有誰用到的問題的開頭 */
const STILL_USED = '仍有其他項目在使用它：'

/** 真的寫入 */
const REAL: WriteImpl = { add, mergeNode, remove, removeRule, renameTag, update }

/** 沿用的結果的性質跑幾本帳，每一本四十步：每一步重新檢查整本帳兩次，跑滿三百本時整個 utils 一起跑會超過十秒 */
const KEPT_SEEDS = 100

/** 不繞圈的性質跑幾本帳，每一本三十次寫入 */
const LOOP_SEEDS = 3000

/** 寫入收的鏡頭的定律試幾次：收下的鏡頭在小帳本上求值 */
const LENS_TRIES = 8000

/** 不繞圈的隨機的日由這一天起 */
const FIRST = dayNumber('2020-01-01')

/** 不繞圈的隨機的日到這一天為止 */
const LAST = dayNumber('2030-12-31')

/** 寫入收的鏡頭的定律換上去的數字 */
const NUMS = [0, -1, 1.5, 1e9, 2, 12, NaN, 1e308]

/** 寫入收的鏡頭的定律換上去的別種形狀 */
const ODD: unknown[] = [null, true, 5, 'x', [], {}, [[]], [null], { x: 1 }]

/**
 * 一筆合格的交易：活存付給娛樂。
 * @returns 交易的內容
 */
function validEntryOf(): Record<string, unknown> {
  return {
    at: '2026-12-07T03:00:00.000Z',
    id: 't9',
    lines: [{ amount: 100, from: 'bank', to: 'fun', unit: 'TWD' }],
    note: '測試',
  }
}

/**
 * 帶著徽章的一個新的科目。
 * @param badge 徽章
 * @returns 科目的內容
 */
function nodeWith(badge: Record<string, unknown>): Record<string, unknown> {
  return { badge, id: 'n9', name: '新的科目', up: 'assets' }
}

/**
 * 一條每月一期的規則：階段與範本的明細多幾個欄位。
 * @param phase 階段多的欄位
 * @param line 範本的明細多的欄位
 * @returns 規則的內容
 */
function monthlyRuleOf(
  phase: Record<string, unknown> = {},
  line: Record<string, unknown> = {},
): Record<string, unknown> {
  const template = { amount: 1, from: 'bank', to: 'fun', unit: 'TWD', ...line }
  return {
    id: 'r9',
    name: '測試',
    phases: [{ lines: [template], rrule: 'FREQ=MONTHLY', since: '2026-12-01', ...phase }],
  }
}

/**
 * 例子的問題換成現在的字。
 * @param texts 例子裡的字
 * @returns 改寫過的字
 */
function rewritten(texts: string[]): string[] {
  return texts.map((t) => REWRITTEN.reduce((s, [from, to]) => s.replace(from, to), t))
}

/**
 * 新增進帳本，交回問題時拋出錯誤。
 * @param ledger 帳本
 * @param kind 種類
 * @param body 內容
 * @returns 新的帳本
 * @throws 新增交回問題時
 */
function added(ledger: Ledger, kind: ItemKind, body: unknown): Ledger {
  const r = add(ledger, kind, body)
  if ('problems' in r) throw new Error(`refused: ${r.problems.map(say).join()}`)
  return r.ledger
}

/**
 * 一份清單裡每一樣東西的問題。
 * @param ledger 帳本
 * @param kind 種類
 * @param list 東西
 * @returns 每一個問題寫成「識別：問題」
 */
function listProblems(ledger: Ledger, kind: ItemKind, list: unknown[]): string[] {
  return list.flatMap((x) => {
    const id = isRecord(x) ? x[KINDS[kind].key] : undefined
    return problemsOf(ledger, kind, x).map((p) => `${String(id)}：${say(p)}`)
  })
}

/**
 * 只看那一樣東西自己有沒有變的整本的檢查：它讀過的別的東西變了，沿用上一次的結果。
 * @returns 整本的檢查
 */
function staleOf(): (ledger: Ledger) => string[] {
  const kept = new WeakMap<object, Message[]>()
  return (ledger) => {
    const out: string[] = []
    for (const kind of WRITE_KINDS) {
      if (kind === 'ledger') continue
      const list: unknown = ledger[KINDS[kind].list]
      for (const x of Array.isArray(list) ? list : []) {
        if (!isRecord(x)) continue
        const problems = kept.get(x) ?? problemsOf(ledger, kind, x)
        kept.set(x, problems)
        for (const p of problems) out.push(`${kind} ${String(x[KINDS[kind].key])}：${say(p)}`)
      }
    }
    return out
  }
}

/**
 * 硬放進去的帳本：不經過檢查，刪除一樣東西，或把一樣東西換成別的內容。
 * @param ledger 帳本
 * @param random 亂數的來源
 * @returns 新的帳本，挑到的那一種沒有東西時是原來的
 */
function forcedOf(ledger: Ledger, random: Random): Ledger {
  const below = (n: number): number => Math.floor(random() * n)
  const choose = <T>(list: readonly T[]): T | undefined => list[below(list.length)]
  const kind = choose(['node', 'unit', 'rule', 'lens', 'entry'] as const)
  const drop = (): boolean => random() < 0.5
  switch (kind) {
    case 'node': {
      const x = choose(ledger.nodes)
      if (!x) return ledger
      if (drop()) return { ...ledger, nodes: ledger.nodes.filter((y) => y !== x) }
      const up = choose(ledger.nodes)?.id ?? null
      return { ...ledger, nodes: ledger.nodes.map((y) => (y === x ? { ...x, up } : y)) }
    }
    case 'unit': {
      const x = choose(ledger.units)
      if (!x) return ledger
      if (drop()) return { ...ledger, units: ledger.units.filter((y) => y !== x) }
      const decimals = below(3)
      return { ...ledger, units: ledger.units.map((y) => (y === x ? { ...x, decimals } : y)) }
    }
    case 'rule': {
      const x = choose(ledger.rules)
      if (!x) return ledger
      if (drop()) return { ...ledger, rules: ledger.rules.filter((y) => y !== x) }
      return {
        ...ledger,
        rules: ledger.rules.map((y) => (y === x ? { ...x, until: '1999-01-01' } : y)),
      }
    }
    case 'lens': {
      const x = choose(ledger.lenses)
      if (!x) return ledger
      if (drop()) return { ...ledger, lenses: ledger.lenses.filter((y) => y !== x) }
      const unit = choose(ledger.units)?.code ?? ''
      const take = `result("${choose(ledger.lenses)?.id ?? ''}")`
      const lens = { id: x.id, in: unit, name: x.name, take }
      return { ...ledger, lenses: ledger.lenses.map((y) => (y === x ? lens : y)) }
    }
    case 'entry': {
      const x = choose(ledger.entries)
      if (!x) return ledger
      if (drop()) return { ...ledger, entries: ledger.entries.filter((y) => y !== x) }
      return {
        ...ledger,
        entries: ledger.entries.map((y) => (y === x ? { ...x, rule: 'nobody' } : y)),
      }
    }
    default:
      return ledger
  }
}

/**
 * 整本的檢查沿用上一次的結果時，和整本帳重新檢查一次相同：一串寫入的每一步，收下的帳本與硬放進去的不合格的帳本都比。
 * @param whole 要檢查的整本的檢查
 * @returns 第一個反例，都相同時是沒有
 */
function keptChecksCounterexample(whole: (ledger: Ledger) => string[]): string | undefined {
  for (let seed = 1; seed <= KEPT_SEEDS; seed++) {
    const random = randomOf(seed * 31 + 7)
    let ledger = BASE
    for (let step = 0; step < 40; step++) {
      const put = forcedOf(ledger, random)
      for (const [name, b] of [
        ['收下的帳本', ledger],
        ['硬放進去的帳本', put],
      ] as const) {
        const want = recheck(b)
        const got = whole(b)
        if (JSON.stringify(got) !== JSON.stringify(want))
          return `種子 ${seed} 第 ${step + 1} 步，${name}：沿用的結果 ${got.length}，重新檢查 ${want.length}`
      }

      // 接著隨機寫入一步
      const made = randomEveryWrite(ledger, random, REAL, step)
      if (made && 'ledger' in made[1]) ledger = made[1].ledger
    }
  }
  return undefined
}

/**
 * 不看檢查直接放進帳本，再寫成 JSON 讀回來。
 * @param ledger 帳本
 * @param kind 科目或單位
 * @param body 內容
 * @returns 新的帳本
 */
function forcedCopy(ledger: Ledger, kind: 'node' | 'unit', body: Record<string, unknown>): Ledger {
  return copied<Ledger>(forced(ledger, kind, body))
}

/**
 * 往上的路：由自己到最上層，走超過科目的個數時繞了一圈。
 * @param nodes 科目
 * @param id 科目的識別
 * @returns 每一個科目，繞圈時是沒有
 */
function acyclicPathOf(nodes: LedgerNode[], id: string): LedgerNode[] | undefined {
  const by = new Map(nodes.map((n) => [n.id, n]))
  const path: LedgerNode[] = []
  for (let n = by.get(id); n; n = n.up === null ? undefined : by.get(n.up)) {
    path.push(n)
    if (path.length > nodes.length) return undefined
  }
  return path
}

/**
 * 自訂的單位的計價有沒有繞圈：每一筆定價都算一條路。
 * @param ledger 帳本
 * @returns 繞圈時是 true
 */
function pricingLoops(ledger: Ledger): boolean {
  const quotes = new Map(ledger.units.map((u) => [u.code, (u.pricing ?? []).map((p) => p.quote)]))
  return ledger.units.some((u) => {
    const seen = new Set<string>()
    const todo = [...(quotes.get(u.code) ?? [])]
    for (let c = todo.pop(); c !== undefined; c = todo.pop()) {
      if (c === u.code) return true
      if (seen.has(c)) continue
      seen.add(c)
      todo.push(...(quotes.get(c) ?? []))
    }
    return false
  })
}

/**
 * 真的寫入：新增或修改。
 * @param ledger 帳本
 * @param op 新增或修改
 * @param kind 科目或單位
 * @param body 內容
 * @returns 寫入的結果
 */
function realWrite(
  ledger: Ledger,
  op: 'add' | 'update',
  kind: 'node' | 'unit',
  body: Record<string, unknown>,
): AddResult | WriteResult {
  return op === 'add' ? add(ledger, kind, body) : update(ledger, kind, body)
}

/**
 * 交回的每一個問題都是繞圈。
 * @param r 寫入的結果
 * @returns 有問題而且每一個都是繞圈時是 true
 */
function onlyLoops(r: AddResult | WriteResult): boolean {
  return (
    'problems' in r && r.problems.length > 0 && r.problems.every((p) => say(p).includes('繞回'))
  )
}

/**
 * 不繞圈：任何一串寫入之後，科目往上走都會到頂、自訂的單位沿著計價的單位走不回到自己，只因為繞圈被退回的寫入寫進去真的會繞圈。
 * @param write 要檢查的寫入
 * @returns 第一個反例，都成立時是沒有
 */
function loopCounterexample(write: NodeUnitWrite): string | undefined {
  for (let seed = 1; seed <= LOOP_SEEDS; seed++) {
    const random = randomOf(seed)
    const int = (a: number, b: number): number => intBetween(random, a, b)
    const value = (): number => Number((10 ** (random() * 6 - 3)).toPrecision(4))
    let ledger = emptyLedger()
    for (let step = 0; step < 30; step++) {
      const isNode = random() < 0.5
      const ids = isNode
        ? ledger.nodes.map((n) => n.id)
        : ledger.units.filter((u) => !u.market).map((u) => u.code)
      const fresh = !ids.length || random() < 0.35
      const id = fresh ? `${isNode ? 'n' : 'P'}${ids.length}` : pick(random, ids)
      const kind = isNode ? 'node' : 'unit'
      const body: Record<string, unknown> = isNode
        ? {
            id,
            name: id,
            up: random() < 0.15 ? null : pick(random, [...ledger.nodes.map((n) => n.id), id]),
          }
        : {
            code: id,
            decimals: 0,
            name: id,
            pricing: Array.from({ length: int(1, 2) }, (_, k) => {
              const since = k ? { since: dayText(int(FIRST, LAST)) } : {}
              const amount = value()
              const quote = pick(random, [...ledger.units.map((u) => u.code), id])
              return { ...since, quote, value: amount }
            }),
          }
      const r = write(ledger, fresh ? 'add' : 'update', kind, body)

      // 只因為繞圈被退回的，寫進去要真的繞圈
      if ('ledger' in r) ledger = r.ledger
      else if (onlyLoops(r)) {
        const f = forcedCopy(ledger, kind, body)
        const loops = isNode ? f.nodes.some((n) => !acyclicPathOf(f.nodes, n.id)) : pricingLoops(f)
        if (!loops) return `${JSON.stringify(body)} 因為繞圈被退回，寫進去卻沒有繞圈`
      }

      // 收下的帳本不繞圈
      const stuck = ledger.nodes.find((n) => !acyclicPathOf(ledger.nodes, n.id))
      if (stuck) return `種子 ${seed} 第 ${step + 1} 次寫入之後，科目 ${stuck.id} 往上走不到頂`
      if (pricingLoops(ledger)) return `種子 ${seed} 第 ${step + 1} 次寫入之後，計價繞回自己`
    }
  }
  return undefined
}

/**
 * 換掉鏡頭的一處：換成別的字、別的數字、別種形狀，或少一個鍵。
 * @param random 亂數的來源
 * @param value 鏡頭的一部分
 * @param pool 換上去的字
 * @returns 換過的值
 */
function mutated(random: Random, value: unknown, pool: string[]): unknown {
  if (random() < 0.06) return pick(random, ODD)
  if (Array.isArray(value)) {
    const i = Math.floor(random() * (value.length + 1))
    return random() < 0.15 ? [] : value.map((x, k) => (k === i ? mutated(random, x, pool) : x))
  }
  if (isRecord(value)) {
    const keys = Object.keys(value)
    if (!keys.length) return value
    const k = pick(random, keys)
    return random() < 0.1
      ? Object.fromEntries(Object.entries(value).filter(([q]) => q !== k))
      : { ...value, [k]: mutated(random, value[k], pool) }
  }
  if (typeof value === 'number') return pick(random, NUMS)
  return typeof value === 'string' ? pick(random, pool) : value
}

/**
 * 檢查收下的內容當成鏡頭。
 * @param _body 內容
 * @param problems 檢查的問題
 * @returns 沒有問題時是 true
 */
function isAccepted(_body: unknown, problems: Message[]): _body is Lens {
  return problems.length === 0
}

/**
 * 寫入收的鏡頭，求值一定有結果：把現有的鏡頭一處一處改掉，寫入收的拿去求值都有結果。
 * @returns 第一個反例，都成立時是沒有
 */
function lensCounterexample(): string | undefined {
  const random = randomOf(20261209 + 9)
  const sources: Lens[] = [...EXAMPLE_LENSES, ...USER_LENSES, ...EXTRA_LENSES, ...BUILTIN].filter(
    (l) => !hasParams(l),
  )
  const ledger = lensLedger()
  const today = dayNumber(LENS_TODAY)

  // 換上去的字：鏡頭裡出現過的每一個字，加上幾個寫錯的
  const strings = new Set<string>()
  const collect = (v: unknown): void => {
    if (typeof v === 'string') strings.add(v)
    else if (typeof v === 'object' && v !== null) Object.values(v).forEach(collect)
  }
  sources.forEach(collect)
  const extra = [
    'level:1.5',
    'level:x',
    'level:-1',
    'level:',
    '',
    ' ',
    'x',
    '9999-99-99',
    '2026-02-30',
  ]
  const pool = [...strings, ...extra]

  // 每一次改一到兩處
  for (let i = 0; i < LENS_TRIES; i++) {
    let x: Record<string, unknown> = { ...pick(random, sources) }
    for (let k = 0, n = 1 + Math.floor(random() * 2); k < n; k++) {
      const key = pick(
        random,
        Object.keys(x).filter((q) => q !== 'id' && q !== 'name'),
      )
      x = { ...x, [key]: mutated(random, x[key], pool) }
    }
    const m = { ...x, id: 'fuzz' }
    const problems = problemsOf(ledger, 'lens', m, BUILTIN)
    if (!isAccepted(m, problems)) continue
    const book = bookOf({ ...ledger, lenses: [...ledger.lenses, m] }, LENS_TZ, lensMarket())
    try {
      makeEvaluator(book, BUILTIN, today, (h) => duesOf(book, today, h)).resultOf(m)
    } catch (e) {
      return `${String(e)}：${JSON.stringify(m)}`
    }
  }
  return undefined
}

describe('check.ts', () => {
  describe('itemsOf', () => {
    it('每一種東西 → 帳本裡那一份清單，照帳本裡的順序', () => {
      expect([
        itemsOf(BASE, 'entry'),
        itemsOf(BASE, 'node'),
        itemsOf(BASE, 'unit'),
        itemsOf(BASE, 'source'),
        itemsOf(BASE, 'rule'),
        itemsOf(BASE, 'lens'),
      ]).toEqual([BASE.entries, BASE.nodes, BASE.units, BASE.sources, BASE.rules, BASE.lenses])
    })

    it('同一本帳 → 交回帳本裡的同一份清單', () => {
      expect(itemsOf(BASE, 'entry')).toBe(BASE.entries)
    })
  })

  describe('itemIdOf', () => {
    it('每一種東西 → 那一種當成識別的欄位', () => {
      const [entry] = BASE.entries
      const [unit] = BASE.units
      const [source] = BASE.sources
      expect([
        entry && itemIdOf('entry', entry),
        unit && itemIdOf('unit', unit),
        source && itemIdOf('source', source),
      ]).toEqual([entry?.id, unit?.code, source?.key])
    })
  })

  describe('bodyIdOf', () => {
    it('一筆資料 → 那一種當成識別的欄位的值，一筆資料以外的值 → 沒有', () => {
      expect([
        bodyIdOf('unit', { code: 'TWD' }),
        bodyIdOf('source', { key: 'tw' }),
        bodyIdOf('entry', { code: 'TWD' }),
        bodyIdOf('entry', 'e1'),
      ]).toEqual(['TWD', 'tw', undefined, undefined])
    })
  })

  describe('problemsOf', () => {
    for (const c of X.checks) {
      const act = c.remove !== undefined ? '刪除' : (c.op && ACTS[c.op]) || '新增或修改'
      it(`${act}${NAMES[writeKindOf(c.kind)]}：${c.say} → 交回的問題和例子相同`, () => {
        const from = c.given ? added(BASE, itemKindOf(c.given.kind), c.given.body) : BASE
        const r =
          c.remove !== undefined
            ? remove(from, itemKindOf(c.kind), c.remove)
            : written(from, writeKindOf(c.kind), c.body, c.op)
        expect(problemTexts(r)).toEqual(rewritten(c.problems))
      })
    }

    // 型別寫明、例子沒有的每一條檢查
    for (const [title, kind, body, want] of TYPED)
      it(`${title} → 交回${want.join('、')}`, () => {
        expect(problemsOf(BASE, kind, body).map(say)).toEqual(want)
      })

    it('型別寫明的每一個欄位都合格，參數與算式用中文的名稱 → 沒有問題', () => {
      const badge = { base: 'shield', hue: 'teal', main: 'ph:bank', secondary: 'ink', trim: 'star' }
      expect([
        problemsOf(BASE, 'entry', validEntryOf()),
        problemsOf(BASE, 'node', { ...nodeWith(badge), hidden: true }),
        problemsOf(BASE, 'rule', monthlyRuleOf({ vars: ['kwh'] }, { name: 'i' })),
        problemsOf(
          BASE,
          'rule',
          monthlyRuleOf({ vars: ['單價', '數量'] }, { amount: '單價 * 數量' }),
        ),
      ]).toEqual([[], [], [], []])
    })

    it('啟用的自訂資料源宣告了市場 → 指到那個市場的代號照宣告的寫法；停用時只看鍵；宣告的市場不合格的資料源寫是第幾個', () => {
      const declared = {
        key: 'hoya:a.example',
        markets: [{ key: 'jp', name: '東京', symbol: '[0-9]{4}' }],
        on: true,
        rank: 9,
        url: 'https://a.example',
      }
      const unit = (symbol: string): Record<string, unknown> => ({
        code: 'TOYOTA',
        decimals: 0,
        market: 'jp',
        name: 'Toyota',
        symbol,
      })
      const on = { ...BASE, sources: [...BASE.sources, declared] }
      const off = { ...BASE, sources: [...BASE.sources, { ...declared, on: false }] }
      expect([
        problemsOf(on, 'unit', unit('7203')).map(say),
        problemsOf(on, 'unit', unit('ABC')).map(say),
        problemsOf(off, 'unit', unit('ABC')).map(say),
        problemsOf(BASE, 'source', { ...declared, markets: [{ key: 'us', name: 'x', symbol: '.' }] }).map(
          say,
        ),
      ]).toEqual([
        [],
        ['市場上的代號必須是符合 [0-9]{4} 的寫法：ABC'],
        [],
        ['宣告的第 1 個市場要有小寫的鍵、名稱與讀得懂的代號的寫法，鍵不和其他市場重複'],
      ])
    })

    it('帳本裡的每一個鏡頭 → 都有 in', () => {
      expect(BASE.lenses.filter((l) => !l.in).map((l) => l.id)).toEqual([])
    })

    it('內建的鏡頭的識別 → 都以 @ 開頭，帳本裡的鏡頭沒有一個以 @ 開頭', () => {
      expect(BUILTIN.filter((l) => !l.id.startsWith('@')).map((l) => l.id)).toEqual([])
      expect(BASE.lenses.filter((l) => l.id.startsWith('@')).map((l) => l.id)).toEqual([])
    })

    it('交易的例子的交易、科目與單位 → 都通過檢查', () => {
      const E = examples.examples
      const ledger: Ledger = {
        ...BASE,
        entries: E.cases.map((c) => c.entry),
        lenses: [],
        nodes: E.nodes,
        rules: [],
        units: E.units,
      }
      expect([
        ...listProblems(ledger, 'entry', ledger.entries),
        ...listProblems(ledger, 'node', ledger.nodes),
        ...listProblems(ledger, 'unit', ledger.units),
      ]).toEqual([])
    })

    it('科目與單位的例子的科目、有定價的單位與明細 → 都通過檢查', () => {
      const E = examples.examples2
      const ledger = copied<Ledger>({
        ...BASE,
        entries: E.worth.entries,
        lenses: [],
        nodes: E.nodes,
        rules: [],
        unit: E.unit,
        units: E.units,
      })
      expect([
        ...listProblems(ledger, 'node', ledger.nodes),
        ...listProblems(ledger, 'unit', ledger.units),
        ...listProblems(ledger, 'entry', ledger.entries),
      ]).toEqual([])
    })

    it('鏡頭的例子與補測的鏡頭 → 都通過檢查', () => {
      const E = examples.examples
      const ledger: Ledger = { ...BASE, lenses: [], nodes: E.nodes, rules: [], units: E.units }
      const lenses = [...examples.examples3.lenses, ...examples.examples3.extra].map((x) => x.lens)
      expect(listProblems(ledger, 'lens', lenses)).toEqual([])
    })

    it('規則的例子的規則、交易、科目與寫入的例子的鏡頭 → 都通過檢查', () => {
      expect([
        ...listProblems(BASE, 'rule', BASE.rules),
        ...listProblems(BASE, 'entry', BASE.entries),
        ...listProblems(BASE, 'node', BASE.nodes),
        ...listProblems(BASE, 'lens', BASE.lenses),
      ]).toEqual([])
    })

    it('隨機的一串新增與修改科目和單位 → 科目往上走都到頂，計價走不回自己，因為繞圈退回的寫進去真的繞圈', () => {
      expect(loopCounterexample(realWrite)).toBeUndefined()
    })

    it('寫入不看繞圈 → 找得到反例', () => {
      const blind: NodeUnitWrite = (ledger, op, kind, body) => {
        const r = realWrite(ledger, op, kind, body)
        return onlyLoops(r) ? { ledger: forcedCopy(ledger, kind, body) } : r
      }
      expect(loopCounterexample(blind)).toBeDefined()
    })

    it('定價只看有沒有以自己計價 → 找得到反例', () => {
      const shallow: NodeUnitWrite = (ledger, op, kind, body) => {
        const r = realWrite(ledger, op, kind, body)
        const pricing: unknown = body.pricing
        const self =
          Array.isArray(pricing) && pricing.some((p) => isRecord(p) && p.quote === body.code)
        return kind === 'unit' && onlyLoops(r) && !self
          ? { ledger: forcedCopy(ledger, kind, body) }
          : r
      }
      expect(loopCounterexample(shallow)).toBeDefined()
    })

    it('現有的鏡頭改掉一兩處，寫入收下的 → 求值都有結果', () => {
      expect(lensCounterexample()).toBeUndefined()
    })
  })

  describe('ledgerProblems', () => {
    it('帳本的鍵 → 設定與每一種東西的清單', () => {
      const lists = Object.values(KINDS).map((k) => k.list)
      expect([...LEDGER_KEYS].sort()).toEqual([...SETTINGS, ...lists].sort())
    })

    it('寫入的例子的帳本 → 只有帳本的鍵，整本合格', () => {
      expect(Object.keys(BASE).sort()).toEqual([...LEDGER_KEYS].sort())
      expect(ledgerProblems(BASE)).toEqual([])
    })

    it('帳本多一個鍵、少一個設定 → 指出那一個鍵', () => {
      const rest = Object.fromEntries(Object.entries(BASE).filter(([k]) => k !== 'level'))
      expect(wholeProblemsOf(copied<Ledger>({ ...BASE, bars: {} }))).toEqual([
        'ledger ：帳本不能有這個鍵：bars',
      ])
      expect(ledgerProblems(rest).map((p) => say(p.problem))).toEqual([
        '缺少欄位：level',
        '類別的層必須是 1 以上的整數',
      ])
    })

    it('少了一份清單或帳本是 null → 帳本缺少清單', () => {
      const rest = Object.fromEntries(Object.entries(BASE).filter(([k]) => k !== 'lenses'))
      expect([ledgerProblems(rest), ledgerProblems(null)]).toEqual([
        [{ id: '', kind: 'ledger', problem: message('problems.listsMissing') }],
        [{ id: '', kind: 'ledger', problem: message('problems.listsMissing') }],
      ])
    })

    it('同一種裡識別重複 → 每一個重複的一個問題', () => {
      const entry = BASE.entries[0]
      if (!entry) throw new Error('missing entry')
      const ledger = { ...BASE, entries: [...BASE.entries, { ...entry }] }
      expect(wholeProblemsOf(ledger)).toEqual([`entry ${entry.id}：識別重複`])
    })

    it('對著內建的鏡頭檢查只有美元的帳本 → 島嶼幣的單位要留在帳本裡；加上新台幣或沒有交內建的鏡頭 → 合格', () => {
      const usd: Ledger = {
        entries: [],
        lenses: [],
        level: 2,
        nodes: [],
        rules: [],
        sources: [],
        unit: 'USD',
        units: [{ code: 'USD', decimals: 2, market: 'fiat', name: '美元', symbol: 'USD' }],
        week: 'MO',
      }
      const twd = { code: 'TWD', decimals: 0, market: 'fiat', name: '新台幣', symbol: 'TWD' }
      expect([
        ledgerProblems(usd, BUILTIN).map((p) => [p.kind, say(p.problem)]),
        ledgerProblems(usd),
        ledgerProblems({ ...usd, units: [...usd.units, twd] }, BUILTIN),
      ]).toEqual([[['ledger', '島嶼幣的單位要留在帳本裡：TWD']], [], []])
    })

    it('一串寫入的每一步，收下的與硬放進去的帳本 → 沿用的結果和重新檢查一次相同', () => {
      expect(keptChecksCounterexample(wholeProblemsOf)).toBeUndefined()
    })

    it('只看那一樣東西自己有沒有變 → 找得到反例', () => {
      expect(keptChecksCounterexample(staleOf())).toBeDefined()
    })
  })

  describe('itemNameOf', () => {
    it('種類與識別 → 種類的名稱與識別，帳本的設定只有名稱', () => {
      expect([itemNameOf('entry', 'm1'), itemNameOf('ledger', '')].map(say)).toEqual([
        '交易 m1',
        '設定',
      ])
    })
  })

  describe('countedOf', () => {
    it('幾個問題 → 每一種的識別不重複地數，設定寫成設定，照第一次出現的順序', () => {
      const problem = message('problems.idRepeated')
      const problems: LedgerProblem[] = [
        { id: 'a', kind: 'entry', problem },
        { id: 'a', kind: 'entry', problem },
        { id: '', kind: 'ledger', problem },
        { id: 'b', kind: 'entry', problem },
        { id: 'q', kind: 'lens', problem },
      ]
      expect(countedOf(problems).map(say)).toEqual(['2 筆交易', '設定', '1 個鏡頭'])
    })

    it('沒有問題 → 空的', () => {
      expect(countedOf([])).toEqual([])
    })
  })

  describe('usersOf', () => {
    for (const c of X.checks.filter((x) => x.problems[0]?.startsWith(STILL_USED)))
      it(`刪除${NAMES[writeKindOf(c.kind)]} ${c.remove}：${c.say} → 和刪除交回的幾樣相同`, () => {
        const got = usersOf(BASE, itemKindOf(c.kind), c.remove ?? '').map(say)
        expect(got.join('、')).toBe((c.problems[0] ?? '').slice(STILL_USED.length))
      })

    it('沒有誰用到的科目 → 空的', () => {
      const ledger = added(BASE, 'node', { id: 'tmp', name: '暫時的科目', up: 'assets' })
      expect(usersOf(ledger, 'node', 'tmp')).toEqual([])
    })

    it('島嶼幣的新台幣 → 對著內建的鏡頭時設定用到它，沒有交內建的鏡頭時沒有誰用到', () => {
      const ledger: Ledger = {
        ...BASE,
        entries: [],
        lenses: [],
        nodes: [],
        rules: [],
        unit: 'USD',
        units: BASE.units.filter((u) => u.code === 'USD' || u.code === 'TWD'),
      }
      expect([
        usersOf(ledger, 'unit', 'TWD', BUILTIN).map(say),
        usersOf(ledger, 'unit', 'TWD'),
      ]).toEqual([['設定'], []])
    })
  })
})
