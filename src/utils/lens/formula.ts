/** 算式：讀成語法樹、列出用到的名稱、判斷名稱是事實上的欄位或一段裡的量、檢查參數的個數與種類、求值，與每一個函式的式子和說明 */

import type { CellName, FactName, FormulaTree, FormulaValue, Operator } from '@/types/lens'
import type { Message, MessageKey } from '@/types/message'

import { SERIES, SIGNATURES } from '@/constants/formula'
import { AGG_NAMES } from '@/constants/lens'
import { log, minus, over, plus, power, root, sumOf, times } from '@/utils/ledger/decimal'
import { message, MessageError } from '@/utils/ledger/message'
import { isFiniteNumber } from '@/utils/ledger/value'

/** 事實上的欄位：那一種事實沒有這個欄位時是沒有值 */
const FACT_VARS: FactName[] = [
  'amount',
  'open',
  'high',
  'low',
  'close',
  'volume',
  'result',
  'passed',
  'day',
]

/** 一段裡可以用的量 */
const CELL_VARS: CellName[] = ['aim', 'days', 'elapsed', 'left']

/** 合計的函式：一段裡的事實算成一個值 */
const AGG = new Set(AGG_NAMES)

/** 每一個函式：一般的函式一段一段算，序列的函式看第一段到這一段 */
const FN = new Map<string, (args: Array<number | number[]>) => number | number[]>([
  ['abs', vec(([x = NaN]) => Math.abs(x))],
  ['round', vec(([x = NaN]) => Math.round(x))],
  ['floor', vec(([x = NaN]) => Math.floor(x))],
  ['ceil', vec(([x = NaN]) => Math.ceil(x))],
  ['min', vec((xs) => Math.min(...xs))],
  ['max', vec((xs) => Math.max(...xs))],
  [
    'pmt',
    vec(([p = NaN, r = NaN, n = NaN]) =>
      r === 0 ? over(p, n) : over(times(p, r), minus(1, power(plus(1, r), -n))),
    ),
  ],
  ['if', vec(([c = NaN, a = NaN, b = NaN]) => (truth(c) ? a : b))],
  ['pow', vec(([x = NaN, y = NaN]) => finiteOrNaN(power(x, y)))],
  ['log', vec(([x = NaN]) => (isFiniteNumber(x) && x > 0 ? log(x) : NaN))],
  ['mean', ([s = NaN, n]) => win(s, n, meanOf)],
  ['std', ([s = NaN, n]) => win(s, n, deviationOf)],
  ['lowest', ([s = NaN, n]) => win(s, n, (w) => Math.min(...w))],
  ['highest', ([s = NaN, n]) => win(s, n, (w) => Math.max(...w))],
  ['total', ([s = NaN, n]) => win(s, n, sumOf)],
  ['cum', ([s = NaN]) => running(s, (t, x) => plus(t, isFiniteNumber(x) ? x : 0))],
  ['ema', ([s = NaN, n, start]) => smooth(s, whole(n) ? over(2, n + 1) : NaN, start)],
  [
    'wilder',
    ([s = NaN, n, start]) => (whole(n) ? smooth(s, over(1, n), start, n) : arr(s).map(() => NaN)),
  ],
  ['shift', ([s = NaN, k = 1]) => back(s, k, (_, before) => before)],
  ['diff', ([s = NaN, k = 1]) => back(s, k, minus)],
  ['ratio', ([s = NaN, k = 1]) => back(s, k, (x, b) => (b === 0 ? NaN : minus(over(x, b), 1)))],
  ['cross', ([x = NaN, y = NaN]) => crossOf(arr(x), arr(y))],
  ['above', vec(([x = NaN, y = NaN]) => Number(isFiniteNumber(x) && isFiniteNumber(y) && x > y))],
  ['below', vec(([x = NaN, y = NaN]) => Number(isFiniteNumber(x) && isFiniteNumber(y) && x < y))],
  [
    'within',
    vec(([x = NaN, lo = NaN, hi = NaN]) => Number(isFiniteNumber(x) && x >= lo && x <= hi)),
  ],
  ['since', ([s = NaN]) => sinceOf(arr(s))],
  ['times', ([s = NaN]) => running(s, (t, x) => t + (truth(x) ? 1 : 0))],
  ['streak', ([s = NaN]) => running(s, (t, x) => (truth(x) ? t + 1 : 0))],
])

