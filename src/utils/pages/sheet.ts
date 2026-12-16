/** 記帳單：一筆交易的草稿，事件修改草稿、儲存時交出寫入的動作，草稿畫成記帳單的樣子；表單的一欄由畫出來的樣子取出每一塊 */

import type {
  AppEvent,
  EntryContent,
  FormResult,
  ProblemPlace,
  SheetButton,
  SheetDraft,
  SheetEnd,
  SheetEntry,
  SheetField,
  SheetLine,
  SheetRow,
  SheetView,
} from '@/types/app'
import type { Entry, LedgerNode, Line } from '@/types/ledger'
import type { LineKind } from '@/types/lens'
import type { Message, MessageKey } from '@/types/message'
import type { Env, Face } from '@/types/widgets'
import type { Draft } from '@/types/write'

import { MINOR_LIMIT } from '@/constants/ledger'
import { dayOf, localOf } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { merge, spread } from '@/utils/ledger/line'
import { isMessage, locatedOf, message } from '@/utils/ledger/message'
import { cleaned } from '@/utils/ledger/value'
import { keyed } from '@/utils/widgets/formula'
import { faceOf, kindName, mergeKey, monthPlus, reasonOf, typedValue } from '@/utils/widgets/shared'

/** 每一種記帳單的兩端放什麼：held 是持有的科目，reason 是來去的理由 */
const ROLES: Record<NonNullable<SheetDraft['mode']>, Record<'from' | 'to', 'held' | 'reason'>> = {
  inflow: { from: 'reason', to: 'held' },
  outflow: { from: 'held', to: 'reason' },
  transfer: { from: 'held', to: 'held' },
}

/** 交易的一筆明細的問題放在哪一個欄位：寫入的檢查的問題的鍵 → 欄位 */
const FIELD_OF: Partial<Record<MessageKey, string>> = {
  'problems.amountNumber': 'amount',
  'problems.decimalsOver': 'amount',
  'problems.instantFormat': 'at',
  'problems.linesNone': 'lines',
  'problems.minorTooBig': 'amount',
  'problems.onFormat': 'on',
  'problems.sameNode': 'to',
  'problems.stampMissing': 'rule',
  'problems.tagRepeated': 'tags',
  'problems.tagsText': 'tags',
  'problems.toPair': 'toAmount',
  'problems.toSame': 'toAmount',
}

/** 整筆的問題放在哪幾個欄位：放不到任何一格旁邊的 */
const WHOLE = ['whole', 'lines', 'rule']

/** 全形空白：明細的列的說明裡幾樣之間的間隔 */
const GAP = '　'

/**
 * 一筆明細的問題分成第幾筆與問題本身：寫入的檢查寫成「第 N 筆明細：問題」。
 * @param problem 一句問題
 * @returns 第幾筆明細，由 0 起，整筆的問題沒有；與去掉位置的問題
 */
function lineOf(problem: Message): { line?: number; inner: Message } {
  const { at, problem: inner } = locatedOf(problem)
  const index = at?.key === 'problems.atLine' ? at.params?.index : undefined
  return typeof index === 'number' ? { inner, line: index - 1 } : { inner: problem }
}

/**
 * 一筆明細的兩端都選了。
 * @param line 明細
 * @returns 兩端都選了時是 true
 */
function isReady(line: SheetLine): line is SheetLine & Pick<Line, 'from' | 'to'> {
  return line.from !== undefined && line.to !== undefined
}

/**
 * 一筆明細的種類：兩端都選了才有。
 * @param env 環境
 * @param line 明細
 * @returns 種類，兩端還沒選齊時是沒有
 */
function kindOf(env: Env, line: SheetLine): LineKind | undefined {
  return isReady(line) ? env.book.kindOf(line) : undefined
}

/**
 * 一筆空的明細：數字是 0，單位是歸帳的單位。
 * @param env 環境
 * @returns 明細
 */
function blank(env: Env): SheetLine {
  return { amount: 0, unit: env.ledger.unit }
}

/**
 * 一份草稿：目前在第一筆明細，沒有選來合併的、人選過單位的、自動補上的與問題。
 * @param entry 交易的內容
 * @param extra 其餘的欄位
 * @returns 草稿
 */
function fresh(entry: SheetEntry, extra: Partial<SheetDraft> = {}): SheetDraft {
  return { auto: [], cur: 0, entry, picked: [], problems: [], touched: [], ...extra }
}

