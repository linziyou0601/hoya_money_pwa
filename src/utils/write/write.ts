/** 寫入：新增、修改、刪除與入帳、標籤改名、刪除標籤、刪除規則、併入，與照寫入的動作分派到這幾種；整本合格才交出新的帳本，原來的帳本不動 */

import type { WriteAction } from '@/types/app'
import type { Entry, Ledger, LedgerSettings, Line, Rule, TemplateLine } from '@/types/ledger'
import type { Lens, Where } from '@/types/lens'
import type { Message } from '@/types/message'
import type {
  AddResult,
  ItemKind,
  ItemOf,
  LedgerProblem,
  RealizeResult,
  WriteKind,
  WriteResult,
} from '@/types/write'

import { KINDS } from '@/constants/write'
import { bookOf } from '@/utils/ledger/book'
import { dayNumber, startOf } from '@/utils/ledger/date'
import { message, MessageError, paramOf } from '@/utils/ledger/message'
import { linesFacts } from '@/utils/ledger/posting'
import { isRecord } from '@/utils/ledger/value'

import { bodyIdOf, countedOf, itemNameOf, itemsOf, ledgerProblems, problemsOf } from './check'
import { periodsOf, plannedOf, templateLines } from './rule'

/** 每一種東西寫回帳本的哪一份清單 */
const WRITERS: { [K in ItemKind]: (ledger: Ledger, items: Array<ItemOf[K]>) => Ledger } = {
  entry: (ledger, entries) => ({ ...ledger, entries }),
  lens: (ledger, lenses) => ({ ...ledger, lenses }),
  node: (ledger, nodes) => ({ ...ledger, nodes }),
  rule: (ledger, rules) => ({ ...ledger, rules }),
  source: (ledger, sources) => ({ ...ledger, sources }),
  unit: (ledger, units) => ({ ...ledger, units }),
}

/** 範本的算式讀一個科目的餘額的寫法 */
const BALANCE = /balance\(\s*"([^"]*)"\s*\)/g

/**
 * 一種東西的名稱。
 * @param kind 種類，或帳本的設定
 * @returns 名稱
 */
function nameOf(kind: WriteKind): Message {
  return message(`items.names.${kind}`)
}

/**
 * 一串東西各自換過：沒有一個換掉時交回原來的那一串，是同一個物件。
 * @param list 一串東西
 * @param change 換法，沒有換的交回原來的
 * @returns 換過的一串
 */
function mapSame<T>(list: T[], change: (item: T) => T): T[] {
  let same = true
  const out = list.map((item) => {
    const next = change(item)
    if (next !== item) same = false
    return next
  })
  return same ? list : out
}

/**
 * 一串名稱裡的一個換成另一個，換完之後重複的只留一個。
 * @param names 一串名稱，清單以外的值原樣交回
 * @param from 換掉哪一個
 * @param to 換成哪一個
 * @returns 換過的一串，沒有那一個時交回原來的
 */
function renamed<T>(names: T, from: string, to: string): T | string[] {
  return Array.isArray(names) && names.includes(from)
    ? [...new Set(names.map((x) => (x === from ? to : String(x))))]
    : names
}

/**
 * 帳本裡有沒有這一樣東西。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @returns 有時是 true
 */
function hasItem(ledger: Ledger, kind: ItemKind, id: unknown): boolean {
  return itemsOf(ledger, kind).some((item) => bodyIdOf(kind, item) === id)
}

/**
 * 帳本的一種東西換成另一份清單。
 * @param ledger 帳本
 * @param kind 種類
 * @param items 新的清單
 * @returns 新的帳本
 */
function withItems<K extends ItemKind>(ledger: Ledger, kind: K, items: Array<ItemOf[K]>): Ledger {
  return WRITERS[kind](ledger, items)
}

/**
 * 帳本少了一樣東西。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @returns 新的帳本
 */