/** 每一個函式的說明與參數的名稱在語系裡的鍵，第一個是說明，其餘照參數的順序 */
const DOCS = new Map<string, [MessageKey, ...MessageKey[]]>([
  ['abs', ['formula.abs.says', 'formula.abs.param1']],
  ['round', ['formula.round.says', 'formula.round.param1']],
  ['floor', ['formula.floor.says', 'formula.floor.param1']],
  ['ceil', ['formula.ceil.says', 'formula.ceil.param1']],
  ['min', ['formula.min.says', 'formula.min.param1', 'formula.min.param2']],
  ['max', ['formula.max.says', 'formula.max.param1', 'formula.max.param2']],
  ['pmt', ['formula.pmt.says', 'formula.pmt.param1', 'formula.pmt.param2', 'formula.pmt.param3']],
  ['above', ['formula.above.says', 'formula.above.param1', 'formula.above.param2']],
  ['below', ['formula.below.says', 'formula.below.param1', 'formula.below.param2']],
  [
    'within',
    [
      'formula.within.says',
      'formula.within.param1',
      'formula.within.param2',
      'formula.within.param3',
    ],
  ],
  ['if', ['formula.if.says', 'formula.if.param1', 'formula.if.param2', 'formula.if.param3']],
  ['pow', ['formula.pow.says', 'formula.pow.param1', 'formula.pow.param2']],
  ['log', ['formula.log.says', 'formula.log.param1']],
  ['mean', ['formula.mean.says', 'formula.mean.param1', 'formula.mean.param2']],
  ['std', ['formula.std.says', 'formula.std.param1', 'formula.std.param2']],
  ['lowest', ['formula.lowest.says', 'formula.lowest.param1', 'formula.lowest.param2']],
  ['highest', ['formula.highest.says', 'formula.highest.param1', 'formula.highest.param2']],
  ['total', ['formula.total.says', 'formula.total.param1', 'formula.total.param2']],
  ['cum', ['formula.cum.says', 'formula.cum.param1']],
  ['ema', ['formula.ema.says', 'formula.ema.param1', 'formula.ema.param2', 'formula.ema.param3']],
  [
    'wilder',
    [
      'formula.wilder.says',
      'formula.wilder.param1',
      'formula.wilder.param2',
      'formula.wilder.param3',
    ],
  ],
  ['shift', ['formula.shift.says', 'formula.shift.param1', 'formula.shift.param2']],
  ['diff', ['formula.diff.says', 'formula.diff.param1', 'formula.diff.param2']],
  ['ratio', ['formula.ratio.says', 'formula.ratio.param1', 'formula.ratio.param2']],
  ['cross', ['formula.cross.says', 'formula.cross.param1', 'formula.cross.param2']],
  ['since', ['formula.since.says', 'formula.since.param1']],
  ['times', ['formula.times.says', 'formula.times.param1']],
  ['streak', ['formula.streak.says', 'formula.streak.param1']],
  ['sum', ['formula.sum.says', 'formula.sum.param1']],
  ['quantity', ['formula.quantity.says', 'formula.quantity.param1']],
  ['count', ['formula.count.says', 'formula.count.param1']],
  ['entries', ['formula.entries.says']],
  ['balance', ['formula.balance.says']],
  ['worth', ['formula.worth.says']],
  ['cost', ['formula.cost.says']],
  ['result', ['formula.result.says', 'formula.result.param1']],
  ['aim', ['formula.aim.says', 'formula.aim.param1']],
  [
    'asif',
    ['formula.asif.says', 'formula.asif.param1', 'formula.asif.param2', 'formula.asif.param3'],
  ],
])

/**
 * 一個值算成立：有值而且非零。
 * @param x 任何值
 * @returns 成立時是 true
 */
function truth(x: unknown): boolean {
  return isFiniteNumber(x) && x !== 0
}

/**
 * 有限的數原樣交回，其餘是沒有值。
 * @param x 數字
 * @returns 有限的數，算不出來的是 NaN
 */
function finiteOrNaN(x: number): number {
  return Number.isFinite(x) ? x : NaN
}

/**
 * 一個數字當成只有一段的序列。
 * @param s 數字或序列
 * @returns 序列
 */
function arr(s: number | number[]): number[] {
  return typeof s === 'number' ? [s] : s
}