/**
 * 每一筆明細的位置：整筆帶進來的明細的單位都當成人選過的。
 * @param lines 明細
 * @returns 每一個位置
 */
function every(lines: SheetLine[]): number[] {
  return lines.map((_, i) => i)
}

/**
 * 換上帶出的單位：沒有流入的單位時連流入的數字一起移除。
 * @param line 明細
 * @param env 環境
 * @returns 明細
 */
function withUnits(line: SheetLine, env: Env): SheetLine {
  const u = unitsFor(env, line)
  const next = { ...line, unit: u.unit }
  if (u.toUnit) return { ...next, toUnit: u.toUnit }
  delete next.toUnit
  delete next.toAmount
  return next
}

/**
 * 用過幾次：帳本裡每一筆明細照種類數它的兩端，兌換算轉帳。
 * @param env 環境
 * @param mode 哪一種
 * @returns 科目的識別 → 次數
 */
function usage(env: Env, mode: SheetDraft['mode']): Map<string, number> {
  const out = new Map<string, number>()
  for (const e of env.ledger.entries)
    for (const l of e.lines) {
      const kind = env.book.kindOf(l)
      if ((kind === 'exchange' ? 'transfer' : kind) !== mode) continue
      for (const id of [l.from, l.to]) out.set(id, (out.get(id) ?? 0) + 1)
    }
  return out
}

/**
 * 新的草稿：一筆明細，時間是現在，種類是支出，帳戶是支出最常用的那一個。
 * @param env 環境
 * @returns 草稿
 */
export function addSheetDraft(env: Env): SheetDraft {
  const acct = recentsOf(env, 'outflow', 1)[0]
  const line = acct ? withUnits({ ...blank(env), from: acct.id }, env) : blank(env)
  return fresh({ at: env.now, lines: [line], note: '' }, { mode: 'outflow' })
}

/**
 * 修改的草稿：整筆帶進來，每一筆明細的單位都當成人選過的。
 * @param entry 交易
 * @returns 草稿
 */
export function editSheetDraft(entry: Entry): SheetDraft {
  return fresh(structuredClone(entry), { touched: every(entry.lines) })
}

/**
 * 複製的草稿：沒有識別、沒有戳記，時間是現在。
 * @param env 環境
 * @param entry 交易的內容
 * @returns 草稿
 */
export function copySheetDraft(env: Env, entry: SheetEntry): SheetDraft {
  const copy = { ...structuredClone(entry), at: env.now }
  delete copy.id
  delete copy.rule
  return fresh(copy, { touched: every(copy.lines) })
}

/**
 * 照範本的草稿：時間是現在，帶著範本的戳記，每一筆明細的單位都當成人選過的。
 * @param env 環境
 * @param content 範本算出來的內容
 * @returns 草稿
 */
export function templateSheetDraft(env: Env, content: EntryContent): SheetDraft {
  const { note = '', ...rest } = structuredClone(content)
  return fresh({ ...rest, at: env.now, note }, { touched: every(content.lines) })
}

/**
 * 入帳的草稿：帶著戳記與那一期的日。
 * @param content 入帳交出的內容
 * @param day 那一期的日
 * @returns 草稿
 */
export function realizeSheetDraft(content: Draft<Entry>, day: string): SheetDraft {
  return fresh(structuredClone(content), { day, touched: every(content.lines) })
}

/**
 * 帶出的單位：流出的單位是從那一端的預設的單位，沒有時是到那一端的，再沒有是歸帳的單位；兩端都選了、到那一端的預設的單位和流出的不同時，流入的單位是到那一端的。
 * @param env 環境
 * @param line 明細的兩端
 * @returns 流出的單位與流入的單位，兩邊相同時沒有流入的單位
 */
export function unitsFor(
  env: Env,
  line: Pick<SheetLine, 'from' | 'to'>,
): { unit: string; toUnit?: string } {
  const of = (id: string | undefined): string | undefined =>
    id === undefined ? undefined : env.book.unitOf(id)
  const unit = of(line.from) ?? of(line.to) ?? env.ledger.unit
  const into = of(line.to)
  return line.from !== undefined && into !== undefined && into !== unit
    ? { toUnit: into, unit }
    : { unit }
}

/**
 * 記帳單的種類：兩端都選了就照兩端，兌換算轉帳；其餘是人選的那一個。
 * @param env 環境
 * @param draft 草稿
 * @returns 支出、收入或轉帳
 */
