/** 視窗：要人確認或選擇的事與看一樣東西的細節，各是一個視窗，上面是內容、最下面一排動作；標題列的關閉與取消發出關閉的事件，看細節的視窗只有標題列的關閉 */

import type {
  ClosedOptions,
  PanelState,
  ProgressKind,
  QueryOptions,
  RemoveWrite,
  RestoreOptions,
  TransferOptions,
} from '@/types/app'
import type { Entry, Ledger, LedgerSettings } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Message } from '@/types/message'
import type { ActionProps, PageView } from '@/types/page'
import type { IconId } from '@/types/parts'
import type { Section } from '@/types/sections'
import type {
  BackupCardOptions,
  BackupView,
  DetailThing,
  Env,
  ListRowProps,
  NumberCardProps,
  PrizeState,
  ResultRowView,
} from '@/types/widgets'
import type { Board } from '@/types/world'
import type { ItemKind, ItemOf, WriteKind } from '@/types/write'

import { BUILTIN } from '@/constants/builtinLenses'
import { ITEM_KINDS } from '@/constants/write'
import { action, find, group, input, toggle } from '@/utils/blocks/sections'
import { placesOf } from '@/utils/blocks/shell'
import { changedOf, keyOf } from '@/utils/file/sync'
import { dayNumber, dayOf, localOf } from '@/utils/ledger/date'
import { sumOf } from '@/utils/ledger/decimal'
import { isMessage, locatedOf, message } from '@/utils/ledger/message'
import { endsOf } from '@/utils/ledger/posting'
import { pointsOf } from '@/utils/lens/lensSpec'
import { amountText, search } from '@/utils/parts/format'
import {
  detailCard,
  figureCard,
  prizeAbout,
  prizeCard,
  prizeLevels,
  prizeNow,
} from '@/utils/widgets/cards'
import { howOf } from '@/utils/widgets/flows'
import { testText } from '@/utils/widgets/formula'
import { diffRow, entryCard, lensRow, ruleCard, signalRow } from '@/utils/widgets/rows'
import {
  amountOf,
  dotted,
  faceOf,
  fullDay,
  lensName,
  levelName,
  mergeKey,
  nameOf,
  newestFirst,
  pathName,
  pathOf,
  shortDay,
} from '@/utils/widgets/shared'
import { previewOf } from '@/utils/widgets/views'
import { rungs } from '@/utils/world/ladder'
import { itemIdOf, itemsOf } from '@/utils/write/check'
import { isBetween, mergeNode, removeTag } from '@/utils/write/write'

import { handbookFound } from './handbook'
import { backupRow, daySection, lensSections, systemLenses, weekdayOf } from './panels'

/** 帳本裡每一種東西：清單的鍵、種類與圖示 */
const COUNTED: Array<
  ['entries' | 'nodes' | 'rules' | 'lenses' | 'units' | 'sources', ItemKind, IconId]
> = [
  ['entries', 'entry', 'ph:receipt'],
  ['nodes', 'node', 'ph:tree-structure'],
  ['rules', 'rule', 'ph:repeat'],
  ['lenses', 'lens', 'ph:binoculars'],
  ['units', 'unit', 'ph:coins'],
  ['sources', 'source', 'ph:plugs'],
]

/** 開始使用的每一步：鍵與圖示 */
const GUIDE: Array<['island' | 'add' | 'boards' | 'sync', IconId]> = [
  ['island', 'ph:island'],
  ['add', 'ph:plus'],
  ['boards', 'ph:squares-four'],
  ['sync', 'ph:cloud-arrow-up'],
]

/** 轉移的內容寫出開頭的幾個字 */
const PREVIEW_LENGTH = 24

/** 進展的詳細的每一種的圖示 */
const PROGRESS_ICONS: Record<ProgressKind, IconId> = {
  goal: 'ph:flag',
  signal: 'ph:traffic-signal',
  task: 'ph:list-checks',
}

/**
 * 取消：發出關閉的事件。
 * @param env 環境
 * @returns 動作的屬性
 */
function cancelOf(env: Env): ActionProps {
  return action('cancel', env.say({ key: 'pages.dialogs.cancel' }), undefined, { type: 'close' })
}

/**
 * 幾個某一種東西：數字加上那一種的量詞。
 * @param env 環境
 * @param kind 種類
 * @param n 幾個
 * @returns 字
 */
function countText(env: Env, kind: ItemKind | 'line' | 'kid', n: number): string {
  return env.say({
    key: `pages.dialogs.counts.${kind}`,
    params: { count: amountText(n, env.locale), n },
  })
}

/**
 * 寫入交回的問題裡的位置換成人看得懂的：交易寫備註，規則與鏡頭寫名稱。
 * @param ledger 帳本
 * @param problem 一句問題
 * @returns 換過位置的問題，位置是帳本以外的時原樣
 */
function named(ledger: Ledger, problem: Message): Message {
  const { at } = locatedOf(problem)
  if (at?.key !== 'problems.atItem') return problem
  const id = String(at.params?.id ?? '')
  const kind = at.params?.kind
  if (!isMessage(kind)) return problem
  const name =
    kind.key === 'items.names.entry'
      ? ledger.entries.find((e) => e.id === id)?.note || id
      : kind.key === 'items.names.rule'
        ? (ledger.rules.find((r) => r.id === id)?.name ?? id)
        : kind.key === 'items.names.lens'
          ? (ledger.lenses.find((l) => l.id === id)?.name ?? id)
          : undefined
  if (name === undefined) return problem
  return message('problems.located', {
    ...problem.params,
    at: message('pages.dialogs.named', { kind, name }),
  })
}

/**
 * 帳本裡的每一樣東西照同步比對用的鍵：種類與內容，帳本的設定是 ledger 那一樣。
 * @param ledger 帳本
 * @returns 鍵 → 種類與內容
 */
function itemsByKey(
  ledger: Ledger,
): Map<string, { kind: WriteKind; item: ItemOf[ItemKind] | LedgerSettings }> {
  const out = new Map<string, { kind: WriteKind; item: ItemOf[ItemKind] | LedgerSettings }>()
  for (const kind of ITEM_KINDS)
    for (const item of itemsOf(ledger, kind))
      out.set(keyOf(kind, itemIdOf(kind, item)), { item, kind })
  out.set(keyOf('ledger', ''), {
    item: { level: ledger.level, unit: ledger.unit, week: ledger.week },
    kind: 'ledger',
  })
  return out
}

/**
 * 確認頁裡的備份卡：和備份那一頁同一張，不帶還原與刪除的按鈕。
 * @param env 環境
 * @param backup 一份備份
 * @param options 本裝置的名稱
 * @returns 列的屬性
 */
function plainBackupRow(env: Env, backup: BackupView, options: BackupCardOptions): ListRowProps {
  const card: ListRowProps = { ...backupRow(env, backup, options) }
  delete card.act
  return card
}