function without<K extends ItemKind>(ledger: Ledger, kind: K, id: string): Ledger {
  return withItems(
    ledger,
    kind,
    itemsOf(ledger, kind).filter((item) => bodyIdOf(kind, item) !== id),
  )
}

/**
 * 檢查過的內容當成那一種東西：檢查沒有問題時，內容的欄位與寫法都是那一種的。
 * @param _kind 種類
 * @param _body 內容
 * @param problems 檢查交出的問題
 * @returns 沒有問題時是 true
 */
function isChecked<K extends ItemKind>(
  _kind: K,
  _body: unknown,
  problems: Message[],
): _body is ItemOf[K] {
  return problems.length === 0
}

/**
 * 檢查過的內容當成設定：檢查沒有問題時，內容是歸帳的單位、一週的第一天與類別的層。
 * @param _body 內容
 * @param problems 檢查交出的問題
 * @returns 沒有問題時是 true
 */
function isSettings(_body: unknown, problems: Message[]): _body is LedgerSettings {
  return problems.length === 0
}

/**
 * 整本合格才交出新的帳本。
 * @param next 新的帳本
 * @param builtin 內建的鏡頭
 * @param say 不合格時問題怎麼寫
 * @returns 新的帳本，或問題
 */
function commit(
  next: Ledger,
  builtin: readonly Lens[],
  say: (problems: LedgerProblem[]) => Message[],
): WriteResult {
  const problems = ledgerProblems(next, builtin)
  return problems.length ? { problems: say(problems) } : { ledger: next }
}

/**
 * 寫入之後不合格的有幾樣。
 * @param problems 整本的檢查的問題
 * @returns 一句
 */
function invalidAfter(problems: LedgerProblem[]): Message[] {
  return [message('problems.writeInvalid', { items: countedOf(problems) })]
}

/**
 * 還用到被刪掉的東西的有幾樣。
 * @param problems 整本的檢查的問題
 * @returns 一句
 */
function stillUsed(problems: LedgerProblem[]): Message[] {
  return [message('problems.stillUsed', { items: countedOf(problems) })]
}

/**
 * 每一個問題寫上是哪一樣東西。
 * @param problems 整本的檢查的問題
 * @returns 每一個問題一句
 */
function each(problems: LedgerProblem[]): Message[] {
  return problems.map((p) =>
    message('problems.located', {
      at: itemNameOf(p.kind, p.id),
      problem: p.problem,
    }),
  )
}

/**
 * 放進帳本：識別相同的那一樣換成新的內容，沒有就加在最後。新增與修改共用。
 * @param ledger 帳本
 * @param kind 種類
 * @param body 內容
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
function place<K extends ItemKind>(
  ledger: Ledger,
  kind: K,
  body: unknown,
  builtin: readonly Lens[],
): WriteResult {
  const problems = problemsOf(ledger, kind, body, builtin)
  if (!isChecked(kind, body, problems)) return { problems }

  // 寫進去之後整本帳都要合格
  const id = bodyIdOf(kind, body)
  const items = itemsOf(ledger, kind)
  const next = items.some((item) => bodyIdOf(kind, item) === id)
    ? items.map((item) => (bodyIdOf(kind, item) === id ? body : item))
    : [...items, body]
  return commit(withItems(ledger, kind, next), builtin, invalidAfter)
}

/**
 * 交易的每一筆明細各自換過。
 * @param entry 交易
 * @param change 換法
 * @returns 換過的交易，沒有一筆換掉時是原來的
 */
function linesChanged(entry: Entry, change: (line: Line) => Line): Entry {
  const lines = mapSame(entry.lines, change)
  return lines === entry.lines ? entry : { ...entry, lines }
}

/**
 * 規則的每一個階段的每一筆範本的明細各自換過。
 * @param rule 規則
 * @param change 換法
 * @returns 換過的規則，沒有一筆換掉時是原來的
 */
