/** 測試用的寫入的帳本：規則的例子加上寫入的例子的單位與鏡頭，例子寫的種類與動作照它寫入，寫入的結果與整本的檢查換成字，不留結果的整本重新檢查，與隨機的一步寫入，一步寫入照寫入的性質的步驟，每一種東西的每一種動作都挑得到，金額與名稱都是虛構的 */

import type { Ledger } from '@/types/ledger'
import type { AddResult, ItemKind, RealizeResult, WriteKind, WriteResult } from '@/types/write'

import { ITEM_KINDS, KINDS, LEDGER_KEYS, SETTINGS } from '@/constants/write'
import { message } from '@/utils/ledger/message'
import { isRecord } from '@/utils/ledger/value'
import { bodyIdOf, ledgerProblems, problemsOf } from '@/utils/write/check'
import { add, update } from '@/utils/write/write'

import examples from './examples.json'
import { below, choose, type Random } from './random'
import { say } from './say'

/** 寫入的做法：真的，或故意弄壞的 */
export interface WriteImpl {
  /** 新增 */
  add: (ledger: Ledger, kind: ItemKind, body: unknown) => AddResult
  /** 修改 */
  update: (ledger: Ledger, kind: WriteKind, body: unknown) => WriteResult
  /** 刪除 */
  remove: (ledger: Ledger, kind: ItemKind, id: string) => WriteResult
  /** 標籤改名 */
  renameTag: (ledger: Ledger, from: string, to: string) => WriteResult
  /** 刪除規則 */
  removeRule: (ledger: Ledger, id: string) => WriteResult
  /** 併入 */
  mergeNode: (
    ledger: Ledger,
    from: string,
    to: string,
    options?: { dropBetween?: boolean },
  ) => WriteResult
}

/** 規則的例子 */
const L4 = examples.examples4

/** 寫入的例子 */
const X5 = examples.examples5

/** 每一種寫入的對象 */
export const WRITE_KINDS: WriteKind[] = [
  'entry',
  'node',
  'unit',
  'source',
  'rule',
  'lens',
  'ledger',
]

/** 隨機的寫入用的標籤 */
export const WRITE_TAGS = ['生活開銷', '旅行', '家用', '公司']

/** 寫入的例子的帳本：規則的例子的科目、單位、交易與規則，加上寫入的例子的單位與鏡頭 */
export const WRITE_LEDGER: Ledger = {
  entries: L4.entries,
  lenses: X5.lenses,
  level: L4.ledger.level,
  nodes: L4.nodes,
  rules: L4.rules,
  sources: [],
  unit: L4.ledger.unit,
  units: [...L4.units, ...X5.units],
  week: 'MO',
}

/**
 * 帳本裡一種東西的清單。
 * @param ledger 帳本
 * @param kind 種類
 * @returns 清單
 */
function listOf(ledger: Ledger, kind: ItemKind): unknown[] {
  const list: unknown = ledger[KINDS[kind].list]
  return Array.isArray(list) ? list : []
}

/**
 * 例子寫的寫入的對象。
 * @param name 種類的名稱
 * @returns 寫入的對象
 * @throws 名稱在寫入的對象以外時
 */
export function writeKindOf(name: string): WriteKind {
  const kind = WRITE_KINDS.find((k) => k === name)
  if (!kind) throw new Error(`unknown kind ${name}`)
  return kind
}

/**
 * 例子寫的帳本裡的一種東西。
 * @param value 例子裡的字
 * @returns 種類
 * @throws 帳本裡沒有這一種東西時
 */
export function itemKindOf(value: unknown): ItemKind {
  const kind = ITEM_KINDS.find((k) => k === value)
  if (!kind) throw new Error(`不知道的種類：${String(value)}`)
  return kind
}

/**
 * 寫入交回的問題換成字。
 * @param r 寫入的結果
 * @returns 每一個問題的字，收下時是空的
 */
export function problemTexts(r: AddResult | RealizeResult | WriteResult): string[] {
  return 'problems' in r ? r.problems.map(say) : []
}

/**
 * 例子的寫入：例子寫了動作照它，其餘的識別在帳本裡時修改，不在時新增。
 * @param ledger 帳本
 * @param kind 種類
 * @param body 內容
 * @param op 例子寫的動作
 * @returns 寫入的結果
 */