/**
 * 成就的等級：有等級時列一個收合的群組，沒有時什麼都不列。
 * @param env 環境
 * @param rows 每一級的列
 * @param closed 收合的
 * @returns 一個群組或沒有
 */
function levelsGroup(env: Env, rows: ListRowProps[], closed: string[]): Section[] {
  return rows.length
    ? [
        group(
          'levels',
          env.say({ key: 'pages.dialogs.progress.levelsGroup' }),
          closed,
          { rows },
          false,
        ),
      ]
    : []
}

/**
 * 一筆交易的分錄：到那一端是借方，寫在第一格；從那一端是貸方，寫在第二格、往右縮一層。同一個科目的同一種單位合成一列，按了打開那個科目。
 * @param env 環境
 * @param entry 交易
 * @returns 每一列，借方在前
 */
function journalOf(env: Env, entry: Entry): ResultRowView[] {
  const { book, ledger } = env
  const sums = new Map<string, { debit: boolean; node: string; unit: string; values: number[] }>()
  const add = (debit: boolean, node: string, unit: string, value: number): void => {
    const key = JSON.stringify([debit, node, unit])
    const sum = sums.get(key) ?? { debit, node, unit, values: [] }
    sum.values.push(value)
    sums.set(key, sum)
  }
  const ends = entry.lines.map((l) => endsOf(book, entry, l))
  for (const [to] of ends) add(true, to.node, to.unit, to.amount)
  for (const [, from] of ends) add(false, from.node, from.unit, -from.amount)
  return [...sums].map(([key, { debit, node, unit, values }]) => {
    const cell = amountOf(sumOf(values), unit, book, ledger.unit)
    return {
      cells: debit ? [cell, null] : [null, cell],
      depth: debit ? 0 : 1,
      key,
      name: book.isHeld(node) ? nameOf(book, node) : pathName(book, node),
      on: { press: { id: node, type: 'node' } },
    }
  })
}

/**
 * 帳本裡一樣東西給人看的名稱：交易是清單上的名稱與發生的那一天，其餘是名稱或鍵。
 * @param env 環境
 * @param write 刪除那一樣東西的寫入
 * @returns 名稱，帳本裡沒有時是識別
 */
function dropNameOf(env: Env, write: RemoveWrite): string {
  const { id, kind } = write
  const { ledger, tz } = env
  if (kind === 'ledger') return id
  const item = itemsOf(ledger, kind).find((x) => itemIdOf(kind, x) === id)
  if (!item) return id
  if ('at' in item) return dotted(env, [entryCard(env, item).name, fullDay(dayOf(item.at, tz))])
  return 'name' in item ? item.name : id
}

/**
 * 帳本裡每一種東西有幾個：一種一列，不能按。
 * @param env 環境
 * @param ledger 帳本
 * @returns 每一列
 */
export function countRows(env: Env, ledger: Ledger): ListRowProps[] {
  return COUNTED.map(([list, kind, icon]) => ({
    icon,
    key: list,
    name: env.say({ key: `items.names.${kind}` }),
    value: countText(env, kind, ledger[list].length),
  }))
}

/**
 * 併入的確認：把甲併入乙之前寫出會改到多少東西，鏡頭照核心的指到的東西數到篩選裡巢狀的科目；甲和乙之間有轉移時多一個開關；照現在的選擇試著併入一次，交回的問題寫在最上面，有問題時不能按併入。
 * @param env 環境
 * @param from 甲：被併掉的科目
 * @param to 乙：留下來的科目
 * @param state 這一頁記著的狀態：中間的轉移一起刪除
 * @returns 一頁的屬性
 */
export function mergeConfirm(env: Env, from: string, to: string, state: PanelState = {}): PageView {
  const { book, ledger, say } = env
  const dropBetween = state.dropBetween ?? false
  const hits = (l: { from: string; to: string }): boolean => l.from === from || l.to === from

  // 會改到的：明細、規則、鏡頭與下層
  const between = ledger.entries.filter((e) => e.lines.some(isBetween(from, to))).length
  const lines = ledger.entries.reduce((n, e) => n + e.lines.filter(hits).length, 0)
  const rules = ledger.rules.filter((r) => r.phases.some((p) => p.lines.some(hits))).length
  const lenses = ledger.lenses.filter((l) =>
    pointsOf(l).some((p) => p.what === 'node' && p.id === from),
  ).length
  const kids = book.kidsOf(from).length
  const moved: Array<[string, IconId, string, number, ItemKind | 'line' | 'kid']> = [
    ['lines', 'ph:receipt', say({ key: 'pages.dialogs.merge.lines' }), lines, 'line'],
    ['rules', 'ph:repeat', say({ key: 'items.names.rule' }), rules, 'rule'],
    ['lenses', 'ph:binoculars', say({ key: 'items.names.lens' }), lenses, 'lens'],
    ['kids', 'ph:tree-structure', say({ key: 'pages.dialogs.merge.kids' }), kids, 'kid'],
  ]
  const shown = moved.filter(([, , , n]) => n > 0)

  // 試著併入一次
  const tried = mergeNode(ledger, from, to, { dropBetween }, BUILTIN)
  const problems = 'problems' in tried ? tried.problems.map((p) => say(named(ledger, p))) : []
  const card = (id: string, value: string): ListRowProps => ({
    key: id,
    ...faceOf(book, id),
    name: nameOf(book, id),
    note: pathOf(env.book, id) || env.say({ key: 'pages.top' }),
    value,
  })
  const a = nameOf(book, from)
  const b = nameOf(book, to)
  const body: Section[] = [
    ...(problems.length ? [{ key: 'problems', lines: problems, ui: 'problems' as const }] : []),
    {
      key: 'say',
      text: say({ key: 'pages.dialogs.merge.say', params: { from: a, to: b } }),
      ui: 'say',
    },
    {
      key: 'from',
      rows: [
        card(from, say({ key: 'pages.dialogs.merge.from' })),
        card(to, say({ key: 'pages.dialogs.merge.to' })),
      ],
      ui: 'list',
    },
    ...(shown.length
      ? [
          {
            key: 'movedHead',
            name: say({ key: 'pages.dialogs.merge.moved' }),
            ui: 'heading' as const,
          },
          {
            key: 'moved',
            rows: shown.map(([key, icon, name, n, kind]) => ({
              icon,
              key,
              name,
              value: countText(env, kind, n),
            })),
            ui: 'list' as const,
          },
        ]
      : []),
    ...(between
      ? [
          toggle(
            'drop',
            say({ key: 'pages.dialogs.merge.drop' }),
            dropBetween,
            { type: 'drop' },
            say({
              key: 'pages.dialogs.merge.dropNote',
              params: { count: String(between), n: between },
            }),
          ),
        ]
      : []),
  ]
  return {
    actions: [
      cancelOf(env),
      action(
        'merge',
        say({ key: 'pages.dialogs.merge.go' }),
        undefined,
        { action: { dropBetween, from, kind: 'node', to, write: 'merge' }, type: 'merge' },
        { kind: 'danger', ...(problems.length ? { disabled: true } : {}) },
      ),
    ],
    body,
    dialog: true,
    icon: 'ph:git-merge',
    key: 'merge',
    lead: 'close',
    name: say({ key: 'pages.dialogs.merge.name' }),
  }
}