export function modeOf(env: Env, draft: SheetDraft): NonNullable<SheetDraft['mode']> {
  const line = draft.entry.lines[draft.cur]
  const kind = line ? kindOf(env, line) : undefined
  if (kind === 'exchange') return 'transfer'
  return kind === 'outflow' || kind === 'inflow' || kind === 'transfer'
    ? kind
    : (draft.mode ?? 'outflow')
}

/**
 * 常用的帳戶：持有的、沒有下層、沒有封存、計入比例大於 0 的科目，這一種明細用得多的在前面。
 * @param env 環境
 * @param mode 支出、收入或轉帳
 * @param n 最多幾個
 * @returns 科目
 */
export function recentsOf(env: Env, mode: SheetDraft['mode'], n = 4): LedgerNode[] {
  const { book, ledger } = env
  const use = usage(env, mode)
  return ledger.nodes
    .filter(
      (x) =>
        !x.hidden &&
        book.isHeld(x.id) &&
        !book.kidsOf(x.id).length &&
        book.ratioOf(x.id) !== 0 &&
        use.has(x.id),
    )
    .sort((a, b) => (use.get(b.id) ?? 0) - (use.get(a.id) ?? 0))
    .slice(0, n)
}

/**
 * 明細的分組：合併的鍵相同、歸帳的日期是一個月接一個月的 1 號的連著幾筆是一組，畫成一列。
 * @param lines 明細
 * @returns 每一組明細的位置
 */
export function groupsOf(lines: SheetLine[]): number[][] {
  const out: number[][] = []
  const keyOf = (l: SheetLine): string =>
    isReady(l) ? mergeKey(l) : JSON.stringify([l.from, l.to, l.unit])
  lines.forEach((l, i) => {
    const last = out.at(-1)
    const at = last?.at(-1)
    const prev = at === undefined ? undefined : lines[at]
    const next = prev?.on ? `${monthPlus(prev.on.slice(0, 7), 1)}-01` : undefined
    if (
      last &&
      prev?.on?.endsWith('-01') &&
      l.on !== undefined &&
      l.on === next &&
      keyOf(prev) === keyOf(l)
    )
      last.push(i)
    else out.push([i])
  })
  return out
}

/**
 * 問題放在哪一個欄位旁邊：一筆明細的問題照問題的種類放在那一格；兩端交回同一句的，字裡的科目是從那一端的放從，字裡的單位是流入的單位的放流入那一格，數字太大的看流入的數字有沒有超過；缺少欄位是那一個欄位，其餘是整筆的。
 * @param problem 寫入交回的問題
 * @param lines 這一筆的明細
 * @param decimalsOf 單位的代號 → 小數位數
 * @returns 第幾筆明細與欄位，對不到的欄位是 whole
 */
export function problemPlace(
  problem: Message,
  lines: SheetLine[] = [],
  decimalsOf: (code: string) => number | undefined = () => undefined,
): ProblemPlace {
  const { inner, line } = lineOf(problem)
  const l = line === undefined ? undefined : lines[line]
  const place = (field: string): ProblemPlace => (line === undefined ? { field } : { field, line })

  // 缺少欄位與找不到的科目、單位
  const named = inner.params?.id ?? inner.params?.unit
  const into = l?.toUnit !== undefined && named === l.toUnit && named !== l.unit
  if (inner.key === 'problems.fieldMissing') return place(String(inner.params?.key))
  if (inner.key === 'problems.itemMissing') {
    const kind = inner.params?.kind
    const what = isMessage(kind) ? kind.key : undefined
    if (line === undefined) return place('whole')
    if (what === 'items.names.unit') return place(into ? 'toUnit' : 'unit')
    if (what === 'items.names.node')
      return place(named === l?.from && named !== l?.to ? 'from' : 'to')
    return place('whole')
  }

  // 流入的那一半：小數位數照流入的單位、數字太大看流入的數字
  if (inner.key === 'problems.decimalsOver' && into) return place('toAmount')
  if (inner.key === 'problems.minorTooBig' && l?.toAmount !== undefined && l.toUnit) {
    const d = decimalsOf(l.toUnit)
    if (Number.isInteger(d) && Math.abs(Math.round(l.toAmount * 10 ** (d ?? 0))) > MINOR_LIMIT)
      return place('toAmount')
  }
  return place(FIELD_OF[inner.key] ?? 'whole')
}

