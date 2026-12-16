/** 給 AI 代理的工具做的事：讀帳本的摘要、寫法、一樣東西、交易、規則的每一期、鏡頭的結果與價格，記一筆、寫入、入帳、同步與備份。瀏覽器的 WebMCP 與本地的 MCP 伺服器共用，接上的應用程式交出現在的畫面、收下送出的事件；參數由每一個工具自己驗；寫入先經寫入的那一層檢查，通過時以 AI 代理的身分送出同一個動作，交回應用程式說的話與同步的狀態；給人看的字照語系。瀏覽器有 document.modelContext 時登記每一個工具，交進來的 AbortSignal 取消登記 */

import type { AppEvent, ScreenView, WriteAction } from '@/types/app'
import type { Entry, Ledger, Line } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { LensResult } from '@/types/result'
import type { AgentTool, ToolApp } from '@/types/tool'
import type { Env } from '@/types/widgets'
import type { ItemKind, WriteKind } from '@/types/write'

import { BADGE_BASE_KEYS, BADGE_TRIM_KEYS } from '@/constants/badges'
import { BUILTIN } from '@/constants/builtinLenses'
import { SERIES } from '@/constants/formula'
import { AGG_NAMES, GRAINS, LENS_KEYS, LINE_KINDS, SEVERITY, SOURCES, SPEC } from '@/constants/lens'
import { HUES } from '@/constants/palette'
import { WEBMCP_LIMITS, WEBMCP_PARAM_KINDS, WEBMCP_TOOLS } from '@/constants/webmcp'
import { FIELDS, ITEM_KINDS, KINDS, REPEATS, WEEK } from '@/constants/write'
import { stable } from '@/utils/file/hash'
import { dayNumber, dayText, isDayText } from '@/utils/ledger/date'
import { marketsOf } from '@/utils/ledger/market'
import { message, MessageError } from '@/utils/ledger/message'
import { isFiniteNumber, isRecord, isText } from '@/utils/ledger/value'
import { describeFunctions } from '@/utils/lens/formula'
import { isLensShape } from '@/utils/lens/lensSpec'
import { factNames } from '@/utils/widgets/formula'
import { daysOf, lensName } from '@/utils/widgets/shared'
import { bodyIdOf, itemIdOf, itemsOf, problemsOf } from '@/utils/write/check'
import { periodsOf, plannedOf } from '@/utils/write/rule'
import { add, createId, realize, update, writeOf } from '@/utils/write/write'

import { sayOf } from './appConfig'

/**
 * 參數不合格的一句。
 * @param name 參數的名稱
 * @returns 一句
 */
function bad(name: string): Message {
  return message('pages.app.tools.param', { name })
}

/**
 * 還沒打開時的結果。
 * @returns 問題
 */
function closed(): Record<string, unknown> {
  return { problems: [sayOf()(message('pages.app.tools.closed'))] }
}

/**
 * 一樣東西不在帳本裡的一句。
 * @param kind 種類
 * @param id 識別
 * @returns 一句
 */
function missing(kind: ItemKind, id: string): Message {
  return message('problems.itemMissing', { id, kind: message(`items.names.${kind}`) })
}

/**
 * 一個值是字串，空字串也算。
 * @param value 任何值
 * @returns 是字串時是 true
 */
function isString(value: unknown): value is string {
  return typeof value === 'string'
}

/**
 * 一個值是是非。
 * @param value 任何值
 * @returns 是 true 或 false 時是 true
 */
function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

/**
 * 一個值是有字的字串的清單。
 * @param value 任何值
 * @returns 是清單而且每一個都是有字的字串時是 true
 */
function isTexts(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText)
}

/**
 * 一個值是至少有一個的清單。
 * @param value 任何值
 * @returns 是有東西的清單時是 true
 */
function isFilled(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length > 0
}

/**
 * 一個值是名稱對數字。
 * @param value 任何值
 * @returns 是一筆資料而且每一個值都是有限的數字時是 true
 */
function isNumbers(value: unknown): value is Record<string, number> {
  return isRecord(value) && Object.values(value).every(isFiniteNumber)
}

/**
 * 一個值是帳本裡的東西的種類。
 * @param value 任何值
 * @returns 是種類時是 true
 */