export function written(
  ledger: Ledger,
  kind: WriteKind,
  body: unknown,
  op?: string,
): AddResult | WriteResult {
  if (kind === 'ledger') return update(ledger, kind, body)
  const id = isRecord(body) ? body[KINDS[kind].key] : undefined
  const list: unknown = ledger[KINDS[kind].list]
  const exists = Array.isArray(list) && list.some((x) => isRecord(x) && x[KINDS[kind].key] === id)
  return (op ?? (exists ? 'update' : 'add')) === 'add'
    ? add(ledger, kind, body)
    : update(ledger, kind, body)
}

/**
 * 不看檢查直接放進帳本：識別相同的換掉，沒有就加在最後。
 * @param ledger 帳本
 * @param kind 種類
 * @param body 內容
 * @returns 新的帳本
 */
export function forced(ledger: Ledger, kind: ItemKind, body: unknown): Ledger {
  const { key, list } = KINDS[kind]
  const items: unknown = ledger[list]
  const current = Array.isArray(items) ? items : []
  const id = isRecord(body) ? body[key] : undefined
  const next = current.some((x) => isRecord(x) && x[key] === id)
    ? current.map((x) => (isRecord(x) && x[key] === id ? body : x))
    : [...current, body]
  return { ...ledger, [list]: next }
}

/**
 * 整本的檢查的問題寫成「種類 識別：問題」。
 * @param ledger 帳本
 * @returns 每一個問題
 */
export function wholeProblemsOf(ledger: Ledger): string[] {
  return ledgerProblems(ledger).map((p) => `${p.kind} ${p.id}：${say(p.problem)}`)
}

/**
 * 整本帳重新檢查一次：帳本的鍵、每一樣東西各檢查一次、識別在同一種裡不重複與設定，每一次都重新算。
 * @param ledger 帳本
 * @returns 每一個問題寫成「種類 識別：問題」，合格時是空的
 */
export function recheck(ledger: Ledger): string[] {
  const out = Object.keys(ledger)
    .filter((k) => !LEDGER_KEYS.some((x) => x === k))
    .map((k) => `ledger ：${say(message('problems.ledgerKeyUnknown', { key: k }))}`)
  for (const kind of ITEM_KINDS) {
    const seen = new Set<unknown>()
    for (const item of listOf(ledger, kind)) {
      const id = bodyIdOf(kind, item)
      if (seen.has(id)) out.push(`${kind} ${String(id)}：${say(message('problems.idRepeated'))}`)
      seen.add(id)
      for (const p of problemsOf(ledger, kind, item)) out.push(`${kind} ${String(id)}：${say(p)}`)
    }
  }
  const settings = Object.fromEntries(SETTINGS.map((k) => [k, ledger[k]]))
  for (const p of problemsOf(ledger, 'ledger', settings)) out.push(`ledger ：${say(p)}`)
  return out
}

/**
 * 隨機的一步寫入，照寫入的性質的步驟：新增、修改、刪除每一種東西，標籤改名、刪除規則、併入與修改設定裡挑一種。
 * @param ledger 帳本
 * @param random 亂數的來源
 * @param impl 寫入的做法
 * @param step 第幾步，新增的鏡頭的識別用它
 * @returns 動作的名稱與寫入的結果，挑到的動作做不了時是沒有
 */