/**
 * 記帳單的事件：每一個事件交出新的草稿，交進來的不修改；儲存時交出寫入的動作，刪除時交出刪除的動作。
 * @param draft 草稿
 * @param e 事件
 * @param env 環境
 * @returns 新的草稿與動作
 */
export function sheetDraftEvent(draft: SheetDraft, e: AppEvent, env: Env): FormResult<SheetDraft> {
  const lines = draft.entry.lines
  const setLine = (d: SheetDraft, i: number, f: (l: SheetLine) => SheetLine): SheetDraft => ({
    ...d,
    entry: { ...d.entry, lines: d.entry.lines.map((l, k) => (k === i ? f(l) : l)) },
  })

  // 位置移動之後，記著位置的幾個清單一起換
  const remap = (d: SheetDraft, f: (k: number) => number[]): SheetDraft => ({
    ...d,
    auto: d.auto.flatMap(f),
    picked: d.picked.flatMap(f),
    touched: d.touched.flatMap(f),
  })
  const decimalsOf = (code: string | undefined): number | undefined =>
    code === undefined ? undefined : env.book.decimalsOf(code)

  // 打完：還在打的字算成數字照那一欄的單位四捨五入；算不出來時留著字、多一個問題
  const commit = (d: SheetDraft): SheetDraft => {
    if (!d.typing) return d
    const { field, text } = d.typing
    const line = d.entry.lines[d.cur]
    const value = typedValue(text, decimalsOf(field === 'toAmount' ? line?.toUnit : line?.unit))
    if (value === undefined)
      return text.trim()
        ? {
            ...d,
            problems: [message('pages.sheet.unreadable', { index: d.cur + 1, text })],
          }
        : { ...d, typing: undefined }
    return {
      ...setLine(d, d.cur, (l) => ({ ...l, [field]: value })),
      problems: [],
      typing: undefined,
    }
  }

  // 下一步：持有的那一端還沒選時開它的挑選；兩端都選了、數字是 0 時開數字鍵盤；有流入的單位、還沒有流入的數字時開它的鍵盤
  const advance = (d: SheetDraft): SheetDraft => {
    const l = d.entry.lines[d.cur]
    const roles = ROLES[modeOf(env, d)]
    const missing = (['from', 'to'] as const).find((end) => roles[end] === 'held' && !l?.[end])
    if (missing) return { ...d, open: missing }
    if (!l || !isReady(l) || d.typing) return { ...d, open: undefined }
    if (l.amount === 0) return { ...d, open: 'keypad', typing: { field: 'amount', text: '' } }
    if (l.toUnit !== undefined && l.toAmount === undefined)
      return { ...d, open: 'keypad', typing: { field: 'toAmount', text: '' } }
    return { ...d, open: undefined }
  }

  // 每一種事件
  switch (e.type) {
    // 入帳的草稿把時間修改到別天：沒有歸帳的日期的明細補上那一期的日；修改回那一天時把補上的移除
    case 'at': {
      const at = e.value ?? draft.entry.at
      const d = { ...draft, entry: { ...draft.entry, at } }
      if (draft.day === undefined) return { draft: d }
      const day = draft.day
      if (dayOf(at, env.tz) !== day) {
        const add = lines.flatMap((l, k) => (l.on === undefined ? [k] : []))
        return {
          draft: {
            ...d,
            auto: [...draft.auto, ...add],
            entry: {
              ...d.entry,
              lines: lines.map((l) => (l.on === undefined ? { ...l, on: day } : l)),
            },
          },
        }
      }
      const back = lines.map((l, k) => {
        if (!draft.auto.includes(k)) return l
        const next = { ...l }
        delete next.on
        return next
      })
      return { draft: { ...d, auto: [], entry: { ...d.entry, lines: back } } }
    }
    case 'note':
      return { draft: { ...draft, entry: { ...draft.entry, note: e.value ?? '' } } }

    // 規則的戳記：關聯到一條規則，或斷開
    case 'stamp': {
      const entry = { ...draft.entry, rule: e.value ?? undefined }
      if (!e.value) delete entry.rule
      return { draft: { ...draft, entry, open: undefined } }
    }
    case 'line':
      return { draft: { ...commit(draft), cur: e.index, open: undefined } }

    // 新的一筆沿用目前這一筆持有的那一端與單位
    case 'add': {
      const c = commit(draft)
      const now = c.entry.lines[c.cur]
      const held = (id: string | undefined): id is string => id !== undefined && env.book.isHeld(id)
      const line: SheetLine = {
        ...blank(env),
        ...(held(now?.from) ? { from: now.from } : held(now?.to) ? { to: now.to } : {}),
        unit: now?.unit ?? env.ledger.unit,
      }
      return {
        draft: {
          ...c,
          cur: c.entry.lines.length,
          entry: { ...c.entry, lines: [...c.entry.lines, line] },
          open: undefined,
        },
      }
    }
    case 'remove': {
      const i = e.index
      if (lines.length === 1)
        return { draft: { ...draft, problems: [message('problems.linesNone')] } }
      const move = (k: number): number[] => (k === i ? [] : [k > i ? k - 1 : k])
      return {
        draft: {
          ...remap(draft, move),
          cur: Math.min(draft.cur > i ? draft.cur - 1 : draft.cur, lines.length - 2),
          entry: { ...draft.entry, lines: lines.filter((_, k) => k !== i) },
          typing: undefined,
        },
      }
    }
    case 'from':
    case 'to': {
      const i = e.index ?? draft.cur
      const end = e.type
      const d = setLine(draft, i, (l) => {
        const next = { ...l, [end]: e.node }
        return draft.touched.includes(i) ? next : withUnits(next, env)
      })
      return { draft: advance({ ...d, open: undefined }) }
    }
    case 'swap': {
      const i = e.index ?? draft.cur
      return {
        draft: setLine(draft, i, (l) => {
          const { from, to, ...rest } = l
          const next = {
            ...rest,
            ...(to === undefined ? {} : { from: to }),
            ...(from === undefined ? {} : { to: from }),
          }
          return draft.touched.includes(i) ? next : withUnits(next, env)
        }),
      }
    }

    // 人自己選單位；流入的單位和流出的相同時移除流入的那一半
    case 'unit': {
      const i = e.index ?? draft.cur
      const field = e.field ?? 'unit'
      const d = setLine(draft, i, (l) => {
        const next = { ...l, [field]: e.code }
        if (next.toUnit === undefined || next.toUnit !== next.unit) return next
        delete next.toUnit
        delete next.toAmount
        return next
      })
      return {
        draft: advance({ ...d, open: undefined, touched: [...new Set([...draft.touched, i])] }),
      }
    }
    case 'edit': {
      const c = commit(draft)
      return {
        draft: {
          ...c,
          cur: e.index ?? draft.cur,
          open: 'keypad',
          typing: { field: e.field ?? 'amount', text: '' },
        },
      }
    }
    case 'type':
      return {
        draft: {
          ...draft,
          cur: e.index,
          typing: { field: e.field ?? draft.typing?.field ?? 'amount', text: e.text ?? '' },
        },
      }

    // 鍵盤：等於是打完，照那一欄的單位四捨五入，接著走下一步；其餘的鍵打在最後；點外面、按完成或 Esc 收起時打完、鍵盤收起
    case 'key': {
      if (e.key === '=') {
        const c = commit(draft)
        return { draft: c.typing ? c : advance({ ...c, open: undefined }) }
      }
      const t = draft.typing ?? { field: 'amount', text: '' }
      return { draft: { ...draft, typing: { ...t, text: keyed(t.text, e.key ?? '') } } }
    }
    case 'commit':
      return { draft: { ...commit(draft), open: undefined } }
    case 'on': {
      const i = e.index ?? draft.cur
      const value = typeof e.value === 'string' ? e.value : undefined
      const d = setLine(draft, i, (l) => {
        const next: SheetLine = { ...l, on: value }
        if (!value) delete next.on
        return next
      })
      return { draft: { ...d, auto: draft.auto.filter((k) => k !== i), open: undefined } }
    }
    case 'tags': {
      const value = e.value ?? []
      return {
        draft: setLine(draft, e.index ?? draft.cur, (l) => {
          const next: SheetLine = { ...l, tags: value }
          if (!value.length) delete next.tags
          return next
        }),
      }
    }
    case 'open':
      return {
        draft: { ...draft, open: draft.open === e.what ? undefined : e.what, plan: undefined },
      }

    // 分攤的打算：期數 1 到 120 與第一期的月份，按分攤之前先存在草稿裡
    case 'plan': {
      const plan =
        e.field === 'n'
          ? { ...draft.plan, n: Math.min(120, Math.max(1, Math.round(Number(e.value)) || 1)) }
          : { ...draft.plan, first: String(e.value ?? '') }
      return { draft: { ...draft, plan } }
    }

    // 分攤：一筆明細換成幾期，數字不在單位的格子上時多一個問題
    case 'spread': {
      const i = e.index
      const c = commit(draft)
      const line = c.entry.lines[i]
      const made =
        line && isReady(line)
          ? spread(line, e.first, e.n, (code) => env.book.decimalsOf(code))
          : undefined
      if (!made) return { draft: { ...c, problems: [message('pages.sheet.spreadGrid')] } }
      const move = (k: number): number[] =>
        k < i ? [k] : k === i ? made.map((_, n) => i + n) : [k + made.length - 1]
      return {
        draft: {
          ...remap({ ...c, picked: [] }, move),
          cur: i,
          entry: {
            ...c.entry,
            lines: [...c.entry.lines.slice(0, i), ...made, ...c.entry.lines.slice(i + 1)],
          },
          open: undefined,
          plan: undefined,
        },
      }
    }
    case 'pick': {
      const i = e.index ?? draft.cur
      return {
        draft: {
          ...draft,
          picked: draft.picked.includes(i)
            ? draft.picked.filter((k) => k !== i)
            : [...draft.picked, i].sort((a, b) => a - b),
        },
      }
    }

    // 合併：選的那幾筆，沒有選時是目前這一筆所在的那一組，合成一筆放在第一筆的位置
    case 'merge': {
      const c = commit(draft)
      const which =
        c.picked.length > 1
          ? c.picked
          : (groupsOf(c.entry.lines).find((g) => g.includes(c.cur)) ?? [])
      const picked = which.map((k) => c.entry.lines[k]).filter((l) => l !== undefined)
      const one =
        which.length > 1 && picked.every(isReady)
          ? merge(picked, (code) => env.book.decimalsOf(code))
          : undefined
      const first = which[0]
      if (!one || first === undefined)
        return { draft: { ...c, problems: [message('pages.sheet.mergeDiffer')] } }
      const move = (k: number): number[] =>
        which.includes(k)
          ? k === first
            ? [first]
            : []
          : [k - which.filter((w) => w < k && w !== first).length]
      return {
        draft: {
          ...remap({ ...c, picked: [] }, move),
          cur: first,
          entry: {
            ...c.entry,
            lines: c.entry.lines.flatMap((l, k) =>
              k === first ? [one] : which.includes(k) ? [] : [l],
            ),
          },
          problems: [],
        },
      }
    }

    // 儲存：還在打的字先算，算不出來就不交出動作
    case 'save': {
      const c = commit(draft)
      if (c.typing) return { draft: c }
      const body = cleaned(c.entry)
      const exists = body.id !== undefined && env.ledger.entries.some((x) => x.id === body.id)
      return { action: { body, kind: 'entry', write: exists ? 'update' : 'add' }, draft: c }
    }
    case 'copy':
      return { draft: copySheetDraft(env, draft.entry) }
    case 'delete':
      return draft.entry.id === undefined
        ? { draft }
        : { action: { id: draft.entry.id, kind: 'entry', write: 'remove' }, draft }
    case 'written':
      return { draft: { ...draft, done: !(e.problems ?? []).length, problems: e.problems ?? [] } }
    default:
      return { draft }
  }
}