function isItemKind(value: unknown): value is ItemKind {
  return ITEM_KINDS.some((k) => k === value)
}

/**
 * 一個值是寫入的對象：一種東西，或帳本的設定。
 * @param value 任何值
 * @returns 是寫入的對象時是 true
 */
function isWriteKind(value: unknown): value is WriteKind {
  return value === 'ledger' || isItemKind(value)
}

/**
 * 一個範圍裡的整數的判斷。
 * @param min 最小
 * @param max 最大
 * @returns 判斷一個值是那個範圍裡的整數
 */
function countIn(min: number, max: number): (value: unknown) => value is number {
  return (value): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

/**
 * 一個值是寫得出時間的字串。
 * @param value 任何值
 * @returns 是讀得出時間的字串時是 true
 */
function isMoment(value: unknown): value is string {
  return isText(value) && !Number.isNaN(Date.parse(value))
}

/**
 * 必填的參數：照判斷收下。
 * @param input 參數
 * @param name 參數的名稱
 * @param is 判斷
 * @param label 問題裡寫的名稱，預設是參數的名稱
 * @returns 參數的值
 * @throws {MessageError} 沒有填寫或不合格時
 */
function need<T>(
  input: Record<string, unknown>,
  name: string,
  is: (value: unknown) => value is T,
  label = name,
): T {
  const value = input[name]
  if (!is(value)) throw new MessageError(bad(label))
  return value
}

/**
 * 選填的參數：有填寫時照判斷收下。
 * @param input 參數
 * @param name 參數的名稱
 * @param is 判斷
 * @param label 問題裡寫的名稱，預設是參數的名稱
 * @returns 參數的值，沒有填寫時是沒有
 */
function maybe<T>(
  input: Record<string, unknown>,
  name: string,
  is: (value: unknown) => value is T,
  label = name,
): T | undefined {
  return input[name] === undefined ? undefined : need(input, name, is, label)
}

/**
 * 指到帳本裡的單位的參數。
 * @param env 環境
 * @param input 參數
 * @param name 參數的名稱
 * @param fallback 沒有填寫時的單位
 * @returns 單位的代號
 * @throws {MessageError} 沒有填寫又沒有預設，或那個單位不在帳本裡時
 */
function unitIn(env: Env, input: Record<string, unknown>, name: string, fallback?: string): string {
  const code = maybe(input, name, isText) ?? fallback
  if (code === undefined || !env.ledger.units.some((u) => u.code === code))
    throw new MessageError(bad(name))
  return code
}

/**
 * 應用程式說的話：送出之後多了一句提示訊息時是它的字與等級。
 * @param before 送出之前的畫面
 * @param after 送出之後的畫面
 * @returns 那一句與等級，沒有多一句時是空的
 */
function saidOf(before: ScreenView | undefined, after: ScreenView): Record<string, unknown> {
  const toast = after.toast
  return toast && toast !== before?.toast ? { level: toast.level, said: toast.name } : {}
}

/**
 * 一筆明細的參數讀成明細：兩端、數字與單位必填，其餘照型別檢查。
 * @param value 參數
 * @param at 參數的名稱
 * @returns 明細
 * @throws {MessageError} 參數不合格時，寫出第一個不合格的
 */
function lineOf(value: unknown, at: string): Line {
  if (!isRecord(value)) throw new MessageError(bad(at))
  const from = need(value, 'from', isText, `${at}.from`)
  const to = need(value, 'to', isText, `${at}.to`)
  const amount = need(value, 'amount', isFiniteNumber, `${at}.amount`)
  const unit = need(value, 'unit', isText, `${at}.unit`)
  const toAmount = maybe(value, 'toAmount', isFiniteNumber, `${at}.toAmount`)
  const toUnit = maybe(value, 'toUnit', isText, `${at}.toUnit`)
  const on = maybe(value, 'on', isDayText, `${at}.on`)
  const tags = maybe(value, 'tags', isTexts, `${at}.tags`)
  return {
    amount,
    from,
    to,
    unit,
    ...(toAmount === undefined ? {} : { toAmount }),
    ...(toUnit === undefined ? {} : { toUnit }),
    ...(on === undefined ? {} : { on }),
    ...(tags === undefined ? {} : { tags }),
  }
}

/**
 * 記一筆的參數讀成還沒有識別的交易：時間預設是現在，備註預設是空的，明細至少一筆。
 * @param input 參數
 * @param now 現在
 * @returns 交易，沒有識別
 * @throws {MessageError} 參數不合格時，寫出第一個不合格的
 */
function entryOf(input: Record<string, unknown>, now: string): Omit<Entry, 'id'> {
  const at = maybe(input, 'at', isMoment) ?? now
  const note = maybe(input, 'note', isString) ?? ''
  const lines = need(input, 'lines', isFilled).map((row, i) => lineOf(row, `lines[${i}]`))
  return { at: new Date(at).toISOString(), lines, note }
}

/**
 * 一個鏡頭的結果給 AI 看的樣子：今天所在的那一段的值、等級與每一列每一段的值。
 * @param env 環境
 * @param lens 鏡頭
 * @param r 結果
 * @returns 結果
 */
function resultView(env: Env, lens: Lens, r: LensResult): Record<string, unknown> {
  return {
    error: r.error ?? null,
    id: lens.id,
    level: r.level ?? null,
    name: lensName(env, lens),
    rows: r.rows.map((row) => ({
      cells: row.cells.map((c, i) => ({ label: c.label, value: row.value[i] ?? null })),
      label: row.label,
    })),
    unit: r.unit,
    value: r.value,
  }
}

/**
 * 帳本的摘要：今天、歸帳的單位、每一個科目、單位、交易與規則的數量、交易的頭尾與每一個鏡頭。
 * @param env 環境
 * @returns 摘要
 */
function summaryOf(env: Env): Record<string, unknown> {
  const { book, ledger } = env
  const times = ledger.entries.map((e) => e.at).sort()
  return {
    entries: { count: times.length, first: times[0] ?? null, last: times.at(-1) ?? null },
    lenses: env.all.map((l) => ({ id: l.id, name: lensName(env, l) })),
    nodes: ledger.nodes.map((n) => ({
      held: book.isHeld(n.id),
      id: n.id,
      name: n.name,
      unit: book.unitOf(n.id) ?? null,
      up: n.up,
      ...(n.hidden ? { hidden: true } : {}),
    })),
    rules: ledger.rules.length,
    today: env.today,
    unit: ledger.unit,
    units: ledger.units.map((u) => ({
      code: u.code,
      decimals: u.decimals,
      name: u.name,
      ...(u.market ? { market: u.market, symbol: u.symbol } : {}),
    })),
  }
}

/**
 * 寫法：每一種東西存下來的欄位與識別、可以填的值與帳本裡的市場、鏡頭的寫法與每一個參數的種類、算式的函式與讀得到的名稱。
 * @param env 環境
 * @returns 寫法
 */
function formatsOf(env: Env): Record<string, unknown> {
  return {
    fields: FIELDS,
    formula: {
      functions: describeFunctions().map((f) => ({
        name: f.name,
        params: f.params.map((p) => ({
          kind: env.say(p.kind),
          name: env.say(p.name),
          optional: p.optional,
        })),
        says: env.say(f.says),
        signature: env.say(f.signature),
        where: env.say(f.where),
        ...(f.more ? { more: true } : {}),
      })),
      names: factNames(env),
      series: SERIES,
    },
    ids: Object.fromEntries(ITEM_KINDS.map((k) => [k, KINDS[k].key])),
    lens: {
      aggregates: AGG_NAMES,
      by: SPEC.by,
      calls: SPEC.call,
      grains: GRAINS,
      keys: LENS_KEYS,
      levels: [...SEVERITY, 'neutral'],
      lineKinds: LINE_KINDS,
      paramKinds: WEBMCP_PARAM_KINDS,
      range: SPEC.range,
      sources: SOURCES,
      where: SPEC.where,
    },
    values: {
      badgeBases: BADGE_BASE_KEYS,
      badgeTrims: BADGE_TRIM_KEYS,
      hues: HUES.map((h) => h.name),
      markets: marketsOf(env.ledger.sources).map((m) => ({
        key: m.key,
        name: env.say(m.name),
        symbol: m.symbol.source,
      })),
      repeats: REPEATS,
      week: WEEK,
    },
  }
}

/**
 * 一樣東西存下來的全部內容：鏡頭含內建的，名稱照語系；設定是歸帳的單位、一週的第一天與類別的層。
 * @param env 環境
 * @param input 參數：種類與識別
 * @returns 種類與內容
 * @throws {MessageError} 參數不合格，或那一樣不在帳本裡時
 */
function itemOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const kind = need(input, 'kind', isWriteKind)
  const { ledger } = env
  if (kind === 'ledger')
    return { item: { level: ledger.level, unit: ledger.unit, week: ledger.week }, kind }

  // 一樣東西：鏡頭由全部的鏡頭找，其餘由帳本的清單找
  const id = need(input, 'id', isText)
  const lens = kind === 'lens' ? env.all.find((l) => l.id === id) : undefined
  const item = lens
    ? { ...lens, name: lensName(env, lens) }
    : itemsOf(ledger, kind).find((x) => itemIdOf(kind, x) === id)
  if (!item) throw new MessageError(missing(kind, id))
  return { item, kind }
}