export function randomEveryWrite(
  ledger: Ledger,
  random: Random,
  impl: WriteImpl,
  step: number,
): [string, AddResult | WriteResult] | undefined {
  const int = (n: number): number => below(random, n)
  const ids = (kind: ItemKind): string[] =>
    listOf(ledger, kind).map((x) => String(bodyIdOf(kind, x)))
  const node = (): string => choose(random, ids('node')) ?? ''
  const unit = (): string => choose(random, ids('unit')) ?? ''
  const lens = (): string => choose(random, ids('lens')) ?? ''
  const tag = (): string => choose(random, WRITE_TAGS) ?? ''

  // 新增與修改的鏡頭：讀明細、讀別的鏡頭、期間在別的鏡頭之後、篩選與換算
  const lenses: Array<() => Record<string, unknown>> = [
    () => ({ take: 'count()' }),
    () => ({ take: 'sum(amount)' }),
    () => ({ take: `result("${lens()}") + 5` }),
    () => ({ take: `result("${lens()}")`, test: [['value > 100', 'good']] }),
    () => ({ from: lens(), take: 'sum(amount)' }),
    () => ({ from: 'results', take: 'sum(result) + 1', where: { lenses: [lens()] } }),
    () => ({ range: { after: { lens: lens(), n: 1, unit: 'month' } }, take: 'count()' }),
    () => {
      const under = node()
      const tags = tag()
      return {
        take: `sum(asif(amount, day, "${unit()}"))`,
        where: { tags: [tags], under: [under] },
      }
    },
  ]
  const lensBody = (): Record<string, unknown> => {
    const make = choose(random, lenses)
    return make ? make() : {}
  }

  // 每一種動作，亂數照動作裡寫的順序取
  const ops: Array<() => [string, AddResult | WriteResult] | undefined> = [
    () => {
      const u = choose(random, ledger.units)
      return ['修改單位的小數位數', impl.update(ledger, 'unit', { ...u, decimals: int(4) })]
    },
    () => {
      const u = choose(
        random,
        ledger.units.filter((x) => !x.market),
      )
      return u
        ? [
            '修改定價',
            impl.update(ledger, 'unit', { ...u, pricing: [{ quote: unit(), value: 2 }] }),
          ]
        : undefined
    },
    () => ['刪除單位', impl.remove(ledger, 'unit', unit())],
    () => {
      const n = choose(random, ledger.nodes)
      return [
        '修改科目的上層',
        impl.update(ledger, 'node', { ...n, up: random() < 0.2 ? null : node() }),
      ]
    },
    () => {
      const n = choose(random, ledger.nodes)
      const rest = Object.fromEntries(Object.entries(n ?? {}).filter(([k]) => k !== 'worth'))
      const body = random() < 0.5 ? rest : { ...rest, worth: choose(random, [0, 0.5, 1]) }
      return ['修改計入比例', impl.update(ledger, 'node', body)]
    },
    () => ['刪除科目', impl.remove(ledger, 'node', node())],
    () => {
      const at = new Date(Date.UTC(2026, int(12), 1 + int(28), int(24))).toISOString()
      const from = node()
      const to = node()
      const amount = int(5000)
      const code = unit()
      const tags = random() < 0.4 ? { tags: [tag()] } : {}
      const line = { amount, from, to, unit: code, ...tags }
      return ['新增交易', impl.add(ledger, 'entry', { at, lines: [line], note: '' })]
    },
    () =>
      ledger.entries.length
        ? ['刪除交易', impl.remove(ledger, 'entry', choose(random, ids('entry')) ?? '')]
        : undefined,
    () => {
      const id = `x${step}_${int(999)}`
      const inUnit = unit()
      return ['新增鏡頭', impl.add(ledger, 'lens', { id, in: inUnit, name: 'x', ...lensBody() })]
    },
    () => {
      const l = choose(random, ledger.lenses)
      if (!l) return undefined
      const inUnit = random() < 0.5 ? l.in : unit()
      const body = { id: l.id, in: inUnit, name: l.name, ...lensBody() }
      return ['修改鏡頭', impl.update(ledger, 'lens', body)]
    },
    () => (ledger.lenses.length ? ['刪除鏡頭', impl.remove(ledger, 'lens', lens())] : undefined),
    () => {
      const r = choose(random, ledger.rules)
      if (!r) return undefined
      const rrule = r.phases[0]?.rrule ? choose(random, ['FREQ=MONTHLY', 'FREQ=WEEKLY']) : undefined
      const phases = r.phases.map((p, i) => (i === 0 && p.rrule ? { ...p, rrule } : p))
      return ['修改規則的週期', impl.update(ledger, 'rule', { ...r, phases })]
    },
    () => {
      if (!ledger.rules.length) return undefined
      return random() < 0.5
        ? ['刪除規則', impl.removeRule(ledger, choose(random, ids('rule')) ?? '')]
        : ['刪除規則', impl.remove(ledger, 'rule', choose(random, ids('rule')) ?? '')]
    },
    () => ['標籤改名', impl.renameTag(ledger, tag(), tag())],
    () => {
      const from = node()
      const to = node()
      return ['併入', impl.mergeNode(ledger, from, to, { dropBetween: random() < 0.5 })]
    },
    () => {
      const code = unit()
      return [
        '修改設定',
        impl.update(ledger, 'ledger', { level: 1 + int(3), unit: code, week: 'MO' }),
      ]
    },
  ]
  return choose(random, ops)?.()
}