/**
 * 刪除一份備份的確認：寫要刪的是哪一份，刪了就找不回來；按刪除這一份發出刪除的事件。
 * @param env 環境
 * @param backup 那一份備份
 * @param options 本裝置的名稱
 * @param options.me 本裝置的名稱
 * @returns 一頁的屬性
 */
export function dropBackupConfirm(
  env: Env,
  backup: BackupView,
  options: { me?: string } = {},
): PageView {
  const card = plainBackupRow(env, backup, options)
  return {
    actions: [
      cancelOf(env),
      action(
        'drop',
        env.say({ key: 'widgets.backup.drop' }),
        'ph:trash',
        {
          key: backup.key,
          type: 'dropBackup',
        },
        { kind: 'danger' },
      ),
    ],
    body: [
      { key: 'say', text: env.say({ key: 'pages.dialogs.dropBackup.say' }), ui: 'say' },
      { key: 'backup', rows: [card], ui: 'cards' },
    ],
    dialog: true,
    icon: 'ph:trash',
    key: 'dropBackup',
    lead: 'close',
    name: env.say({ key: 'pages.dialogs.dropBackup.name' }),
  }
}

/**
 * 問要不要備份：打開時最新的一份備份太久以前或還沒有備份時問，寫最新的一份是幾天前或還沒有備份過；按以後再說與標題列的關閉都是否，按現在備份存一份。
 * @param env 環境
 * @param last 最新的一份備份的那一刻，還沒有備份時是沒有
 * @returns 一頁的屬性
 */
export function backupAskDialog(env: Env, last?: string): PageView {
  const { say } = env
  const days = last === undefined ? 0 : dayNumber(env.today) - dayNumber(dayOf(last, env.tz))
  return {
    actions: [
      action('later', say({ key: 'pages.dialogs.backupAsk.later' }), undefined, { type: 'close' }),
      action(
        'backup',
        say({ key: 'pages.panels.backupNow' }),
        'ph:cloud-arrow-up',
        { type: 'backup' },
        { kind: 'primary' },
      ),
    ],
    body: [
      {
        key: 'say',
        text: say(
          last === undefined
            ? { key: 'pages.dialogs.backupAsk.never' }
            : { key: 'pages.dialogs.backupAsk.since', params: { days } },
        ),
        ui: 'say',
      },
    ],
    dialog: true,
    icon: 'ph:cloud-arrow-up',
    key: 'backupAsk',
    lead: 'close',
    name: say({ key: 'pages.dialogs.backupAsk.name' }),
  }
}

/**
 * 還原的確認：要還原的那一份，讀得到它的帳本時三欄對照它與現在的各有多少，讀不到時只列現在的這一份；備份讀不出來時問題寫在最上面，不能按還原。
 * @param env 環境
 * @param backup 那一份備份
 * @param ledger 本裝置的帳本
 * @param options 讀檔交回的問題、本裝置的名稱與那一份備份的帳本
 * @returns 一頁的屬性
 */
export function restoreConfirm(
  env: Env,
  backup: BackupView,
  ledger: Ledger,
  options: RestoreOptions = {},
): PageView {
  const { me, problem, theirs } = options
  const say = env.say
  const card = plainBackupRow(env, backup, me === undefined ? {} : { me })
  const compare: Section[] = theirs
    ? [
        { key: 'compareHead', name: say({ key: 'pages.dialogs.restore.compare' }), ui: 'heading' },
        {
          head: [
            '',
            say({ key: 'pages.dialogs.restore.backup' }),
            say({ key: 'pages.dialogs.restore.mine' }),
          ],
          key: 'compare',
          rows: COUNTED.slice(0, 5).map(([list, kind]) => ({
            cells: [theirs, ledger].map((l) => countText(env, kind, l[list].length)),
            name: say({ key: `items.names.${kind}` }),
          })),
          ui: 'compare',
        },
      ]
    : [
        { key: 'nowHead', name: say({ key: 'pages.dialogs.restore.now' }), ui: 'heading' },
        { key: 'now', rows: countRows(env, ledger).slice(0, 4), ui: 'list' },
      ]
  return {
    actions: [
      cancelOf(env),
      action(
        'restore',
        say({ key: 'pages.dialogs.restore.go' }),
        undefined,
        { key: backup.key, type: 'restore' },
        { kind: 'danger', ...(problem ? { disabled: true } : {}) },
      ),
    ],
    body: [
      ...(problem ? [{ key: 'problems', lines: [say(problem)], ui: 'problems' as const }] : []),
      { key: 'say', text: say({ key: 'pages.dialogs.restore.say' }), ui: 'say' },
      { key: 'backupHead', name: say({ key: 'pages.dialogs.restore.backup' }), ui: 'heading' },
      { key: 'backup', rows: [card], ui: 'cards' },
      ...compare,
    ],
    dialog: true,
    icon: 'ph:clock-counter-clockwise',
    key: 'restore',
    lead: 'close',
    name: say({ key: 'pages.dialogs.restore.name' }),
  }
}

/**
 * 兩邊都修改了：並排的卡，每一邊一張，寫幾筆交易、多幾筆與不同幾筆，各帶一顆危險的採用；下面是差在哪幾筆，最下面沒有按鈕。
 * @param env 環境
 * @param local 本裝置的帳本
 * @param remote 雲端的帳本
 * @param state 收合的
 * @returns 一頁的屬性
 */