/**
 * 幾段是 1 以上的整數。
 * @param n 任何值
 * @returns 合格時是 true
 */
function whole(n: unknown): n is number {
  return Number.isInteger(n) && typeof n === 'number' && n >= 1
}

/**
 * 一段一段算的函式：參數裡有序列時每一段各算一次，序列短的那一段沒有值。
 * @param f 一段的算法：每一個參數的數字 → 值
 * @returns 參數 → 一個值，或一段一個的序列
 */
function vec(f: (xs: number[]) => number): (args: Array<number | number[]>) => number | number[] {
  return (args) => {
    const n = args.find((x): x is number[] => Array.isArray(x))?.length
    if (n === undefined) return f(args.map((x) => (typeof x === 'number' ? x : NaN)))
    return Array.from({ length: n }, (_, i) =>
      f(args.map((x) => (typeof x === 'number' ? x : (x[i] ?? NaN)))),
    )
  }
}

/**
 * 最近幾段的視窗：幾段沒有填寫時是第一段到這一段，前面不夠幾段或視窗裡有沒有值的那一段時沒有值。
 * @param s 序列
 * @param n 幾段
 * @param f 一個視窗的算法
 * @returns 每一段的值，幾段寫錯時每一段都沒有值
 */
function win(
  s: number | number[],
  n: number | number[] | undefined,
  f: (w: number[]) => number,
): number[] {
  const xs = arr(s)
  if (n !== undefined && !whole(n)) return xs.map(() => NaN)
  return xs.map((_, i) => {
    if (n !== undefined && i + 1 < n) return NaN
    const w = xs.slice(n === undefined ? 0 : i + 1 - n, i + 1)
    return w.some((x) => !isFiniteNumber(x)) ? NaN : f(w)
  })
}

/**
 * 平均。
 * @param w 視窗
 * @returns 十進位的平均
 */
function meanOf(w: number[]): number {
  return over(sumOf(w), w.length)
}

/**
 * 標準差：和平均的差的平方的平均，開根號。
 * @param w 視窗
 * @returns 十進位的標準差
 */
function deviationOf(w: number[]): number {
  const m = meanOf(w)
  return root(meanOf(w.map((x) => times(minus(x, m), minus(x, m)))))
}

/**
 * 由第一段累計到這一段。
 * @param s 序列
 * @param step 累計的算法：到上一段為止的值與這一段 → 到這一段為止的值
 * @returns 每一段累計到那一段的值，由 0 開始
 */
function running(s: number | number[], step: (total: number, x: number) => number): number[] {
  let total = 0
  return arr(s).map((x) => (total = step(total, x)))
}

/**
 * 和往前幾段的那一段一起算：往前沒有那一段時沒有值。
 * @param s 序列
 * @param k 往前幾段
 * @param f 這一段與往前那一段 → 值
 * @returns 每一段的值，幾段寫錯時每一段都沒有值
 */
function back(
  s: number | number[],
  k: number | number[],
  f: (x: number, before: number) => number,
): number[] {
  const xs = arr(s)
  return xs.map((x, i) => (whole(k) && i - k >= 0 ? f(x, xs[i - k] ?? NaN) : NaN))
}

/**
 * 甲由下往上穿過乙：上一段甲不高於乙，這一段甲高於乙。
 * @param xs 甲
 * @param ys 乙
 * @returns 穿過的那一段是 1，其餘是 0
 */
function crossOf(xs: number[], ys: number[]): number[] {
  return xs.map((v, i) =>
    Number(i > 0 && (xs[i - 1] ?? NaN) <= (ys[i - 1] ?? NaN) && v > (ys[i] ?? NaN)),
  )
}

/**
 * 離上一次成立隔了幾段。
 * @param xs 條件的序列
 * @returns 每一段的段數，還沒有成立過時沒有值
 */
function sinceOf(xs: number[]): number[] {
  let last = -1
  return xs.map((x, i) => {
    if (truth(x)) last = i
    return last < 0 ? NaN : i - last
  })
}

/**
 * 平滑：起點是第一個有值的那一段之前的值，沒有值的段略過。
 * @param s 序列
 * @param alpha 這一段的比重
 * @param start 起點，沒有填寫時是第一個有值的那一段，或前幾段的平均
 * @param seedLen 起點沒有填寫時取平均的段數，沒有時以第一個有值的那一段當起點
 * @returns 每一段的值，起點以前沒有值
 */
