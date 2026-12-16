/** 鏡頭的寫法：每一個參數寫在哪裡、是哪一種東西，指到與讀取的東西，讀的來源，欄位與算式的檢查，讀回自己的鏡頭，與帶參數的鏡頭 */

import type { Book } from '@/types/book'
import type { FormulaTree, Lens, ParamKind, SourceName } from '@/types/lens'
import type { Message } from '@/types/message'

import {
  BY_KEYS,
  CUT_KEYS,
  GRAINS,
  LENS_KEYS,
  LINE_KINDS,
  SEVERITY,
  SOURCES,
  SPEC,
} from '@/constants/lens'
import { isDayText, rruleOk } from '@/utils/ledger/date'
import { message, MessageError } from '@/utils/ledger/message'
import { isRecord, isText } from '@/utils/ledger/value'

import { checkFormula, isCellName, isFactName, isFunctionName, namesOf, treeOf } from './formula'
import { isMatch } from './match'

/**
 * 每一個參數的種類的說明與檢查，指到別的東西的參數另外寫指到哪一種東西、取用或比對。
 * 取用的東西要存在，被取用的不能刪除；比對只和每一筆事實上的欄位比，指到的東西不存在時比不到任何一筆。
 */
const KINDS_OF: Record<
  ParamKind,
  {
    say: Message
    ok: (v: unknown) => boolean
    what?: 'lens' | 'node' | 'rule' | 'tag' | 'unit'
    how?: 'match' | 'take'
  }
> = {
  int: {
    ok: (v) => Number.isInteger(v) && typeof v === 'number' && v >= 1 && v <= 9999,
    say: message('formula.paramKinds.int'),
  },
  num: {
    ok: (v) => typeof v === 'number' && Number.isFinite(v),
    say: message('formula.paramKinds.num'),
  },
  bool: { ok: (v) => typeof v === 'boolean', say: message('formula.paramKinds.bool') },
  text: { ok: isText, say: message('formula.paramKinds.text') },
  day: { ok: isDayText, say: message('formula.paramKinds.day') },
  grain: {
    ok: (v) => GRAINS.some((g) => g === v),
    say: message('formula.paramKinds.grain', { list: GRAINS }),
  },
  kind: {
    ok: (v) => LINE_KINDS.some((k) => k === v),
    say: message('formula.paramKinds.kind', { list: LINE_KINDS }),
  },
  rrule: { ok: rruleOk, say: message('formula.paramKinds.rrule') },
  show: { ok: isText, say: message('formula.paramKinds.show') },
  node: { how: 'match', ok: isText, say: message('formula.paramKinds.node'), what: 'node' },
  unit: { how: 'match', ok: isText, say: message('formula.paramKinds.unit'), what: 'unit' },
  rule: { how: 'match', ok: isText, say: message('formula.paramKinds.rule'), what: 'rule' },
  tag: { how: 'match', ok: isText, say: message('formula.paramKinds.tag'), what: 'tag' },
  lensIn: { how: 'match', ok: isText, say: message('formula.paramKinds.lensIn'), what: 'lens' },
  lens: { how: 'take', ok: isText, say: message('formula.paramKinds.lens'), what: 'lens' },
  unitOf: { how: 'take', ok: isText, say: message('formula.paramKinds.unitOf'), what: 'unit' },
}

/**
 * 還沒給的參數：$ 開頭的字串。
 * @param v 任何值
 * @returns 是參數時是 true
 */
function isParam(v: unknown): v is string {
  return typeof v === 'string' && v.startsWith('$')
}

/**
 * 判斷一個字是參數的種類。
 * @param kind 字
 * @returns 是參數的種類時是 true
 */
function isParamKind(kind: string): kind is ParamKind {
  return Object.hasOwn(KINDS_OF, kind)
}

/**
 * 判斷一個字是篩選裡有參數的鍵。
 * @param key 字
 * @returns 是那樣的鍵時是 true
 */
function isWhereSpecKey(key: string): key is keyof typeof SPEC.where {
  return Object.hasOwn(SPEC.where, key)
}

/**
 * 一個值當成清單：沒有填寫時是空的，一個值時是只有它的清單。
 * @param v 任何值
 * @returns 清單
 */
function asList(v: unknown): unknown[] {
  if (v === undefined) return []
  return Array.isArray(v) ? v : [v]
}

/**
 * 鏡頭的每一句算式與用在哪裡。
 * @param lens 鏡頭
 * @returns 算式與 take、then 或 test，寫法不對的位置是那裡寫的值
 */