function templatesChanged(rule: Rule, change: (line: TemplateLine) => TemplateLine): Rule {
  const phases = mapSame(rule.phases, (phase) => {
    const lines = mapSame(phase.lines, change)
    return lines === phase.lines ? phase : { ...phase, lines }
  })
  return phases === rule.phases ? rule : { ...rule, phases }
}

/**
 * 篩選裡的每一層各自換過：all、any 裡的每一個與 not 先換，再換這一層。
 * @param where 篩選
 * @param change 一層的換法
 * @returns 換過的篩選，沒有一處換掉時是原來的
 */
function whereChanged(where: Where, change: (w: Where) => Where): Where {
  const all = Array.isArray(where.all)
    ? mapSame(where.all, (w) => whereChanged(w, change))
    : where.all
  const any = Array.isArray(where.any)
    ? mapSame(where.any, (w) => whereChanged(w, change))
    : where.any
  const not = isRecord(where.not) ? whereChanged(where.not, change) : where.not
  const inner =
    all === where.all && any === where.any && not === where.not
      ? where
      : {
          ...where,
          ...(all === undefined ? {} : { all }),
          ...(any === undefined ? {} : { any }),
          ...(not === undefined ? {} : { not }),
        }
  return change(inner)
}

/**
 * 篩選裡有沒有一層合乎條件：all、any 裡的每一個與 not 都看。
 * @param where 篩選
 * @param test 一層的條件
 * @returns 有一層合乎時是 true
 */
function whereSome(where: Where, test: (w: Where) => boolean): boolean {
  return (
    test(where) ||
    (Array.isArray(where.all) && where.all.some((w) => whereSome(w, test))) ||
    (Array.isArray(where.any) && where.any.some((w) => whereSome(w, test))) ||
    (isRecord(where.not) && whereSome(where.not, test))
  )
}

/**
 * 鏡頭的篩選換過。
 * @param lens 鏡頭
 * @param change 篩選的一層的換法
 * @returns 換過的鏡頭，沒有篩選或沒有一處換掉時是原來的
 */
function lensChanged(lens: Lens, change: (w: Where) => Where): Lens {
  if (!lens.where) return lens
  const where = whereChanged(lens.where, change)
  return where === lens.where ? lens : { ...lens, where }
}

/**
 * 一筆明細少了一個標籤，只剩它時連標籤欄一起刪除。
 * @param line 交易或範本的明細
 * @param tag 標籤
 * @returns 換過的明細，沒有這個標籤時是原來的
 */
function untagged<L extends { tags?: string[] }>(line: L, tag: string): Omit<L, 'tags'> {
  if (!Array.isArray(line.tags) || !line.tags.includes(tag)) return line
  const { tags, ...rest } = line
  const left = tags?.filter((t) => t !== tag) ?? []
  return left.length ? { ...rest, tags: left } : rest
}

/**
 * 產生一個識別：隨機產生，兩台裝置各自新增不會相同。單位的代號與資料源的鍵由人填寫。
 * @returns UUID
 */
export function createId(): string {
  return crypto.randomUUID()
}

/**
 * 新增一樣東西：沒有給識別時產生一個，那個識別已經有了是問題。
 * @param ledger 帳本
 * @param kind 種類
 * @param body 內容
 * @param builtin 內建的鏡頭
 * @returns 新的帳本與識別，或問題
 */
export function add(
  ledger: Ledger,
  kind: ItemKind,
  body: unknown,
  builtin: readonly Lens[] = [],
): AddResult {
  const key = KINDS[kind].key
  const full =
    isRecord(body) && key === 'id' && body.id === undefined ? { id: createId(), ...body } : body
  const id = isRecord(full) ? full[key] : undefined
  if (hasItem(ledger, kind, id))
    return { problems: [message('problems.itemExists', { id: paramOf(id), kind: nameOf(kind) })] }
  const r = place(ledger, kind, full, builtin)
  return 'problems' in r ? r : { id: String(id), ledger: r.ledger }
}

