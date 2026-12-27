/** 值的種類：由算式推出一個鏡頭的值是金額、數量或數，金額只能和金額相加、相減、比大小，金額乘或除以數是金額，金額除以金額是數 */

import type { FormulaTree, Lens, ValueKind } from '@/types/lens'
import type { Message, MessageKey } from '@/types/message'

import { SOURCES } from '@/constants/lens'
import { message } from '@/utils/ledger/message'

import { treeOf } from './formula'
import { sourcesOf } from './lensSpec'
import { whereValues } from './match'

/** 每一種值的名稱在語系裡的鍵：推的時候另外有 0 與字串，0 和每一種都合 */
const KIND_SAY: Record<ValueKind | 'text' | 'zero', MessageKey> = {
  money: 'formula.valueKinds.money',
  number: 'formula.valueKinds.number',
  quantity: 'formula.valueKinds.quantity',
  text: 'formula.valueKinds.text',
  unknown: 'formula.valueKinds.unknown',
  zero: 'formula.valueKinds.zero',
}

/** 值的種類和第一個參數相同的函式 */
const SAME_AS_FIRST = [
  'abs',
  'round',
  'floor',
  'ceil',
  'mean',
  'std',
  'lowest',
  'highest',
  'total',
  'cum',
  'ema',
  'wilder',
  'shift',
  'diff',
  'pmt',
]

/** 參數之間要合得起來、值是數的函式 */
const COMPARED = ['above', 'below', 'cross', 'within']

/**
 * 合在一起是哪一種：0 和每一種都合，推不出來的合起來推不出來，金額和別種對不上。
 * @param a 一種
 * @param b 另一種
 * @returns 合起來的那一種，金額和別種合不起來時是沒有
 */
function unite(
  a: ValueKind | 'text' | 'zero',
  b: ValueKind | 'text' | 'zero',
): ValueKind | 'text' | 'zero' | undefined {
  if (a === 'zero') return b
  if (b === 'zero' || a === b) return a
  if (a === 'unknown' || b === 'unknown') return 'unknown'
  return a === 'money' || b === 'money' ? undefined : 'quantity'
}

/**
 * 一種值的名稱。
 * @param kind 值的種類
 * @returns 名稱
 */
function sayKind(kind: ValueKind | 'text' | 'zero'): Message {
  return message(KIND_SAY[kind])
}

/**
 * 讀一句算式，讀不懂時當成沒有。
 * @param formula 算式
 * @returns 語法樹，讀不懂時是沒有
 */
function treeOrNothing(formula: unknown): FormulaTree | undefined {
  if (typeof formula !== 'string') return undefined
  try {
    return treeOf(formula)
  } catch {
    return undefined
  }
}

/**
 * 一個鏡頭的值是哪一種：金額依求值的單位換算，數量是沒有換算的數字，數是次數、比例與天數。
 * @param lens 鏡頭
 * @param all 每一個鏡頭，讀別的鏡頭時照它的值的種類
 * @param trail 已經走過的鏡頭，讀回它們的推不出來
 * @returns 值的種類與每一個金額和別種混在一起的問題
 */