/**
 * 記帳單畫出來的樣子：標題、標題列的動作、整筆的問題、日期時間與備註、每一組明細一列、新增一筆明細，與目前這一筆的兩端、數字、單位、歸帳的日期、標籤與分攤或合併；問題放在對的欄位旁邊。
 * @param env 環境
 * @param draft 草稿
 * @returns 記帳單的樣子
 */
export function sheetView(env: Env, draft: SheetDraft): SheetView {
  const { book, ledger, say, tz } = env
  const { cur, entry } = draft
  const lines = entry.lines
  const line = lines[cur] ?? blank(env)
  const name = (id: string | undefined): string =>
    (id === undefined ? undefined : book.nodes.get(id)?.name) ??
    say({ key: 'pages.sheet.pickNode' })
  const roles = ROLES[modeOf(env, draft)]
  const ask = (end: 'from' | 'to'): string =>
    say({ key: roles[end] === 'held' ? 'pages.sheet.pickHeld' : 'pages.sheet.pickReason' })
  const decimals = (code: string): number => book.decimalsOf(code) ?? 0
  const comma = say({ key: 'widgets.comma' })

  // 問題：照位置分到每一格，一筆明細的問題去掉「第 N 筆明細」
  const places = draft.problems.map((p) => ({
    ...problemPlace(p, lines, (code) => book.decimalsOf(code)),
    text: say(lineOf(p).inner),
  }))
  const problem = (field: string, k?: number): string | undefined =>
    places
      .filter((p) => p.field === field && p.line === k)
      .map((p) => p.text)
      .join(comma) || undefined

  // 一筆明細的名稱：來去的理由那一端；兩端都是持有的科目時是兩端
  const title = (l: SheetLine): string => {
    if (l.from === undefined && l.to === undefined) return say({ key: 'pages.sheet.noNodes' })
    const reason = reasonOf(book, l)
    return reason !== undefined
      ? name(reason)
      : say({ key: 'widgets.pair', params: { from: name(l.from), to: name(l.to) } })
  }
  const face = (id: string | undefined): Partial<Face> => (id === undefined ? {} : faceOf(book, id))
  const typingOf = (field: 'amount' | 'toAmount'): string | undefined =>
    draft.typing?.field === field ? draft.typing.text : undefined

  // 每一組明細一列：說明是種類、幾期或歸帳的日期與標籤
  const groups = groupsOf(lines)
  const rows = groups.flatMap((g): SheetRow[] => {
    const l = lines[g[0] ?? 0]
    if (!l) return []
    const kind = kindOf(env, l)
    const note = [
      kind && kindName(env, kind),
      g.length > 1
        ? say({
            key: 'pages.sheet.periods',
            params: { month: l.on?.slice(0, 7) ?? '', n: g.length },
          })
        : l.on,
      ...(l.tags ?? []).map((tag) => say({ key: 'widgets.tag', params: { tag } })),
    ]
      .filter(Boolean)
      .join(GAP)
    return [
      {
        ...face(reasonOf(book, l) ?? l.to ?? l.from),
        note,
        on: { press: { index: g[0] ?? 0, type: 'line' } },
        pair: {
          ...(l.from === undefined ? {} : { from: name(l.from) }),
          ...(l.to === undefined ? {} : { to: name(l.to) }),
        },
        ...(g.every((k) => draft.picked.includes(k)) ? { picked: true } : {}),
        selected: g.includes(cur),
        tail: {
          decimals: decimals(l.unit),
          ui: 'amount',
          unit: l.unit,
          value: sumOf(g.map((k) => lines[k]?.amount ?? 0)),
        },
        title: title(l),
        ...(l.toUnit
          ? {
              toTail: {
                decimals: decimals(l.toUnit),
                unit: l.toUnit,
                value: sumOf(g.map((k) => lines[k]?.toAmount ?? 0)),
              },
            }
          : {}),
        ui: 'row',
      },
    ]
  })

  // 目前這一筆的每一欄
  const end = (key: 'from' | 'to'): SheetEnd => ({
    key,
    label: say({ key: key === 'from' ? 'pages.sheet.from' : 'pages.sheet.to' }),
    role: roles[key],
    ui: 'end',
    value: line[key] === undefined ? ask(key) : name(line[key]),
    ...(line[key] === undefined ? { empty: true } : face(line[key])),
    ...(problem(key, cur) ? { problem: problem(key, cur) } : {}),
    on: { press: { type: 'open', what: key } },
  })
  const field = (key: string, label: string, value: string, on: SheetField['on']): SheetField => ({
    key,
    label,
    ui: 'field',
    value,
    ...(problem(key, cur) ? { problem: problem(key, cur) } : {}),
    on,
  })
  const amount = (
    key: 'amount' | 'toAmount',
    label: string,
    value: number | undefined,
  ): SheetField => ({
    ...field(key, label, typingOf(key) ?? (value === undefined ? '' : String(value)), {
      change: { field: key, index: cur, type: 'type' },
      commit: { type: 'commit' },
      press: { field: key, index: cur, type: 'edit' },
    }),
    number: true,
  })
  const unit = (key: 'unit' | 'toUnit', code: string): SheetField =>
    field(key, code, code, { press: { type: 'open', what: key } })
  const group = groups.find((g) => g.includes(cur)) ?? [cur]

  // 這一組的分攤或合併，與選來合併的那幾筆
  const split: SheetButton =
    group.length > 1
      ? {
          count: group.length,
          icon: 'ph:arrows-in',
          key: 'merge',
          label: say({ key: 'pages.sheet.merge' }),
          on: { press: { type: 'merge' } },
          ui: 'button',
        }
      : {
          icon: 'ph:arrows-out',
          key: 'spread',
          label: say({ key: 'pages.sheet.spread' }),
          on: { press: { type: 'open', what: 'spread' } },
          ui: 'button',
        }
  const mergePicked: SheetButton[] =
    draft.picked.length > 1
      ? [
          {
            key: 'mergePicked',
            label: say({ key: 'pages.sheet.mergePicked' }),
            on: { press: { type: 'merge' } },
            ui: 'button',
          },
        ]
      : []
  const form: SheetView['form'] = [
    end('from'),
    {
      icon: 'ph:arrows-down-up',
      on: { press: { index: cur, type: 'swap' } },
      title: say({ key: 'pages.sheet.swap' }),
      ui: 'button',
    },
    end('to'),
    amount(
      'amount',
      say({ key: line.toUnit ? 'pages.sheet.outAmount' : 'pages.sheet.amount' }),
      line.amount,
    ),
    unit('unit', line.unit),
    ...(line.toUnit
      ? [
          amount('toAmount', say({ key: 'pages.sheet.inAmount' }), line.toAmount),
          unit('toUnit', line.toUnit),
        ]
      : []),
    {
      ...field('on', say({ key: 'widgets.sheet.on' }), line.on ?? '', {
        press: { type: 'open', what: 'on' },
      }),
      hint: localOf(entry.at, tz).day,
    },
    field('tags', say({ key: 'widgets.sheet.tags' }), (line.tags ?? []).join(' '), {
      change: { index: cur, type: 'tags' },
    }),
    split,
    ...mergePicked,
    {
      key: 'remove',
      kind: 'danger',
      label: say({ key: 'pages.sheet.remove' }),
      ...(lines.length === 1 ? { disabled: true } : {}),
      on: { press: { index: cur, type: 'remove' } },
      ui: 'button',
    },
  ]

  // 標題與標題列：修改的交易多複製與刪除
  const existing = entry.id !== undefined && ledger.entries.some((x) => x.id === entry.id)
  const rule = entry.rule === undefined ? undefined : ledger.rules.find((r) => r.id === entry.rule)
  const local = localOf(entry.at, tz)
  const kind = kindOf(env, line)
  const whole = WHOLE.map((f) => problem(f)).filter(Boolean)
  return {
    actions: [
      ...(existing
        ? [
            {
              icon: 'ph:copy',
              key: 'copy',
              on: { press: { type: 'copy' } },
              title: say({ key: 'pages.sheet.copy' }),
              ui: 'button',
            } satisfies SheetButton,
            {
              icon: 'ph:trash',
              key: 'delete',
              kind: 'danger',
              on: { press: { type: 'delete' } },
              title: say({ key: 'pages.sheet.delete' }),
              ui: 'button',
            } satisfies SheetButton,
          ]
        : []),
      {
        key: 'save',
        keycap: 'Enter',
        kind: 'primary',
        label: say({ key: 'pages.sheet.save' }),
        on: { press: { type: 'save' } },
        ui: 'button',
      },
    ],
    add: {
      icon: 'ph:plus',
      key: 'add',
      label: say({ key: 'pages.sheet.addLine' }),
      on: { press: { type: 'add' } },
      ui: 'button',
    },
    ...(draft.done ? { done: true } : {}),
    form,
    head: [
      {
        key: 'day',
        label: say({ key: 'widgets.sheet.day' }),
        on: { change: { part: 'day', type: 'at' } },
        ui: 'field',
        value: local.day,
        ...(problem('at') ? { problem: problem('at') } : {}),
      },
      {
        key: 'time',
        label: say({ key: 'widgets.sheet.time' }),
        on: { change: { part: 'time', type: 'at' } },
        ui: 'field',
        value: local.time,
      },
      {
        key: 'note',
        label: say({ key: 'widgets.sheet.note' }),
        on: { change: { type: 'note' } },
        ui: 'field',
        value: entry.note,
      },
    ],
    ids: {
      ...(line.from === undefined ? {} : { from: line.from }),
      ...(line.to === undefined ? {} : { to: line.to }),
    },
    ...(kind ? { kind: kindName(env, kind) } : {}),
    ...(whole.length ? { problem: whole.join(comma) } : {}),
    problems: places
      .filter((p) => p.line === undefined && WHOLE.includes(p.field))
      .map((p) => p.text),
    rows,
    title: say(
      rule && draft.day
        ? { key: 'pages.sheet.realize', params: { name: rule.name } }
        : { key: existing ? 'pages.sheet.edit' : 'pages.sheet.new' },
    ),
    ui: 'sheet',
  }
}