/**
 * 修改一樣東西或設定：整筆換掉，那個識別不在帳本裡是問題。設定只能修改，整份換掉。
 * @param ledger 帳本
 * @param kind 種類，或帳本的設定
 * @param body 內容
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function update(
  ledger: Ledger,
  kind: WriteKind,
  body: unknown,
  builtin: readonly Lens[] = [],
): WriteResult {
  if (kind === 'ledger') {
    const problems = problemsOf(ledger, kind, body)
    if (!isSettings(body, problems)) return { problems }
    return commit(
      { ...ledger, level: body.level, unit: body.unit, week: body.week },
      builtin,
      invalidAfter,
    )
  }

  // 一樣東西：識別要已經在帳本裡
  const id = isRecord(body) ? body[KINDS[kind].key] : undefined
  if (!hasItem(ledger, kind, id))
    return { problems: [message('problems.itemMissing', { id: paramOf(id), kind: nameOf(kind) })] }
  return place(ledger, kind, body, builtin)
}

/**
 * 刪除一樣東西：刪掉之後整本帳都要合格，不合格的那些是還用到它的。
 * @param ledger 帳本
 * @param kind 種類
 * @param id 識別
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function remove(
  ledger: Ledger,
  kind: ItemKind,
  id: string,
  builtin: readonly Lens[] = [],
): WriteResult {
  if (!hasItem(ledger, kind, id))
    return { problems: [message('problems.itemMissing', { id, kind: nameOf(kind) })] }
  return commit(without(ledger, kind, id), builtin, stillUsed)
}

/**
 * 入帳：規則的一期記成一筆交易的內容，還沒新增進帳本。明細照範本算，備註是階段的備註，沒有填寫時是規則的名稱。at 是那一期那一天在當地開始的那一刻，和預計的交易相同，配對一定對得回那一期。
 * @param ledger 帳本
 * @param tz 時區
 * @param ruleId 規則的識別
 * @param day 那一期的日，YYYY-MM-DD
 * @param today 今天，YYYY-MM-DD
 * @param params 參數的值
 * @returns 交易的內容，或問題
 * @throws 範本算不出來以外的錯誤
 */
export function realize(
  ledger: Ledger,
  tz: string,
  ruleId: string,
  day: string,
  today: string,
  params: Record<string, number> = {},
): RealizeResult {
  const rule = ledger.rules.find((r) => r.id === ruleId)
  if (!rule)
    return { problems: [message('problems.itemMissing', { id: ruleId, kind: nameOf('rule') })] }
  const book = bookOf(ledger, tz)
  const now = dayNumber(today)
  const d = dayNumber(day)
  const horizon = Math.max(now, d)
  const period = periodsOf(book, rule, now, horizon).find((p) => p.dayNumber === d)
  if (!period) return { problems: [message('problems.periodMissing', { day })] }
  const missing = (period.phase.vars ?? []).filter((k) => !Object.hasOwn(params, k))
  if (missing.length) return { problems: [message('problems.paramsMissing', { names: missing })] }

  // 明細：預計的交易已經算好的照它，有參數的階段照範本算
  try {
    const planned = plannedOf(book, now, horizon).entries.find((e) => e.id === `${ruleId}@${day}`)
    const lines = planned
      ? planned.lines
      : templateLines(book, period.phase, {
          dayNumber: d,
          days: d - period.previous,
          known: linesFacts(book),
          params,
        })
    return { at: startOf(day, tz), lines, note: period.phase.note ?? rule.name, rule: ruleId }
  } catch (e) {
    if (!(e instanceof MessageError)) throw e
    return { problems: [e.detail] }
  }
}

