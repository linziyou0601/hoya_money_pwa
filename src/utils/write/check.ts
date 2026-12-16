/** 檢查：帳本裡每一種東西與設定的寫法、指到的東西在不在、整本帳合不合格、一個問題指到哪一樣東西與誰還用到一樣東西 */

import type { Ledger } from '@/types/ledger'
import type { FormulaTree, Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { ItemKind, ItemOf, LedgerProblem, WriteKind } from '@/types/write'

import { BADGE_BASES, BADGE_TRIMS } from '@/constants/badges'
import { MAX_DECIMALS, MINOR_LIMIT } from '@/constants/ledger'
import { AGG_NAMES } from '@/constants/lens'
import { HUES } from '@/constants/palette'
import { FIELDS, ITEM_KINDS, KINDS, LEDGER_KEYS, SETTINGS, WEEK } from '@/constants/write'
import { bookOf } from '@/utils/ledger/book'
import { isDayText, isInstantText, rruleOk, rruleParses } from '@/utils/ledger/date'
import { isMarketKey, marketsOf, readMarkets } from '@/utils/ledger/market'
import { message, MessageError, paramOf } from '@/utils/ledger/message'
import { minorOf } from '@/utils/ledger/minor'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'
import { checkFormula, isFunctionName, namesOf, treeOf } from '@/utils/lens/formula'
import { checkLens, cyclesOf, isLensShape, pointsOf } from '@/utils/lens/lensSpec'
import { kindOfLens } from '@/utils/lens/valueKind'

/** 每一種東西在帳本裡的清單：讀帳本的清單都經過它 */
const LISTS: { [K in ItemKind]: (ledger: Ledger) => Array<ItemOf[K]> } = {
  entry: (ledger) => ledger.entries,
  lens: (ledger) => ledger.lenses,
  node: (ledger) => ledger.nodes,
  rule: (ledger) => ledger.rules,
  source: (ledger) => ledger.sources,
  unit: (ledger) => ledger.units,
}

/** 每一種東西的識別：讀識別都經過它 */
const IDS: { [K in ItemKind]: (item: ItemOf[K]) => string } = {
  entry: (entry) => entry.id,
  lens: (lens) => lens.id,
  node: (node) => node.id,
  rule: (rule) => rule.id,
  source: (source) => source.key,
  unit: (unit) => unit.code,
}

/** 讀過整份清單時記下的識別 */
const ALL = Symbol('all')

/** 徽章的主體的寫法：圖示集:名稱，名稱是小寫的英文字母與數字，以 - 相接 */
const ICON_NAME = /^[a-z][a-z0-9]*:[a-z0-9]+(?:-[a-z0-9]+)*$/

/** 每一份清單裡每一個識別的位置：清單沒有換就一直用同一張，識別重複時取前面的那一個 */
const indexes = new WeakMap<object, Map<unknown, number>>()

/** 每一樣東西上一次檢查的結果：種類、問題與那一次讀過的東西 */
const checked = new WeakMap<
  object,
  {
    kind: ItemKind
    problems: Message[]
    seen: Array<{ kind: ItemKind | 'builtin'; id: unknown; got: unknown }>
  }
>()

/** 正在檢查的那一樣東西讀過的東西：每一次讀記下種類、識別與讀到的，沒有在記時是沒有 */
let reading: Array<{ kind: ItemKind | 'builtin'; id: unknown; got: unknown }> | undefined

/**
 * 判斷一個值有帳本的清單：每一種東西的清單都是清單，設定與每一樣東西另外檢查。
 * @param value 任何值
 * @returns 有每一份清單時是 true
 */
function isLedgerShape(value: unknown): value is Ledger {
  return isRecord(value) && ITEM_KINDS.every((kind) => Array.isArray(value[KINDS[kind].list]))
}

/**
 * 問題前面寫上它在哪裡。
 * @param at 在哪裡，沒有給時問題原樣交回
 * @param problem 問題
 * @returns 帶著位置的問題
 */
function located(at: Message | undefined, problem: Message): Message {
  return at ? message('problems.located', { at, problem }) : problem
}

/**
 * 在帳本裡找一樣東西，查找用每一份清單排好的位置。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @returns 那一樣東西，帳本裡沒有時是沒有
 */
function peek<K extends ItemKind>(ledger: Ledger, kind: K, id: unknown): ItemOf[K] | undefined {
  const list = itemsOf(ledger, kind)
  let index = indexes.get(list)
  if (!index) {
    const built = new Map<unknown, number>()
    list.forEach((item, i) => {
      const key = bodyIdOf(kind, item)
      if (!built.has(key)) built.set(key, i)
    })
    indexes.set(list, built)
    index = built
  }
  const at = index.get(id)
  return at === undefined ? undefined : list[at]
}

/**
 * 在帳本裡找一樣東西，正在記的時候記下讀過。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @returns 那一樣東西，帳本裡沒有時是沒有
 */
function get<K extends ItemKind>(ledger: Ledger, kind: K, id: unknown): ItemOf[K] | undefined {
  const found = peek(ledger, kind, id)
  reading?.push({ got: found, id, kind })
  return found
}

/**
 * 帳本裡一種東西的整份清單，正在記的時候記下讀過。
 * @param ledger 帳本
 * @param kind 種類
 * @returns 清單
 */
function all<K extends ItemKind>(ledger: Ledger, kind: K): Array<ItemOf[K]> {
  const list = itemsOf(ledger, kind)
  reading?.push({ got: list, id: ALL, kind })
  return list
}

/**
 * 內建的鏡頭，正在記的時候記下讀過。
 * @param builtin 內建的鏡頭
 * @returns 內建的鏡頭
 */
function builtinOf(builtin: readonly Lens[]): readonly Lens[] {
  reading?.push({ got: builtin, id: ALL, kind: 'builtin' })
  return builtin
}

/**
 * 帳本裡有沒有這一樣東西，正在記的時候記下讀過。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @returns 有時是 true
 */
function has(ledger: Ledger, kind: ItemKind, id: unknown): boolean {
  return get(ledger, kind, id) !== undefined
}

/**
 * 讀過的東西都沒有變：寫入不改原來的物件，同一個物件代表沒有變。
 * @param ledger 帳本
 * @param builtin 內建的鏡頭
 * @param seen 讀過的東西
 * @returns 每一樣都沒有變時是 true
 */
function unchanged(
  ledger: Ledger,
  builtin: readonly Lens[],
  seen: Array<{ kind: ItemKind | 'builtin'; id: unknown; got: unknown }>,
): boolean {
  return seen.every(({ got, id, kind }) => {
    if (kind === 'builtin') return builtin === got
    return (id === ALL ? itemsOf(ledger, kind) : peek(ledger, kind, id)) === got
  })
}

/**
 * 欄位的問題：沒有定義的欄位與少了的必填欄位。
 * @param body 內容
 * @param shape 哪一種的欄位
 * @param at 寫在問題前面的位置，沒有給時不寫
 * @param extra 要不要看沒有定義的欄位
 * @returns 每一個問題
 */
function fieldsOf(
  body: unknown,
  shape: keyof typeof FIELDS,
  at?: Message,
  extra = true,
): Message[] {
  if (!isRecord(body)) return [located(at, message('problems.notRecord'))]
  const fields = FIELDS[shape]
  const names = fields.map((f) => f.replace('?', ''))
  const out: Message[] = []
  if (extra)
    for (const key of Object.keys(body))
      if (!names.includes(key)) out.push(located(at, message('problems.fieldUnknown', { key })))
  for (const f of fields)
    if (!f.endsWith('?') && body[f] === undefined)
      out.push(located(at, message('problems.fieldMissing', { key: f })))
  return out
}

/**
 * 寫明是字串的欄位：有填寫時必須是字串。
 * @param value 欄位的值
 * @param problem 有填寫而且是字串以外的值時的問題
 * @returns 有填寫而且是字串以外的值時一個問題，其餘是空的
 */
function textProblems(value: unknown, problem: Message): Message[] {
  return value !== undefined && typeof value !== 'string' ? [problem] : []
}

/**
 * 判斷一個字是色系。
 * @param value 字
 * @returns 是色票裡的色系時是 true
 */
function isHue(value: string): boolean {
  return HUES.some((h) => h.name === value)
}

/**
 * 徽章的問題：只能有定義過的欄位，必填的都要有，每一個都是有字的字串，底形與裝飾在清單裡，主色與輔色是色系，主體照圖示的寫法。
 * @param badge 徽章
 * @returns 每一個問題
 */
function badgeProblems(badge: unknown): Message[] {
  const at = message('problems.atBadge')
  const out = fieldsOf(badge, 'badge', at)
  if (!isRecord(badge)) return out
  if (!Object.values(badge).every(isText)) out.push(located(at, message('problems.badgeText')))

  // 每一個欄位的值：字串以外的由上一條指出
  const { base, hue, main, secondary, trim } = badge
  if (isText(base) && !Object.hasOwn(BADGE_BASES, base))
    out.push(located(at, message('problems.badgeBase', { base })))
  if (isText(main) && !ICON_NAME.test(main))
    out.push(located(at, message('problems.badgeMain', { main })))
  if (isText(hue) && !isHue(hue)) out.push(located(at, message('problems.badgeHue', { hue })))
  if (isText(secondary) && !isHue(secondary))
    out.push(located(at, message('problems.badgeSecondary', { hue: secondary })))
  if (isText(trim) && !Object.hasOwn(BADGE_TRIMS, trim))
    out.push(located(at, message('problems.badgeTrim', { trim })))
  return out
}

/**
 * 一筆明細指到的科目與單位在不在：交易的明細與規則的範本共用。
 * @param ledger 帳本
 * @param line 明細
 * @param at 明細的位置
 * @returns 每一個不在帳本裡的科目與單位
 */
function lineRefProblems(ledger: Ledger, line: Record<string, unknown>, at: Message): Message[] {
  const out: Message[] = []
  for (const id of [line.from, line.to])
    if (!has(ledger, 'node', id))
      out.push(
        located(
          at,
          message('problems.itemMissing', { id: paramOf(id), kind: message('items.names.node') }),
        ),
      )
  for (const code of [line.unit, line.toUnit])
    if (code !== undefined && !has(ledger, 'unit', code))
      out.push(
        located(
          at,
          message('problems.itemMissing', { id: paramOf(code), kind: message('items.names.unit') }),
        ),
      )
  return out
}

/**
 * 範本的算式讀的科目：balance 帶的科目的識別，和明細的兩端一樣算用到那個科目。
 * @param amount 範本的明細的數字
 * @returns 每一個讀的科目，數字照寫的或算式讀不懂時是空的
 * @throws 算式讀不懂以外的錯誤
 */
function templateReadsOf(amount: unknown): string[] {
  if (typeof amount !== 'string') return []
  let tree: FormulaTree
  try {
    tree = treeOf(amount)
  } catch (e) {
    if (!(e instanceof MessageError)) throw e
    return []
  }

  // 走過語法樹的每一個節點
  const out: string[] = []
  const walk = (t: FormulaTree): void => {
    if (t.kind === 'call') {
      const first = t.args[0]
      if (t.name === 'balance' && first?.kind === 'text') out.push(first.value)
      t.args.forEach(walk)
    }
    if (t.kind === 'binary') [t.left, t.right].forEach(walk)
    if (t.kind === 'negate' || t.kind === 'not') walk(t.operand)
  }
  walk(tree)
  return out
}

/**
 * 判斷一個函式可以用在規則的範本：一般的函式與讀餘額的 balance。
 * @param name 函式的名稱
 * @returns 可以用時是 true
 */
function isTemplateCall(name: string): boolean {
  return (
    name === 'balance' || (isFunctionName(name) && name !== 'asif' && !AGG_NAMES.includes(name))
  )
}

/**
 * 標籤的問題：每一個是有字的字串，每一個只出現一次。
 * @param tags 標籤
 * @param at 明細的位置
 * @returns 每一個問題，沒有填寫時是空的
 */
function tagsProblems(tags: unknown, at: Message): Message[] {
  if (tags === undefined) return []
  if (!(Array.isArray(tags) && tags.every(isText)))
    return [located(at, message('problems.tagsText'))]
  const repeated = tags.find((t, k) => tags.indexOf(t) !== k)
  return repeated === undefined
    ? []
    : [located(at, message('problems.tagRepeated', { tag: repeated }))]
}

/**
 * 數字落在單位的格子上：小數位數在單位的以內，最小單位的整數在上限以內。
 * @param ledger 帳本
 * @param amount 數字
 * @param code 單位的代號
 * @param at 明細的位置
 * @returns 落在格子外時一個問題，其餘是空的
 */
function gridProblems(ledger: Ledger, amount: unknown, code: unknown, at: Message): Message[] {
  if (!isFiniteNumber(amount)) return []
  const decimals = get(ledger, 'unit', code)?.decimals
  if (
    decimals === undefined ||
    !Number.isInteger(decimals) ||
    minorOf(amount, decimals) !== undefined
  )
    return []
  return [
    located(
      at,
      Math.abs(Math.round(amount * 10 ** decimals)) <= MINOR_LIMIT
        ? message('problems.decimalsOver', { decimals, unit: paramOf(code) })
        : message('problems.minorTooBig'),
    ),
  ]
}

/**
 * 交易的一筆明細的問題。
 * @param ledger 帳本
 * @param line 明細
 * @param at 明細的位置
 * @returns 每一個問題
 */
function lineProblems(ledger: Ledger, line: unknown, at: Message): Message[] {
  const out = fieldsOf(line, 'line', at)
  if (!isRecord(line)) return out
  out.push(...lineRefProblems(ledger, line, at))

  // 數字是數值，落在單位的格子上
  if (
    !isFiniteNumber(line.amount) ||
    (line.toAmount !== undefined && !isFiniteNumber(line.toAmount))
  )
    out.push(located(at, message('problems.amountNumber')))
  out.push(
    ...gridProblems(ledger, line.amount, line.unit, at),
    ...gridProblems(ledger, line.toAmount, line.toUnit, at),
  )

  // 流入的數字與單位一起填寫、單位和流出的不同，兩端是同一個科目時兩邊的單位不同
  if ((line.toAmount === undefined) !== (line.toUnit === undefined))
    out.push(located(at, message('problems.toPair')))
  else if (line.toUnit !== undefined && line.toUnit === line.unit)
    out.push(located(at, message('problems.toSame')))
  if (line.from === line.to && (line.toUnit === undefined || line.toUnit === line.unit))
    out.push(located(at, message('problems.sameNode')))
  if (line.on !== undefined && !isDayText(line.on))
    out.push(located(at, message('problems.onFormat')))
  out.push(...tagsProblems(line.tags, at))
  return out
}

/**
 * 交易的問題：欄位、時間、每一筆明細與戳記。
 * @param ledger 帳本
 * @param body 內容
 * @returns 每一個問題
 */
function entryProblems(ledger: Ledger, body: Record<string, unknown>): Message[] {
  const out = [
    ...fieldsOf(body, 'entry'),
    ...textProblems(body.id, message('problems.idText')),
    ...textProblems(body.note, message('problems.noteText')),
  ]
  if (!isInstantText(body.at)) out.push(message('problems.instantFormat'))
  const lines = body.lines
  if (!Array.isArray(lines) || !lines.length) return [...out, message('problems.linesNone')]
  lines.forEach((line: unknown, i: number) =>
    out.push(...lineProblems(ledger, line, message('problems.atLine', { index: i + 1 }))),
  )
  if (body.rule !== undefined && !has(ledger, 'rule', body.rule))
    out.push(message('problems.stampMissing', { id: paramOf(body.rule) }))
  return out
}

/**
 * 科目的問題：欄位、上層、順序、計入比例、預設的單位、備註與徽章。
 * @param ledger 帳本
 * @param body 內容
 * @returns 每一個問題
 */
function nodeProblems(ledger: Ledger, body: Record<string, unknown>): Message[] {
  const out = [
    ...fieldsOf(body, 'node'),
    ...textProblems(body.id, message('problems.idText')),
    ...textProblems(body.name, message('problems.nameText')),
  ]
  const up = body.up
  if (up !== null && up !== undefined && !has(ledger, 'node', up))
    out.push(message('problems.upMissing', { id: paramOf(up) }))
  else {
    // 由新的上層一路往上走，走到走過的科目時繞了一圈
    const visited = new Set<unknown>([body.id])
    for (let x: unknown = up; x; x = get(ledger, 'node', x)?.up) {
      if (visited.has(x)) {
        out.push(message('problems.upLoops'))
        break
      }
      visited.add(x)
    }
  }

  // 其餘的欄位
  if (body.rank !== undefined && !isFiniteNumber(body.rank))
    out.push(message('problems.rankNumber'))
  const worth = body.worth
  if (worth !== undefined && !(isFiniteNumber(worth) && worth >= 0 && worth <= 1))
    out.push(message('problems.worthRange'))
  if (body.unit !== undefined && !has(ledger, 'unit', body.unit))
    out.push(message('problems.defaultUnitMissing', { code: paramOf(body.unit) }))
  if (body.hidden !== undefined && typeof body.hidden !== 'boolean')
    out.push(message('problems.hiddenBool'))
  out.push(...textProblems(body.note, message('problems.noteText')))
  if (body.badge !== undefined) out.push(...badgeProblems(body.badge))
  return out
}

/**
 * 單位的問題：欄位、代號有字、小數位數、市場與代號、定價。
 * @param ledger 帳本
 * @param body 內容
 * @returns 每一個問題
 */
function unitProblems(ledger: Ledger, body: Record<string, unknown>): Message[] {
  const out = [
    ...fieldsOf(body, 'unit'),
    ...textProblems(body.code, message('problems.codeText')),
    ...textProblems(body.name, message('problems.nameText')),
  ]
  const { code, decimals, market, pricing, symbol } = body
  if (typeof code === 'string' && !code.trim()) out.push(message('problems.codeEmpty'))
  if (!(
    typeof decimals === 'number' &&
    Number.isInteger(decimals) &&
    decimals >= 0 &&
    decimals <= MAX_DECIMALS
  ))
    out.push(message('problems.decimalsRange'))

  // 市場與代號一起填寫而且都有字，鍵是小寫的識別，帳本裡的市場的代號照它宣告的寫法，指到市場的單位在帳本裡只有一個而且沒有定價
  if ((market === undefined) !== (symbol === undefined)) out.push(message('problems.marketPair'))
  else if (market !== undefined) {
    if (typeof market !== 'string' || typeof symbol !== 'string')
      out.push(message('problems.marketText'))
    else if (!market.trim()) out.push(message('problems.marketEmpty'))
    else if (!symbol.trim()) out.push(message('problems.symbolEmpty'))
    else if (!isMarketKey(market)) out.push(message('problems.marketKey', { market }))
    else {
      const def = marketsOf(ledger.sources).find((m) => m.key === market)
      if (def && !def.symbol.test(symbol))
        out.push(message('problems.symbolShape', { hint: def.hint, symbol }))
    }
    if (
      all(ledger, 'unit').some(
        (u) => u.code !== body.code && u.market === market && u.symbol === symbol,
      )
    )
      out.push(
        message('problems.marketTaken', { market: paramOf(market), symbol: paramOf(symbol) }),
      )
    if (pricing !== undefined) out.push(message('problems.marketPricing'))
  }

  // 沿著計價的單位走得回自己：每一個單位每一個日期的定價都算一條路
  const quotesOf = (code: unknown): unknown[] => {
    const list: unknown = code === body.code ? pricing : get(ledger, 'unit', code)?.pricing
    return Array.isArray(list) ? list.map((p: unknown) => (isRecord(p) ? p.quote : undefined)) : []
  }
  const loops = (start: unknown): boolean => {
    const visited = new Set<unknown>()
    const todo = [start]
    while (todo.length) {
      const code = todo.pop()
      if (code === body.code) return true
      if (visited.has(code)) continue
      visited.add(code)
      todo.push(...quotesOf(code))
    }
    return false
  }

  // 定價：由哪一天起一個值多少，日期沒有填寫時由一開始就適用
  if (pricing !== undefined && !Array.isArray(pricing)) out.push(message('problems.pricingList'))
  const at = message('problems.atPricing')
  const dates = new Set<unknown>()
  for (const p of Array.isArray(pricing) ? pricing : []) {
    out.push(...fieldsOf(p, 'pricing', at))
    if (!isRecord(p)) continue
    const since = p.since === undefined ? message('problems.pricingNoDate') : paramOf(p.since)
    if (p.since !== undefined && !isDayText(p.since))
      out.push(located(at, message('problems.pricingSince', { since })))
    if (dates.has(p.since)) out.push(located(at, message('problems.pricingRepeated', { since })))
    dates.add(p.since)
    if (!(isFiniteNumber(p.value) && p.value > 0))
      out.push(located(at, message('problems.pricingValue', { since })))
    if (loops(p.quote)) out.push(located(at, message('problems.pricingLoops')))
    else if (!has(ledger, 'unit', p.quote))
      out.push(located(at, message('problems.quoteMissing', { code: paramOf(p.quote) })))
  }
  return out
}

/**
 * 資料源的問題：欄位、實作的鍵、啟用、順序、網址與宣告的市場。
 * @param body 內容
 * @returns 每一個問題
 */
function sourceProblems(body: Record<string, unknown>): Message[] {
  const out = fieldsOf(body, 'source')
  if (body.key !== undefined && !isText(body.key)) out.push(message('problems.sourceKey'))
  if (body.on !== undefined && typeof body.on !== 'boolean') out.push(message('problems.sourceOn'))
  if (body.rank !== undefined && !isFiniteNumber(body.rank))
    out.push(message('problems.rankNumber'))
  if (body.url !== undefined && typeof body.url !== 'string') out.push(message('problems.urlText'))
  if (body.markets !== undefined) {
    const read = readMarkets(body.markets)
    if ('problem' in read) out.push(read.problem)
  }
  return out
}

/**
 * 範本的算式的問題：解析得過，函式的用法，名稱在清單裡。
 * @param formula 算式
 * @param at 明細的位置
 * @param known 這一筆明細可以用的名稱：天數、參數與前面的明細取的名字
 * @returns 每一個問題
 * @throws 算式讀不懂以外的錯誤
 */
function formulaProblems(formula: string, at: Message, known: Set<unknown>): Message[] {
  let tree: FormulaTree
  try {
    tree = treeOf(formula)
  } catch (e) {
    if (!(e instanceof MessageError)) throw e
    return [located(at, message('problems.formulaUnreadable', { formula }))]
  }
  return [
    ...checkFormula(tree, 'template').map((p) => located(at, p)),
    ...namesOf(tree)
      .filter((n) => (n.call ? !isTemplateCall(n.name) : !known.has(n.name)))
      .map((n) => located(at, message('problems.nameUnknown', { at: n.at, name: n.name }))),
  ]
}

/**
 * 範本的一筆明細的問題。
 * @param ledger 帳本
 * @param line 範本的明細
 * @param at 明細的位置
 * @param known 這一筆明細可以用的名稱
 * @returns 每一個問題
 */
function templateProblems(
  ledger: Ledger,
  line: unknown,
  at: Message,
  known: Set<unknown>,
): Message[] {
  const out = fieldsOf(line, 'template', at)
  if (!isRecord(line)) return out
  out.push(...lineRefProblems(ledger, line, at))
  out.push(...textProblems(line.name, located(at, message('problems.lineNameText'))))
  if (line.from === line.to) out.push(located(at, message('problems.templateSameNode')))
  for (const id of templateReadsOf(line.amount))
    if (!has(ledger, 'node', id)) out.push(located(at, message('problems.readsMissing', { id })))

  // 數字：照寫的落在單位的格子上，算式解析得過
  if (typeof line.amount === 'string') out.push(...formulaProblems(line.amount, at, known))
  else if (!isFiniteNumber(line.amount)) out.push(located(at, message('problems.templateAmount')))
  else out.push(...gridProblems(ledger, line.amount, line.unit, at))
  out.push(...tagsProblems(line.tags, at))
  return out
}

/**
 * 規則的一個階段的問題：欄位、備註、週期與每一筆範本的明細。
 * @param ledger 帳本
 * @param phase 階段
 * @param index 第幾個階段
 * @returns 每一個問題
 */
function phaseProblems(ledger: Ledger, phase: unknown, index: number): Message[] {
  const at = message('problems.atPhase', { index })
  const out = fieldsOf(phase, 'phase', at)
  if (!isRecord(phase)) return out
  out.push(...textProblems(phase.note, located(at, message('problems.noteText'))))
  const vars = phase.vars
  if (vars !== undefined && !(Array.isArray(vars) && vars.every((v) => typeof v === 'string')))
    out.push(located(at, message('problems.varsText')))
  if (phase.rrule !== undefined && !rruleParses(phase.rrule))
    out.push(located(at, message('problems.rruleParse', { rrule: paramOf(phase.rrule) })))
  else if (phase.rrule !== undefined && !rruleOk(phase.rrule))
    out.push(located(at, message('problems.rruleUnit', { rrule: paramOf(phase.rrule) })))

  // 每一筆範本的明細：可以用的名稱是天數、參數與前面的明細取的名字
  const lines = phase.lines
  if (!Array.isArray(lines) || !lines.length)
    return [...out, located(at, message('problems.templateNone'))]
  const known = new Set<unknown>(['days', ...(Array.isArray(vars) ? vars : [])])
  lines.forEach((line: unknown, k: number) => {
    const where = message('problems.atPhaseLine', { index: k + 1, phase: index })
    out.push(...templateProblems(ledger, line, where, known))
    if (isRecord(line) && isText(line.name)) known.add(line.name)
  })
  return out
}

/**
 * 規則的問題：欄位、階段的開始日、結束日、徽章與每一個階段。
 * @param ledger 帳本
 * @param body 內容
 * @returns 每一個問題
 */
function ruleProblems(ledger: Ledger, body: Record<string, unknown>): Message[] {
  const out = [
    ...fieldsOf(body, 'rule'),
    ...textProblems(body.id, message('problems.idText')),
    ...textProblems(body.name, message('problems.nameText')),
  ]
  const phases = body.phases
  if (!Array.isArray(phases) || !phases.length) return [...out, message('problems.phasesNone')]
  const sinces = phases.map((p: unknown) => (isRecord(p) ? p.since : undefined))
  const ordered = sinces.every((since, i) => {
    const before = sinces[i - 1]
    return isDayText(since) && (i === 0 || (typeof before === 'string' && since > before))
  })
  if (!ordered) out.push(message('problems.phasesOrder'))
  const first = sinces[0]
  if (
    body.until !== undefined &&
    !(isDayText(body.until) && typeof first === 'string' && body.until >= first)
  )
    out.push(message('problems.untilEarly'))
  if (body.badge !== undefined) out.push(...badgeProblems(body.badge))
  phases.forEach((phase: unknown, i: number) => out.push(...phaseProblems(ledger, phase, i + 1)))
  return out
}

/**
 * 寫法不像鏡頭的內容的 take：一句算式或名稱對算式。少了的欄位、識別、名稱與單位由別的檢查指出。
 * @param body 內容
 * @returns take 寫錯時一個問題，其餘是空的
 */
function shapeProblems(body: Record<string, unknown>): Message[] {
  const take = body.take
  return take !== undefined && !(typeof take === 'string' || isRecord(take))
    ? [message('problems.takeShape')]
    : []
}

/**
 * 鏡頭的問題：欄位與寫法、單位、徽章，寫法對了再看取用的東西在不在、讀不讀回自己、金額和別種有沒有混在一起。
 * @param ledger 帳本
 * @param body 內容
 * @param builtin 內建的鏡頭
 * @returns 每一個問題
 */
function lensProblems(
  ledger: Ledger,
  body: Record<string, unknown>,
  builtin: readonly Lens[],
): Message[] {
  const out = [
    ...fieldsOf(body, 'lens', undefined, false),
    ...textProblems(body.id, message('problems.idText')),
    ...textProblems(body.name, message('problems.nameText')),
  ]
  const lens = isLensShape(body) ? body : undefined
  const written = lens ? checkLens(lens) : shapeProblems(body)
  out.push(...written)
  if (body.in !== undefined && !has(ledger, 'unit', body.in))
    out.push(message('problems.lensUnitMissing', { code: paramOf(body.in) }))
  if (body.badge !== undefined) out.push(...badgeProblems(body.badge))
  if (!lens || written.length) return out

  // 取用的鏡頭在帳本裡或內建的清單裡，換算的單位在帳本裡
  const lenses = [
    ...builtinOf(builtin),
    ...all(ledger, 'lens').filter((l) => l.id !== lens.id),
    lens,
  ]
  for (const p of pointsOf(lens).filter((x) => x.how === 'take')) {
    if (p.what === 'lens' && !lenses.some((l) => l.id === p.id))
      out.push(message('problems.readLensMissing', { id: p.id }))
    if (p.what === 'unit' && p.id !== lens.in && !has(ledger, 'unit', p.id))
      out.push(message('problems.convertUnitMissing', { code: p.id }))
  }

  // 讀回自己只看鏡頭的清單，金額和別種的值不混在一起
  out.push(...cyclesOf(bookOf(ledger, 'UTC'), lenses, [lens]))
  out.push(...kindOfLens(lens, lenses).problems)
  return out
}

/**
 * 設定的問題：欄位、歸帳的單位、一週的第一天、類別的層，與內建的鏡頭看成的島嶼幣的單位要在帳本裡。
 * @param ledger 帳本
 * @param body 內容
 * @param builtin 內建的鏡頭
 * @returns 每一個問題
 */
function settingsProblems(
  ledger: Ledger,
  body: Record<string, unknown>,
  builtin: readonly Lens[],
): Message[] {
  const out = fieldsOf(body, 'ledger')
  if ('unit' in body && !has(ledger, 'unit', body.unit))
    out.push(message('problems.settingsUnitMissing', { code: paramOf(body.unit) }))
  if ('week' in body && !WEEK.some((w) => w === body.week)) out.push(message('problems.weekDay'))
  const level = body.level
  if ('level' in body && !(typeof level === 'number' && Number.isInteger(level) && level >= 1))
    out.push(message('problems.levelInt'))

  // 內建的鏡頭看成的單位是島嶼幣的單位，帳本裡要有它
  for (const code of new Set(builtin.map((lens) => lens.in)))
    if (!has(ledger, 'unit', code)) out.push(message('problems.coinMissing', { code }))
  return out
}

/**
 * 整本的檢查裡一樣東西的問題：它上一次讀過的每一樣都沒有變時，沿用上一次的結果。
 * @param ledger 帳本
 * @param kind 種類
 * @param item 那一樣東西
 * @param builtin 內建的鏡頭
 * @returns 每一個問題，檢查拋出錯誤時是無法檢查
 */
function problemsKept(
  ledger: Ledger,
  kind: ItemKind,
  item: unknown,
  builtin: readonly Lens[],
): Message[] {
  const isObject = typeof item === 'object' && item !== null
  const kept = isObject ? checked.get(item) : undefined
  if (kept && kept.kind === kind && unchanged(ledger, builtin, kept.seen)) return kept.problems

  // 重新檢查，記下這一次讀過的東西
  const outer = reading
  const seen: Array<{ kind: ItemKind | 'builtin'; id: unknown; got: unknown }> = []
  reading = seen
  let problems: Message[]
  try {
    problems = problemsOf(ledger, kind, item, builtin)
  } catch (e) {
    const reason = e instanceof MessageError ? e.detail : e instanceof Error ? e.message : String(e)
    problems = [message('problems.cannotCheck', { reason })]
  } finally {
    reading = outer
  }
  if (isObject) checked.set(item, { kind, problems, seen })
  return problems
}

/**
 * 帳本裡一種東西的清單。
 * @param ledger 帳本
 * @param kind 種類
 * @returns 那一種東西的清單，照帳本裡的順序
 */
export function itemsOf<K extends ItemKind>(ledger: Ledger, kind: K): Array<ItemOf[K]> {
  return LISTS[kind](ledger)
}

/**
 * 帳本裡一樣東西的識別。
 * @param kind 種類
 * @param item 那一種的一樣東西
 * @returns 識別
 */
export function itemIdOf<K extends ItemKind>(kind: K, item: ItemOf[K]): string {
  return IDS[kind](item)
}

/**
 * 還沒檢查的內容的識別：那一種東西當成識別的欄位。
 * @param kind 種類
 * @param body 任何值
 * @returns 識別的欄位的值，一筆資料以外的值是沒有
 */
export function bodyIdOf(kind: ItemKind, body: unknown): unknown {
  return isRecord(body) ? body[KINDS[kind].key] : undefined
}

/**
 * 檢查一樣東西或設定：寫法對不對、指到的東西在不在，帳本裡別的東西只讀不改。
 * @param ledger 帳本
 * @param kind 種類，或帳本的設定
 * @param body 內容
 * @param builtin 內建的鏡頭：鏡頭讀的鏡頭可以是帳本裡的，也可以是內建的；它們看成的單位要在帳本裡
 * @returns 每一個問題，通過時是空的
 */
export function problemsOf(
  ledger: Ledger,
  kind: WriteKind,
  body: unknown,
  builtin: readonly Lens[] = [],
): Message[] {
  if (!isRecord(body)) return fieldsOf(body, kind)

  // 以 @ 開頭的識別保留給內建的東西
  const out: Message[] = []
  const id = kind === 'ledger' ? undefined : body[KINDS[kind].key]
  if (typeof id === 'string' && id.startsWith('@')) out.push(message('problems.idReserved', { id }))

  // 每一種東西各自的檢查
  switch (kind) {
    case 'entry':
      return [...out, ...entryProblems(ledger, body)]
    case 'node':
      return [...out, ...nodeProblems(ledger, body)]
    case 'unit':
      return [...out, ...unitProblems(ledger, body)]
    case 'source':
      return [...out, ...sourceProblems(body)]
    case 'rule':
      return [...out, ...ruleProblems(ledger, body)]
    case 'lens':
      return [...out, ...lensProblems(ledger, body, builtin)]
    case 'ledger':
      return [...out, ...settingsProblems(ledger, body, builtin)]
  }
}

/**
 * 整本的檢查：帳本的鍵、每一樣東西、識別在同一種裡不重複與設定。一樣東西讀過的都沒有變時沿用上一次的結果，新增一筆交易時重新檢查的是新的那一筆。
 * @param ledger 帳本，讀進來的檔也走這裡
 * @param builtin 內建的鏡頭
 * @returns 每一個問題：哪一種、哪一個、哪裡不對，合格時是空的
 */
export function ledgerProblems(ledger: unknown, builtin: readonly Lens[] = []): LedgerProblem[] {
  if (!isLedgerShape(ledger))
    return [{ id: '', kind: 'ledger', problem: message('problems.listsMissing') }]

  // 帳本的鍵是設定與每一種東西的清單
  const out: LedgerProblem[] = []
  for (const key of Object.keys(ledger))
    if (!LEDGER_KEYS.some((k) => k === key))
      out.push({ id: '', kind: 'ledger', problem: message('problems.ledgerKeyUnknown', { key }) })

  // 每一樣東西：識別在同一種裡不重複
  for (const kind of ITEM_KINDS) {
    const ids = new Set<unknown>()
    for (const item of itemsOf(ledger, kind)) {
      const id = bodyIdOf(kind, item)
      if (ids.has(id)) out.push({ id: String(id), kind, problem: message('problems.idRepeated') })
      ids.add(id)
      for (const problem of problemsKept(ledger, kind, item, builtin))
        out.push({ id: String(id), kind, problem })
    }
  }

  // 設定與內建的鏡頭看成的單位
  const settings = Object.fromEntries(SETTINGS.map((k) => [k, ledger[k]]))
  for (const problem of problemsOf(ledger, 'ledger', settings, builtin))
    out.push({ id: '', kind: 'ledger', problem })
  return out
}

/**
 * 一個問題指到哪一樣東西：種類的名稱與識別，帳本的設定只有名稱。
 * @param kind 種類，或帳本的設定
 * @param id 識別
 * @returns 一句
 */
export function itemNameOf(kind: WriteKind, id: string): Message {
  return kind === 'ledger'
    ? message('items.names.ledger')
    : message('problems.atItem', { id, kind: message(`items.names.${kind}`) })
}

/**
 * 有問題的有幾樣：每一種東西幾樣，設定寫成設定。
 * @param problems 整本的檢查的問題
 * @returns 每一種一句，照第一次出現的順序
 */
export function countedOf(problems: LedgerProblem[]): Message[] {
  const by = new Map<WriteKind, Set<string>>()
  for (const p of problems) by.set(p.kind, (by.get(p.kind) ?? new Set<string>()).add(p.id))
  return [...by].map(([kind, ids]) =>
    kind === 'ledger'
      ? message('items.names.ledger')
      : message(`items.counted.${kind}`, { n: ids.size }),
  )
}

/**
 * 誰還用到一樣東西：把它刪掉之後不合格的那些。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @param builtin 內建的鏡頭
 * @returns 每一種幾樣，沒有誰用到時是空的
 */
export function usersOf(
  ledger: Ledger,
  kind: ItemKind,
  id: string,
  builtin: readonly Lens[] = [],
): Message[] {
  const list = KINDS[kind].list
  const kept = itemsOf(ledger, kind).filter((x) => bodyIdOf(kind, x) !== id)
  return countedOf(ledgerProblems({ ...ledger, [list]: kept }, builtin))
}