export function conflictDialog(
  env: Env,
  local: Ledger,
  remote: Ledger,
  state: ClosedOptions = {},
): PageView {
  const say = env.say
  const a = itemsByKey(local)
  const b = itemsByKey(remote)
  const keys = [...changedOf(local, remote)]
  const count = (f: (k: string) => boolean): number => keys.filter(f).length

  // 一邊一張卡：多的是只有這一邊有的，不同的是兩邊都有的
  const side = (
    key: 'local' | 'remote',
    icon: IconId,
    mine: Map<string, unknown>,
    other: Map<string, unknown>,
    ledger: Ledger,
  ): NumberCardProps => ({
    act: {
      kind: 'danger',
      name: say({ key: 'pages.dialogs.conflict.take' }),
      on: { press: { side: key, type: 'choose' } },
    },
    icon,
    key,
    name: say({ key: `pages.dialogs.conflict.${key}` }),
    note: say({
      key: 'pages.dialogs.conflict.diff',
      params: {
        more: count((k) => mine.has(k) && !other.has(k)),
        other: count((k) => mine.has(k) && other.has(k)),
      },
    }),
    value: say({
      key: 'widgets.backup.entries',
      params: { count: amountText(ledger.entries.length, env.locale), n: ledger.entries.length },
    }),
  })
  const rows = keys.map((k) => {
    const x = a.get(k)
    const y = b.get(k)
    return diffRow(env, (x ?? y)?.kind ?? 'ledger', x?.item, y?.item)
  })
  return {
    actions: [],
    body: [
      { key: 'say', text: say({ key: 'pages.dialogs.conflict.say' }), ui: 'say' },
      {
        cards: [
          side('local', 'ph:device-mobile', a, b, local),
          side('remote', 'ph:cloud', b, a, remote),
        ],
        key: 'sides',
        ui: 'figures',
      },
      group('rows', say({ key: 'pages.dialogs.conflict.rows' }), state.closed ?? [], { rows }),
    ],
    dialog: true,
    icon: 'ph:arrows-left-right',
    key: 'conflict',
    lead: 'close',
    name: say({ key: 'pages.dialogs.conflict.name' }),
  }
}

/**
 * 匯出與匯入：匯出是本裝置的整本帳寫成一個檔案；匯入是選一個檔案，讀得出來時寫出裡面有多少東西、按匯入整份換掉本裝置的，讀不出來時寫出問題。
 * @param env 環境
 * @param ledger 本裝置的帳本
 * @param options 哪一邊與讀進來的檔案
 * @returns 一頁的屬性
 */
export function transferDialog(env: Env, ledger: Ledger, options: TransferOptions = {}): PageView {
  const { file, side = 'export' } = options
  const say = env.say
  const sides: Section = {
    key: 'side',
    name: say({ key: 'pages.dialogs.transfer.side' }),
    options: (['export', 'import'] as const).map((key) => ({
      key,
      name: say({ key: `pages.dialogs.transfer.${key}` }),
      ...(key === side ? { selected: true } : {}),
      on: { press: { type: 'side', value: key } },
    })),
    ui: 'switch',
  }
  const base = {
    dialog: true,
    icon: 'ph:export' as const,
    key: 'transfer',
    lead: 'close' as const,
    name: say({ key: 'pages.dialogs.transfer.name' }),
  }
  if (side === 'export')
    return {
      ...base,
      actions: [
        cancelOf(env),
        action(
          'export',
          say({ key: 'pages.dialogs.transfer.download' }),
          'ph:download-simple',
          {
            type: 'export',
          },
          { kind: 'primary' },
        ),
      ],
      body: [
        sides,
        { key: 'say', text: say({ key: 'pages.dialogs.transfer.exportSay' }), ui: 'say' },
        { key: 'nowHead', name: say({ key: 'pages.dialogs.transfer.now' }), ui: 'heading' },
        { key: 'now', rows: countRows(env, ledger), ui: 'list' },
      ],
    }

  // 匯入：選了檔案之後寫出讀到的或問題
  const choose = action(
    'choose',
    say({ key: file ? 'pages.dialogs.transfer.repick' : 'pages.dialogs.transfer.pick' }),
    'ph:file-arrow-up',
    { type: 'choose' },
  )
  return {
    ...base,
    actions: [
      cancelOf(env),
      action(
        'import',
        say({ key: 'pages.dialogs.transfer.import' }),
        undefined,
        { type: 'import' },
        {
          kind: 'danger',
          ...(file?.ledger ? {} : { disabled: true }),
        },
      ),
    ],
    body: [
      sides,
      ...(file?.problem
        ? [
            {
              key: 'problems',
              lines: [
                say({
                  key: 'pages.dialogs.transfer.unreadable',
                  params: { name: file.name, problem: file.problem },
                }),
              ],
              ui: 'problems' as const,
            },
          ]
        : []),
      {
        key: 'say',
        text: say({
          key: file?.ledger ? 'pages.dialogs.transfer.importSay' : 'pages.dialogs.transfer.pickSay',
        }),
        ui: 'say',
      },
      ...(file?.ledger
        ? [
            { key: 'fileHead', name: file.name, ui: 'heading' as const },
            { key: 'file', rows: countRows(env, file.ledger), ui: 'list' as const },
          ]
        : []),
      { actions: [choose], key: 'choose', ui: 'buttons' },
    ],
  }
}

/**
 * 轉移到另一台裝置：一句說明與轉移碼，轉移碼留空時由應用程式產生、也可以打自己的，按加密封裝本裝置的那一筆；封裝之後寫出用的轉移碼與內容的開頭，可以複製或下載，改了轉移碼要重新加密。
 * @param env 環境
 * @param state 這一頁記著的狀態：打的轉移碼、封裝之後的內容與問題
 * @returns 一頁的屬性
 */
export function handoffDialog(env: Env, state: PanelState = {}): PageView {
  const { code, problem, text } = state
  const say = env.say
  const base = {
    dialog: true,
    icon: 'ph:paper-plane-tilt' as const,
    key: 'handoff',
    lead: 'close' as const,
    name: say({ key: 'pages.dialogs.handoff.name' }),
  }
  const codeField = input('code', say({ key: 'pages.dialogs.handoff.code' }), code, {
    event: { field: 'code', type: 'set' },
    hint: say({ key: 'pages.dialogs.handoff.codeHint' }),
  })
  if (!text)
    return {
      ...base,
      actions: [
        cancelOf(env),
        action(
          'seal',
          say({ key: 'pages.dialogs.handoff.seal' }),
          'ph:lock-key',
          { type: 'commit' },
          { kind: 'primary' },
        ),
      ],
      body: [
        ...(problem ? [{ key: 'problems', lines: [say(problem)], ui: 'problems' as const }] : []),
        { key: 'say', text: say({ key: 'pages.dialogs.handoff.say' }), ui: 'say' },
        codeField,
      ],
    }

  // 封裝之後：用的轉移碼、內容的開頭與字數，複製或下載
  const content: ListRowProps = {
    key: 'text',
    name: say({ key: 'pages.dialogs.handoff.content' }),
    value: say({
      key: 'pages.dialogs.handoff.preview',
      params: { head: text.slice(0, PREVIEW_LENGTH), n: text.length },
    }),
  }
  return {
    ...base,
    actions: [
      cancelOf(env),
      action('copy', say({ key: 'pages.dialogs.handoff.copy' }), 'ph:copy', { type: 'copy' }),
      action(
        'export',
        say({ key: 'pages.dialogs.handoff.download' }),
        'ph:download-simple',
        { type: 'export' },
        { kind: 'primary' },
      ),
    ],
    body: [
      { key: 'say', text: say({ key: 'pages.dialogs.handoff.ready' }), ui: 'say' },
      codeField,
      { key: 'text', rows: [content], ui: 'list' },
    ],
  }
}