function formulasOf(lens: Lens): Array<[unknown, 'take' | 'test' | 'then']> {
  const take: unknown = lens.take
  const then: unknown = lens.then
  const test: unknown = lens.test
  return [
    ...(isRecord(take) ? Object.values(take) : [take]).map((f): [unknown, 'take'] => [f, 'take']),
    ...(Array.isArray(then) ? then : [])
      .flatMap((o) => (typeof o === 'object' && o !== null ? Object.values(o) : []))
      .map((f): [unknown, 'then'] => [f, 'then']),
    ...(Array.isArray(test) ? test : []).map((x): [unknown, 'test'] => [
      Array.isArray(x) ? x[0] : undefined,
      'test',
    ]),
  ]
}

/**
 * 語法樹裡的每一個函式呼叫。
 * @param tree 語法樹
 * @returns 每一個函式呼叫，照出現的順序
 */
function callsOf(tree: FormulaTree): Array<Extract<FormulaTree, { kind: 'call' }>> {
  switch (tree.kind) {
    case 'call':
      return [tree, ...tree.args.flatMap(callsOf)]
    case 'binary':
      return [...callsOf(tree.left), ...callsOf(tree.right)]
    case 'negate':
    case 'not':
      return callsOf(tree.operand)
    default:
      return []
  }
}

/**
 * 代進參數的值：$ 開頭的字換成參數裡同名的值，清單與物件一層一層代。
 * @param value 任何值
 * @param params 參數的名稱 → 值
 * @returns 代進值之後的值
 * @throws 參數裡沒有那一個名稱時
 */
function substituted(value: unknown, params: Record<string, unknown>): unknown {
  if (isParam(value)) {
    const name = value.slice(1)
    if (!Object.hasOwn(params, name))
      throw new MessageError(message('problems.paramMissing', { name: value }))
    return params[name]
  }
  if (Array.isArray(value)) return value.map((x) => substituted(x, params))
  if (isRecord(value))
    return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, substituted(x, params)]))
  return value
}

/**
 * 判斷一個字是事實的來源。
 * @param v 任何值
 * @returns 是來源時是 true
 */
export function isSource(v: unknown): v is SourceName {
  return SOURCES.some((s) => s === v)
}

/**
 * 判斷一個值有鏡頭的形狀：識別、名稱與單位是字串，take 是一句算式或名稱對算式。
 * @param v 任何值
 * @returns 有鏡頭的形狀時是 true
 */