export function kindOfLens(
  lens: Lens,
  all: readonly Lens[],
  trail: string[] = [],
): { value: ValueKind; problems: Message[] } {
  const problems: Message[] = []
  const byId = (id: string): Lens | undefined => all.find((l) => l.id === id)

  // 讀的事實：from 寫鏡頭時沿用它的來源與篩選
  const from = sourcesOf(lens.from)
  const baseId = from.find((x) => !SOURCES.some((s) => s === x))
  const base = baseId === undefined ? undefined : byId(baseId)
  const sources = base ? sourcesOf(base.from) : from

  // 讀別的鏡頭的結果：篩選挑出的每一個鏡頭的種類合起來
  const other = (id: string): ValueKind => {
    const l = byId(id)
    return !l || trail.includes(id) || id === lens.id
      ? 'unknown'
      : kindOfLens(l, all, [...trail, lens.id]).value
  }
  const shows = [...whereValues(base?.where, 'shows'), ...whereValues(lens.where, 'shows')]
  const read = [
    ...whereValues(base?.where, 'lenses'),
    ...whereValues(lens.where, 'lenses'),
    ...all.filter((l) => shows.includes(l.show || 'number')).map((l) => l.id),
  ]
  let resultKind: ValueKind | 'text' | 'zero' = 'unknown'
  read.forEach((id, i) => {
    resultKind = i === 0 ? other(id) : (unite(resultKind, other(id)) ?? 'unknown')
  })

  // 一句算式的種類：欄的名稱讀前面推出來的，amount 照合計，aim 與 value 照整個鏡頭的值
  const cols = new Map<string, ValueKind | 'text' | 'zero'>()
  const kindOf = (
    t: FormulaTree,
    ctx: { amount?: ValueKind; value?: ValueKind | 'text' | 'zero' },
  ): ValueKind | 'text' | 'zero' => {
    switch (t.kind) {
      case 'number':
        return t.value === 0 ? 'zero' : 'number'
      case 'text':
        return 'text'
      case 'negate':
        return kindOf(t.operand, ctx)
      case 'not':
        kindOf(t.operand, ctx)
        return 'number'
      case 'name': {
        const col = cols.get(t.name)
        if (col) return col
        if (t.name === 'amount')
          return sources.includes('results') ? 'unknown' : (ctx.amount ?? 'quantity')
        if (t.name === 'result') return resultKind
        return t.name === 'aim' || t.name === 'value' ? (ctx.value ?? 'unknown') : 'number'
      }
      case 'binary':
        return binaryKind(t.operator, kindOf(t.left, ctx), kindOf(t.right, ctx))
      case 'call':
        return callKind(t, ctx)
    }
  }

  // 運算子：and 與 or 是數，乘除照金額與數量，其餘兩邊要合得起來
  const binaryKind = (
    operator: string,
    a: ValueKind | 'text' | 'zero',
    b: ValueKind | 'text' | 'zero',
  ): ValueKind | 'text' | 'zero' => {
    if (operator === 'and' || operator === 'or') return 'number'
    if (operator === '*') {
      if (a === 'money' || b === 'money') return a === b ? 'unknown' : 'money'
      if (a === 'unknown' || b === 'unknown') return 'unknown'
      if (a === 'quantity' || b === 'quantity') return a === b ? 'unknown' : 'quantity'
      return 'number'
    }
    if (operator === '/') {
      if (b === 'number' || b === 'zero') return a === 'zero' ? 'number' : a
      if (a === 'unknown' || b === 'unknown') return 'unknown'
      if (a === b) return 'number'
      return a === 'money' && b === 'quantity' ? 'money' : 'unknown'
    }
    const u = unite(a, b)
    if (u === undefined) {
      problems.push(message('problems.moneyMix', { left: sayKind(a), operator, right: sayKind(b) }))
      return 'unknown'
    }
    return operator === '+' || operator === '-' ? u : 'number'
  }

  // 函式：合計照它算的東西，其餘照參數
  const callKind = (
    t: Extract<FormulaTree, { kind: 'call' }>,
    ctx: { amount?: ValueKind; value?: ValueKind | 'text' | 'zero' },
  ): ValueKind | 'text' | 'zero' => {
    const arg = (i: number, c = ctx): ValueKind | 'text' | 'zero' => {
      const a = t.args[i]
      return a ? kindOf(a, c) : 'number'
    }
    const args = (): Array<ValueKind | 'text' | 'zero'> => t.args.map((_, i) => arg(i))
    const same = (xs: Array<ValueKind | 'text' | 'zero'>): ValueKind | 'text' | 'zero' => {
      let out = xs[0] ?? 'number'
      for (const x of xs.slice(1)) {
        const u = unite(out, x)
        if (u === undefined) {
          problems.push(message('problems.moneyMixCall', { kinds: xs.map(sayKind), name: t.name }))
          return 'unknown'
        }
        out = u
      }
      return out
    }
    switch (t.name) {
      case 'sum':
        return arg(0, { ...ctx, amount: 'money' })
      case 'quantity':
        return arg(0, { ...ctx, amount: 'quantity' }) === 'number' ? 'number' : 'quantity'
      case 'count':
        arg(0, { ...ctx, amount: 'quantity' })
        return 'number'
      case 'balance':
        return 'quantity'
      case 'worth':
      case 'cost':
        return 'money'
      case 'asif':
        arg(0)
        return 'money'
      case 'result':
      case 'aim': {
        const id = t.args[0]
        return id?.kind === 'text' ? other(id.value) : 'unknown'
      }
      case 'min':
      case 'max':
        return same(args())
      case 'if':
        arg(0)
        return same([arg(1), arg(2)])
    }
    if (SAME_AS_FIRST.includes(t.name)) {
      t.args.slice(1).forEach((_, i) => arg(i + 1))
      return arg(0)
    }
    if (COMPARED.includes(t.name)) same(args())
    else args()
    return 'number'
  }

  // 每一欄照順序推，值是最後一欄，條件裡的 value 與 aim 照它
  const put = (key: string, formula: unknown): void => {
    const t = treeOrNothing(formula)
    cols.set(key, t ? kindOf(t, {}) : 'unknown')
  }
  const take: unknown = lens.take
  const then: unknown = lens.then
  const test: unknown = lens.test
  if (typeof take === 'object' && take !== null)
    for (const [k, f] of Object.entries(take)) put(k, f)
  else put('value', take)
  for (const step of Array.isArray(then) ? then : [])
    if (typeof step === 'object' && step !== null)
      for (const [k, f] of Object.entries(step)) put(k, f)
  const value = [...cols.values()].at(-1) ?? 'unknown'
  for (const x of Array.isArray(test) ? test : []) {
    const t = Array.isArray(x) ? treeOrNothing(x[0]) : undefined
    if (t) kindOf(t, { value })
  }
  return { problems, value: value === 'zero' ? 'number' : value === 'text' ? 'unknown' : value }
}