/**
 * 從另一台裝置接收：貼上轉移的內容或選檔、打轉移碼，內容與轉移碼都有時才能按解開，解不開時寫出問題；解開之後寫出收到的是哪一台裝置的、裡面有多少東西，按接收整本換成收到的那一筆。
 * @param env 環境
 * @param state 這一頁記著的狀態：貼上的內容、打的轉移碼、問題與解開的那一筆
 * @returns 一頁的屬性
 */
export function receiveDialog(env: Env, state: PanelState = {}): PageView {
  const { code, problem, record, text } = state
  const say = env.say
  const base = {
    dialog: true,
    icon: 'ph:tray-arrow-down' as const,
    key: 'receive',
    lead: 'close' as const,
    name: say({ key: 'pages.dialogs.receive.name' }),
  }
  const file = record?.copy?.file
  if (file)
    return {
      ...base,
      actions: [
        cancelOf(env),
        action(
          'import',
          say({ key: 'pages.dialogs.receive.import' }),
          undefined,
          { type: 'import' },
          { kind: 'danger' },
        ),
      ],
      body: [
        { key: 'say', text: say({ key: 'pages.dialogs.receive.importSay' }), ui: 'say' },
        { key: 'fromHead', name: file.device ?? '-', ui: 'heading' },
        { key: 'from', rows: countRows(env, file.ledger), ui: 'list' },
      ],
    }

  // 解開之前：內容、選檔、轉移碼，內容與轉移碼都有時才能解開
  return {
    ...base,
    actions: [
      cancelOf(env),
      action(
        'open',
        say({ key: 'pages.dialogs.receive.open' }),
        'ph:lock-key-open',
        { type: 'commit' },
        { kind: 'primary', ...(text && code ? {} : { disabled: true }) },
      ),
    ],
    body: [
      ...(problem ? [{ key: 'problems', lines: [say(problem)], ui: 'problems' as const }] : []),
      { key: 'say', text: say({ key: 'pages.dialogs.receive.say' }), ui: 'say' },
      input('text', say({ key: 'pages.dialogs.receive.text' }), text, {
        event: { field: 'text', type: 'set' },
      }),
      {
        actions: [
          action('choose', say({ key: 'pages.dialogs.receive.choose' }), 'ph:file-arrow-up', {
            type: 'choose',
          }),
        ],
        key: 'choose',
        ui: 'buttons',
      },
      input('code', say({ key: 'pages.dialogs.receive.code' }), code, {
        event: { field: 'code', type: 'set' },
      }),
    ],
  }
}

/**
 * 怎麼算：一張推導圖，下面是選取的節點的名稱、能代入時一句代入現在的數字的算式，與它的每一個輸入；最下面沒有按鈕。
 * @param env 環境
 * @param topic 主題或鏡頭的識別
 * @param state 選取的節點與檔案裡的狀態
 * @returns 一頁的屬性
 */
export function howDialog(env: Env, topic: string, state: PanelState = {}): PageView {
  const r = howOf(env, topic, {
    ...(state.node ? { selected: state.node } : {}),
    ...(state.state ? { state: state.state } : {}),
  })
  return {
    actions: [],
    body: [
      { flow: r.flow, key: 'flow', ui: 'flow' },
      { key: 'pickedHead', name: r.rows[0]?.name ?? r.name, ui: 'heading' },
      ...(r.worked ? [{ key: 'worked', text: r.worked, ui: 'say' as const }] : []),
      { key: 'picked', rows: r.rows, ui: 'list' },
    ],
    dialog: true,
    icon: 'ph:function',
    key: 'how',
    lead: 'close',
    name: r.name,
  }
}

/**
 * 搜尋：最上面一格搜尋；沒有打字時是跳到哪一頁與幾個動作，打了字時頁面與動作、科目、規則、鏡頭各一段，交易照發生的那一天分段、由新到舊；比對名稱、備註、標籤、兩端的科目與金額，每一個詞都要出現。
 * @param env 環境
 * @param state 打的字與收合的
 * @param options 隱藏金額
 * @param options.masked 隱藏金額
 * @returns 一頁的屬性
 */