/**
 * 找交易：備註的字、科目與標籤照篩選，期間沒有填寫的一端到交易最早或最晚的那一天，新的在前，一次一頁。
 * @param env 環境
 * @param input 參數
 * @returns 符合的筆數、跳過幾筆與這一頁的交易
 * @throws {MessageError} 參數不合格時
 */
function searchOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const text = maybe(input, 'text', isText)
  const nodes = maybe(input, 'nodes', isTexts)
  const tags = maybe(input, 'tags', isTexts)
  const offset = maybe(input, 'offset', countIn(0, Number.MAX_SAFE_INTEGER)) ?? 0
  const limit = maybe(input, 'limit', countIn(1, WEBMCP_LIMITS.pageMax)) ?? WEBMCP_LIMITS.pageSize

  // 期間：沒有填寫的一端照交易出現的日子
  const days = env.ledger.entries.flatMap((e) => daysOf(e, env.tz, env.book)).sort()
  const since = maybe(input, 'since', isDayText) ?? days[0] ?? env.today
  const until = maybe(input, 'until', isDayText) ?? days.at(-1) ?? env.today

  // 篩選照鏡頭的寫法，新的在前
  const where = {
    ...(text === undefined ? {} : { text: [text] }),
    ...(nodes === undefined ? {} : { under: nodes }),
    ...(tags === undefined ? {} : { tags }),
  }
  const found = env.evaluator
    .entriesOf(where, { span: { since, until } })
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  return { entries: found.slice(offset, offset + limit), offset, total: found.length }
}