/**
 * 標籤改名：明細、規則的範本與鏡頭的篩選一起換，新的名稱已經有時新舊合成一個。
 * @param ledger 帳本
 * @param from 舊的名稱
 * @param to 新的名稱
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function renameTag(
  ledger: Ledger,
  from: string,
  to: string,
  builtin: readonly Lens[] = [],
): WriteResult {
  const retag = <L extends { tags?: string[] }>(line: L): L => {
    const tags = renamed(line.tags, from, to)
    return tags === line.tags ? line : { ...line, tags }
  }
  const next: Ledger = {
    ...ledger,
    entries: mapSame(ledger.entries, (e) => linesChanged(e, retag)),
    lenses: mapSame(ledger.lenses, (l) =>
      lensChanged(l, (w) => {
        const tags = renamed(w.tags, from, to)
        return tags === w.tags ? w : { ...w, tags }
      }),
    ),
    rules: mapSame(ledger.rules, (r) => templatesChanged(r, retag)),
  }
  return commit(next, builtin, each)
}

/**
 * 刪除標籤：明細與規則的範本少了這個標籤，只剩它時連標籤欄一起刪除，交易與規則都留著。鏡頭的篩選讀這個標籤時交回問題、帳本不動，刪除篩選的條件會換掉鏡頭算的東西，先修改鏡頭再刪除。
 * @param ledger 帳本
 * @param tag 標籤
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function removeTag(ledger: Ledger, tag: string, builtin: readonly Lens[] = []): WriteResult {
  const reads = ledger.lenses.filter(
    (l) => l.where && whereSome(l.where, (w) => Array.isArray(w.tags) && w.tags.includes(tag)),
  )
  if (reads.length)
    return {
      problems: reads.map((l) =>
        message('problems.located', {
          at: itemNameOf('lens', l.id),
          problem: message('problems.tagReadByLens', { tag }),
        }),
      ),
    }

  // 明細與範本的明細少了這個標籤
  const next: Ledger = {
    ...ledger,
    entries: mapSame(ledger.entries, (e) => linesChanged(e, (l) => untagged(l, tag))),
    rules: mapSame(ledger.rules, (r) => templatesChanged(r, (l) => untagged(l, tag))),
  }
  return commit(next, builtin, each)
}

/**
 * 刪除規則：先移除關聯的交易的戳記，再刪除規則，交易都留著。
 * @param ledger 帳本
 * @param id 規則的識別
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function removeRule(ledger: Ledger, id: string, builtin: readonly Lens[] = []): WriteResult {
  if (!ledger.rules.some((r) => r.id === id))
    return { problems: [message('problems.itemMissing', { id, kind: nameOf('rule') })] }
  const next: Ledger = {
    ...ledger,
    entries: ledger.entries.map((e) => {
      if (e.rule !== id) return e
      const { rule, ...rest } = e
      return rule === undefined ? e : rest
    }),
    rules: ledger.rules.filter((r) => r.id !== id),
  }
  return commit(next, builtin, each)
}

/**
 * 甲乙之間的轉移：兩端是甲與乙、哪一邊都可以，沒有換單位。併入時可以一起刪除。
 * @param from 甲
 * @param to 乙
 * @returns 判斷一筆明細的函式
 */
export function isBetween(from: string, to: string): (line: Line) => boolean {
  return (line) =>
    ((line.from === from && line.to === to) || (line.from === to && line.to === from)) &&
    (line.toUnit === undefined || line.toUnit === line.unit)
}

/**
 * 併入：指到甲的明細、範本的明細、下層的科目與鏡頭的篩選改指到乙，範本的算式讀甲的餘額改讀乙的，再刪除甲，乙原本在甲底下時改接甲的上層。甲和乙之間的轉移併了會兩端相同，預設交回問題。一起刪除時先刪除那幾筆明細，整筆交易只剩它們的刪除整筆，合起來的餘額和刪除之前相同。
 * @param ledger 帳本
 * @param from 甲：被併掉的科目
 * @param to 乙：留下來的科目
 * @param options 選項
 * @param options.dropBetween 中間的轉移一起刪除，沒有填寫時不刪除
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，或問題
 */
