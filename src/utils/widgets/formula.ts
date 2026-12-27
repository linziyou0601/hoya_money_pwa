/** 算式與鍵盤：規則的範本、鏡頭的算什麼、預算的目標值與記帳單的數字都用這一組，打的時候和存下來的長得一樣；算式切成記號、排成畫面上的樣子、判斷算式有沒有內容、寫成一句話，鍵盤打在游標的地方 */

import type { FormulaTyping } from '@/types/app'
import type { Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { KeypadKey } from '@/types/parts'
import type {
  Env,
  FnRowProps,
  FormulaArg,
  FormulaPart,
  FormulaToken,
  FormulaViewOptions,
  PadOptions,
  PadProps,
  SuggestItem,
} from '@/types/widgets'

import { SIGNS } from '@/constants/formula'
import { MAX_DECIMALS } from '@/constants/ledger'
import { SPEC } from '@/constants/lens'
import { describeFunctions } from '@/utils/lens/formula'
import { amountText, decimalsIn } from '@/utils/parts/format'

import { lensName, typedValue } from './shared'

/** 全形的左括號 */
const OPEN = '（'

/** 全形的右括號 */
const CLOSE = '）'

/** 只打數字時鍵盤最上面多的一列：左右括號 */
const PARENS: KeypadKey[] = [
  { key: '(', name: OPEN },
  { key: ')', name: CLOSE },
]

/** 畫面上有短名稱的函式 */
const FN_NAMES = [
  'abs',
  'round',
  'floor',
  'ceil',
  'min',
  'max',
  'pmt',
  'above',
  'below',
  'within',
  'if',
  'pow',
  'log',
  'balance',
  'sum',
  'quantity',
  'count',
  'entries',
  'worth',
  'cost',
  'result',
  'aim',
  'asif',
  'mean',
  'highest',
  'lowest',
  'total',
  'cum',
  'shift',
  'times',
  'streak',
] as const

/** 範本能用的函式：合計以外的函式，加上讀科目餘額的 balance */
const TEMPLATE_FNS = [
  'abs',
  'round',
  'floor',
  'ceil',
  'min',
  'max',
  'pmt',
  'above',
  'below',
  'within',
  'if',
  'pow',
  'log',
  'balance',
]

/** 鏡頭的算什麼能用的函式：比範本多了合計這一種 */
const TAKE_FNS = [
  'sum',
  'count',
  'quantity',
  'entries',
  'balance',
  'worth',
  'cost',
  'result',
  'aim',
  'asif',
  'abs',
  'round',
  'floor',
  'ceil',
  'min',
  'max',
  'above',
  'below',
  'within',
  'if',
  'pow',
  'log',
]

/** 鏡頭的算式裡畫面上有名稱的名稱：事實上的欄位與這一段的量 */
const FACT_NAMES = [
  'value',
  'amount',
  'open',
  'high',
  'low',
  'close',
  'volume',
  'result',
  'passed',
  'day',
  'aim',
  'days',
  'elapsed',
  'left',
] as const

/** 每一種來源的事實有哪些欄位 */
const FACTS_OF: Record<string, string[]> = {
  bars: ['open', 'high', 'low', 'close', 'volume'],
  dues: ['amount'],
  lines: ['amount'],
  results: ['result', 'passed'],
}

/** 這一段的量：每一種來源的鏡頭都能用 */
const PERIOD_NAMES = ['aim', 'days', 'elapsed', 'left']

/** 四則的符號：鍵是打的字 */
const SIGN_OF = new Map<string, string>(Object.entries(SIGNS))

/** 運算子，長的在前面先比 */
const OPS = ['<=', '>=', '==', '!=', '+', '-', '*', '/', '<', '>']

/** 寫成字的運算子 */
const WORD_OPS = new Set(['and', 'or', 'not'])

/** 比較在畫面上的符號 */
const COMPARE: Record<string, string> = {
  '!=': '≠',
  '<': '<',
  '<=': '≤',
  '==': '＝',
  '>': '>',
  '>=': '≥',
}

/**
 * 函式在畫面上的短名稱。
 * @param env 環境
 * @param fn 函式的名稱
 * @param names 名稱的寫法
 * @returns 名稱，沒有短名稱時照名稱的寫法，再沒有時是函式的名稱
 */
function fnLabel(env: Env, fn: string, names: Record<string, string> = {}): string {
  const known = FN_NAMES.find((n) => n === fn)
  return known ? env.say({ key: `widgets.fn.${known}` }) : (names[fn] ?? fn)
}

/**
 * 判斷函式的一個參數指名鏡頭：照鏡頭的寫法的定義。
 * @param fn 函式的名稱
 * @param index 第幾個參數
 * @returns 指名鏡頭時是 true
 */
function isLensArg(fn: string, index: number): boolean {
  const named = Object.hasOwn(SPEC.call, fn) ? SPEC.call[fn] : undefined
  return named?.some(([at, kind]) => at === index && kind === 'lens') ?? false
}

/**
 * 運算子在畫面上的寫法：且、或與比較的符號，四則照共用的符號。
 * @param env 環境
 * @param op 運算子
 * @returns 字
 */
function opText(env: Env, op: string): string {
  if (op === 'and' || op === 'or' || op === 'not') return env.say({ key: `widgets.ops.${op}` })
  return COMPARE[op] ?? formulaText(op)
}

/**
 * 一段算式寫成畫面上的字：讀別的鏡頭的寫成那個鏡頭的名稱，函式與欄位寫成名稱，四則與比較寫成符號。
 * @param env 環境
 * @param text 算式
 * @param nameOf 鏡頭的識別 → 名稱
 * @returns 字
 */
function exprText(env: Env, text: string, nameOf: (id: string) => string): string {
  return formulaLabel(env, text, { lensName: nameOf, names: factNames(env) })
}

/**
 * 只打算式時鍵盤最上面多的一列：函式、左右括號、下一格與全部參數。
 * @param env 環境
 * @returns 每一顆鍵
 */
function formulaKeys(env: Env): KeypadKey[] {
  return [
    {
      hue: 'violet',
      icon: 'ph:function',
      iconOnly: true,
      key: 'fn',
      name: env.say({ key: 'widgets.pad.fn' }),
    },
    ...PARENS,
    {
      icon: 'ph:arrow-line-right',
      iconOnly: true,
      key: 'next',
      name: env.say({ key: 'widgets.pad.next' }),
    },
    {
      hue: 'sky',
      icon: 'ph:list-magnifying-glass',
      iconOnly: true,
      key: 'vars',
      name: env.say({ key: 'widgets.pad.vars' }),
    },
  ]
}

/**
 * 鏡頭的算式裡的名稱在畫面上的寫法：事實上的欄位與這一段的量。
 * @param env 環境
 * @returns 名稱 → 字
 */
export function factNames(env: Env): Record<string, string> {
  return Object.fromEntries(FACT_NAMES.map((n) => [n, env.say({ key: `widgets.names.${n}` })]))
}

/**
 * 畫面上的算式：四則的符號照共用的那一份，和鍵盤上的鍵相同。
 * @param text 打了什麼
 * @returns 字
 */
export function formulaText(text: string): string {
  return [...text].map((c) => SIGN_OF.get(c) ?? c).join('')
}

/**
 * 鏡頭的算式能用的名稱：那一種來源的欄位，加上這一段的量。
 * @param from 來源，沒有給時是明細
 * @returns 每一個名稱
 */
export function lensNamesOf(from: string | string[] | undefined): string[] {
  const sources = [from ?? 'lines'].flat()
  return [...new Set(sources.flatMap((f) => FACTS_OF[f] ?? FACTS_OF.lines ?? [])), ...PERIOD_NAMES]
}

/**
 * 判斷游標在函式指名鏡頭的那一格裡。
 * @param text 算式
 * @param cursor 游標
 * @returns 在那一格裡時是 true
 */
export function isLensSlot(text: string, cursor: number): boolean {
  // 由左讀到游標：左括號進到那個函式的第一格，逗號到下一格，右括號回到外面
  const slots: Array<{ at: number; fn: string }> = []
  const toks = formulaTokens(text).filter((tk) => tk.end <= cursor)
  toks.forEach((tk, i) => {
    const before = toks[i - 1]
    const slot = slots.at(-1)
    if (tk.t === 'open') slots.push({ at: 0, fn: before?.t === 'name' ? before.text : '' })
    else if (tk.t === 'close') slots.pop()
    else if (tk.t === 'comma' && slot) slot.at++
  })

  // 最裡面的那一格
  const inner = slots.at(-1)
  return inner !== undefined && isLensArg(inner.fn, inner.at)
}

/**
 * 算式寫成一句話：函式寫成短名稱與參數，指名的鏡頭寫成它的名稱，result 只寫那個名稱，沒有參數的函式只寫名稱。
 * @param env 環境
 * @param text 算式
 * @param options 參數、名稱的寫法、科目的名稱與鏡頭的名稱
 * @returns 字
 */
export function formulaLabel(env: Env, text: string, options: FormulaViewOptions = {}): string {
  const { names = factNames(env), ...rest } = options
  const separator = env.say({ key: 'common.listSeparator' })
  const say = (parts: FormulaPart[]): string =>
    parts
      .map((p) => {
        if (p.k === 'caret') return ''
        if (p.k === 'num' || p.k === 'op') return p.text
        if (p.k === 'lens')
          return env.say({ key: 'widgets.formula.quote', params: { name: p.name } })
        if (p.k !== 'call') return p.name
        const [only, ...others] = p.args.flatMap((a) => a.parts)
        if (p.fn === 'result' && only?.k === 'lens' && !others.length) return say([only])
        if (p.args.every((a) => !a.parts.length)) return p.name
        return `${p.name}${OPEN}${p.args.map((a) => say(a.parts)).join(separator)}${CLOSE}`
      })
      .join(' ')
      .replaceAll(` ${OPEN}`, OPEN)
      .replaceAll(`${OPEN} `, OPEN)
      .replaceAll(` ${CLOSE}`, CLOSE)
      .replaceAll(`${CLOSE} `, CLOSE)
  return say(formulaView(env, text, -1, { ...rest, names }))
}

/**
 * 算式的記號：還在打、不完整的算式也切得出來。
 * @param text 算式
 * @returns 每一個記號：數字、名稱、字串、運算子、左右括號與參數之間的逗號
 */
export function formulaTokens(text: string): FormulaToken[] {
  const out: FormulaToken[] = []
  let i = 0
  while (i < text.length) {
    const c = text[i] ?? ''
    const rest = text.slice(i)

    // 空白、數字、字串與名稱
    if (/\s/.test(c)) {
      i++
      continue
    }
    const num = /^\d+(\.\d*)?/.exec(rest)
    if (num) {
      out.push({ at: i, end: i + num[0].length, t: 'num', text: num[0] })
      i += num[0].length
      continue
    }
    if (c === '"' || c === "'") {
      const j = text.indexOf(c, i + 1)
      const end = j < 0 ? text.length : j + 1
      out.push({ at: i, end, t: 'str', text: text.slice(i + 1, j < 0 ? text.length : j) })
      i = end
      continue
    }
    const word = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(rest)
    if (word) {
      const t = WORD_OPS.has(word[0]) ? 'op' : 'name'
      out.push({ at: i, end: i + word[0].length, t, text: word[0] })
      i += word[0].length
      continue
    }

    // 運算子、括號與逗號
    const op = OPS.find((o) => text.startsWith(o, i)) ?? c
    const t = op === '(' ? 'open' : op === ')' ? 'close' : op === ',' ? 'comma' : 'op'
    out.push({ at: i, end: i + op.length, t, text: op })
    i += op.length
  }
  return out
}

/**
 * 函式要填的每一個參數：照核心的說明，可以接著多填的至少填到下一個。
 * @param fn 函式的名稱
 * @returns 每一個參數的名稱與種類，不認識的函式是空的
 */
export function fnParamsOf(fn: string): Array<{ name: Message; optional: boolean }> {
  const doc = describeFunctions().find((d) => d.name === fn)
  if (!doc) return []
  const need = doc.params.filter((p) => !p.optional)
  return need.length >= 2 || !doc.more ? need : [...need, ...need].slice(0, 2)
}

/**
 * 算式的樣子：照記號一段一段排，函式的每一個參數一格，空的格寫這一格要填什麼；游標放進包著它的最裡面那一格。
 * @param env 環境
 * @param text 算式
 * @param cursor 游標，-1 時不畫
 * @param options 參數、名稱的寫法、科目的名稱與鏡頭的名稱
 * @returns 每一段
 */
export function formulaView(
  env: Env,
  text: string,
  cursor = -1,
  options: FormulaViewOptions = {},
): FormulaPart[] {
  const {
    lensName: lensTitle = (id: string) => id,
    names = {},
    nodeName = (id: string) => id,
    vars = [],
  } = options
  const toks = formulaTokens(text)
  let i = 0

  // 一個記號的樣子：數字、科目、參數、名稱或運算子
  const leaf = (tk: FormulaToken): FormulaPart => {
    if (tk.t === 'num') return { at: tk.at, end: tk.end, k: 'num', text: tk.text }
    if (tk.t === 'str')
      return { at: tk.at, end: tk.end, id: tk.text, k: 'node', name: nodeName(tk.text) }
    if (tk.t === 'name' && vars.includes(tk.text))
      return { at: tk.at, end: tk.end, k: 'var', name: tk.text }
    if (tk.t === 'name') {
      const name =
        names[tk.text] ??
        (tk.text === 'days' ? env.say({ key: 'widgets.formula.periodDays' }) : tk.text)
      return { at: tk.at, end: tk.end, id: tk.text, k: 'ref', name }
    }
    return { at: tk.at, end: tk.end, k: 'op', text: opText(env, tk.text) }
  }

  // 一串：停在右括號或逗號，函式與括號往裡面讀
  const seq = (): FormulaPart[] => {
    const parts: FormulaPart[] = []
    for (let tk = toks[i]; tk && tk.t !== 'close' && tk.t !== 'comma'; tk = toks[i]) {
      if (tk.t === 'name' && toks[i + 1]?.t === 'open') {
        const hints = fnParamsOf(tk.text)
        const args: FormulaArg[] = []
        i += 2
        let at = toks[i - 1]?.end ?? text.length
        let end = text.length
        for (;;) {
          const inner = seq().map((part): FormulaPart =>
            part.k === 'node' && isLensArg(tk.text, args.length)
              ? { ...part, k: 'lens', name: lensTitle(part.id) }
              : part,
          )
          const stop = toks[i]
          const hint = hints[args.length]
          args.push({
            at,
            end: stop ? stop.at : text.length,
            hint: hint ? env.say(hint.name) : '',
            parts: inner,
          })
          if (stop?.t === 'comma') {
            at = stop.end
            i++
            continue
          }
          if (stop?.t === 'close') {
            end = stop.end
            i++
          }
          break
        }
        parts.push({
          args,
          at: tk.at,
          end,
          fn: tk.text,
          k: 'call',
          name: fnLabel(env, tk.text, names),
        })
        continue
      }
      if (tk.t === 'open') {
        parts.push({ at: tk.at, end: tk.end, k: 'op', text: '(' })
        i++
        parts.push(...seq())
        const stop = toks[i]
        if (stop?.t === 'close') {
          parts.push({ at: stop.at, end: stop.end, k: 'op', text: ')' })
          i++
        }
        continue
      }
      parts.push(leaf(tk))
      i++
    }
    return parts
  }

  // 整句：最外層多出來的右括號與逗號照原樣排進去
  const top: FormulaPart[] = []
  for (;;) {
    top.push(...seq())
    const stop = toks[i]
    if (!stop) break
    top.push({ at: stop.at, end: stop.end, k: 'op', text: stop.text })
    i++
  }

  // 游標：放進包著它的最裡面那一格
  const place = (parts: FormulaPart[]): void => {
    for (const p of parts)
      if (p.k === 'call')
        for (const a of p.args)
          if (a.at <= cursor && cursor <= a.end) {
            a.active = true
            place(a.parts)
            return
          }
    const k = parts.findIndex((p) => p.k !== 'caret' && p.at !== undefined && p.at >= cursor)
    parts.splice(k < 0 ? parts.length : k, 0, { k: 'caret' })
  }
  if (cursor >= 0) place(top)
  return top
}

/**
 * 不畫游標的算式的樣子：表頭與卡上的算式。
 * @param env 環境
 * @param text 算式
 * @param options 參數與科目的名稱
 * @returns 每一段
 */
export function formulaParts(
  env: Env,
  text: string,
  options: FormulaViewOptions = {},
): FormulaPart[] {
  return formulaView(env, text, -1, options)
}

/**
 * 算式是空的：只有游標或什麼都沒有。
 * @param parts 每一段
 * @returns 是空的
 */
export function isBlank(parts: FormulaPart[]): boolean {
  return !parts.some((part) => part.k !== 'caret')
}

/**
 * 鏡頭的算式寫成畫面上的字：照分段與分組算的幾樣以逗號接起來。
 * @param env 環境
 * @param lens 鏡頭
 * @returns 字
 */
export function lensFormula(env: Env, lens: Lens): string {
  const nameOf = (id: string): string => {
    const known = env.all.find((l) => l.id === id)
    return known ? lensName(env, known) : id
  }
  return typeof lens.take === 'string'
    ? exprText(env, lens.take, nameOf)
    : Object.values(lens.take)
        .map((t) => exprText(env, t, nameOf))
        .join(env.say({ key: 'widgets.comma' }))
}

/**
 * 判定的條件寫成畫面上的字：和算式同一種寫法，永遠成立的「1」寫成其餘。
 * @param env 環境
 * @param cond 條件
 * @returns 字
 */
export function testText(env: Env, cond: string): string {
  return cond.trim() === '1'
    ? env.say({ key: 'widgets.formula.otherwise' })
    : exprText(env, cond, (id) => id)
}

/**
 * 算式的編輯：鍵打在游標的地方。函式放進去時每一個參數一格；下一格跳到下一個參數；刪除時名稱與字串整個刪除，在一格的開頭時跳到上一格；清除清空；一個數字裡的小數點只有一個，小數的位數不限，算式裡的倍數與比例照打的收，算出來的結果由打完的那一步照單位四捨五入。
 * @param text 算式
 * @param cursor 游標，沒有給時在最後
 * @param key 鍵：數字、運算子、fn:函式、token:名稱、next、back、clear
 * @returns 算式與游標
 */
export function formulaEdit(
  text: string,
  cursor: number | undefined,
  key: string,
): Required<FormulaTyping> {
  const at = Math.max(0, Math.min(cursor ?? text.length, text.length))
  const put = (x: string): Required<FormulaTyping> => ({
    cursor: at + x.length,
    text: text.slice(0, at) + x + text.slice(at),
  })
  const stay = { cursor: at, text }
  if (key === 'clear') return { cursor: 0, text: '' }
  const toks = formulaTokens(text)

  // 下一格：跳過同一層的括號，停在逗號或右括號之後
  if (key === 'next') {
    let depth = 0
    for (const tk of toks) {
      if (tk.at < at) continue
      if (tk.t === 'open') depth++
      else if (tk.t === 'close') {
        if (!depth) return { cursor: tk.end, text }
        depth--
      } else if (tk.t === 'comma' && !depth) return { cursor: tk.end, text }
    }
    return { cursor: text.length, text }
  }

  // 刪除：名稱與字串整個刪除，數字與運算子刪一個字，在一格的開頭時跳到上一格
  if (key === 'back') {
    if (!at) return stay
    const prev = [...toks].reverse().find((tk) => tk.end <= at)
    if (!prev || prev.end < at)
      return { cursor: at - 1, text: text.slice(0, at - 1) + text.slice(at) }
    if (prev.t === 'comma' || prev.t === 'close') return { cursor: prev.at, text }
    if (prev.t === 'open') {
      const k = toks.indexOf(prev)
      const before = toks[k - 1]
      const start = before?.t === 'name' && before.end === prev.at ? before.at : prev.at
      let depth = 0
      let j = k + 1
      const inner: FormulaToken[] = []
      for (; j < toks.length; j++) {
        const tk = toks[j]
        if (!tk) break
        if (tk.t === 'open') depth++
        if (tk.t === 'close') {
          if (!depth) break
          depth--
        }
        inner.push(tk)
      }
      if (inner.every((tk) => tk.t === 'comma'))
        return {
          cursor: start,
          text: text.slice(0, start) + text.slice(toks[j]?.end ?? text.length),
        }
      return { cursor: start, text }
    }
    if (prev.t === 'name' || prev.t === 'str')
      return { cursor: prev.at, text: text.slice(0, prev.at) + text.slice(at) }
    return { cursor: at - 1, text: text.slice(0, at - 1) + text.slice(at) }
  }

  // 函式、名稱與參數
  if (key.startsWith('fn:')) {
    const fn = key.slice(3)
    const n = Math.max(1, fnParamsOf(fn).length)
    return {
      cursor: at + fn.length + 1,
      text: `${text.slice(0, at)}${fn}(${','.repeat(n - 1)})${text.slice(at)}`,
    }
  }
  if (key.startsWith('token:')) {
    // 一格只指名一樣東西：游標前面已經有時換掉它
    const word = key.slice(6)
    const named = word.startsWith('"')
      ? toks.find((tk) => tk.t === 'str' && tk.end === at)
      : undefined
    return named
      ? { cursor: named.at + word.length, text: text.slice(0, named.at) + word + text.slice(at) }
      : put(word)
  }

  // 數字：一個數字裡的小數點只有一個，還沒打數字時補上 0
  const num = /\d*\.?\d*$/.exec(text.slice(0, at))?.[0] ?? ''
  if (key === '.') return num.includes('.') ? stay : put(num === '' ? '0.' : '.')
  return put(key)
}

/**
 * 範本或鏡頭的算什麼能用的函式：短名稱、核心的說明、要填的參數一個一個標籤；按了發出放進這個函式的事件。
 * @param env 環境
 * @param place 範本或鏡頭的算什麼
 * @returns 每一個函式的列
 */
export function fnItems(env: Env, place: 'take' | 'template' = 'template'): FnRowProps[] {
  const docs = describeFunctions()
  return (place === 'take' ? TAKE_FNS : TEMPLATE_FNS).flatMap((fn) => {
    const doc = docs.find((d) => d.name === fn)
    if (!doc) return []
    const name = fnLabel(env, fn)
    const says = env.say(doc.says)
    return [
      {
        chips:
          fn === 'balance'
            ? [{ name: env.say({ key: 'widgets.fn.nodeArg' }) }]
            : doc.params.map((p) => ({ name: env.say(p.name) })),
        hue: 'violet',
        icon: 'ph:function',
        key: fn,
        name,
        ...(says === name ? {} : { note: says }),
        on: { press: { name: fn, type: 'fn' } },
      },
    ]
  })
}

/**
 * 參數的籤：按了把參數放進算式。
 * @param vars 參數
 * @returns 每一顆籤
 */
export function varChips(vars: string[]): SuggestItem[] {
  return vars.map((name) => ({
    icon: 'ph:hash',
    key: name,
    name,
    on: { press: { text: name, type: 'token' } },
  }))
}

/**
 * 按鍵：游標在最後的算式的編輯，給只打數字與四則的地方。
 * @param text 打了什麼
 * @param key 鍵
 * @returns 打了之後的字
 */
export function keyed(text: string, key: string): string {
  return formulaEdit(text, undefined, key).text
}

/**
 * 鍵盤：上面一行是打了什麼；只打數字時下面一行是算出來的數字，算不出來時是一個問題；打算式時下面是試算的一句與參數的籤。
 * @param env 環境
 * @param text 打了什麼
 * @param options 游標、單位、小數位數、打算式、參數、名稱的寫法、科目的名稱、鏡頭的名稱與試算的一句
 * @returns 鍵盤的屬性
 */
export function padOf(env: Env, text = '', options: PadOptions = {}): PadProps {
  const {
    cursor = text.length,
    decimals,
    formula = false,
    lensName: lensTitle,
    names,
    nodeName,
    trial,
    unit,
    vars = [],
  } = options
  const view = formulaView(env, text, cursor, { lensName: lensTitle, names, nodeName, vars })
  if (formula)
    return {
      extra: formulaKeys(env),
      on: { cursor: { type: 'cursor' }, key: { type: 'key' } },
      view,
      ...(trial ? { trial } : {}),
      vars: varChips(vars),
    }

  // 只打數字：還沒打是 0，打了一個小數在位數以內的數字時是那個數字；小數超過位數或打了算式時照位數四捨五入，和打完時存下的值相同；沒有給位數時照數字自己的位數
  const plain =
    /^-?\d*(\.\d*)?$/.test(text) && (text.split('.')[1] ?? '').length <= (decimals ?? MAX_DECIMALS)
  const shown = plain ? undefined : typedValue(text, decimals)
  return {
    extra: PARENS,
    on: { key: { type: 'key' } },
    view,
    ...(plain
      ? { value: text || '0' }
      : shown === undefined
        ? { problem: env.say({ key: 'widgets.pad.problem' }) }
        : { value: amountText(shown, env.locale, decimals ?? decimalsIn(shown)) }),
    ...(unit ? { unit } : {}),
  }
}