/**
 * 規則與它們到期與預計的每一期：由今天往後看幾天，要填參數的一期寫出參數的名稱，其餘寫出入帳時的明細。
 * @param env 環境
 * @param input 參數：一條規則與看幾天
 * @returns 今天、看到哪一天與每一條規則
 * @throws {MessageError} 參數不合格、規則不在帳本裡，或範本的算式算不出來時
 */
function rulesOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const id = maybe(input, 'rule', isText)
  const days = maybe(input, 'days', countIn(1, WEBMCP_LIMITS.ruleDaysMax)) ?? WEBMCP_LIMITS.ruleDays
  const rules = env.ledger.rules.filter((r) => id === undefined || r.id === id)
  if (id !== undefined && !rules.length) throw new MessageError(missing('rule', id))

  // 每一期：預計的交易已經照範本算好的明細照它
  const today = dayNumber(env.today)
  const horizon = today + days
  const planned = new Map(plannedOf(env.book, today, horizon).entries.map((e) => [e.id, e]))
  return {
    rules: rules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      ...(rule.until === undefined ? {} : { until: rule.until }),
      periods: periodsOf(env.book, rule, today, horizon)
        .filter((p) => (p.state === 'due' || p.state === 'planned') && p.dayNumber <= horizon)
        .map((p) => {
          const day = dayText(p.dayNumber)
          const vars = p.phase.vars ?? []
          return {
            day,
            note: p.phase.note ?? rule.name,
            state: p.state,
            ...(vars.length ? { vars } : { lines: planned.get(`${rule.id}@${day}`)?.lines ?? [] }),
          }
        }),
    })),
    today: env.today,
    until: dayText(horizon),
  }
}