export function isLensShape(v: unknown): v is Lens {
  return (
    isRecord(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.in === 'string' &&
    (typeof v.take === 'string' || isRecord(v.take))
  )
}

/**
 * 分組或分段的鍵的名稱：沒有參數的是它自己，有參數的是它唯一的鍵。
 * @param key 分組或分段的鍵
 * @returns 名稱，寫法不對時是那個值寫成的字
 */
export function keyName(key: unknown): string {
  if (typeof key === 'string') return key
  return isRecord(key) ? (Object.keys(key)[0] ?? '') : String(key)
}

/**
 * 分組或分段的鍵是分段的鍵：日曆的粒度、每一期與每一筆交易。
 * @param key 分組或分段的鍵
 * @returns 是分段的鍵時是 true
 */
export function isCutKey(key: unknown): boolean {
  return CUT_KEYS.some((c) => c === keyName(key))
}

/**
 * 鏡頭的來源：沒有填寫時是明細，一個值時是只有它的清單。
 * @param from 鏡頭的 from
 * @returns 來源的名稱或鏡頭的識別
 */
export function sourcesOf(from: Lens['from']): string[] {
  if (from === undefined) return ['lines']
  return typeof from === 'string' ? [from] : from
}

/**
 * 鏡頭的每一個參數：寫在哪裡、是哪一種、寫了什麼，寫法不在定義裡的另外交出問題。
 * @param lens 鏡頭
 * @returns 每一個參數與每一個問題
 */
export function paramsOf(lens: Lens): {
  parts: Array<{ at: Message; kind: ParamKind; value: unknown }>
  problems: Message[]
} {
  const parts: Array<{ at: Message; kind: ParamKind; value: unknown }> = []
  const problems: Message[] = []
  const put = (at: Message, kind: string, value: unknown): void => {
    if (isParamKind(kind)) parts.push({ at, kind, value })
  }

  // 一個參數或一組：清單寫成 [種類]，成對的寫成 [種類, 種類]
  const many = (at: Message, spec: string | string[], v: unknown): void => {
    if (isParam(v)) return
    if (!Array.isArray(spec)) return put(at, spec, v)
    if (!Array.isArray(v) || (spec.length > 1 && v.length !== spec.length)) {
      problems.push(
        spec.length > 1
          ? message('problems.needTuple', { at, size: spec.length })
          : message('problems.needList', { at }),
      )
      return
    }
    v.forEach((x, i) => put(at, spec[Math.min(i, spec.length - 1)] ?? '', x))
  }

  // 來源：來源的名稱以外的是鏡頭的識別
  for (const x of asList(lens.from)) if (!isSource(x)) put(message('problems.atFrom'), 'lens', x)

  // 篩選：all、any、not 往裡面走
  const walk = (w: unknown): void => {
    if (w === undefined) return
    if (!isRecord(w)) {
      problems.push(message('problems.whereNotObject'))
      return
    }
    for (const [k, v] of Object.entries(w)) {
      if (k === 'all' || k === 'any') {
        if (Array.isArray(v)) v.forEach(walk)
        else problems.push(message('problems.whereNotList', { key: k }))
      } else if (k === 'not') walk(v)
      else if (!isWhereSpecKey(k)) problems.push(message('problems.whereKeyUnknown', { key: k }))
      else many(message('problems.atWhere', { key: k }), SPEC.where[k], v)
    }
  }
  walk(lens.where)

  // 期間：只有一個鍵，起點不能晚於終點
  const range: unknown = lens.range
  if (range !== undefined) {
    const one = isRecord(range) ? Object.entries(range) : []
    const [kind, v] = one[0] ?? []
    const fields =
      kind !== undefined && Object.hasOwn(SPEC.range, kind) ? SPEC.range[kind] : undefined
    if (one.length !== 1 || kind === undefined || !fields) {
      const named = kind ?? JSON.stringify(range) ?? ''
      problems.push(message('problems.rangeKindUnknown', { kind: named }))
    } else {
      for (const [field, spec] of Object.entries(fields))
        many(message('problems.atRange', { field, kind }), spec, isRecord(v) ? v[field] : undefined)
      if (
        kind === 'span' &&
        isRecord(v) &&
        isDayText(v.since) &&
        isDayText(v.until) &&
        v.since > v.until
      )
        problems.push(message('problems.rangeReversed'))
    }
  }

  // 分組與分段的鍵：沒有參數的寫成名稱，level 與 every 寫成只有一個鍵的物件
  const by: unknown = lens.by
  if (by !== undefined && !Array.isArray(by)) problems.push(message('problems.byNotList'))
  for (const k of Array.isArray(by) ? by : []) {
    const name = keyName(k)
    const bad = (): void => {
      const key = typeof k === 'string' ? k : (JSON.stringify(k) ?? '')
      problems.push(message('problems.byKeyUnknown', { key }))
    }
    const every: unknown = isRecord(k) ? k.every : undefined
    const everySpec = SPEC.by.every
    if (
      !BY_KEYS.includes(name) ||
      (typeof k === 'object' && !(isRecord(k) && Object.keys(k).length === 1))
    )
      bad()
    else if (typeof k === 'string') {
      if (name === 'every') bad()
    } else if (name === 'level')
      many(message('problems.atLevel'), 'int', isRecord(k) ? k.level : undefined)
    else if (name !== 'every' || !isRecord(every)) bad()
    else if (
      !(typeof every.rrule === 'string' && typeof every.since === 'string') ||
      !/^\d{4}-\d{2}-\d{2}$/.test(every.since)
    )
      problems.push(message('problems.everyFields'))
    else if (isRecord(everySpec))
      for (const [field, spec] of Object.entries(everySpec))
        if (typeof spec === 'string')
          many(message('problems.atEvery', { field }), spec, every[field])
  }

  // 算式裡指名的參數：函式的第幾個參數是哪一種，寫成字串時才算
  for (const [f] of formulasOf(lens)) {
    if (typeof f !== 'string') continue
    let tree: FormulaTree
    try {
      tree = treeOf(f)
    } catch {
      continue
    }
    for (const call of callsOf(tree)) {
      const named = Object.hasOwn(SPEC.call, call.name) ? (SPEC.call[call.name] ?? []) : []
      for (const [i, kind] of named) {
        const a = call.args[i]
        if (a?.kind === 'text')
          put(message('problems.atCall', { index: i + 1, name: call.name }), kind, a.value)
      }
    }
  }
  return { parts, problems }
}

/**
 * 鏡頭指到的東西：in 是取用的單位，其餘照參數的種類。
 * @param lens 鏡頭
 * @returns 每一個指到的東西：哪一種、識別、取用或比對
 */
export function pointsOf(lens: Lens): Array<{
  what: 'lens' | 'node' | 'rule' | 'tag' | 'unit'
  id: string
  how: 'match' | 'take'
}> {
  const unit: unknown = lens.in
  return [
    ...(isText(unit) ? [{ how: 'take' as const, id: unit, what: 'unit' as const }] : []),
    ...paramsOf(lens).parts.flatMap((p) => {
      const { how, what } = KINDS_OF[p.kind]
      return what && how && isText(p.value) && !isParam(p.value) ? [{ how, id: p.value, what }] : []
    }),
  ]
}

/**
 * 鏡頭讀的鏡頭：from 寫的、result 讀的、期間的 after 讀的。
 * @param lens 鏡頭
 * @returns 識別，不重複
 */
export function readsOf(lens: Lens): string[] {
  return [
    ...new Set(
      pointsOf(lens)
        .filter((p) => p.what === 'lens' && p.how === 'take')
        .map((p) => p.id),
    ),
  ]
}

/**
 * 算式裡 result 讀的鏡頭。
 * @param lens 鏡頭
 * @returns 識別，不重複
 */
export function refsOf(lens: Lens): string[] {
  return [
    ...new Set(
      paramsOf(lens).parts.flatMap((p) =>
        p.kind === 'lens' && p.at.key === 'problems.atCall' && isText(p.value) ? [p.value] : [],
      ),
    ),
  ]
}

/**
 * 檢查一個鏡頭的寫法：欄位、每一個參數、分段的鍵、等級，與每一句算式和它用到的名稱。
 * @param lens 鏡頭
 * @returns 每一個問題，通過時是空的
 * @throws 算式讀不懂以外的錯誤
 */
export function checkLens(lens: Lens): Message[] {
  const problems: Message[] = []
  const allowed: string[] = ['id', 'name', 'badge', ...LENS_KEYS]
  for (const k of Object.keys(lens))
    if (!allowed.includes(k)) problems.push(message('problems.fieldUnknown', { key: k }))

  // 每一個欄位的寫法
  const from: unknown = lens.from
  const take: unknown = lens.take
  const then: unknown = lens.then
  const test: unknown = lens.test
  const aim: unknown = lens.aim
  const show: unknown = lens.show
  const by: unknown = lens.by
  const texts = (v: unknown): boolean =>
    isRecord(v) && Object.keys(v).length > 0 && Object.values(v).every(isText)
  const isAim = (v: unknown): boolean => typeof v === 'number' && Number.isFinite(v)
  const fromList = asList(from)
  if (from !== undefined && !(fromList.length && fromList.every(isText)))
    problems.push(message('problems.fromShape'))
  else if (fromList.some((x) => !isSource(x)) && fromList.length > 1)
    problems.push(message('problems.fromOneLens'))
  if (!(isText(take) || texts(take))) problems.push(message('problems.takeShape'))
  if (then !== undefined && !(Array.isArray(then) && then.every(texts)))
    problems.push(message('problems.thenShape'))
  if (
    test !== undefined &&
    !(Array.isArray(test) && test.every((x) => Array.isArray(x) && x.length === 2 && isText(x[0])))
  )
    problems.push(message('problems.testShape'))
  if (
    aim !== undefined &&
    !isParam(aim) &&
    !(isAim(aim) || (isRecord(aim) && Object.values(aim).every(isAim)))
  )
    problems.push(message('problems.aimShape'))
  if (show !== undefined && !isText(show)) problems.push(message('problems.showShape'))

  // 每一個參數是它那一種的寫法
  const { parts, problems: odd } = paramsOf(lens)
  problems.push(...odd)
  for (const p of parts) {
    const kind = KINDS_OF[p.kind]
    if (isParam(p.value) || kind.ok(p.value)) continue
    const value =
      p.value === undefined || Number.isNaN(p.value)
        ? message('problems.notFilled')
        : (JSON.stringify(p.value) ?? '')
    problems.push(message('problems.mustBe', { at: p.at, kind: kind.say, value }))
  }

  // 分段的鍵最多一個，等級在清單裡
  const keys: unknown[] = Array.isArray(by) ? by : []
  if (keys.filter(isCutKey).length > 1) problems.push(message('problems.oneCut'))
  const levels: unknown[] = [...SEVERITY, 'neutral']
  for (const x of Array.isArray(test) ? test : [])
    if (Array.isArray(x) && !levels.includes(x[1]))
      problems.push(message('problems.levelUnknown', { level: String(x[1]) }))

  // 每一個位置可以用的名稱：take 用事實上的欄位與這一段的量，then 用前面已經有的欄，test 用全部的欄與 value
  const defined = new Set(isRecord(take) ? [] : ['value'])
  const check = (
    f: unknown,
    where: 'take' | 'test' | 'then',
    known: (n: string) => boolean,
  ): void => {
    if (typeof f !== 'string') return
    let tree: FormulaTree
    try {
      tree = treeOf(f)
    } catch (e) {
      if (!(e instanceof MessageError)) throw e
      problems.push(e.detail)
      return
    }
    problems.push(...checkFormula(tree, where))
    for (const n of namesOf(tree))
      if (n.call ? !isFunctionName(n.name) : !known(n.name))
        problems.push(message('problems.nameUnknown', { at: n.at, name: n.name }))
  }
  for (const [k, f] of isRecord(take) ? Object.entries(take) : [['value', take]]) {
    check(f, 'take', (n) => isFactName(n) || isCellName(n))
    defined.add(String(k))
  }
  for (const step of Array.isArray(then) ? then : [])
    for (const [k, f] of isRecord(step) ? Object.entries(step) : []) {
      check(f, 'then', (n) => defined.has(n) || isCellName(n))
      defined.add(k)
    }
  for (const x of Array.isArray(test) ? test : [])
    if (Array.isArray(x))
      check(x[0], 'test', (n) => defined.has(n) || n === 'value' || isFactName(n) || isCellName(n))
  return problems
}

/**
 * 直接或間接讀回自己的鏡頭：讀的是取用的鏡頭，與來源是 results 時篩選挑出的鏡頭。
 * @param book 帳本的書
 * @param lenses 每一個鏡頭
 * @param only 只看哪幾個鏡頭，沒有給時每一個都看
 * @returns 每一個讀回自己的鏡頭一個問題
 */
export function cyclesOf(book: Book, lenses: Lens[], only: Lens[] = lenses): Message[] {
  const byId = new Map(lenses.map((l) => [l.id, l]))

  // 來源是 results 時讀得到的鏡頭：不帶參數的那些
  const plain = lenses.filter((m) => !hasParams(m))
  const deps = (l: Lens): string[] => {
    const from = asList(l.from)
    const out = readsOf(l)
    if (from.includes('results'))
      for (const m of plain)
        if (isMatch(book, l.where, { lens: m.id, show: m.show || 'number', src: 'results' }))
          out.push(m.id)
    for (const x of from) {
      const b = typeof x === 'string' && !isSource(x) ? byId.get(x) : undefined
      if (!b || !asList(b.from).includes('results')) continue
      const where = l.where && b.where ? { all: [b.where, l.where] } : b.where || l.where
      out.push(...deps({ ...b, where }))
    }
    return out
  }

  // 每一個鏡頭往下走，走回自己時指出
  const problems: Message[] = []
  for (const l of only) {
    const seen = new Set<string>()
    const stack = deps(l)
    for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
      if (id === l.id) {
        problems.push(message('problems.lensReadsItself', { id: l.id }))
        break
      }
      const next = byId.get(id)
      if (seen.has(id) || !next) continue
      seen.add(id)
      stack.push(...deps(next))
    }
  }
  return problems
}

/**
 * 判斷一個值裡有沒有還沒給的參數。
 * @param value 任何值，鏡頭或它的一部分
 * @returns 有 $ 開頭的字串時是 true
 */
export function hasParams(value: unknown): boolean {
  if (typeof value === 'string') return value.startsWith('$')
  if (Array.isArray(value)) return value.some(hasParams)
  return isRecord(value) && Object.values(value).some(hasParams)
}

/**
 * 一個鏡頭是內建的系統鏡頭：識別以 @ 開頭。
 * @param id 鏡頭的識別
 * @returns 是系統鏡頭時是 true
 */
export function isSystemLens(id: string): boolean {
  return id.startsWith('@')
}

/**
 * 帶參數的鏡頭代進參數的值：$ 開頭的字換成參數裡同名的值。
 * @param lens 鏡頭
 * @param params 參數的名稱 → 值
 * @returns 代進值的鏡頭，識別、名稱、單位或 take 換成別的形狀時是原來的鏡頭
 * @throws 參數裡沒有那一個名稱時
 */
export function withParams(lens: Lens, params: Record<string, unknown>): Lens {
  const out = substituted(lens, params)
  return isLensShape(out) ? out : lens
}