export function mergeNode(
  ledger: Ledger,
  from: string,
  to: string,
  options: { dropBetween?: boolean } = {},
  builtin: readonly Lens[] = [],
): WriteResult {
  const a = ledger.nodes.find((n) => n.id === from)
  const b = ledger.nodes.find((n) => n.id === to)
  if (!a || !b)
    return {
      problems: [message('problems.itemMissing', { id: a ? to : from, kind: nameOf('node') })],
    }
  if (from === to) return { problems: [message('problems.mergeSelf')] }

  // 明細與範本的明細：兩端是甲的換成乙，範本的算式讀甲的餘額的改讀乙的
  const ends = <L extends { from: string; to: string }>(line: L): L =>
    line.from === from || line.to === from
      ? { ...line, from: line.from === from ? to : line.from, to: line.to === from ? to : line.to }
      : line
  const template = (line: TemplateLine): TemplateLine => {
    const moved = ends(line)
    if (typeof moved.amount !== 'string') return moved
    const amount = moved.amount.replace(BALANCE, (m: string, id: string) =>
      id === from ? `balance("${to}")` : m,
    )
    return amount === moved.amount ? moved : { ...moved, amount }
  }

  // 鏡頭的篩選：under、against 裡的甲換成乙
  const filters = (w: Where): Where => {
    const under = renamed(w.under, from, to)
    const against = renamed(w.against, from, to)
    return under === w.under && against === w.against
      ? w
      : {
          ...w,
          ...(against === w.against ? {} : { against }),
          ...(under === w.under ? {} : { under }),
        }
  }

  // 中間的轉移：一起刪除時先刪除那幾筆明細，整筆交易只剩它們的刪除整筆
  const between = isBetween(from, to)
  const kept = options.dropBetween
    ? ledger.entries
        .map((e) =>
          e.lines.some(between) ? { ...e, lines: e.lines.filter((l) => !between(l)) } : e,
        )
        .filter((e) => e.lines.length)
    : ledger.entries

  // 科目：乙原本在甲底下時接甲的上層，甲的下層改接乙
  const nodes = ledger.nodes
    .filter((n) => n.id !== from)
    .map((n) =>
      n.id === to && n.up === from ? { ...n, up: a.up } : n.up === from ? { ...n, up: to } : n,
    )

  // 整本改好之後檢查一次：有問題的每一樣都列出來，帳本不動
  const next: Ledger = {
    ...ledger,
    entries: mapSame(kept, (e) => linesChanged(e, ends)),
    lenses: mapSame(ledger.lenses, (l) => lensChanged(l, filters)),
    nodes,
    rules: mapSame(ledger.rules, (r) => templatesChanged(r, template)),
  }
  return commit(next, builtin, each)
}

/**
 * 一個寫入的動作照種類交給對應的寫入：畫面與給 AI 的工具送出的動作都由這裡寫進帳本。
 * @param ledger 帳本
 * @param action 寫入的動作
 * @param builtin 內建的鏡頭
 * @returns 新的帳本，新增時帶著識別，或問題
 */
export function writeOf(
  ledger: Ledger,
  action: WriteAction,
  builtin: readonly Lens[] = [],
): AddResult | WriteResult {
  switch (action.write) {
    case 'merge':
      return mergeNode(
        ledger,
        action.from,
        action.to,
        { dropBetween: action.dropBetween },
        builtin,
      )
    case 'renameTag':
      return renameTag(ledger, action.from, action.to, builtin)
    case 'removeTag':
      return removeTag(ledger, action.tag, builtin)
    case 'removeRule':
      return removeRule(ledger, action.id, builtin)
    case 'remove':
      return action.kind === 'ledger'
        ? { problems: [message('problems.itemMissing', { id: action.id, kind: action.kind })] }
        : remove(ledger, action.kind, action.id, builtin)
    case 'add':
      return action.kind === 'ledger'
        ? update(ledger, action.kind, action.body, builtin)
        : add(ledger, action.kind, action.body, builtin)
    default:
      return update(ledger, action.kind, action.body, builtin)
  }
}