export function searchDialog(
  env: Env,
  state: QueryOptions = {},
  options: { masked?: boolean } = {},
): PageView {
  const { book, ledger, say, today, tz } = env
  const { closed = [], q = '' } = state
  const masked = options.masked ?? false
  const k = q.trim()
  const has = (...xs: Array<string | number | undefined>): boolean =>
    !k || search([xs.filter((x) => x !== undefined).join(' ')], k, (x) => x).length > 0
  const base = {
    actions: [],
    dialog: true,
    icon: 'ph:magnifying-glass' as const,
    key: 'search',
    lead: 'close' as const,
    name: say({ key: 'pages.dialogs.search.name' }),
  }

  // 頁面與動作
  const places: ListRowProps[] = placesOf(env)
    .filter((p) => has(p.name))
    .map((p) => ({
      icon: p.icon,
      key: p.key,
      name: p.name,
      note: say({ key: 'pages.dialogs.search.page' }),
      on: { press: { to: p.key, type: 'go' } },
    }))
  const doing = (
    key: string,
    name: string,
    icon: IconId,
    press: ListRowProps['on'],
  ): ListRowProps => ({
    icon,
    key,
    name,
    note: say({ key: 'pages.dialogs.search.doing' }),
    ...(press ? { on: press } : {}),
  })
  const doings = [
    doing('new', say({ key: 'blocks.add' }), 'ph:plus', { press: { type: 'new' } }),
    doing('sync', say({ key: 'pages.dialogs.search.sync' }), 'ph:cloud-arrow-up', {
      press: { type: 'sync' },
    }),
    doing('backup', say({ key: 'pages.dialogs.search.backup' }), 'ph:archive', {
      press: { type: 'backup' },
    }),
    doing(
      'mask',
      say({ key: masked ? 'blocks.mask.show' : 'blocks.mask.hide' }),
      masked ? 'ph:eye-slash' : 'ph:eye',
      { press: { type: 'mask', value: !masked } },
    ),
  ].filter((d) => has(d.name))
  const field = find('search', say({ key: 'pages.dialogs.search.hint' }), q, { type: 'query' })
  if (!k)
    return {
      ...base,
      body: [
        field,
        group('places', say({ key: 'pages.dialogs.search.places' }), closed, { rows: places }),
        group('doings', say({ key: 'pages.dialogs.search.doing' }), closed, { rows: doings }),
      ],
    }

  // 科目、規則與鏡頭
  const knownName = (id: string): string | undefined => book.nodes.get(id)?.name
  const nodes: ListRowProps[] = ledger.nodes
    .filter((n) => n.up && !n.hidden && has(n.name, n.note))
    .map((n) => ({
      key: n.id,
      ...faceOf(book, n.id),
      name: n.name,
      note: book
        .chain(n.id)
        .slice(1)
        .reverse()
        .map((x) => x.name)
        .join(' - '),
      on: { press: { id: n.id, type: 'node' } },
    }))
  const rules = ledger.rules
    .filter((r) =>
      has(
        r.name,
        ...r.phases.flatMap((p) => [
          p.note,
          ...p.lines.flatMap((l) => [knownName(l.from), knownName(l.to)]),
        ]),
      ),
    )
    .map((r) => ruleCard(env, r))
  const lenses = ledger.lenses.filter((l) => has(l.name)).map((l) => signalRow(env, l))

  // 交易：照發生的那一天分段，新的在上面
  const found = ledger.entries.filter((e) =>
    has(
      e.note,
      ...e.lines.flatMap((l) => [knownName(l.from), knownName(l.to), l.amount, ...(l.tags ?? [])]),
    ),
  )
  const byDay = new Map<string, typeof found>()
  for (const e of found) {
    const day = dayOf(e.at, tz)
    byDay.set(day, [...(byDay.get(day) ?? []), e])
  }
  const days = [...byDay.keys()]
    .sort()
    .reverse()
    .map((day) =>
      daySection(day, `${shortDay(day, today)} ${weekdayOf(env, day)}`, {
        cards: (byDay.get(day) ?? []).sort(newestFirst).map((e) => entryCard(env, e, { day })),
      }),
    )
  const groups = (
    [
      ['places', say({ key: 'pages.dialogs.search.found' }), [...places, ...doings]],
      ['nodes', say({ key: 'items.names.node' }), nodes],
      ['rules', say({ key: 'items.names.rule' }), rules],
      ['lenses', say({ key: 'items.names.lens' }), lenses],
      ['handbook', say({ key: 'blocks.places.handbook' }), handbookFound(env, has)],
    ] satisfies Array<[string, string, ListRowProps[]]>
  )
    .filter(([, , rows]) => rows.length)
    .map(([key, name, rows]) => group(key, name, closed, { rows }))
  return {
    ...base,
    body: [
      field,
      ...groups,
      ...(found.length
        ? [
            {
              key: 'entriesHead',
              name: say({
                key: 'pages.dialogs.search.entries',
                params: { count: String(found.length), n: found.length },
              }),
              ui: 'heading' as const,
            },
            ...days,
          ]
        : []),
      ...(groups.length || found.length
        ? []
        : [
            {
              icon: 'ph:magnifying-glass' as const,
              key: 'empty',
              name: say({ key: 'pages.dialogs.search.empty', params: { q: k } }),
              note: say({ key: 'pages.dialogs.search.emptyNote' }),
              ui: 'empty' as const,
            },
          ]),
    ],
  }
}

/**
 * 開始使用：一個視窗，標題寫第幾步，一張卡寫這一步；最下面上一步與下一步，最後一步是完成。
 * @param env 環境
 * @param step 第幾步，由 0 起
 * @returns 一頁的屬性
 */
export function guideDialog(env: Env, step = 0): PageView {
  const at = Math.max(0, Math.min(GUIDE.length - 1, step))
  const [key, icon] = GUIDE[at] ?? ['island', 'ph:island']
  const last = at === GUIDE.length - 1
  const say = env.say
  return {
    actions: [
      ...(at
        ? [
            action('prev', say({ key: 'pages.dialogs.guide.prev' }), 'ph:caret-left', {
              step: at - 1,
              type: 'guide',
            }),
          ]
        : []),
      action(
        'next',
        say({ key: last ? 'pages.dialogs.guide.done' : 'pages.dialogs.guide.next' }),
        last ? 'ph:check' : 'ph:caret-right',
        last ? { type: 'close' } : { step: at + 1, type: 'guide' },
        { kind: 'primary' },
      ),
    ],
    body: [
      {
        icon,
        key: 'step',
        name: say({ key: `pages.dialogs.guide.${key}.name` }),
        note: say({ key: `pages.dialogs.guide.${key}.note` }),
        ui: 'empty',
      },
    ],
    dialog: true,
    icon: 'ph:compass',
    key: 'guide',
    lead: 'close',
    name: say({ key: 'pages.dialogs.guide.title', params: { at: at + 1, total: GUIDE.length } }),
  }
}

/**
 * 清空記帳資料的確認：寫會刪除幾筆交易、幾條規則、幾個自己的鏡頭，留下的每一樣，清空之前存一份備份；按清空發出清空的事件。
 * @param env 環境
 * @param ledger 帳本
 * @returns 一頁的屬性
 */
export function wipeConfirm(env: Env, ledger: Ledger): PageView {
  const say = env.say
  return {
    actions: [
      cancelOf(env),
      action(
        'wipe',
        say({ key: 'pages.dialogs.wipe.go' }),
        'ph:trash',
        { type: 'wipe' },
        {
          kind: 'danger',
        },
      ),
    ],
    body: [
      {
        key: 'what',
        text: say({
          key: 'pages.dialogs.wipe.what',
          params: {
            entries: String(ledger.entries.length),
            lenses: String(ledger.lenses.length),
            rules: String(ledger.rules.length),
          },
        }),
        ui: 'say',
      },
      { key: 'keep', text: say({ key: 'pages.dialogs.wipe.keep' }), ui: 'say' },
      { key: 'undo', text: say({ key: 'pages.dialogs.wipe.undo' }), ui: 'say' },
    ],
    dialog: true,
    icon: 'ph:warning',
    key: 'wipe',
    lead: 'close',
    name: say({ key: 'pages.dialogs.wipe.name' }),
  }
}

/**
 * 刪除所有資料的確認：寫會刪除本裝置上這個應用程式的每一樣、做完回到第一次打開的樣子，放在 GitHub、Google 雲端硬碟或本機資料夾的檔留著、要自己刪除；按刪除發出刪除所有資料的事件。
 * @param env 環境
 * @returns 一頁的屬性
 */
export function eraseConfirm(env: Env): PageView {
  const say = env.say
  return {
    actions: [
      cancelOf(env),
      action(
        'erase',
        say({ key: 'pages.dialogs.erase.go' }),
        'ph:trash',
        { type: 'erase' },
        {
          kind: 'danger',
        },
      ),
    ],
    body: [
      { key: 'what', text: say({ key: 'pages.dialogs.erase.what' }), ui: 'say' },
      { key: 'outside', text: say({ key: 'pages.dialogs.erase.outside' }), ui: 'say' },
    ],
    dialog: true,
    icon: 'ph:warning',
    key: 'erase',
    lead: 'close',
    name: say({ key: 'pages.dialogs.erase.name' }),
  }
}