function smooth(
  s: number | number[],
  alpha: number,
  start: number | number[] | undefined,
  seedLen?: number,
): number[] {
  const xs = arr(s)
  const out = xs.map(() => NaN)
  const first = xs.findIndex(isFiniteNumber)
  if (first < 0) return out

  // 起點：有填寫的，或第一個有值的那一段，或由那一段起幾段的平均當其中最後一段的值
  let prev: number
  let from = first
  if (start !== undefined) prev = typeof start === 'number' ? start : NaN
  else if (seedLen === undefined) prev = xs[first] ?? NaN
  else {
    if (first + seedLen > xs.length) return out
    prev = meanOf(xs.slice(first, first + seedLen))
    out[first + seedLen - 1] = prev
    from = first + seedLen
  }

  // 接著每一段
  for (let i = from; i < xs.length; i++) {
    const x = xs[i]
    if (!isFiniteNumber(x)) continue
    prev = plus(times(alpha, x), times(minus(1, alpha), prev))
    out[i] = prev
  }
  return out
}

/**
 * 運算子算一段：四則是十進位的，除以零沒有值，有一邊沒有值的比較不成立。
 * @param operator 運算子
 * @param x 左邊
 * @param y 右邊
 * @returns 值，比較與 and、or 成立時是 1，其餘是 0
 */
function operate(operator: Operator, x: number, y: number): number {
  switch (operator) {
    case '+':
      return plus(x, y)
    case '-':
      return minus(x, y)
    case '*':
      return times(x, y)
    case '/':
      return y === 0 ? NaN : over(x, y)
    case 'and':
      return Number(truth(x) && truth(y))
    case 'or':
      return Number(truth(x) || truth(y))
  }

  // 比較：有一邊沒有值時不成立
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return 0
  switch (operator) {
    case '<':
      return Number(x < y)
    case '<=':
      return Number(x <= y)
    case '>':
      return Number(x > y)
    case '>=':
      return Number(x >= y)
    case '==':
      return Number(x === y)
    case '!=':
      return Number(x !== y)
  }
}

/**
 * 清單自己的鍵裡一個函式的參數的種類。
 * @param name 函式的名稱
 * @returns 每一個參數的種類，不在清單時是沒有
 */
function signatureKinds(name: string): string[] | undefined {
  return Object.hasOwn(SIGNATURES, name) ? SIGNATURES[name] : undefined
}

/**
 * 參數個數的下限與上限：選填的不算進下限，可以再接的沒有上限。
 * @param name 函式的名稱
 * @returns 下限與上限
 */
function arityOf(name: string): [number, number] {
  const kinds = signatureKinds(name) ?? []
  const open = kinds.at(-1) === '+'
  const fixed = open ? kinds.slice(0, -1) : kinds
  return [fixed.filter((x) => !x.endsWith('?')).length, open ? Infinity : fixed.length]
}

/**
 * 參數的種類的名稱在語系裡的鍵。
 * @param kind 參數的種類，後面可以有 ?
 * @returns 數值、字串、幾段或日的鍵
 */
function kindKey(kind: string): MessageKey {
  if (kind.startsWith('s')) return 'formula.argKinds.s'
  if (kind.startsWith('w')) return 'formula.argKinds.w'
  return kind.startsWith('d') ? 'formula.argKinds.d' : 'formula.argKinds.n'
}

/**
 * 函式用在哪裡：序列的函式在 then，合計與 asif 在 take 與 test，其餘到處。
 * @param name 函式的名稱
 * @returns 用在哪裡的鍵
 */
function whereOf(name: string): MessageKey {
  if (SERIES.includes(name)) return 'formula.places.then'
  return AGG.has(name) || name === 'asif' ? 'formula.places.takeTest' : 'formula.places.anywhere'
}

/**
 * 讀一句算式：數字、雙引號的字串、名稱、函式、四則、比較、and、or、not 與括號。
 * @param source 算式
 * @returns 語法樹
 * @throws 有讀不懂的字、缺少括號或提早結束時
 */