/**
 * 一個鏡頭的結果：帳本裡或內建的鏡頭，照參數與單位求值。
 * @param env 環境
 * @param input 參數：鏡頭的識別、選填的參數與單位
 * @returns 結果
 * @throws {MessageError} 參數不合格、鏡頭不在帳本裡，或求值帶著給人看的字失敗時
 */
function lensOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const lens = env.evaluator.lensById(need(input, 'lens', isText))
  const unit = unitIn(env, input, 'unit', env.ledger.unit)
  const params = maybe(input, 'params', isRecord) ?? {}
  return resultView(env, lens, env.evaluator.resultOf(lens, params, unit))
}

/**
 * 不存檔的鏡頭的結果：沒有識別與名稱時補上，經和存一個鏡頭相同的檢查，通過時求值。
 * @param env 環境
 * @param input 參數：鏡頭、選填的參數與單位
 * @returns 結果，或檢查的問題
 * @throws {MessageError} 參數不合格，或求值帶著給人看的字失敗時
 */
function evaluateOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const draft = { id: createId(), name: '', ...need(input, 'lens', isRecord) }
  const problems = problemsOf(env.ledger, 'lens', draft, BUILTIN)
  if (problems.length) return { problems: problems.map((p) => env.say(p)) }
  if (!isLensShape(draft)) throw new MessageError(bad('lens'))

  // 求值：沒有給單位時照鏡頭自己的單位
  const unit = input.unit === undefined ? undefined : unitIn(env, input, 'unit')
  const params = maybe(input, 'params', isRecord) ?? {}
  return resultView(env, draft, env.evaluator.resultOf(draft, params, unit))
}

/**
 * 一個單位在一段期間每一天的價格：它自己的價格與計價的單位、價格由市場或定價來，與換成另一個單位的值。
 * @param env 環境
 * @param input 參數：單位、換成哪一個單位與期間
 * @returns 單位、換成的單位與每一天
 * @throws {MessageError} 參數不合格，或期間倒過來、超過上限時
 */
function pricesOf(env: Env, input: Record<string, unknown>): Record<string, unknown> {
  const unit = unitIn(env, input, 'unit')
  const into = unitIn(env, input, 'in', env.ledger.unit)
  const until = maybe(input, 'until', isDayText) ?? env.today
  const since =
    maybe(input, 'since', isDayText) ?? dayText(dayNumber(until) - WEBMCP_LIMITS.priceDays + 1)
  const first = dayNumber(since)
  const last = dayNumber(until)
  if (last < first || last - first >= WEBMCP_LIMITS.priceDaysMax)
    throw new MessageError(bad('since'))

  // 每一天：換算路上的第一站與換成的值，查不到時是 null
  const days = Array.from({ length: last - first + 1 }, (_, i) => first + i).map((n) => {
    const step = env.book.stepOf(unit, n)
    const value = env.book.priceOf(unit, into, n)
    return {
      day: dayText(n),
      price: step ? { by: step.by, day: step.day, quote: step.next, value: step.value } : null,
      value: value || null,
    }
  })
  return { days, in: into, unit }
}

/**
 * 寫入的那一層交回的問題，換成給人看的字。
 * @param env 環境
 * @param problems 問題
 * @returns 每一個問題一句
 */
function refused(env: Env, problems: Message[]): Record<string, unknown> {
  return { problems: problems.map((p) => env.say(p)) }
}

/**
 * 送出寫入：以 AI 代理的身分送出寫入的那一層檢查過的動作，帳本換成算好的那一本時交回識別，其餘交回沒有寫上；一起交回應用程式說的話與同步的狀態。
 * @param app 應用程式
 * @param action 寫入的動作
 * @param expected 寫入的那一層算好的帳本
 * @param id 新增或修改的那一樣的識別，沒有時不交回
 * @returns 識別、應用程式說的話與同步的狀態，沒有寫上時是問題
 */
async function sent(
  app: ToolApp,
  action: WriteAction,
  expected: Ledger,
  id?: string,
): Promise<Record<string, unknown>> {
  const before = app.view()
  await app.send({ action, type: 'write' }, 'agent')
  const after = app.view()
  if (!after) return closed()
  const done = stable(after.env.ledger) === stable(expected)
  const result = done
    ? id === undefined
      ? {}
      : { id }
    : { problems: [after.env.say(message('pages.app.tools.unwritten'))] }
  return { ...result, ...saidOf(before, after), sync: after.top.sync.name }
}