/**
 * 刪除一樣東西的確認：標題寫是哪一種，下面寫是哪一個、刪了就找不回來；按刪除發出寫入或刪除面板的事件。
 * @param env 環境
 * @param drop 帳本裡的一樣東西或一個面板
 * @returns 一頁的屬性
 */
export function dropConfirm(env: Env, drop: Board | RemoveWrite): PageView {
  const { say } = env
  const board = 'cards' in drop
  return {
    actions: [
      cancelOf(env),
      action(
        'drop',
        say({ key: 'pages.sheet.delete' }),
        'ph:trash',
        board ? { type: 'dropBoard' } : { action: drop, type: 'write' },
        { kind: 'danger' },
      ),
    ],
    body: [
      {
        key: 'what',
        text: say({
          key: 'pages.dialogs.drop.what',
          params: { name: board ? drop.name : dropNameOf(env, drop) },
        }),
        ui: 'say',
      },
    ],
    dialog: true,
    icon: 'ph:trash',
    key: 'drop',
    lead: 'close',
    name: board
      ? say({ key: 'pages.panels.dropBoard' })
      : say({
          key: 'pages.dialogs.drop.name',
          params: { kind: message(`pages.app.kinds.${drop.kind}`) },
        }),
  }
}

/**
 * 刪除標籤的確認：寫會從幾筆明細與幾條規則的範本移除，交易與規則都留著；照寫入先算一次，鏡頭的篩選讀這個標籤時問題寫在最上面、鏡頭寫名稱，不能按刪除。
 * @param env 環境
 * @param tag 標籤
 * @returns 一頁的屬性
 */
export function dropTagConfirm(env: Env, tag: string): PageView {
  const { ledger, say } = env
  const has = (l: { tags?: string[] }): boolean => l.tags?.includes(tag) ?? false
  const lines = ledger.entries.reduce((n, e) => n + e.lines.filter(has).length, 0)
  const rules = ledger.rules.filter((r) => r.phases.some((p) => p.lines.some(has))).length
  const tried = removeTag(ledger, tag, BUILTIN)
  const problems = 'problems' in tried ? tried.problems.map((p) => say(named(ledger, p))) : []
  return {
    actions: [
      cancelOf(env),
      action(
        'drop',
        say({ key: 'pages.dialogs.dropTag.go' }),
        'ph:trash',
        { tag, type: 'removeTag' },
        {
          kind: 'danger',
          ...(problems.length ? { disabled: true } : {}),
        },
      ),
    ],
    body: [
      ...(problems.length ? [{ key: 'problems', lines: problems, ui: 'problems' as const }] : []),
      {
        key: 'what',
        text: say({
          key: rules ? 'pages.dialogs.dropTag.whatRules' : 'pages.dialogs.dropTag.what',
          params: {
            lines: String(lines),
            ...(rules ? { rules: String(rules) } : {}),
          },
        }),
        ui: 'say',
      },
    ],
    dialog: true,
    icon: 'ph:trash',
    key: 'dropTag',
    lead: 'close',
    name: say({ key: 'pages.dialogs.dropTag.name', params: { tag } }),
  }
}

/**
 * 加一張卡：挑一個鏡頭放到面板上，最上面一格搜尋，下面照用途分段，系統的在最後、帶參數的內建鏡頭不列；按一個發出選了那一個鏡頭的事件。
 * @param env 環境
 * @param state 打的字與收合的
 * @returns 一頁的屬性
 */
export function addCardPage(env: Env, state: QueryOptions = {}): PageView {
  const { closed = [], q = '' } = state
  const say = env.say
  const k = q.trim()
  const match = (ls: Lens[]): Lens[] => (k ? search(ls, k, (l) => lensName(env, l)) : ls)
  const row = (l: Lens): ListRowProps => ({
    ...lensRow(env, l, { value: previewOf(env, l) }),
    on: { press: { lens: l.id, type: 'pickLens' } },
  })
  const sections: Array<[string, string, Lens[]]> = [
    ...lensSections(env),
    ['system', say({ key: 'pages.uses.system' }), systemLenses(env)],
  ]
  const shown = sections
    .map(([key, name, ls]): [string, string, Lens[]] => [key, name, match(ls)])
    .filter(([, , ls]) => ls.length)
  return {
    actions: [],
    body: [
      find('addCard', say({ key: 'pages.dialogs.addCard.hint' }), q, { type: 'query' }),
      ...(shown.length
        ? shown.map(([key, name, ls]) => group(key, name, closed, { rows: ls.map(row) }))
        : [
            {
              icon: 'ph:binoculars' as const,
              key: 'empty',
              name: say({ key: 'pages.dialogs.addCard.empty', params: { q: k } }),
              note: say({ key: 'pages.dialogs.addCard.emptyNote' }),
              ui: 'empty' as const,
            },
          ]),
    ],
    icon: 'ph:plus',
    key: 'addCard',
    lead: 'back',
    name: say({ key: 'pages.dialogs.addCard.name' }),
  }
}

/**
 * 一樣東西的詳細：它在島上的樣子、一個大的數字與幾列，最下面是怎麼算與打開它。
 * @param env 環境
 * @param thing 島上的那一樣東西
 * @returns 一頁的屬性
 */
export function thingDialog(env: Env, thing: DetailThing): PageView {
  const say = env.say
  const c = detailCard(env, thing)
  const open = c.open
  return {
    actions: [
      ...(c.how
        ? [
            action('how', say({ key: 'pages.dialogs.thing.how' }), undefined, {
              topic: c.how,
              type: 'how',
            }),
          ]
        : []),
      ...(open
        ? [action('open', say({ key: `pages.dialogs.thing.${open.type}` }), undefined, open)]
        : []),
    ],
    body: [{ card: c, key: 'detail', ui: 'detail' }],
    dialog: true,
    icon: 'ph:info',
    key: 'thing',
    lead: 'close',
    name: c.name,
  }
}

/**
 * 一筆交易的收據：徽章、名稱、時間與備註，由規則入帳的印上規則的戳記，中間是分錄，下面是總計、標籤與入帳的規則，按規則打開那一條規則；最下面是刪除、複製與修改。
 * @param env 環境
 * @param entry 交易
 * @returns 一頁的屬性
 */