export function treeOf(source: string): FormulaTree {
  // 切成記號：數字、字串、名稱與運算子，記下每一個的位置；名稱由字母或底線開頭，字母包含中文
  const tokens: Array<{
    kind: 'name' | 'number' | 'operator' | 'text'
    value: string
    at: number
  }> = []
  const pattern =
    /\s*(?:(\d+(?:\.\d+)?)|("[^"]*")|([\p{L}_][\p{L}\p{N}_]*)|(<=|>=|==|!=|[-+*/(),<>]))/uy
  let i = 0
  while (/\S/.test(source.slice(i))) {
    pattern.lastIndex = i
    const m = pattern.exec(source)
    if (!m) throw new MessageError(message('problems.formulaAt', { at: i, formula: source }))
    i = pattern.lastIndex
    const [, num, text, name, op] = m
    const raw = num ?? text ?? name ?? op ?? ''
    const at = i - raw.length
    if (num !== undefined) tokens.push({ at, kind: 'number', value: num })
    else if (text !== undefined) tokens.push({ at, kind: 'text', value: text.slice(1, -1) })
    else if (name === 'and' || name === 'or' || name === 'not')
      tokens.push({ at, kind: 'operator', value: name })
    else if (name !== undefined) tokens.push({ at, kind: 'name', value: name })
    else tokens.push({ at, kind: 'operator', value: raw })
  }

  // 由低到高：or、and、not、比較、加減、乘除、負號、一個值
  let p = 0
  const isOp = (v: string): boolean => tokens[p]?.kind === 'operator' && tokens[p]?.value === v
  const eat = (v: string): void => {
    if (!isOp(v)) {
      const at = tokens[p]?.at ?? source.length
      throw new MessageError(
        message('problems.formulaExpected', { at, expected: v, formula: source }),
      )
    }
    p++
  }
  const binary = (next: () => FormulaTree, operators: Operator[]) => (): FormulaTree => {
    let left = next()
    for (;;) {
      const t = tokens[p]
      const operator = t?.kind === 'operator' ? operators.find((o) => o === t.value) : undefined
      if (!operator) return left
      p++
      left = { kind: 'binary', left, operator, right: next() }
    }
  }
  const primary = (): FormulaTree => {
    const t = tokens[p++]
    if (!t) throw new MessageError(message('problems.formulaEnded', { formula: source }))
    if (t.kind === 'number') return { kind: 'number', value: Number(t.value) }
    if (t.kind === 'text') return { kind: 'text', value: t.value }
    if (t.kind === 'name') {
      if (!isOp('(')) return { at: t.at, kind: 'name', name: t.value }
      p++
      const args: FormulaTree[] = []
      if (!isOp(')')) {
        args.push(orTree())
        while (isOp(',')) {
          p++
          args.push(orTree())
        }
      }
      eat(')')
      return { args, at: t.at, kind: 'call', name: t.value }
    }
    if (t.value !== '(')
      throw new MessageError(message('problems.formulaAt', { at: t.at, formula: source }))
    const inner = orTree()
    eat(')')
    return inner
  }
  const unary = (): FormulaTree => {
    if (!isOp('-')) return primary()
    p++
    return { kind: 'negate', operand: unary() }
  }
  const product = binary(unary, ['*', '/'])
  const sum = binary(product, ['+', '-'])
  const compare = binary(sum, ['<', '<=', '>', '>=', '==', '!='])
  const negation = (): FormulaTree => {
    if (!isOp('not')) return compare()
    p++
    return { kind: 'not', operand: negation() }
  }
  const conjunction = binary(negation, ['and'])
  const orTree = binary(conjunction, ['or'])

  // 整句讀完，剩下的記號是讀不懂的
  const tree = orTree()
  const rest = tokens[p]
  if (rest) throw new MessageError(message('problems.formulaAt', { at: rest.at, formula: source }))
  return tree
}

/**
 * 算式裡用到的每一個名稱與函式，照出現的順序。
 * @param tree 語法樹
 * @returns 名稱、位置與是否為函式
 */
export function namesOf(tree: FormulaTree): Array<{ name: string; at: number; call: boolean }> {
  switch (tree.kind) {
    case 'name':
      return [{ at: tree.at, call: false, name: tree.name }]
    case 'call':
      return [{ at: tree.at, call: true, name: tree.name }, ...tree.args.flatMap(namesOf)]
    case 'binary':
      return [...namesOf(tree.left), ...namesOf(tree.right)]
    case 'negate':
    case 'not':
      return namesOf(tree.operand)
    default:
      return []
  }
}

/**
 * 判斷一個名稱是算式裡的函式：一般的函式、序列的函式、合計與 asif。
 * @param name 名稱
 * @returns 是函式時是 true
 */
export function isFunctionName(name: string): boolean {
  return FN.has(name) || AGG.has(name) || name === 'asif'
}

/**
 * 判斷一個名稱是事實上的欄位。
 * @param name 名稱
 * @returns 是事實上的欄位時是 true
 */
export function isFactName(name: string): name is FactName {
  return FACT_VARS.some((v) => v === name)
}

/**
 * 判斷一個名稱是一段裡可以用的量。
 * @param name 名稱
 * @returns 是一段裡可以用的量時是 true
 */
export function isCellName(name: string): name is CellName {
  return CELL_VARS.some((v) => v === name)
}

/**
 * 算式的值算成立：有值而且非零。
 * @param value 算式的值
 * @returns 成立時是 true
 */
export function isTrue(value: FormulaValue | undefined): boolean {
  return truth(value)
}

/**
 * 一個函式的式子：參數的名稱照順序，字串的參數標出字串，選填的加 ?，可以再接的寫成 …。
 * @param name 函式的名稱
 * @returns 式子
 */
export function signatureOf(name: string): Message {
  const [, ...params] = DOCS.get(name) ?? []
  const args = (signatureKinds(name) ?? []).map((kind, i) => {
    if (kind === '+') return message('formula.moreArgs')
    const key = params[i]
    const base = key ? message(key) : message(kindKey(kind))
    const named = kind.startsWith('s') ? message('formula.textArg', { name: base }) : base
    return kind.endsWith('?') ? message('formula.optionalArg', { name: named }) : named
  })
  return message('formula.signature', { args, name })
}

/**
 * 每一個函式的說明：式子、用在哪裡、說明與每一個參數。
 * @returns 每一個函式，照參數的種類的清單的順序
 */
export function describeFunctions(): Array<{
  name: string
  signature: Message
  where: Message
  says: Message
  params: Array<{ name: Message; kind: Message; optional: boolean }>
  more: boolean
}> {
  return Object.keys(SIGNATURES).map((name) => {
    const kinds = signatureKinds(name) ?? []
    const [says = 'formula.argKinds.n', ...params] = DOCS.get(name) ?? []
    return {
      more: kinds.at(-1) === '+',
      name,
      params: kinds
        .filter((k) => k !== '+')
        .map((k, i) => ({
          kind: message(kindKey(k)),
          name: message(params[i] ?? kindKey(k)),
          optional: k.endsWith('?'),
        })),
      says: message(says),
      signature: signatureOf(name),
      where: message(whereOf(name)),
    }
  })
}

/**
 * 檢查一句算式：字串不能用來計算，函式的參數個數與種類，序列、合計與 asif 用在哪裡。
 * @param tree 語法樹
 * @param where 用在哪裡：take、then、test，或規則的範本
 * @returns 每一個問題，不在清單的名稱由別的檢查指出
 */
export function checkFormula(
  tree: FormulaTree,
  where: 'take' | 'template' | 'test' | 'then',
): Message[] {
  const problems: Message[] = []
  const walk = (t: FormulaTree): void => {
    // 運算子的一邊或兩邊
    if (t.kind === 'negate' || t.kind === 'not') {
      if (t.operand.kind === 'text') problems.push(message('problems.textInMath'))
      walk(t.operand)
      return
    }
    if (t.kind === 'binary') {
      if (t.left.kind === 'text' || t.right.kind === 'text')
        problems.push(message('problems.textInOperator', { operator: t.operator }))
      walk(t.left)
      walk(t.right)
      return
    }
    if (t.kind !== 'call') return

    // 函式：規則的範本裡 balance 帶一個科目的識別
    const template = where === 'template' && t.name === 'balance'
    const kinds = template ? ['s'] : signatureKinds(t.name)
    if (!kinds) return
    const [lo, hi] = template ? [1, 1] : arityOf(t.name)
    if (t.args.length < lo || t.args.length > hi) {
      const signature = template
        ? message('formula.signature', { args: [message('formula.argKinds.s')], name: t.name })
        : signatureOf(t.name)
      problems.push(message('problems.arity', { name: t.name, signature }))
    }
    if (SERIES.includes(t.name) && where !== 'then')
      problems.push(message('problems.seriesOnlyThen', { name: t.name }))
    if (AGG.has(t.name) && where !== 'take' && where !== 'test' && !template)
      problems.push(message('problems.aggregateOnlyTakeTest', { name: t.name }))
    if (t.name === 'asif' && where === 'then') problems.push(message('problems.asifOnlyTakeTest'))

    // 每一個參數的種類：可以再接的參數和它前面的那一個同一種
    t.args.forEach((a, i) => {
      const kind =
        (kinds[Math.min(i, kinds.length - 1)] === '+' ? kinds[kinds.length - 2] : kinds[i]) ?? 'n'
      const params = { index: i + 1, name: t.name }
      if (kind.startsWith('s') && a.kind !== 'text')
        problems.push(message('problems.argText', params))
      if ((kind.startsWith('n') || kind.startsWith('w')) && a.kind === 'text')
        problems.push(message('problems.argNumber', params))
      if (kind.startsWith('w') && a.kind === 'number' && !whole(a.value))
        problems.push(message('problems.argWhole', params))
      walk(a)
    })
  }
  walk(tree)
  return problems
}

/**
 * 求值：名稱由環境交出，合計與 asif 交給環境算，其餘的函式在這裡算。
 * @param tree 語法樹
 * @param context 環境
 * @param context.get 名稱 → 值，沒有值時是沒有
 * @param context.agg 合計：函式的名稱與參數 → 值，這裡不能用合計時沒有
 * @param context.asif asif：參數 → 值，這裡不能用 asif 時沒有
 * @param context.template 在規則的範本裡
 * @returns 一個數字、一段一個的序列，或只用來指名的字串
 * @throws 字串用來計算、名稱沒有值、函式不在清單、參數個數不符，或這裡不能用合計與 asif 時
 */
export function ev(
  tree: FormulaTree,
  context: {
    get: (name: string) => FormulaValue | undefined
    agg?: (name: string, args: FormulaTree[]) => FormulaValue
    asif?: (args: FormulaValue[]) => FormulaValue
    template?: boolean
  },
): FormulaValue {
  switch (tree.kind) {
    case 'number':
    case 'text':
      return tree.value
    case 'negate':
    case 'not': {
      const v = ev(tree.operand, context)
      if (typeof v === 'string') throw new MessageError(message('problems.textInMath'))
      return tree.kind === 'negate'
        ? vec(([x = NaN]) => -x)([v])
        : vec(([x]) => Number(!truth(x)))([v])
    }
    case 'binary': {
      const left = ev(tree.left, context)
      const right = ev(tree.right, context)
      if (typeof left === 'string' || typeof right === 'string')
        throw new MessageError(message('problems.textInOperator', { operator: tree.operator }))
      const { operator } = tree
      return vec(([x = NaN, y = NaN]) => operate(operator, x, y))([left, right])
    }
    case 'name': {
      // 事實上的欄位在這一種事實上沒有時是沒有值，其餘的名稱沒有值是寫錯
      const v = context.get(tree.name)
      if (v !== undefined) return v
      if (isFactName(tree.name)) return NaN
      throw new MessageError(message('problems.nameNoValue', { at: tree.at, name: tree.name }))
    }
    case 'call': {
      // 參數的個數
      const { args, name } = tree
      if (signatureKinds(name) && !(context.template && name === 'balance')) {
        const [lo, hi] = arityOf(name)
        if (args.length < lo || args.length > hi)
          throw new MessageError(message('problems.arity', { name, signature: signatureOf(name) }))
      }

      // 合計與 asif 交給環境
      if (AGG.has(name)) {
        if (!context.agg) throw new MessageError(message('problems.aggregateHere', { name }))
        return context.agg(name, args)
      }
      if (name === 'asif') {
        if (!context.asif) throw new MessageError(message('problems.asifHere'))
        return context.asif(args.map((a) => ev(a, context)))
      }

      // 其餘的函式：每一個參數都是數值
      const f = FN.get(name)
      if (!f) throw new MessageError(message('problems.functionUnknown', { at: tree.at, name }))
      const values: Array<number | number[]> = []
      for (const a of args) {
        const v = ev(a, context)
        if (typeof v === 'string') throw new MessageError(message('problems.argsNumber', { name }))
        values.push(v)
      }
      return f(values)
    }
  }
}