/**
 * 新增或修改一樣東西或設定：寫入的那一層寫好之後，送出的內容是寫好的帳本裡的那一樣。
 * @param app 應用程式
 * @param env 現在的環境
 * @param write 新增或修改
 * @param kind 種類，或帳本的設定
 * @param body 內容
 * @returns 識別、應用程式說的話與同步的狀態，或問題
 * @throws {MessageError} 寫好的帳本裡找不到那一樣時
 */
async function upserted(
  app: ToolApp,
  env: Env,
  write: 'add' | 'update',
  kind: WriteKind,
  body: unknown,
): Promise<Record<string, unknown>> {
  if (kind === 'ledger') {
    const r = update(env.ledger, kind, body, BUILTIN)
    if ('problems' in r) return refused(env, r.problems)
    const { level, unit, week } = r.ledger
    return sent(app, { body: { level, unit, week }, kind, write: 'update' }, r.ledger)
  }

  // 一樣東西：新增時沒有識別的由寫入的那一層產生
  const r =
    write === 'add' ? add(env.ledger, kind, body, BUILTIN) : update(env.ledger, kind, body, BUILTIN)
  if ('problems' in r) return refused(env, r.problems)
  const id = 'id' in r ? r.id : bodyIdOf(kind, body)
  const item = itemsOf(r.ledger, kind).find((x) => itemIdOf(kind, x) === id)
  if (!item) throw new MessageError(bad('body'))
  return sent(app, { body: item, kind, write }, r.ledger, itemIdOf(kind, item))
}

/**
 * 一個寫入的動作先交給寫入的那一層：有問題時交回給人看的問題，通過時送出動作。
 * @param app 應用程式
 * @param env 現在的環境
 * @param action 要送出的動作
 * @returns 應用程式說的話與同步的狀態，或問題
 */
async function committed(
  app: ToolApp,
  env: Env,
  action: WriteAction,
): Promise<Record<string, unknown>> {
  const r = writeOf(env.ledger, action, BUILTIN)
  return 'problems' in r ? refused(env, r.problems) : sent(app, action, r.ledger)
}

/**
 * 記一筆：參數讀成交易，新增時經寫入的那一層檢查。
 * @param app 應用程式
 * @param env 現在的環境
 * @param input 參數
 * @returns 新的交易的識別、應用程式說的話與同步的狀態，或問題
 */
async function recorded(
  app: ToolApp,
  env: Env,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return upserted(app, env, 'add', 'entry', entryOf(input, env.now))
}

/**
 * 寫入：新增、修改、刪除一樣東西，併入科目、標籤改名與刪除標籤；刪除規則時交易留著，和畫面上刪除規則相同。
 * @param app 應用程式
 * @param env 現在的環境
 * @param input 參數
 * @returns 送出的結果，或問題
 * @throws {MessageError} 參數不合格時
 */
async function changed(
  app: ToolApp,
  env: Env,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const op = need(input, 'op', isText)
  switch (op) {
    case 'add':
    case 'update':
      return upserted(app, env, op, need(input, 'kind', isWriteKind), need(input, 'body', isRecord))
    case 'remove': {
      const kind = need(input, 'kind', isItemKind)
      const id = need(input, 'id', isText)
      return committed(app, env, { id, kind, write: kind === 'rule' ? 'removeRule' : 'remove' })
    }
    case 'merge': {
      const from = need(input, 'from', isText)
      const to = need(input, 'to', isText)
      const dropBetween = maybe(input, 'dropBetween', isBoolean) ?? false
      return committed(app, env, { dropBetween, from, kind: 'node', to, write: 'merge' })
    }
    case 'renameTag': {
      const from = need(input, 'from', isText)
      const to = need(input, 'to', isText)
      return committed(app, env, { from, to, write: 'renameTag' })
    }
    case 'removeTag':
      return committed(app, env, { tag: need(input, 'tag', isText), write: 'removeTag' })
    default:
      throw new MessageError(bad('op'))
  }
}

/**
 * 入帳：規則的一期照範本算成交易，新增時經寫入的那一層檢查，和畫面上入帳相同。
 * @param app 應用程式
 * @param env 現在的環境
 * @param input 參數：規則、那一期的日與參數的值
 * @returns 新的交易的識別、應用程式說的話與同步的狀態，或問題
 */