export function entryDialog(env: Env, entry: Entry): PageView {
  const { ledger, say, tz } = env
  const { amount, badge, hue, name } = entryCard(env, entry)
  const { day, time } = localOf(entry.at, tz)
  const rule = ledger.rules.find((r) => r.id === entry.rule)
  const tags = [...new Set(entry.lines.flatMap((l) => l.tags ?? []))]
  return {
    actions: [
      action('delete', say({ key: 'pages.sheet.delete' }), 'ph:trash', { type: 'delete' }),
      action('copy', say({ key: 'pages.sheet.copy' }), 'ph:copy', { type: 'copy' }),
      action(
        'form',
        say({ key: 'pages.dialogs.entry.edit' }),
        'ph:pencil-simple',
        { id: entry.id, type: 'form' },
        { kind: 'primary' },
      ),
    ],
    body: [
      {
        count: say({
          key: 'pages.dialogs.entry.count',
          params: { n: new Set(entry.lines.map(mergeKey)).size },
        }),
        key: 'slip',
        name,
        ...(badge ? { badge } : {}),
        ...(hue ? { hue } : {}),
        ...(entry.note ? { note: entry.note } : {}),
        rows: [
          ...(tags.length
            ? [
                {
                  key: 'tags',
                  name: say({ key: 'widgets.sheet.tags' }),
                  value: tags.map((tag) => say({ key: 'widgets.tag', params: { tag } })).join(' '),
                },
              ]
            : []),
          ...(rule
            ? [
                {
                  key: 'rule',
                  name: say({ key: 'pages.dialogs.entry.rule' }),
                  on: { press: { id: rule.id, type: 'rule' as const } },
                  value: rule.name,
                },
              ]
            : []),
        ],
        ...(rule ? { stamp: say({ key: 'pages.dialogs.entry.stamp' }) } : {}),
        table: {
          blank: true,
          fixed: true,
          head: [
            say({ key: 'widgets.table.groups.node' }),
            say({ key: 'pages.dialogs.entry.debit' }),
            say({ key: 'pages.dialogs.entry.credit' }),
          ],
          rows: journalOf(env, entry),
        },
        total: { amount, name: say({ key: 'pages.dialogs.entry.total' }) },
        ui: 'slip',
        when: `${fullDay(day)} ${weekdayOf(env, day)} ${time}`,
      },
    ],
    dialog: true,
    icon: 'ph:receipt',
    key: 'entry',
    lead: 'close',
    name: say({ key: 'pages.dialogs.entry.name' }),
  }
}

/**
 * 需要留意的：存了一筆交易之後變嚴重的每一列，按了打開那一個鏡頭。
 * @param env 環境
 * @param rows 每一列
 * @returns 一頁的屬性
 */
export function worseDialog(env: Env, rows: ListRowProps[]): PageView {
  return {
    actions: [],
    body: [{ key: 'rows', rows, ui: 'cards' }],
    dialog: true,
    icon: 'ph:warning',
    key: 'worse',
    lead: 'close',
    name: env.say({ key: 'pages.dialogs.worse.name' }),
  }
}

/**
 * 進展的詳細：任務、目標與燈號按了打開，和放大的成就卡同一個骨架；最上面是現在的值，接著說明，任務多每一級與現在；最下面是怎麼算與在鏡頭裡看。
 * @param env 環境
 * @param kind 任務、目標或燈號
 * @param id 鏡頭的識別
 * @param state 收合的
 * @returns 一頁的屬性
 */
export function progressDialog(
  env: Env,
  kind: ProgressKind,
  id: string,
  state: ClosedOptions = {},
): PageView {
  const { evaluator, say, world } = env
  const closed = state.closed ?? []
  const lens = evaluator.lensById(id)
  const task = world.tasks.find((t) => t.id === id)
  const goal = world.goals.find((g) => g.id === id)

  // 照成就卡的寫法：任務是分級的，目標是成立一次的，燈號寫每一個等級的條件
  const like: PrizeState | undefined =
    kind === 'task'
      ? {
          level: task?.skill ?? 0,
          n: task?.times ?? 0,
          once: false,
          open: task?.open ?? false,
          reached: rungs(task?.times ?? 0),
        }
      : kind === 'goal'
        ? {
            done: goal?.done ?? false,
            once: true,
            open: goal?.open ?? false,
            ...(goal?.left === undefined ? {} : { left: goal.left }),
            ...(goal?.progress === undefined ? {} : { progress: goal.progress }),
            ...(goal?.value === undefined ? {} : { value: goal.value }),
          }
        : undefined
  const levels = like ? prizeLevels(env, lens, like) : []
  const [take] = prizeAbout(env, lens, like ?? { once: true, open: true })
  const tests = (lens.test ?? [])
    .map(([c, l]) =>
      say({
        key: 'pages.dialogs.progress.levelIs',
        params: { level: levelName(env, l) ?? l, test: testText(env, c) },
      }),
    )
    .join(say({ key: 'widgets.comma' }))
  const about = like
    ? prizeAbout(env, lens, like)
    : [
        ...(take ? [take] : []),
        {
          icon: 'ph:traffic-signal' as const,
          key: 'levels',
          name: say({ key: 'pages.dialogs.progress.levels' }),
          note: tests || '-',
        },
      ]
  const hero: NumberCardProps = {
    ...figureCard(env, lens),
    name: say({ key: `pages.uses.${kind}` }),
  }
  delete hero.on
  return {
    actions: [
      action('how', say({ key: 'pages.dialogs.thing.how' }), 'ph:function', {
        topic: id,
        type: 'how',
      }),
      action('lens', say({ key: 'pages.dialogs.progress.lens' }), 'ph:binoculars', {
        id,
        type: 'lens',
      }),
    ],
    body: [
      { cards: [hero], key: 'hero', ui: 'figures' },
      { card: true, key: 'about', rows: about, ui: 'list' },
      ...levelsGroup(env, levels, closed),
      ...(kind === 'task' && like
        ? [
            group(
              'now',
              say({ key: 'pages.dialogs.progress.now' }),
              closed,
              {
                rows: prizeNow(env, lens, like),
              },
              false,
            ),
          ]
        : []),
    ],
    dialog: true,
    icon: PROGRESS_ICONS[kind],
    key: 'progressItem',
    lead: 'close',
    name: lensName(env, lens),
  }
}

/**
 * 放大的成就卡：一張大的成就卡、說明，接著每一級與現在一開始收起、按了展開；往下捲，最下面沒有按鈕。
 * @param env 環境
 * @param lens 鏡頭
 * @param card 世界裡的那一張成就卡
 * @param state 收合的
 * @returns 一頁的屬性
 */
export function prizeDialog(
  env: Env,
  lens: Lens,
  card: PrizeState,
  state: ClosedOptions = {},
): PageView {
  const say = env.say
  const closed = state.closed ?? []
  const levels = prizeLevels(env, lens, card)
  return {
    actions: [],
    body: [
      { card: { ...prizeCard(env, lens, card), large: true }, key: 'front', ui: 'prize' },
      { card: true, key: 'about', rows: prizeAbout(env, lens, card), ui: 'list' },
      ...levelsGroup(env, levels, closed),
      group(
        'now',
        say({ key: 'pages.dialogs.progress.now' }),
        closed,
        { rows: prizeNow(env, lens, card) },
        false,
      ),
    ],
    dialog: true,
    icon: 'ph:medal',
    key: 'prize',
    lead: 'close',
    name: lensName(env, lens),
  }
}