async function realized(
  app: ToolApp,
  env: Env,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const rule = need(input, 'rule', isText)
  const day = need(input, 'day', isDayText)
  const params = maybe(input, 'params', isNumbers) ?? {}
  const content = realize(env.ledger, env.tz, rule, day, env.today, params)
  if ('problems' in content) return refused(env, content.problems)
  return upserted(app, env, 'add', 'entry', content)
}

/**
 * 送出同步或備份，和按下那一顆相同。
 * @param app 應用程式
 * @param e 事件
 * @returns 應用程式說的話與同步的狀態
 */
async function pressed(app: ToolApp, e: AppEvent): Promise<Record<string, unknown>> {
  const before = app.view()
  if (!before) return closed()
  await app.send(e, 'agent')
  const after = app.view() ?? before
  return { ...saidOf(before, after), sync: after.top.sync.name }
}

/**
 * 照現在的環境做一個工具：還沒打開時交回問題，參數寫成一筆資料以外的值、不合格或核心帶著給人看的字失敗時交回那一句。
 * @param app 應用程式
 * @param input 參數
 * @param work 做的事
 * @returns 結果，或給人看的問題
 * @throws {Error} 帶著給人看的字以外的錯誤
 */
async function answered(
  app: ToolApp,
  input: unknown,
  work: (
    env: Env,
    input: Record<string, unknown>,
  ) => Promise<Record<string, unknown>> | Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const env = app.view()?.env
  if (!env) return closed()
  try {
    if (!isRecord(input)) throw new MessageError(bad('input'))
    return await work(env, input)
  } catch (error) {
    if (error instanceof MessageError) return { problems: [env.say(error.detail)] }
    throw error
  }
}

/**
 * 每一個工具：定義照常數，做的事接上交進來的應用程式。
 * @param app 應用程式：現在的畫面與送出事件
 * @returns 每一個工具，讀的在前、寫的在後
 */
export function toolsOf(app: ToolApp): AgentTool[] {
  const doing =
    (work: Parameters<typeof answered>[2]) =>
    (input: unknown): Promise<Record<string, unknown>> =>
      answered(app, input, work)
  return [
    { ...WEBMCP_TOOLS.summary, execute: doing(summaryOf) },
    { ...WEBMCP_TOOLS.formats, execute: doing(formatsOf) },
    { ...WEBMCP_TOOLS.item, execute: doing(itemOf) },
    { ...WEBMCP_TOOLS.search, execute: doing(searchOf) },
    { ...WEBMCP_TOOLS.rules, execute: doing(rulesOf) },
    { ...WEBMCP_TOOLS.lens, execute: doing(lensOf) },
    { ...WEBMCP_TOOLS.evaluate, execute: doing(evaluateOf) },
    { ...WEBMCP_TOOLS.prices, execute: doing(pricesOf) },
    { ...WEBMCP_TOOLS.entry, execute: doing((env, input) => recorded(app, env, input)) },
    { ...WEBMCP_TOOLS.write, execute: doing((env, input) => changed(app, env, input)) },
    { ...WEBMCP_TOOLS.realize, execute: doing((env, input) => realized(app, env, input)) },
    { ...WEBMCP_TOOLS.sync, execute: () => pressed(app, { type: 'sync' }) },
    { ...WEBMCP_TOOLS.backup, execute: () => pressed(app, { type: 'backup' }) },
  ]
}

/**
 * 登記給瀏覽器裡的 AI 代理的工具：瀏覽器有 document.modelContext 的 registerTool 時登記每一個，沒有或已經取消時不做事。
 * @param app 應用程式：現在的畫面與送出事件
 * @param signal 取消登記的信號
 */
export function registerTools(app: ToolApp, signal: AbortSignal): void {
  const context: unknown =
    typeof document === 'undefined' ? undefined : Reflect.get(document, 'modelContext')
  const register = isRecord(context) ? context.registerTool : undefined
  if (typeof register !== 'function' || signal.aborted) return

  // 一個一個登記，同一個信號取消；登記不了的略過
  for (const tool of toolsOf(app))
    void (async () => Reflect.apply(register, context, [tool, { signal }]))().catch(() => undefined)
}
