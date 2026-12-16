/** 百科：一本書，照操作的順序分章，每一個主題是幾頁，一頁是一張由例子帳本畫出來的插圖、圖上的編號與一兩句說明；翻到主題的最後一頁接著下一個主題。例子帳本照語系命名，插圖用頁面、區塊與元件的純函式畫 */

import type { AuthKind, Cred, LiveBars, PanelState } from '@/types/app'
import type { StorageTarget } from '@/types/file'
import type { Ledger, Line, Source } from '@/types/ledger'
import type { KeptMarket } from '@/types/market'
import type { Locale } from '@/types/message'
import type { MessageKey, Translate } from '@/types/message'
import type { ActionProps, BookTurn, PageView } from '@/types/page'
import type { CompareSection, Section } from '@/types/sections'
import type { BackupView, Env, ListRowProps, NodeSide } from '@/types/widgets'
import type { CardSize, ViewKey, WorldState } from '@/types/world'

import { BUDGET_TEST } from '@/constants/lens'
import { BUILTIN_MARKETS } from '@/constants/markets'
import { group, shortcutOf } from '@/utils/blocks/sections'
import { placesOf, trackerOf } from '@/utils/blocks/shell'
import { keptOf } from '@/utils/ledger/market'
import { figureCard } from '@/utils/widgets/cards'
import { rulesTimeline } from '@/utils/widgets/charts'
import { padOf } from '@/utils/widgets/formula'
import { cyclePicker } from '@/utils/widgets/picks'
import { dueRows, entryCard, nodeCard, sumsOf } from '@/utils/widgets/rows'
import { dotted, envOf, lensName } from '@/utils/widgets/shared'
import { cardOf } from '@/utils/widgets/views'
import { realize } from '@/utils/write/write'

import {
  conflictDialog,
  eraseConfirm,
  handoffDialog,
  howDialog,
  receiveDialog,
  restoreConfirm,
  searchDialog,
  transferDialog,
  wipeConfirm,
} from './dialogs'
import {
  editLensDraft,
  editRuleDraft,
  editSourceDraft,
  editUnitDraft,
  fillDraft,
  lensFormBlock,
  nodeFormBlock,
  realizeFormBlock,
  ruleFormBlock,
  settingsBlock,
  sheetFormBlock,
  sourceFormBlock,
  storageDraft,
  storageFormBlock,
  unitFormBlock,
} from './forms'
import { editNodeDraft } from './nodeForm'
import {
  boardsPanel,
  entriesPanel,
  lensesPanel,
  marketPanel,
  nodeLedger,
  nodesPanel,
  progressPanel,
  rulePage,
  rulesPanel,
  syncPanel,
  unitPage,
  unitsPanel,
} from './panels'
import { defaultBoards, seeded } from './seeds'
import { addSheetDraft, editSheetDraft, realizeSheetDraft } from './sheet'

/** 例子帳本的時區 */
const TZ = 'Asia/Taipei'

/** 例子帳本的今天 */
const TODAY = '2026-12-14'

/** 例子帳本的現在：今天的當地中午 */
const NOW = '2026-12-14T04:00:00.000Z'

/** 例子帳本記下來的市場：美元以新台幣計價，ACME 以美元計價 */
const KEPT: KeptMarket[] = [
  {
    market: 'fiat',
    quote: { market: 'fiat', symbol: 'TWD' },
    symbol: 'USD',
    values: [
      ['2026-08-31', 32],
      ['2026-10-01', 32.2],
      ['2026-11-02', 31.8],
      ['2026-12-01', 31.5],
    ],
  },
  {
    market: 'us',
    quote: { market: 'fiat', symbol: 'USD' },
    symbol: 'ACME',
    values: [
      ['2026-10-01', 100],
      ['2026-11-02', 104],
      ['2026-12-01', 108],
    ],
  },
]

/** 例子帳本讀的市場 */
const MARKET = keptOf(KEPT)

/** 例子帳本的市場那一頁問到的 K 棒：美元的週 K，每一週一個交易日一根，開高低收是虛構的 */
const BARS: LiveBars = {
  code: 'USD',
  grain: 'week',
  reply: {
    bars: [
      { close: 32.08, high: 32.15, low: 31.92, open: 32, t: '2026-09-07' },
      { close: 32.22, high: 32.3, low: 32.01, open: 32.08, t: '2026-09-14' },
      { close: 32.35, high: 32.4, low: 32.1, open: 32.22, t: '2026-09-21' },
      { close: 32.2, high: 32.42, low: 32.12, open: 32.35, t: '2026-09-28' },
      { close: 32.05, high: 32.26, low: 31.98, open: 32.2, t: '2026-10-05' },
      { close: 31.96, high: 32.18, low: 31.9, open: 32.05, t: '2026-10-12' },
      { close: 32.02, high: 32.1, low: 31.85, open: 31.96, t: '2026-10-19' },
      { close: 31.82, high: 32.08, low: 31.76, open: 32.02, t: '2026-10-26' },
      { close: 31.88, high: 31.95, low: 31.7, open: 31.82, t: '2026-11-02' },
      { close: 31.68, high: 31.92, low: 31.62, open: 31.88, t: '2026-11-09' },
      { close: 31.74, high: 31.8, low: 31.55, open: 31.68, t: '2026-11-16' },
      { close: 31.52, high: 31.78, low: 31.48, open: 31.74, t: '2026-11-23' },
      { close: 31.6, high: 31.66, low: 31.44, open: 31.52, t: '2026-11-30' },
      { close: 31.5, high: 31.7, low: 31.41, open: 31.6, t: '2026-12-07' },
    ],
  },
}

/** 例子帳本的狀態：配置與畫面都沒有調整過 */
const STATE: WorldState = {}

/** 照語系命名好的例子帳本，每一種語系建一次 */
const BOOKS = new Map<Locale, Ledger>()

/** 表裡一列的幾格之間的記號：語系的表一行一列，第一行是欄名 */
const CELL = '｜'

/** 例子用的資料源的實作：要網址的與要金鑰的各一份，名稱與說明照語系 */
const PLUGS: Array<{
  key: string
  name: MessageKey
  note: MessageKey
  url?: boolean
  auth?: AuthKind
}> = [
  {
    key: 'frankfurter',
    name: 'markets.plugs.frankfurter.name',
    note: 'markets.plugs.frankfurter.note',
    url: true,
  },
  {
    auth: 'key',
    key: 'finmind',
    name: 'markets.plugs.finmind.name',
    note: 'markets.plugs.finmind.note',
  },
]

/** 例子用的儲存的地方：照表單裡的順序，名稱、說明、驗證的方式、要填的一欄與登入的按鈕的字照語系 */
const STORES: Array<{
  key: string
  name: MessageKey
  note: MessageKey
  auth?: AuthKind
  field?: { name: MessageKey; hint: MessageKey }
  login?: MessageKey
}> = [
  { key: 'browser', name: 'file.stores.browser.name', note: 'file.stores.browser.note' },
  { key: 'file', name: 'file.stores.file.name', note: 'file.stores.file.note' },
  {
    auth: 'key',
    field: { hint: 'file.stores.github.fieldHint', name: 'file.stores.github.field' },
    key: 'github',
    name: 'file.stores.github.name',
    note: 'file.stores.github.note',
  },
  {
    auth: 'oauth2',
    key: 'drive',
    login: 'file.stores.drive.login',
    name: 'file.stores.drive.name',
    note: 'file.stores.drive.note',
  },
]

/** 例子用的自訂的服務的網址 */
const CUSTOM_URL = 'https://hoya.example.com'

/** 整本書：每一章是鍵、色系與每一個主題；主題是鍵、圖示與每一頁；一頁是鍵、怎麼畫它的插圖與圖上每一個記號對著的 data-key，語系裡記號的說明一行對一個 */
const BOOK = [
  // 前言：記帳的用處、科目、兩端、島嶼的比喻、這本書的讀法
  {
    hue: 'sky',
    icon: 'ph:book-open-text',
    key: 'intro',
    topics: [
      {
        icon: 'ph:question',
        key: 'intro.why',
        pages: [
          [
            'intro.why.p1',
            (ex: Env): Section[] =>
              firstOf(
                nodesOf(ex, ['total', 'assets', 'liabilities'], { closed: ['liabilities'] }),
                4,
              ),
            ['total', 'assets', 'liabilities'],
          ],
          [
            'intro.why.p2',
            (ex: Env): Section[] =>
              nodesOf(ex, ['side', 'total', 'income', 'expense'], {
                closed: ['income', 'expense'],
                side: 'reason',
              }),
            ['income', 'expense'],
          ],
        ],
      },
      {
        icon: 'ph:tree-structure',
        key: 'intro.model',
        pages: [
          [
            'intro.model.p1',
            (ex: Env): Section[] => nodesOf(ex, ['side', 'assets']),
            ['side', 'bank', 'people'],
          ],
          [
            'intro.model.p2',
            (ex: Env): Section[] => nodesOf(ex, ['side', 'income', 'expense'], { side: 'reason' }),
            ['income', 'expense'],
          ],
        ],
      },
      {
        icon: 'ph:arrows-left-right',
        key: 'intro.ends',
        pages: [
          [
            'intro.ends.p1',
            (ex: Env): Section[] => sheetOf(ex, 'coffee', 0, ['ends']),
            ['from', 'to'],
          ],
          [
            'intro.ends.p2',
            (ex: Env): Section[] => [entryList(ex, 'kinds', ['coffee', 'salary3', 'fx', 'lend'])],
            ['coffee', 'salary3', 'fx', 'lend'],
          ],
        ],
      },
      {
        icon: 'ph:island',
        key: 'intro.island',
        pages: [
          [
            'intro.island.p1',
            (ex: Env): Section[] => [figuresOf(ex, 'world', ['@netWorth', '@assets', '@debts'])],
            ['@netWorth', '@assets', '@debts'],
          ],
          ['intro.island.p2', (ex: Env): Section[] => progressOf(ex, ['head']), ['head']],
        ],
      },
      {
        icon: 'ph:book-open-text',
        key: 'intro.reading',
        pages: [
          [
            'intro.reading.p1',
            (ex: Env): Section[] => sheetOf(ex, 'coffee', 0, ['head', 'ends', 'more']),
            ['head', 'ends', 'more'],
          ],
        ],
      },
    ],
  },
  // 事前準備：帳本與歸帳的單位、帳戶、分類、科目的整理、單位、資料源
  {
    hue: 'teal',
    icon: 'ph:tree-structure',
    key: 'prepare',
    topics: [
      {
        icon: 'ph:book-open',
        key: 'prepare.ledger',
        pages: [
          [
            'prepare.ledger.p1',
            (ex: Env): Section[] =>
              firstOf(
                nodesOf(ex, ['total', 'assets', 'liabilities'], { closed: ['liabilities'] }),
                4,
              ),
            ['assets', 'liabilities'],
          ],
          [
            'prepare.ledger.p2',
            (ex: Env): Section[] => settingsOf(ex, 'ledger', ['unit', 'week', 'level']),
            ['unit', 'week', 'level'],
          ],
        ],
      },
      {
        icon: 'ph:bank',
        key: 'prepare.accounts',
        pages: [
          [
            'prepare.accounts.p1',
            (ex: Env): Section[] => nodeForm(ex, 'bank'),
            ['name', 'up', 'kind', 'badge'],
          ],
          [
            'prepare.accounts.p2',
            (ex: Env): Section[] => nodeForm(ex, 'bank'),
            ['worth', 'advanced'],
          ],
        ],
      },
      {
        icon: 'ph:folder-simple',
        key: 'prepare.categories',
        pages: [
          [
            'prepare.categories.p1',
            (ex: Env): Section[] => nodesOf(ex, ['side', 'income', 'expense'], { side: 'reason' }),
            ['income', 'expense'],
          ],
          ['prepare.categories.p2', (ex: Env): Section[] => nodeForm(ex, 'food'), ['up', 'kind']],
        ],
      },
      {
        icon: 'ph:arrows-down-up',
        key: 'prepare.tree',
        pages: [
          [
            'prepare.tree.p1',
            (ex: Env): Section[] => nodesOf(ex, ['assets'], { sorting: true }),
            ['assets'],
          ],
          ['prepare.tree.p2', (ex: Env): Section[] => nodeForm(ex, 'food'), ['advanced']],
        ],
      },
      {
        icon: 'ph:coins',
        key: 'prepare.units',
        pages: [
          [
            'prepare.units.p1',
            (ex: Env): Section[] => unitsOf(ex, ['units']),
            ['TWD', 'USD', 'ACME'],
          ],
          [
            'prepare.units.p2',
            (ex: Env): Section[] => unitForm(ex, 'ACME'),
            ['code', 'decimals', 'market', 'symbol'],
          ],
          [
            'prepare.units.p3',
            (ex: Env): Section[] => unitForm(ex, 'PT'),
            ['priceHead', 'since', 'value', 'quote'],
          ],
        ],
      },
      {
        icon: 'ph:plugs',
        key: 'prepare.sources',
        pages: [
          [
            'prepare.sources.p1',
            (ex: Env): Section[] => unitsOf(ex, ['sources']),
            ['frankfurter', 'cnyes', 'coingecko'],
          ],
          [
            'prepare.sources.p2',
            (ex: Env): Section[] => sourceForm(ex, { key: 'frankfurter', on: true, rank: 1 }),
            ['key', 'on', 'url'],
          ],
          [
            'prepare.sources.p3',
            (ex: Env): Section[] =>
              sourceForm(ex, { key: 'finmind', on: true, rank: 4 }, { has: true }),
            ['key', 'secret'],
          ],
          [
            'prepare.sources.p4',
            (ex: Env): Section[] =>
              sourceForm(ex, { key: 'hoya:hoya.example.com', on: true, rank: 5, url: CUSTOM_URL }),
            ['url', 'discover'],
          ],
        ],
      },
    ],
  },
  // 記帳：記帳單的每一個欄位與記帳的方式
  {
    hue: 'orange',
    icon: 'ph:receipt',
    key: 'record',
    topics: [
      {
        icon: 'ph:receipt',
        key: 'record.sheet',
        pages: [
          ['record.sheet.p1', freshSheet, ['templates', 'head', 'ends', 'more']],
          [
            'record.sheet.p2',
            (ex: Env): Section[] => sheetOf(ex, 'coffee'),
            ['from', 'to', 'on', 'tags', 'spread'],
          ],
        ],
      },
      {
        icon: 'ph:calculator',
        key: 'record.amount',
        pages: [
          [
            'record.amount.p1',
            (ex: Env): Section[] => [
              { key: 'pad', pad: padOf(ex, '120+30', { decimals: 0, unit: 'TWD' }), ui: 'keypad' },
            ],
            ['pad'],
          ],
        ],
      },
      {
        icon: 'ph:list-bullets',
        key: 'record.lines',
        pages: [
          [
            'record.lines.p1',
            (ex: Env): Section[] => sheetOf(ex, 'market', 1),
            ['lines', 'add', 'ends'],
          ],
        ],
      },
      {
        icon: 'ph:arrows-out',
        key: 'record.spread',
        pages: [['record.spread.p1', (ex: Env): Section[] => sheetOf(ex, 'coffee'), ['spread']]],
      },
      {
        icon: 'ph:arrows-left-right',
        key: 'record.transfer',
        pages: [
          ['record.transfer.p1', (ex: Env): Section[] => sheetOf(ex, 'payCard'), ['from', 'to']],
        ],
      },
      {
        icon: 'ph:currency-circle-dollar',
        key: 'record.currency',
        pages: [
          ['record.currency.p1', (ex: Env): Section[] => sheetOf(ex, 'fx'), ['from', 'to']],
          ['record.currency.p2', (ex: Env): Section[] => sheetOf(ex, 'travel'), ['from', 'to']],
        ],
      },
      {
        icon: 'ph:tag',
        key: 'record.tags',
        pages: [['record.tags.p1', (ex: Env): Section[] => sheetOf(ex, 'rail'), ['head', 'tags']]],
      },
      {
        icon: 'ph:calendar-check',
        key: 'record.booking',
        pages: [['record.booking.p1', (ex: Env): Section[] => sheetOf(ex, 'gas'), ['on']]],
      },
      {
        icon: 'ph:copy',
        key: 'record.templates',
        pages: [
          ['record.templates.p1', freshSheet, ['templates']],
          [
            'record.templates.p2',
            (ex: Env): Section[] => shown(rulesPanel(ex), ['templates']),
            ['templates'],
          ],
        ],
      },
      {
        icon: 'ph:list-checks',
        key: 'record.entries',
        pages: [
          [
            'record.entries.p1',
            (ex: Env): Section[] => shown(entriesPanel(ex), ['month', 'summary', 'due']),
            ['month', 'summary', 'due'],
          ],
          [
            'record.entries.p2',
            (ex: Env): Section[] => shown(entriesPanel(ex), ['2026-12-12', '2026-12-10']),
            ['coffee', 'market'],
          ],
        ],
      },
      {
        icon: 'ph:lightbulb',
        key: 'record.tips',
        pages: [
          [
            'record.tips.p1',
            (ex: Env): Section[] =>
              shown(searchDialog(ex, { q: ex.say({ key: 'handbook.example.notes.coffee' }) })),
            ['search', 'entriesHead'],
          ],
        ],
      },
    ],
  },
  // 記帳的情境：每一個情境兩頁，怎麼記與記完之後
  {
    hue: 'pink',
    icon: 'ph:lightbulb',
    key: 'recordCases',
    topics: [
      {
        icon: 'ph:hand-coins',
        key: 'recordCases.lend',
        pages: [
          ['recordCases.lend.p1', (ex: Env): Section[] => sheetOf(ex, 'lend'), ['from', 'to']],
          [
            'recordCases.lend.p2',
            (ex: Env): Section[] => ledgerOf(ex, 'ming'),
            ['head', '2026-11'],
          ],
        ],
      },
      {
        icon: 'ph:handshake',
        key: 'recordCases.advance',
        pages: [
          [
            'recordCases.advance.p1',
            (ex: Env): Section[] => sheetOf(ex, 'dinner', 1),
            ['lines', 'to'],
          ],
          [
            'recordCases.advance.p2',
            (ex: Env): Section[] => ledgerOf(ex, 'mei'),
            ['head', '2026-12'],
          ],
        ],
      },
      {
        icon: 'ph:receipt-x',
        key: 'recordCases.badDebt',
        pages: [
          [
            'recordCases.badDebt.p1',
            (ex: Env): Section[] => sheetOf(ex, 'writeOff'),
            ['from', 'to'],
          ],
          [
            'recordCases.badDebt.p2',
            (ex: Env): Section[] => [
              nodeList(ex, 'held', ['bank', 'ming', 'mei'], 'held'),
              nodeList(ex, 'reason', ['food', 'fee', 'badDebt'], 'reason'),
            ],
            ['ming', 'badDebt'],
          ],
        ],
      },
      {
        icon: 'ph:arrow-u-up-left',
        key: 'recordCases.refund',
        pages: [
          [
            'recordCases.refund.p1',
            (ex: Env): Section[] => sheetOf(ex, 'lampBack'),
            ['from', 'to'],
          ],
          [
            'recordCases.refund.p2',
            (ex: Env): Section[] => [entryList(ex, 'back', ['lamp', 'lampBack', 'rail', 'claim'])],
            ['lampBack', 'claim'],
          ],
        ],
      },
      {
        icon: 'ph:currency-circle-dollar',
        key: 'recordCases.exchange',
        pages: [
          ['recordCases.exchange.p1', (ex: Env): Section[] => sheetOf(ex, 'fx'), ['from', 'to']],
          [
            'recordCases.exchange.p2',
            (ex: Env): Section[] => ledgerOf(ex, 'usd'),
            ['head', '2026-10'],
          ],
        ],
      },
      {
        icon: 'ph:trend-up',
        key: 'recordCases.stock',
        pages: [
          ['recordCases.stock.p1', (ex: Env): Section[] => sheetOf(ex, 'buy'), ['lines', 'to']],
          [
            'recordCases.stock.p2',
            (ex: Env): Section[] => [
              nodeList(ex, 'held', ['bank', 'usd', 'broker'], 'held'),
              nodeList(ex, 'reason', ['salary', 'dividend'], 'reason'),
            ],
            ['broker', 'dividend'],
          ],
        ],
      },
      {
        icon: 'ph:chart-line-down',
        key: 'recordCases.trade',
        pages: [
          ['recordCases.trade.p1', (ex: Env): Section[] => sheetOf(ex, 'sell'), ['from', 'to']],
          [
            'recordCases.trade.p2',
            (ex: Env): Section[] => ledgerOf(ex, 'broker'),
            ['head', '2026-12'],
          ],
        ],
      },
      {
        icon: 'ph:receipt',
        key: 'recordCases.fee',
        pages: [
          ['recordCases.fee.p1', (ex: Env): Section[] => sheetOf(ex, 'buy', 1), ['lines', 'to']],
          [
            'recordCases.fee.p2',
            (ex: Env): Section[] => [
              nodeList(ex, 'reason', ['food', 'traffic', 'home', 'fee', 'interest'], 'reason'),
            ],
            ['fee', 'interest'],
          ],
        ],
      },
      {
        icon: 'ph:bank',
        key: 'recordCases.loan',
        pages: [
          ['recordCases.loan.p1', (ex: Env): Section[] => sheetOf(ex, 'loanIn'), ['from', 'to']],
          [
            'recordCases.loan.p2',
            (ex: Env): Section[] => shown(rulePage(ex, 'loan', { horizon: 40, limit: 2 })),
            ['head', 'due', 'past'],
          ],
        ],
      },
      {
        icon: 'ph:credit-card',
        key: 'recordCases.installment',
        pages: [
          [
            'recordCases.installment.p1',
            (ex: Env): Section[] => sheetOf(ex, 'camera'),
            ['from', 'to'],
          ],
          [
            'recordCases.installment.p2',
            (ex: Env): Section[] => shown(rulePage(ex, 'camera', { horizon: 80, limit: 2 })),
            ['head', 'past'],
          ],
        ],
      },
      {
        icon: 'ph:credit-card',
        key: 'recordCases.card',
        pages: [
          ['recordCases.card.p1', (ex: Env): Section[] => sheetOf(ex, 'payCard'), ['from', 'to']],
          [
            'recordCases.card.p2',
            (ex: Env): Section[] => ledgerOf(ex, 'card'),
            ['head', '2026-12'],
          ],
        ],
      },
      {
        icon: 'ph:hourglass',
        key: 'recordCases.deposit',
        pages: [
          [
            'recordCases.deposit.p1',
            (ex: Env): Section[] => sheetOf(ex, 'deposit'),
            ['from', 'to'],
          ],
          [
            'recordCases.deposit.p2',
            (ex: Env): Section[] => sheetOf(ex, 'final', 1),
            ['lines', 'from'],
          ],
        ],
      },
      {
        icon: 'ph:flag',
        key: 'recordCases.opening',
        pages: [
          [
            'recordCases.opening.p1',
            (ex: Env): Section[] => sheetOf(ex, 'open', 2),
            ['lines', 'from'],
          ],
          [
            'recordCases.opening.p2',
            (ex: Env): Section[] => nodesOf(ex, ['liabilities']),
            ['study'],
          ],
        ],
      },
      {
        icon: 'ph:briefcase',
        key: 'recordCases.salary',
        pages: [
          ['recordCases.salary.p1', (ex: Env): Section[] => sheetOf(ex, 'salary3'), ['from', 'to']],
          [
            'recordCases.salary.p2',
            (ex: Env): Section[] => shown(rulePage(ex, 'salary', { horizon: 40, limit: 3 })),
            ['head', 'past'],
          ],
        ],
      },
      {
        icon: 'ph:repeat',
        key: 'recordCases.subscription',
        pages: [
          [
            'recordCases.subscription.p1',
            (ex: Env): Section[] => periodSheet(ex, 'stream', '2026-12-20'),
            ['ends', 'head'],
          ],
          [
            'recordCases.subscription.p2',
            (ex: Env): Section[] => shown(rulePage(ex, 'stream', { horizon: 40, limit: 3 })),
            ['ahead', 'past'],
          ],
        ],
      },
      {
        icon: 'ph:lightning',
        key: 'recordCases.bill',
        pages: [
          ['recordCases.bill.p1', realizeForm, ['vars', 'result']],
          [
            'recordCases.bill.p2',
            (ex: Env): Section[] => shown(rulePage(ex, 'power', { horizon: 20, limit: 2 })),
            ['ahead', 'past'],
          ],
        ],
      },
      {
        icon: 'ph:airplane',
        key: 'recordCases.travel',
        pages: [
          [
            'recordCases.travel.p1',
            (ex: Env): Section[] => sheetOf(ex, 'travel'),
            ['from', 'tags'],
          ],
          [
            'recordCases.travel.p2',
            (ex: Env): Section[] => [
              nodeList(ex, 'held', ['bank', 'cash', 'usd', 'broker'], 'held'),
            ],
            ['usd'],
          ],
        ],
      },
      {
        icon: 'ph:target',
        key: 'recordCases.budget',
        pages: [
          [
            'recordCases.budget.p1',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['show', 'aim', 'test'],
          ],
          [
            'recordCases.budget.p2',
            (ex: Env): Section[] => [boardOf(ex, [['foodBudget', 'ring', 's']])],
            ['card0'],
          ],
        ],
      },
      {
        icon: 'ph:piggy-bank',
        key: 'recordCases.saving',
        pages: [
          [
            'recordCases.saving.p1',
            (ex: Env): Section[] => lensForm(ex, 'netGoal'),
            ['show', 'aim'],
          ],
          [
            'recordCases.saving.p2',
            (ex: Env): Section[] => shown(lensesPanel(ex), ['goal', 'budget', 'checkpoint']),
            ['netGoal'],
          ],
        ],
      },
      {
        icon: 'ph:scales',
        key: 'recordCases.reconcile',
        pages: [
          [
            'recordCases.reconcile.p1',
            (ex: Env): Section[] => sheetOf(ex, 'bankFee'),
            ['to', 'head'],
          ],
          [
            'recordCases.reconcile.p2',
            (ex: Env): Section[] => [
              nodeList(ex, 'held', ['bank'], 'held'),
              figuresOf(ex, 'check', ['checkBank']),
            ],
            ['checkBank'],
          ],
        ],
      },
    ],
  },
  // 規則：會重複的交易、週期、階段、算式與參數、入帳
  {
    hue: 'violet',
    icon: 'ph:repeat',
    key: 'rules',
    topics: [
      {
        icon: 'ph:repeat',
        key: 'rules.rule',
        pages: [
          ['rules.rule.p1', (ex: Env): Section[] => ruleForm(ex, 'loan'), ['name', 'head']],
          [
            'rules.rule.p2',
            (ex: Env): Section[] => firstOf(shown(rulesPanel(ex)), 2),
            ['month', 'cycles', 'templates'],
          ],
          [
            'rules.rule.p3',
            (ex: Env): Section[] => ruleForm(ex, 'power'),
            ['varsHead', 'newVar', 'badge'],
          ],
        ],
      },
      {
        icon: 'ph:calendar-dots',
        key: 'rules.cycle',
        pages: [
          [
            'rules.cycle.p1',
            (ex: Env): Section[] => [
              {
                cycle: cyclePicker(
                  ex,
                  ex.ledger.rules.find((r) => r.id === 'salary')?.phases[0]?.rrule,
                ),
                key: 'cycle',
                ui: 'cycle',
              },
            ],
            ['cycle'],
          ],
        ],
      },
      {
        icon: 'ph:stack',
        key: 'rules.phases',
        pages: [
          [
            'rules.phases.p1',
            (ex: Env): Section[] => shown(rulePage(ex, 'lunch')),
            ['head', 'phases'],
          ],
          [
            'rules.phases.p2',
            (ex: Env): Section[] => ruleForm(ex, 'stream'),
            ['phase', 'phaseActions'],
          ],
        ],
      },
      {
        icon: 'ph:function',
        key: 'rules.formula',
        pages: [
          ['rules.formula.p1', (ex: Env): Section[] => ruleForm(ex, 'loan'), ['lines', 'more']],
          ['rules.formula.p2', realizeForm, ['vars', 'result']],
        ],
      },
      {
        icon: 'ph:check-square',
        key: 'rules.realize',
        pages: [
          [
            'rules.realize.p1',
            (ex: Env): Section[] => [
              { key: 'due', rows: dueRows(ex), ui: 'list' },
              { key: 'month', timeline: rulesTimeline(ex), ui: 'timeline' },
            ],
            ['due', 'month'],
          ],
          ['rules.realize.p2', (ex: Env): Section[] => trackerOf(ex).body, ['due', 'tasks']],
        ],
      },
    ],
  },
  // 鏡頭：鏡頭庫、篩選與期間、分段與計算、用途與判定、視角、面板、報表
  {
    hue: 'blue',
    icon: 'ph:binoculars',
    key: 'lenses',
    topics: [
      {
        icon: 'ph:binoculars',
        key: 'lenses.lens',
        pages: [
          [
            'lenses.lens.p1',
            (ex: Env): Section[] => shown(lensesPanel(ex), ['goal', 'budget', 'checkpoint']),
            ['goal', 'budget', 'checkpoint'],
          ],
          [
            'lenses.lens.p2',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['preview', 'name', 'from'],
          ],
        ],
      },
      {
        icon: 'ph:funnel',
        key: 'lenses.where',
        pages: [
          [
            'lenses.where.p1',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['kinds', 'held', 'under'],
          ],
          [
            'lenses.where.p2',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['tags', 'range'],
          ],
        ],
      },
      {
        icon: 'ph:sigma',
        key: 'lenses.take',
        pages: [
          [
            'lenses.take.p1',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['unit', 'cut', 'group', 'takes', 'take'],
          ],
          ['lenses.take.p2', (ex: Env): Section[] => lensForm(ex, '@outAvg'), ['take', 'then']],
        ],
      },
      {
        icon: 'ph:target',
        key: 'lenses.aim',
        pages: [
          [
            'lenses.aim.p1',
            (ex: Env): Section[] => lensForm(ex, 'foodBudget'),
            ['show', 'aim', 'test', 'badge'],
          ],
        ],
      },
      {
        icon: 'ph:chart-bar',
        key: 'lenses.views',
        pages: [
          [
            'lenses.views.p1',
            (ex: Env): Section[] => [
              boardOf(ex, [
                ['@netWorth', 'figure', 's'],
                ['@worthMonthly', 'spark', 's'],
                ['@flowMonthly', 'bars', 'm'],
              ]),
            ],
            ['card0', 'card1', 'card2'],
          ],
        ],
      },
      {
        icon: 'ph:squares-four',
        key: 'lenses.boards',
        pages: [
          [
            'lenses.boards.p1',
            (ex: Env): Section[] => firstOf(shown(boardsPanel(ex, defaultBoards(ex))), 3),
            ['stats'],
          ],
          [
            'lenses.boards.p2',
            (ex: Env): Section[] =>
              firstOf(shown(boardsPanel(ex, defaultBoards(ex), { editing: true })), 3),
            ['boardName', 'stats', 'boardActions'],
          ],
        ],
      },
      {
        icon: 'ph:file-text',
        key: 'lenses.reports',
        pages: [
          [
            'lenses.reports.p1',
            (ex: Env): Section[] => [boardOf(ex, [['pnl', 'report', 'full']])],
            ['card0'],
          ],
          [
            'lenses.reports.p2',
            (ex: Env): Section[] => [boardOf(ex, [['balance', 'report', 'full']])],
            ['card0'],
          ],
        ],
      },
    ],
  },
  // 鏡頭的情境：要指名自己的科目、標籤或目標的鏡頭，每一個情境兩頁，怎麼建與建好之後
  {
    hue: 'sky',
    icon: 'ph:stethoscope',
    key: 'lensCases',
    topics: [
      {
        icon: 'ph:lifebuoy',
        key: 'lensCases.emergency',
        pages: [
          [
            'lensCases.emergency.p1',
            (ex: Env): Section[] => lensForm(ex, 'emergency'),
            ['under', 'take', 'aim', 'test'],
          ],
          [
            'lensCases.emergency.p2',
            (ex: Env): Section[] => [figuresOf(ex, 'emergency', ['emergency', '@outAvg'])],
            ['emergency', '@outAvg'],
          ],
        ],
      },
      {
        icon: 'ph:chart-pie-slice',
        key: 'lensCases.mix',
        pages: [
          [
            'lensCases.mix.p1',
            (ex: Env): Section[] => lensForm(ex, 'mix'),
            ['under', 'group', 'take', 'aimRows', 'test'],
          ],
          [
            'lensCases.mix.p2',
            (ex: Env): Section[] => [boardOf(ex, [['mix', 'ruler', 'm']])],
            ['card0'],
          ],
        ],
      },
      {
        icon: 'ph:hand-coins',
        key: 'lensCases.loan',
        pages: [
          [
            'lensCases.loan.p1',
            (ex: Env): Section[] => lensForm(ex, 'loanRatio'),
            ['under', 'take', 'aim', 'test'],
          ],
          [
            'lensCases.loan.p2',
            (ex: Env): Section[] => [figuresOf(ex, 'loan', ['loanRatio', 'inAvg'])],
            ['loanRatio', 'inAvg'],
          ],
        ],
      },
      {
        icon: 'ph:television-simple',
        key: 'lensCases.subs',
        pages: [
          [
            'lensCases.subs.p1',
            (ex: Env): Section[] => lensForm(ex, 'subs'),
            ['show', 'aim', 'held', 'tags', 'cut', 'test'],
          ],
          [
            'lensCases.subs.p2',
            (ex: Env): Section[] => [boardOf(ex, [['subs', 'bars', 'l']])],
            ['card0'],
          ],
        ],
      },
    ],
  },
  // 島嶼：地與船、時代與燈塔、旗、迷霧、進展與任務追蹤、成就卡與科技樹
  {
    hue: 'green',
    icon: 'ph:island',
    key: 'island',
    topics: [
      {
        icon: 'ph:island',
        key: 'island.island',
        pages: [
          [
            'island.island.p1',
            (ex: Env): Section[] => howOf(ex, 'land'),
            ['sunk', 'cells', 'ratio'],
          ],
          ['island.island.p2', (ex: Env): Section[] => howOf(ex, 'boats'), ['boats', '@boats']],
        ],
      },
      {
        icon: 'ph:lighthouse',
        key: 'island.era',
        pages: [
          ['island.era.p1', (ex: Env): Section[] => progressOf(ex, ['head']), ['head']],
          [
            'island.era.p2',
            (ex: Env): Section[] => howOf(ex, 'lighthouse'),
            ['floors', '@bookDays'],
          ],
        ],
      },
      {
        icon: 'ph:flag',
        key: 'island.flags',
        pages: [
          ['island.flags.p1', (ex: Env): Section[] => howOf(ex, 'flags'), ['flags', 'netGoal']],
        ],
      },
      {
        icon: 'ph:cloud-fog',
        key: 'island.fog',
        pages: [
          [
            'island.fog.p1',
            (ex: Env): Section[] => settingsOf(ex, 'island', ['freedom', 'buffer', 'fogDays']),
            ['fogDays'],
          ],
        ],
      },
      {
        icon: 'ph:flag-pennant',
        key: 'island.progress',
        pages: [
          [
            'island.progress.p1',
            (ex: Env): Section[] => firstOf(trackerOf(ex).body, 2),
            ['due', 'tasks', 'signals'],
          ],
          [
            'island.progress.p2',
            (ex: Env): Section[] => firstOf(progressOf(ex, ['head', 'tasks']), 3),
            ['head', 'tasks'],
          ],
        ],
      },
      {
        icon: 'ph:trophy',
        key: 'island.cards',
        pages: [
          [
            'island.cards.p1',
            (ex: Env): Section[] => firstOf(progressOf(ex, ['cards'], { closed: ['cards'] }), 4),
            ['cards'],
          ],
          [
            'island.cards.p2',
            (ex: Env): Section[] => firstOf(progressOf(ex, ['tech'], { closed: ['tech'] }), 4),
            ['tech'],
          ],
        ],
      },
    ],
  },
  // 市場
  {
    hue: 'lime',
    icon: 'ph:chart-line-up',
    key: 'market',
    topics: [
      {
        icon: 'ph:chart-line-up',
        key: 'market.page',
        pages: [
          [
            'market.page.p1',
            (ex: Env): Section[] => shown(exampleMarket(ex)),
            ['unit', 'price', 'kline'],
          ],
          [
            'market.page.p2',
            (ex: Env): Section[] => shown(unitPage(ex, 'USD'), ['price', 'route', 'routeChain']),
            ['routeChain'],
          ],
        ],
      },
    ],
  },
  // 資料：儲存的地方、同步、兩邊都修改了、備份與還原、匯出與匯入、轉移到其他裝置、從其他裝置接收、清空與刪除
  {
    hue: 'yellow',
    icon: 'ph:cloud-arrow-up',
    key: 'data',
    topics: [
      {
        icon: 'ph:hard-drives',
        key: 'data.storage',
        pages: [
          [
            'data.storage.p1',
            (ex: Env): Section[] => syncOf(ex, ['state', 'where', 'do']),
            ['target'],
          ],
          [
            'data.storage.p2',
            (ex: Env): Section[] => storageForm(ex, { key: 'github', url: 'me/ledger' }),
            ['key', 'url', 'secret'],
          ],
          [
            'data.storage.p3',
            (ex: Env): Section[] =>
              storageForm(ex, { key: 'drive' }, { has: true, who: 'me@example.com' }),
            ['login'],
          ],
          [
            'data.storage.p4',
            (ex: Env): Section[] =>
              storageForm(ex, { key: 'hoya:hoya.example.com', url: CUSTOM_URL }),
            ['url', 'discover'],
          ],
        ],
      },
      {
        icon: 'ph:cloud-arrow-up',
        key: 'data.sync',
        pages: [
          ['data.sync.p1', (ex: Env): Section[] => syncOf(ex, ['state', 'do']), ['state', 'do']],
        ],
      },
      {
        icon: 'ph:git-diff',
        key: 'data.conflict',
        pages: [
          [
            'data.conflict.p1',
            (ex: Env): Section[] =>
              shown(
                conflictDialog(
                  ex,
                  ex.ledger,
                  { ...ex.ledger, entries: ex.ledger.entries.slice(1) },
                  {},
                ),
              ),
            ['sides', 'rows'],
          ],
        ],
      },
      {
        icon: 'ph:clock-counter-clockwise',
        key: 'data.backup',
        pages: [
          ['data.backup.p1', (ex: Env): Section[] => syncOf(ex, ['backups']), ['backups']],
          [
            'data.backup.p2',
            (ex: Env): Section[] =>
              dialogOf(restoreConfirm(ex, backupsOf(ex)[0] ?? LAPTOP, ex.ledger, {})),
            ['backup', 'now'],
          ],
        ],
      },
      {
        icon: 'ph:export',
        key: 'data.transfer',
        pages: [
          [
            'data.transfer.p1',
            (ex: Env): Section[] => dialogOf(transferDialog(ex, ex.ledger, { side: 'export' })),
            ['side', 'now'],
          ],
        ],
      },
      {
        icon: 'ph:paper-plane-tilt',
        key: 'data.handoff',
        pages: [
          ['data.handoff.p1', (ex: Env): Section[] => dialogOf(handoffDialog(ex)), ['say', 'code']],
        ],
      },
      {
        icon: 'ph:download-simple',
        key: 'data.receive',
        pages: [
          [
            'data.receive.p1',
            (ex: Env): Section[] => dialogOf(receiveDialog(ex)),
            ['text', 'choose', 'code'],
          ],
        ],
      },
      {
        icon: 'ph:trash',
        key: 'data.wipe',
        pages: [
          [
            'data.wipe.p1',
            (ex: Env): Section[] => dialogOf(wipeConfirm(ex, ex.ledger)),
            ['what', 'keep', 'undo'],
          ],
          ['data.wipe.p2', (ex: Env): Section[] => dialogOf(eraseConfirm(ex)), ['what', 'outside']],
        ],
      },
    ],
  },
  // 設定：畫面、島嶼的配置、這一本帳、快捷鍵
  {
    hue: 'ink',
    icon: 'ph:gear',
    key: 'settings',
    topics: [
      {
        icon: 'ph:paint-brush',
        key: 'settings.screen',
        pages: [
          [
            'settings.screen.p1',
            (ex: Env): Section[] => settingsOf(ex, 'screen', ['surface', 'flow']),
            ['surface', 'flow'],
          ],
          [
            'settings.screen.p2',
            (ex: Env): Section[] => settingsOf(ex, 'screen', ['style']),
            ['style'],
          ],
          [
            'settings.screen.p3',
            (ex: Env): Section[] => settingsOf(ex, 'screen', ['keeper']),
            ['keeper'],
          ],
          [
            'settings.screen.p4',
            (ex: Env): Section[] => settingsOf(ex, 'screen', ['sky']),
            ['sky'],
          ],
        ],
      },
      {
        icon: 'ph:sliders-horizontal',
        key: 'settings.island',
        pages: [
          [
            'settings.island.p1',
            (ex: Env): Section[] => settingsOf(ex, 'island', ['freedom', 'buffer', 'fogDays']),
            ['freedom', 'buffer', 'fogDays'],
          ],
        ],
      },
      {
        icon: 'ph:sliders',
        key: 'settings.ledger',
        pages: [
          [
            'settings.ledger.p1',
            (ex: Env): Section[] => settingsOf(ex, 'ledger', ['unit', 'week']),
            ['unit', 'week'],
          ],
          [
            'settings.ledger.p2',
            (ex: Env): Section[] => settingsOf(ex, 'ledger', ['level', 'tags']),
            ['level', 'tags'],
          ],
        ],
      },
      {
        icon: 'ph:keyboard',
        key: 'settings.shortcuts',
        pages: [
          ['settings.shortcuts.p1', (ex: Env): Section[] => [shortcutTable(ex, 'pages')], ['keys']],
          [
            'settings.shortcuts.p2',
            (ex: Env): Section[] => [shortcutTable(ex, 'doings')],
            ['keys'],
          ],
        ],
      },
    ],
  },
  // 常見問題
  {
    hue: 'red',
    icon: 'ph:question',
    key: 'faq',
    topics: [
      {
        icon: 'ph:chat-circle-dots',
        key: 'faq.questions',
        pages: [
          [
            'faq.questions.p1',
            (ex: Env): Section[] => [
              nodeList(ex, 'held', ['bank'], 'held'),
              figuresOf(ex, 'check', ['checkBank']),
            ],
            ['checkBank'],
          ],
          [
            'faq.questions.p2',
            (ex: Env): Section[] => sheetOf(ex, 'coffee', 0, ['ends']),
            ['from', 'to'],
          ],
          ['faq.questions.p3', (ex: Env): Section[] => unitsOf(ex, ['units']), ['ACME']],
          ['faq.questions.p4', realizeForm, ['vars']],
          [
            'faq.questions.p5',
            (ex: Env): Section[] => syncOf(ex, ['state', 'where', 'do']),
            ['state'],
          ],
        ],
      },
    ],
  },
  // 詞彙表
  {
    hue: 'teal',
    icon: 'ph:book-bookmark',
    key: 'glossary',
    topics: [
      {
        icon: 'ph:book-bookmark',
        key: 'glossary.terms',
        pages: [
          [
            'glossary.terms.p1',
            (ex: Env): Section[] => [
              tableOf('terms', ex.say({ key: 'handbook.glossary.terms.p1.table' })),
            ],
            ['terms'],
          ],
          [
            'glossary.terms.p2',
            (ex: Env): Section[] => [
              tableOf('terms', ex.say({ key: 'handbook.glossary.terms.p2.table' })),
            ],
            ['terms'],
          ],
        ],
      },
    ],
  },
] as const

/** 每一頁照順序攤平：所在的章、主題、這一頁與它在主題裡是第幾頁 */
const PAGES = BOOK.flatMap((chapter) =>
  chapter.topics.flatMap((topic) => topic.pages.map((page, i) => ({ chapter, i, page, topic }))),
)

/** 有注意的那幾頁 */
const TIPS = [
  'intro.why.p2',
  'intro.reading.p1',
  'prepare.accounts.p2',
  'prepare.tree.p2',
  'prepare.sources.p1',
  'record.amount.p1',
  'record.spread.p1',
  'record.tags.p1',
  'record.tips.p1',
  'recordCases.lend.p2',
  'recordCases.badDebt.p2',
  'recordCases.travel.p2',
  'recordCases.reconcile.p2',
  'rules.realize.p2',
  'lenses.boards.p1',
  'lensCases.emergency.p2',
  'lensCases.loan.p2',
  'data.storage.p1',
  'data.receive.p1',
] as const

/** 有進階的那幾頁 */
const MORE = [
  'prepare.accounts.p2',
  'rules.formula.p1',
  'lenses.take.p2',
  'lensCases.mix.p2',
  'market.page.p2',
] as const

/** 備份那幾頁的一份：電腦存的 */
const LAPTOP: BackupView = { at: '2026-12-13T13:20:00.000Z', entries: 27, key: 'laptop' }

/** 圖上的記號與說明的列的編號的色系 */
const MARK_HUE = 'sky'

/** 記號的說明寫成名稱與說明：第一個冒號前面是名稱、後面是說明，冒號後面接數字的是時間 */
const LABEL = /^(.+?)[:\uFF1A](?!\d)\s*(.+)$/

/**
 * 一頁的幾段：照鍵挑出來、順序照那一頁，釘住的也排進插圖裡；沒有給鍵時全部。
 * @param view 一頁的屬性
 * @param keys 段的鍵
 * @returns 每一段
 */
function shown(view: PageView, keys?: readonly string[]): Section[] {
  return view.body
    .filter((x) => !keys || keys.includes(x.key))
    .map((x) => (x.pin ? { ...x, pin: false } : x))
}

/**
 * 一段裡有沒有一個鍵：它自己或裡面任何一層的 key 是那一個。
 * @param x 一段或它裡面的一樣東西
 * @param key 鍵
 * @returns 有的時候是 true
 */
function holds(x: unknown, key: string): boolean {
  if (Array.isArray(x)) return x.some((v) => holds(v, key))
  if (typeof x !== 'object' || x === null) return false
  return Object.entries(x).some(([k, v]) => (k === 'key' && v === key) || holds(v, key))
}

/**
 * 每一段只留前面幾樣：收合列底下的列、卡、成就卡與資訊卡，推導圖前面幾列的節點與它們之間的連線，面板的卡，其餘照原樣。
 * @param sections 每一段
 * @param n 留幾樣
 * @returns 每一段
 */
function firstOf(sections: Section[], n: number): Section[] {
  return sections.map((s): Section => {
    if (s.ui === 'board') return { ...s, cards: s.cards.slice(0, n) }
    if (s.ui !== 'group') return s
    const { board, cards, flow, prizes, rows } = s
    const rowsIn = new Set(flow?.nodes.filter((x) => x.row < n).map((x) => x.key))
    return {
      ...s,
      ...(rows ? { rows: rows.slice(0, n) } : {}),
      ...(cards ? { cards: cards.slice(0, n) } : {}),
      ...(prizes ? { prizes: prizes.slice(0, n) } : {}),
      ...(board ? { board: board.slice(0, n) } : {}),
      ...(flow
        ? {
            flow: {
              ...flow,
              links: (flow.links ?? []).filter((l) => rowsIn.has(l.from) && rowsIn.has(l.to)),
              nodes: flow.nodes.filter((x) => rowsIn.has(x.key)),
            },
          }
        : {}),
    }
  })
}

/**
 * 一個視窗：每一段與最下面一排動作，和視窗裡的樣子相同。
 * @param view 視窗的屬性
 * @returns 每一段
 */
function dialogOf(view: PageView): Section[] {
  return [...shown(view), { actions: view.actions, key: 'actions', ui: 'buttons' }]
}

/**
 * 一筆交易打開的記帳單：照記帳單那一頁畫，選到第幾筆明細。
 * @param ex 例子帳本的環境
 * @param id 交易的識別
 * @param cur 目前在第幾筆明細，由 0 起
 * @param keys 段的鍵，沒有給時全部
 * @returns 每一段
 */
function sheetOf(ex: Env, id: string, cur = 0, keys?: readonly string[]): Section[] {
  const entry = ex.ledger.entries.find((e) => e.id === id)
  return entry ? shown(sheetFormBlock(ex, { ...editSheetDraft(entry), cur }), keys) : []
}

/**
 * 新的記帳單：最上面一排是交易範本。
 * @param ex 例子帳本的環境
 * @returns 每一段
 */
function freshSheet(ex: Env): Section[] {
  return shown(sheetFormBlock(ex, addSheetDraft(ex)))
}

/**
 * 規則的一期入帳時的記帳單：照入帳算好的交易，算不出來時沒有。
 * @param ex 例子帳本的環境
 * @param rule 規則的識別
 * @param day 那一期的日
 * @returns 每一段
 */
function periodSheet(ex: Env, rule: string, day: string): Section[] {
  const content = realize(ex.ledger, ex.tz, rule, day, ex.today, {})
  return 'problems' in content ? [] : shown(sheetFormBlock(ex, realizeSheetDraft(content, day)))
}

/**
 * 電費那一期入帳時要填參數的那一張。
 * @param ex 例子帳本的環境
 * @returns 每一段
 */
function realizeForm(ex: Env): Section[] {
  return shown(realizeFormBlock(ex, fillDraft('power', '2026-12-25')))
}

/**
 * 一個科目的表單。
 * @param ex 例子帳本的環境
 * @param id 科目的識別
 * @returns 每一段
 */
function nodeForm(ex: Env, id: string): Section[] {
  const node = ex.ledger.nodes.find((n) => n.id === id)
  return node ? shown(nodeFormBlock(ex, editNodeDraft(node), [])) : []
}

/**
 * 一條規則的表單。
 * @param ex 例子帳本的環境
 * @param id 規則的識別
 * @returns 每一段
 */
function ruleForm(ex: Env, id: string): Section[] {
  const rule = ex.ledger.rules.find((r) => r.id === id)
  return rule ? shown(ruleFormBlock(ex, editRuleDraft(rule), [])) : []
}

/**
 * 一個鏡頭的表單。
 * @param ex 例子帳本的環境
 * @param id 鏡頭的識別
 * @returns 每一段
 */
function lensForm(ex: Env, id: string): Section[] {
  const lens = ex.all.find((l) => l.id === id)
  return lens
    ? shown(lensFormBlock(ex, editLensDraft({ ...lens, name: lensName(ex, lens) }), []))
    : []
}

/**
 * 一個資料源的表單：能選的實作是例子用的那幾份，自訂的照它的網址。
 * @param ex 例子帳本的環境
 * @param source 資料源
 * @param cred 本裝置上的憑證
 * @returns 每一段
 */
function sourceForm(ex: Env, source: Source, cred: Cred = { has: false }): Section[] {
  const plugs = PLUGS.map((x) => ({
    ...x,
    name: ex.say({ key: x.name }),
    note: ex.say({ key: x.note }),
  }))
  const custom = source.url
    ? [{ custom: true, key: source.key, name: new URL(source.url).host, url: true }]
    : []
  return shown(sourceFormBlock(ex, editSourceDraft(source), [...plugs, ...custom], { cred }))
}

/**
 * 儲存的地方的表單：能選的是例子用的那幾種。
 * @param ex 例子帳本的環境
 * @param target 儲存的地方
 * @param cred 本裝置上的憑證
 * @returns 每一段
 */
function storageForm(ex: Env, target: StorageTarget, cred: Cred = { has: false }): Section[] {
  const stores = STORES.map(({ field, login, name, note, ...rest }) => ({
    ...rest,
    ...(field
      ? { field: { hint: ex.say({ key: field.hint }), name: ex.say({ key: field.name }) } }
      : {}),
    ...(login ? { login: ex.say({ key: login }) } : {}),
    name: ex.say({ key: name }),
    note: ex.say({ key: note }),
  }))
  return shown(storageFormBlock(ex, storageDraft(target), stores, { cred }))
}

/**
 * 一個單位的表單：能選的市場是內建的市場。
 * @param ex 例子帳本的環境
 * @param code 單位的代號
 * @returns 每一段
 */
function unitForm(ex: Env, code: string): Section[] {
  const unit = ex.ledger.units.find((u) => u.code === code)
  const markets = Object.values(BUILTIN_MARKETS).map((m) => ({
    hint: ex.say(m.hint),
    key: m.key,
    name: ex.say(m.name),
  }))
  return unit ? shown(unitFormBlock(ex, editUnitDraft(unit), markets)) : []
}

/**
 * 設定那一頁的一段裡挑出來的幾列，排成一張設定的卡。
 * @param ex 例子帳本的環境
 * @param key 哪一段
 * @param keep 留下的列的鍵
 * @returns 每一段
 */
function settingsOf(ex: Env, key: 'island' | 'ledger' | 'screen', keep: string[]): Section[] {
  const part = settingsBlock(ex, { closed: ['ledger'], state: STATE }).body.find(
    (x) => x.key === key,
  )
  const rows = part?.ui === 'group' ? (part.settings ?? []) : []
  return [{ key, rows: rows.filter((x) => keep.includes(x.key)), ui: 'card' }]
}

/**
 * 科目那一頁的幾段。
 * @param ex 例子帳本的環境
 * @param keys 段的鍵
 * @param state 哪一邊、收合的與排序的模式
 * @returns 每一段
 */
function nodesOf(ex: Env, keys: readonly string[], state: PanelState = {}): Section[] {
  return shown(nodesPanel(ex, state), keys)
}

/**
 * 單位與資料源那一頁的幾段：啟用的資料源最近讀到了。
 * @param ex 例子帳本的環境
 * @param keys 段的鍵
 * @returns 每一段
 */
function unitsOf(ex: Env, keys: readonly string[]): Section[] {
  const asked = Object.fromEntries(
    ex.ledger.sources.filter((s) => s.on).map((s) => [s.key, { day: '2026-12-13', ok: true }]),
  )
  return shown(unitsPanel(ex, { asked }), keys)
}

/**
 * 進展那一頁的幾段。
 * @param ex 例子帳本的環境
 * @param keys 段的鍵
 * @param state 收合的
 * @returns 每一段
 */
function progressOf(ex: Env, keys: readonly string[], state: PanelState = {}): Section[] {
  return shown(progressPanel(ex, state), keys)
}

/**
 * 怎麼算的推導圖與它讀的東西。
 * @param ex 例子帳本的環境
 * @param topic 主題
 * @returns 每一段
 */
function howOf(ex: Env, topic: 'boats' | 'flags' | 'land' | 'lighthouse'): Section[] {
  return shown(howDialog(ex, topic, {}), ['flow', 'picked'])
}

/**
 * 存下來的備份：最新的一份由電腦存，較早的一份由這台手機存。
 * @param ex 例子帳本的環境
 * @returns 每一份
 */
function backupsOf(ex: Env): BackupView[] {
  return [
    { ...LAPTOP, device: ex.say({ key: 'handbook.example.laptop' }) },
    {
      at: '2026-12-01T01:05:00.000Z',
      device: ex.say({ key: 'handbook.example.phone' }),
      entries: 19,
      key: 'phone',
    },
  ]
}

/**
 * 同步與備份那一頁的幾段：放在 GitHub，本裝置是手機、有還沒上傳的修改。
 * @param ex 例子帳本的環境
 * @param keys 段的鍵
 * @returns 每一段
 */
function syncOf(ex: Env, keys: readonly string[]): Section[] {
  return shown(
    syncPanel(ex, {
      backups: backupsOf(ex),
      dirty: true,
      me: ex.say({ key: 'handbook.example.phone' }),
      route: 'same',
      target: ex.say({ key: 'handbook.example.storage' }),
      today: ex.today,
      tz: ex.tz,
    }),
    keys,
  )
}

/**
 * 幾個科目排成清單：帳戶寫現在的餘額，分類寫這個月的合計。
 * @param ex 例子帳本的環境
 * @param key 段的鍵
 * @param ids 科目的識別
 * @param side 帳戶或分類
 * @returns 一段
 */
function nodeList(ex: Env, key: string, ids: string[], side: NodeSide): Section {
  const sums = sumsOf(ex, side)
  return {
    key,
    rows: ids.flatMap((id) => {
      const node = ex.book.nodes.get(id)
      return node ? [nodeCard(ex, node, sums, { side })] : []
    }),
    ui: 'list',
  }
}

/**
 * 幾筆交易在紀錄裡的卡，說明寫日期。
 * @param ex 例子帳本的環境
 * @param key 段的鍵
 * @param ids 交易的識別
 * @returns 一段
 */
function entryList(ex: Env, key: string, ids: string[]): Section {
  return {
    key,
    rows: ids.flatMap((id) => {
      const entry = ex.ledger.entries.find((e) => e.id === id)
      return entry ? [entryCard(ex, entry, { withDay: true })] : []
    }),
    ui: 'list',
  }
}

/**
 * 一個科目的分類帳：看全部的期間，現在的數字與每一筆之後的餘額，沒有期間的切換與圖。
 * @param ex 例子帳本的環境
 * @param id 科目的識別
 * @returns 每一段
 */
function ledgerOf(ex: Env, id: string): Section[] {
  return nodeLedger(ex, id, { spans: { ledger: null } }).body.filter(
    (x) => x.ui !== 'chart' && x.ui !== 'period',
  )
}

/**
 * 幾個鏡頭的數字卡：內建的與帳本裡的都可以。
 * @param ex 例子帳本的環境
 * @param key 段的鍵
 * @param ids 鏡頭的識別
 * @returns 一段
 */
function figuresOf(ex: Env, key: string, ids: string[]): Section {
  return {
    cards: ids.flatMap((id) => {
      const lens = ex.all.find((l) => l.id === id)
      return lens ? [figureCard(ex, lens)] : []
    }),
    key,
    ui: 'figures',
  }
}

/**
 * 一個面板：每一張卡是一個鏡頭用一種視角、一種大小畫出來，卡的鍵照順序。
 * @param ex 例子帳本的環境
 * @param plan 每一張卡讀的鏡頭、視角與大小
 * @returns 一段
 */
function boardOf(ex: Env, plan: Array<[string, ViewKey, CardSize]>): Section {
  return {
    cards: plan.map(([lens, view, size], i) => cardOf(ex, { id: `card${i}`, lens, size, view })),
    key: 'board',
    ui: 'board',
  }
}

/**
 * 語系的表：一行一列，第一行是欄名，同一列的幾格以記號隔開。
 * @param key 段的鍵
 * @param text 語系的字
 * @returns 一段
 */
function tableOf(key: string, text: string): CompareSection {
  const [head = '', ...rows] = text.split('\n')
  return {
    head: head.split(CELL),
    key,
    rows: rows.map((row) => {
      const [name = '', ...cells] = row.split(CELL)
      return { cells, name }
    }),
    ui: 'compare',
  }
}

/**
 * 快捷鍵的表：導覽上每一頁的鍵，或每一個動作的鍵。
 * @param ex 例子帳本的環境
 * @param part 每一頁的鍵或每一個動作的鍵
 * @returns 一段
 */
function shortcutTable(ex: Env, part: 'doings' | 'pages'): CompareSection {
  const { say } = ex
  const pages = placesOf(ex)
    .filter((p) => p.shortcut)
    .map((p) => ({ cells: [p.name], name: p.shortcut }))
  const doings: Array<[string, MessageKey]> = [
    [shortcutOf('new'), 'blocks.add'],
    [shortcutOf('form'), 'handbook.common.editKey'],
    [shortcutOf('mask'), 'blocks.mask.hide'],
    [shortcutOf('tracker'), 'blocks.tracker'],
    ['⌘K / Ctrl+K', 'blocks.search'],
    ['Enter', 'pages.sheet.save'],
    ['Esc', 'common.close'],
    ['← →', 'handbook.common.flip'],
  ]
  return {
    head: [say({ key: 'handbook.common.key' }), say({ key: 'handbook.common.does' })],
    key: 'keys',
    rows: part === 'pages' ? pages : doings.map(([name, key]) => ({ cells: [say({ key })], name })),
    ui: 'compare',
  }
}

/**
 * 例子帳本：科目、單位、資料源、交易、規則與鏡頭都是虛構的，名稱、備註與標籤照語系，單位的名稱照執行環境的貨幣名稱。
 * @param say 照語系換成字
 * @param locale 語系
 * @returns 帳本
 */
function exampleLedger(say: Translate, locale: Locale): Ledger {
  const named = (key: MessageKey): string => say({ key })
  const money = new Intl.DisplayNames([locale], { type: 'currency' })
  const trip = named('handbook.example.tags.trip')
  const claim = named('handbook.example.tags.claim')
  const subs = named('handbook.example.tags.subs')

  // 一筆明細：歸帳的單位是新台幣
  const line = (from: string, to: string, amount: number, more: Partial<Line> = {}): Line => ({
    amount,
    from,
    to,
    unit: 'TWD',
    ...more,
  })

  // 一筆交易：備註照語系，有規則時帶著戳記
  const entry = (id: string, at: string, note: MessageKey, lines: Line[], rule?: string) => ({
    at,
    id,
    lines,
    note: named(note),
    ...(rule ? { rule } : {}),
  })
  return {
    entries: [
      entry('open', '2026-08-31T16:00:00.000Z', 'handbook.example.notes.open', [
        line('opening', 'bank', 100000),
        line('opening', 'cash', 3000),
        line('study', 'opening', 80000),
      ]),
      entry('rent1', '2026-09-02T02:00:00.000Z', 'handbook.example.notes.rent', [
        line('bank', 'home', 30000),
      ]),
      entry('loanIn', '2026-09-10T04:00:00.000Z', 'handbook.example.notes.loanIn', [
        line('loan', 'bank', 120000),
      ]),
      entry(
        'stream1',
        '2026-09-20T04:00:00.000Z',
        'handbook.example.rules.stream',
        [line('card', 'fun', 390, { tags: [subs] })],
        'stream',
      ),
      entry('rent2', '2026-10-02T02:00:00.000Z', 'handbook.example.notes.rent', [
        line('bank', 'home', 30000),
      ]),
      entry(
        'salary1',
        '2026-10-05T01:00:00.000Z',
        'handbook.example.rules.salary',
        [line('salary', 'bank', 60000)],
        'salary',
      ),
      entry('fx', '2026-10-06T03:00:00.000Z', 'handbook.example.notes.fx', [
        line('bank', 'usd', 35420, { toAmount: 1100, toUnit: 'USD' }),
      ]),
      entry(
        'loan1',
        '2026-10-12T04:00:00.000Z',
        'handbook.example.rules.loan',
        [line('bank', 'interest', 384), line('bank', 'loan', 10000)],
        'loan',
      ),
      entry('lend', '2026-10-15T11:00:00.000Z', 'handbook.example.notes.lend', [
        line('bank', 'ming', 5000),
      ]),
      entry(
        'stream2',
        '2026-10-20T04:00:00.000Z',
        'handbook.example.rules.stream',
        [line('card', 'fun', 390, { tags: [subs] })],
        'stream',
      ),
      entry('buy', '2026-10-21T14:35:00.000Z', 'handbook.example.notes.buy', [
        line('usd', 'broker', 1000, { toAmount: 10, toUnit: 'ACME', unit: 'USD' }),
        line('usd', 'fee', 1, { unit: 'USD' }),
      ]),
      entry(
        'power1',
        '2026-10-25T04:00:00.000Z',
        'handbook.example.rules.power',
        [line('bank', 'home', 1320)],
        'power',
      ),
      entry('rent3', '2026-11-02T02:00:00.000Z', 'handbook.example.notes.rent', [
        line('bank', 'home', 30000),
      ]),
      entry(
        'salary2',
        '2026-11-05T01:00:00.000Z',
        'handbook.example.rules.salary',
        [line('salary', 'bank', 60000)],
        'salary',
      ),
      entry('lamp', '2026-11-08T12:00:00.000Z', 'handbook.example.notes.lamp', [
        line('card', 'home', 1280),
      ]),
      entry(
        'loan2',
        '2026-11-10T04:00:00.000Z',
        'handbook.example.rules.loan',
        [line('bank', 'interest', 319), line('bank', 'loan', 10000)],
        'loan',
      ),
      entry('lampBack', '2026-11-12T03:00:00.000Z', 'handbook.example.notes.lampBack', [
        line('home', 'card', 1280),
      ]),
      entry('camera', '2026-11-15T07:00:00.000Z', 'handbook.example.notes.camera', [
        line('inst', 'gadget', 9000),
      ]),
      entry('repay', '2026-11-20T04:00:00.000Z', 'handbook.example.notes.repay', [
        line('ming', 'bank', 2000),
      ]),
      entry(
        'stream3',
        '2026-11-20T05:00:00.000Z',
        'handbook.example.rules.stream',
        [line('card', 'fun', 490, { tags: [subs] })],
        'stream',
      ),
      entry(
        'power2',
        '2026-11-25T04:00:00.000Z',
        'handbook.example.rules.power',
        [line('bank', 'home', 1785)],
        'power',
      ),
      entry('deposit', '2026-11-28T06:00:00.000Z', 'handbook.example.notes.deposit', [
        line('bank', 'prepaid', 5000),
      ]),
      entry('bankFee', '2026-11-30T08:00:00.000Z', 'handbook.example.notes.bankFee', [
        line('bank', 'fee', 15),
      ]),
      entry('writeOff', '2026-12-01T02:00:00.000Z', 'handbook.example.notes.writeOff', [
        line('ming', 'badDebt', 3000),
      ]),
      entry(
        'camera1',
        '2026-12-01T03:00:00.000Z',
        'handbook.example.rules.camera',
        [line('card', 'inst', 3000)],
        'camera',
      ),
      entry('rent4', '2026-12-02T02:00:00.000Z', 'handbook.example.notes.rent', [
        line('bank', 'home', 30000),
      ]),
      entry('gas', '2026-12-02T03:00:00.000Z', 'handbook.example.notes.gas', [
        line('bank', 'home', 640, { on: '2026-11-30' }),
      ]),
      entry('dividend', '2026-12-01T14:00:00.000Z', 'handbook.example.notes.dividend', [
        line('dividend', 'usd', 4, { unit: 'USD' }),
      ]),
      entry('rail', '2026-12-03T00:30:00.000Z', 'handbook.example.notes.rail', [
        line('bank', 'traffic', 1490, { tags: [trip, claim] }),
      ]),
      entry(
        'salary3',
        '2026-12-04T01:00:00.000Z',
        'handbook.example.rules.salary',
        [line('salary', 'bank', 60000)],
        'salary',
      ),
      entry('travel', '2026-12-05T11:00:00.000Z', 'handbook.example.notes.travel', [
        line('usd', 'food', 25, { tags: [trip], unit: 'USD' }),
      ]),
      entry('dinner', '2026-12-06T12:00:00.000Z', 'handbook.example.notes.dinner', [
        line('card', 'food', 680),
        line('card', 'mei', 680),
      ]),
      entry('meiPays', '2026-12-08T09:00:00.000Z', 'handbook.example.notes.meiPays', [
        line('mei', 'bank', 680),
      ]),
      entry(
        'lunch',
        '2026-12-09T04:30:00.000Z',
        'handbook.example.rules.lunch',
        [line('cash', 'food', 130)],
        'lunch',
      ),
      entry('sell', '2026-12-09T15:00:00.000Z', 'handbook.example.notes.sell', [
        line('broker', 'usd', 4, { toAmount: 432, toUnit: 'USD', unit: 'ACME' }),
      ]),
      entry('claim', '2026-12-10T06:00:00.000Z', 'handbook.example.notes.claim', [
        line('traffic', 'bank', 1490, { tags: [claim] }),
      ]),
      entry('market', '2026-12-10T10:40:00.000Z', 'handbook.example.notes.market', [
        line('card', 'food', 300),
        line('card', 'home', 120),
      ]),
      entry('final', '2026-12-11T06:00:00.000Z', 'handbook.example.notes.final', [
        line('bank', 'fun', 15000),
        line('prepaid', 'fun', 5000),
      ]),
      entry('coffee', '2026-12-12T01:30:00.000Z', 'handbook.example.notes.coffee', [
        line('card', 'food', 150),
      ]),
      entry('payCard', '2026-12-13T02:00:00.000Z', 'handbook.example.notes.payCard', [
        line('bank', 'card', 2500),
      ]),
    ],
    lenses: [
      {
        aim: 6000,
        badge: { hue: 'orange', main: 'ph:fork-knife' },
        by: ['month'],
        id: 'foodBudget',
        in: 'TWD',
        name: named('handbook.example.lenses.foodBudget'),
        show: 'budget',
        take: 'sum(amount)',
        test: BUDGET_TEST,
        where: { under: ['food'] },
      },
      {
        aim: 300000,
        badge: { hue: 'green', main: 'ph:flag-pennant' },
        from: '@netWorth',
        id: 'netGoal',
        in: 'TWD',
        name: named('handbook.example.lenses.netGoal'),
        show: 'goal',
        take: 'worth()',
        test: [['value >= aim', 'good']],
      },
      {
        aim: { '2026-11-30': 182757 },
        badge: { hue: 'teal', main: 'ph:scales' },
        id: 'checkBank',
        in: 'TWD',
        name: named('handbook.example.lenses.checkBank'),
        show: 'checkpoint',
        take: 'balance()',
        test: [
          ['value == aim', 'good'],
          ['1', 'serious'],
        ],
        where: { under: ['bank'] },
      },
      {
        aim: 6,
        badge: { hue: 'teal', main: 'ph:lifebuoy' },
        id: 'emergency',
        in: 'TWD',
        name: named('handbook.example.lenses.emergency'),
        take: 'worth() / result("@outAvg")',
        test: [['value >= aim', 'good']],
        where: { under: ['bank', 'cash'] },
      },
      {
        id: 'holdings',
        in: 'TWD',
        name: named('handbook.example.lenses.holdings'),
        take: 'worth()',
        where: { under: ['bank', 'usd', 'broker'] },
      },
      {
        aim: { bank: 0.8, broker: 0.15, usd: 0.05 },
        badge: { hue: 'violet', main: 'ph:chart-pie-slice' },
        by: ['node'],
        id: 'mix',
        in: 'TWD',
        name: named('handbook.example.lenses.mix'),
        take: 'worth() / result("holdings")',
        where: { under: ['bank', 'usd', 'broker'] },
      },
      {
        id: 'inAvg',
        in: 'TWD',
        name: named('handbook.example.lenses.inAvg'),
        range: { last: { n: 3, unit: 'month' } },
        take: 'abs(sum(amount)) / 3',
        where: { under: ['income'] },
      },
      {
        aim: 22,
        badge: { hue: 'orange', main: 'ph:hand-coins' },
        id: 'loanRatio',
        in: 'TWD',
        name: named('handbook.example.lenses.loanRatio'),
        take: '-worth() / result("inAvg")',
        test: BUDGET_TEST,
        where: { under: ['loan'] },
      },
      {
        aim: 500,
        badge: { hue: 'pink', main: 'ph:television-simple' },
        by: ['month'],
        id: 'subs',
        in: 'TWD',
        name: named('handbook.example.lenses.subs'),
        show: 'budget',
        take: 'sum(amount)',
        test: BUDGET_TEST,
        where: { held: false, tags: [subs] },
      },
    ],
    level: 2,
    nodes: [
      { id: 'assets', name: named('seeds.nodes.assets'), up: null, worth: 1 },
      {
        badge: { hue: 'sky', main: 'ph:bank' },
        id: 'bank',
        name: named('handbook.example.nodes.bank'),
        up: 'assets',
      },
      {
        badge: { hue: 'yellow', main: 'ph:wallet' },
        id: 'cash',
        name: named('handbook.example.nodes.cash'),
        up: 'assets',
      },
      {
        badge: { hue: 'green', main: 'ph:currency-dollar' },
        id: 'usd',
        name: named('handbook.example.nodes.usd'),
        unit: 'USD',
        up: 'assets',
      },
      {
        badge: { hue: 'violet', main: 'ph:chart-line-up' },
        id: 'broker',
        name: named('handbook.example.nodes.broker'),
        unit: 'ACME',
        up: 'assets',
      },
      {
        badge: { hue: 'teal', main: 'ph:users' },
        id: 'people',
        name: named('handbook.example.nodes.people'),
        up: 'assets',
      },
      {
        badge: { hue: 'violet', main: 'ph:hourglass' },
        id: 'prepaid',
        name: named('handbook.example.nodes.prepaid'),
        up: 'assets',
      },
      { id: 'ming', name: named('handbook.example.nodes.ming'), up: 'people' },
      { id: 'mei', name: named('handbook.example.nodes.mei'), up: 'people' },
      { id: 'liabilities', name: named('seeds.nodes.liabilities'), up: null, worth: 1 },
      {
        badge: { hue: 'red', main: 'ph:credit-card' },
        id: 'card',
        name: named('handbook.example.nodes.card'),
        up: 'liabilities',
      },
      {
        badge: { hue: 'orange', main: 'ph:hand-coins' },
        id: 'loan',
        name: named('handbook.example.nodes.loan'),
        up: 'liabilities',
      },
      {
        badge: { hue: 'red', main: 'ph:credit-card' },
        id: 'inst',
        name: named('handbook.example.nodes.inst'),
        up: 'liabilities',
      },
      {
        badge: { hue: 'orange', main: 'ph:student' },
        id: 'study',
        name: named('handbook.example.nodes.study'),
        up: 'liabilities',
      },
      { id: 'income', name: named('seeds.nodes.income'), up: null },
      {
        badge: { hue: 'green', main: 'ph:briefcase' },
        id: 'salary',
        name: named('handbook.example.nodes.salary'),
        up: 'income',
      },
      {
        badge: { hue: 'lime', main: 'ph:coins' },
        id: 'dividend',
        name: named('handbook.example.nodes.dividend'),
        up: 'income',
      },
      { id: 'expense', name: named('seeds.nodes.expense'), up: null },
      {
        badge: { hue: 'orange', main: 'ph:fork-knife' },
        id: 'food',
        name: named('handbook.example.nodes.food'),
        up: 'expense',
      },
      {
        badge: { hue: 'teal', main: 'ph:train' },
        id: 'traffic',
        name: named('handbook.example.nodes.traffic'),
        up: 'expense',
      },
      {
        badge: { hue: 'blue', main: 'ph:house' },
        id: 'home',
        name: named('handbook.example.nodes.home'),
        up: 'expense',
      },
      {
        badge: { hue: 'pink', main: 'ph:popcorn' },
        id: 'fun',
        name: named('handbook.example.nodes.fun'),
        up: 'expense',
      },
      {
        badge: { hue: 'ink', main: 'ph:receipt' },
        id: 'fee',
        name: named('handbook.example.nodes.fee'),
        up: 'expense',
      },
      {
        badge: { hue: 'ink', main: 'ph:percent' },
        id: 'interest',
        name: named('handbook.example.nodes.interest'),
        up: 'expense',
      },
      {
        badge: { hue: 'red', main: 'ph:receipt-x' },
        id: 'badDebt',
        name: named('handbook.example.nodes.badDebt'),
        up: 'expense',
      },
      {
        badge: { hue: 'sky', main: 'ph:camera' },
        id: 'gadget',
        name: named('handbook.example.nodes.gadget'),
        up: 'expense',
      },
      {
        hidden: true,
        id: 'opening',
        name: named('handbook.example.nodes.opening'),
        up: null,
        worth: 0,
      },
    ],
    rules: [
      {
        badge: { hue: 'green', main: 'ph:briefcase' },
        id: 'salary',
        name: named('handbook.example.rules.salary'),
        phases: [
          {
            lines: [{ amount: 60000, from: 'salary', to: 'bank', unit: 'TWD' }],
            rrule: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=3,4,5;BYSETPOS=-1',
            since: '2026-10-01',
          },
        ],
      },
      {
        badge: { hue: 'pink', main: 'ph:popcorn' },
        id: 'stream',
        name: named('handbook.example.rules.stream'),
        phases: [
          {
            lines: [{ amount: 390, from: 'card', tags: [subs], to: 'fun', unit: 'TWD' }],
            rrule: 'FREQ=MONTHLY;BYMONTHDAY=20',
            since: '2026-09-20',
          },
          {
            lines: [{ amount: 490, from: 'card', tags: [subs], to: 'fun', unit: 'TWD' }],
            rrule: 'FREQ=MONTHLY;BYMONTHDAY=20',
            since: '2026-11-01',
          },
          {
            lines: [{ amount: 4900, from: 'bank', tags: [subs], to: 'fun', unit: 'TWD' }],
            rrule: 'FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=20',
            since: '2027-01-01',
          },
        ],
      },
      {
        badge: { hue: 'orange', main: 'ph:hand-coins' },
        id: 'loan',
        name: named('handbook.example.rules.loan'),
        phases: [
          {
            lines: [
              {
                amount: 'round(-balance("loan") * 0.0365 * days / 365)',
                from: 'bank',
                to: 'interest',
                unit: 'TWD',
              },
              { amount: 10000, from: 'bank', to: 'loan', unit: 'TWD' },
            ],
            rrule: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYMONTHDAY=10,11,12;BYSETPOS=1',
            since: '2026-09-11',
          },
        ],
        until: '2027-09-10',
      },
      {
        badge: { hue: 'yellow', main: 'ph:lightning' },
        id: 'power',
        name: named('handbook.example.rules.power'),
        phases: [
          {
            lines: [{ amount: 'bill', from: 'bank', to: 'home', unit: 'TWD' }],
            rrule: 'FREQ=MONTHLY;BYMONTHDAY=25',
            since: '2026-10-01',
            vars: ['bill'],
          },
        ],
      },
      {
        badge: { hue: 'sky', main: 'ph:camera' },
        id: 'camera',
        name: named('handbook.example.rules.camera'),
        phases: [
          {
            lines: [
              { amount: 'min(3000, -balance("inst"))', from: 'card', to: 'inst', unit: 'TWD' },
            ],
            rrule: 'FREQ=MONTHLY;BYMONTHDAY=1',
            since: '2026-12-01',
          },
        ],
        until: '2027-02-28',
      },
      {
        badge: { hue: 'orange', main: 'ph:bowl-food' },
        id: 'lunch',
        name: named('handbook.example.rules.lunch'),
        phases: [
          { lines: [{ amount: 120, from: 'cash', to: 'food', unit: 'TWD' }], since: '2026-09-01' },
          { lines: [{ amount: 130, from: 'cash', to: 'food', unit: 'TWD' }], since: '2026-11-01' },
        ],
      },
      {
        badge: { hue: 'teal', main: 'ph:train' },
        id: 'metro',
        name: named('handbook.example.rules.metro'),
        phases: [
          {
            lines: [{ amount: 35, from: 'cash', to: 'traffic', unit: 'TWD' }],
            since: '2026-09-01',
          },
        ],
      },
    ],
    sources: [
      { key: 'frankfurter', on: true, rank: 1 },
      { key: 'cnyes', on: true, rank: 2 },
      { key: 'coingecko', on: false, rank: 3 },
    ],
    unit: 'TWD',
    units: [
      { code: 'TWD', decimals: 0, market: 'fiat', name: money.of('TWD') ?? 'TWD', symbol: 'TWD' },
      { code: 'USD', decimals: 2, market: 'fiat', name: money.of('USD') ?? 'USD', symbol: 'USD' },
      {
        code: 'ACME',
        decimals: 0,
        market: 'us',
        name: named('handbook.example.acme'),
        symbol: 'ACME',
      },
      {
        code: 'PT',
        decimals: 0,
        name: named('handbook.example.points'),
        pricing: [{ quote: 'TWD', since: '2026-12-01', value: 0.5 }],
      },
    ],
    week: 'SU',
  }
}

/**
 * 例子帳本的環境：照應用程式的環境的語系與換字。
 * @param env 應用程式的環境
 * @returns 環境
 */
function exampleOf(env: Env): Env {
  return exampleEnv(env.say, env.locale)
}

/**
 * 例子帳本的環境：照語系的例子帳本加上種進去的鏡頭、虛構的市場、台北的今天；同一個語系只建一次帳本。百科的插圖與網站的主頁的預覽共用。
 * @param say 照語系換成字
 * @param locale 語系
 * @returns 環境
 */
export function exampleEnv(say: Translate, locale: Locale): Env {
  const ledger = BOOKS.get(locale) ?? seeded(exampleLedger(say, locale), say)
  BOOKS.set(locale, ledger)
  return envOf(ledger, { market: MARKET, now: NOW, today: TODAY, tz: TZ }, STATE, say, locale)
}

/**
 * 例子帳本的市場那一頁：選第一個換得到價格的單位，K 線畫例子問到的週 K。百科的插圖與網站的主頁的預覽共用。
 * @param env 例子帳本的環境
 * @returns 一頁的屬性
 */
export function exampleMarket(env: Env): PageView {
  return marketPanel(env, {}, BARS)
}

/**
 * 百科的一頁：撐滿畫面的一本書，目錄是整本的進度與每一章一段、每一個主題一列；這一頁是小標、一兩句說明、一張插圖、編號的說明的列與提示，說明的列和圖上的記號同一個編號與鍵，小標放在書上。上一頁與下一頁跨過主題與章。找不到那一頁時是那一個主題的第一頁，再找不到時是整本書的第一頁。
 * @param env 環境
 * @param topic 主題的鍵：章與主題以 . 相接
 * @param page 主題裡的第幾頁，由 0 起
 * @param state 收合的章與手機上目錄打開了
 * @returns 一頁的屬性
 */
export function handbookBook(env: Env, topic: string, page = 0, state: PanelState = {}): PageView {
  const { say } = env
  const { closed = [], open } = state
  const found = PAGES.findIndex((x) => x.topic.key === topic && x.i === page)
  const at =
    found >= 0
      ? found
      : Math.max(
          0,
          PAGES.findIndex((x) => x.topic.key === topic),
        )
  const here = PAGES[at]
  if (!here) return { actions: [], body: [], key: 'handbook', lead: 'close', name: '' }
  const { chapter, topic: now } = here
  const [id, draw, keys] = here.page
  const ex = exampleOf(env)

  // 插圖：放不下時只畫這一頁講的那幾段，裡面有記號對著的鍵的段
  const drawn = draw(ex)
  const focus = drawn.filter((s) => keys.some((k) => holds(s, k))).map((s) => s.key)

  // 圖上的記號：一行說明對一個 data-key；說明的列寫同一個編號，有名稱與說明之間的符號時分成名稱與說明
  const lines = say({ key: `handbook.${id}.marks` }).split('\n')
  const marks = Array.from({ length: Math.max(keys.length, lines.length) }, (_, k) => ({
    key: keys[k] ?? '',
    text: lines[k] ?? '',
  }))
  const legend = marks.map((mark, k): ListRowProps => {
    const [, name = mark.text, note] = LABEL.exec(mark.text) ?? []
    return {
      badge: { hue: MARK_HUE, name: String(k + 1), size: 'small' },
      key: mark.key,
      name,
      ...(note ? { note } : {}),
    }
  })
  const tip = TIPS.find((x) => x === id)
  const more = MORE.find((x) => x === id)

  // 目錄：最上面是整本的進度，照走完的頁算；每一章一段，這一頁所在的章一開始展開；每一個主題一列，右邊是走完幾頁，走完的打勾、正在讀的是選取的
  const pagesOf = (match: (x: (typeof PAGES)[number]) => boolean): number[] =>
    PAGES.flatMap((x, k) => (match(x) ? [k] : []))
  const whole: ListRowProps = {
    icon: 'ph:book-open-text',
    key: 'progress',
    meter: { value: at / PAGES.length },
    name: say({ key: 'handbook.common.progress' }),
    value: say({ key: 'handbook.common.read', params: { done: at, total: PAGES.length } }),
  }
  const toc: Section[] = [
    { key: 'progress', rows: [whole], ui: 'list' },
    ...BOOK.map((c) =>
      group(
        c.key,
        say({ key: `handbook.${c.key}.name` }),
        closed,
        {
          rows: c.topics.map((t): ListRowProps => {
            const mine = pagesOf((x) => x.topic.key === t.key)
            const read = mine.filter((k) => k < at).length
            const done = read === mine.length
            return {
              icon: done ? 'ph:check-circle' : t.icon,
              key: t.key,
              name: say({ key: `handbook.${t.key}.name` }),
              note: say({ key: `handbook.${t.key}.note` }),
              on: { press: { page: 0, topic: t.key, type: 'handbook' } },
              value: say({
                key: 'handbook.common.read',
                params: { done: read, total: mine.length },
              }),
              ...(done ? { hue: 'green' as const } : {}),
              ...(t.key === now.key ? { selected: true } : {}),
            }
          }),
        },
        c.key === chapter.key,
      ),
    ),
  ]

  // 上一頁與下一頁
  const turn = (k: number): BookTurn | undefined => {
    const to = PAGES[k]
    return to ? { on: { press: { page: to.i, topic: to.topic.key, type: 'handbook' } } } : undefined
  }
  const index = open === 'toc'
  const toggle: ActionProps = {
    icon: 'ph:list',
    iconOnly: true,
    key: 'toc',
    kind: 'ghost',
    name: say({ key: 'handbook.common.toc' }),
    on: { press: { type: 'open', what: 'toc' } },
    pressed: index,
  }
  const close: ActionProps = {
    icon: 'ph:x',
    iconOnly: true,
    key: 'close',
    kind: 'ghost',
    name: say({ key: 'common.close' }),
    on: { press: { type: 'close' } },
    shortcut: 'Esc',
  }
  const prev = turn(at - 1)
  const next = turn(at + 1)

  // 提醒框：注意是警告的等級；進階是中性的等級，圖示是燈泡
  const callouts: Section[] = [
    ...(tip
      ? [
          {
            key: 'tip',
            level: 'warning' as const,
            name: say({ key: 'handbook.common.note' }),
            note: say({ key: `handbook.${tip}.tip` }),
            ui: 'callout' as const,
          },
        ]
      : []),
    ...(more
      ? [
          {
            icon: 'ph:lightbulb' as const,
            key: 'more',
            level: 'neutral' as const,
            name: say({ key: 'handbook.common.more' }),
            note: say({ key: `handbook.${more}.more` }),
            ui: 'callout' as const,
          },
        ]
      : []),
  ]
  return {
    actions: [],
    body: [
      { key: 'text', text: say({ key: `handbook.${id}.text` }), ui: 'prose' },
      { body: drawn, focus, hue: MARK_HUE, key: 'figure', marks, ui: 'figure' },
      { key: 'marks', rows: legend, ui: 'list' },
      ...callouts,
    ],
    book: {
      at: at + 1,
      close,
      head: dotted(env, [
        say({ key: `handbook.${chapter.key}.name` }),
        say({ key: `handbook.${now.key}.name` }),
      ]),
      index,
      ...(prev ? { prev } : {}),
      ...(next ? { next } : {}),
      toc,
      title: say({ key: `handbook.${id}.title` }),
      tocName: say({ key: 'handbook.common.toc' }),
      toggle,
      total: PAGES.length,
      page: say({ key: 'handbook.common.page', params: { at: at + 1, total: PAGES.length } }),
      pageNext: say({ key: 'handbook.common.next' }),
      pagePrev: say({ key: 'handbook.common.prev' }),
      stepNext: say({ key: 'handbook.common.stepNext' }),
      stepPrev: say({ key: 'handbook.common.stepPrev' }),
      where: say({
        key: 'handbook.common.where',
        params: { at: here.i + 1, total: now.pages.length },
      }),
    },
    icon: now.icon,
    key: 'handbook',
    lead: 'close',
    name: say({ key: `handbook.${now.key}.name` }),
  }
}

/**
 * 搜尋找到的主題：名稱或一句話有打的字的，說明寫所在的章，按了翻到那一個主題。
 * @param env 環境
 * @param has 一段字有沒有打的字
 * @returns 每一個主題一列
 */
export function handbookFound(env: Env, has: (...texts: string[]) => boolean): ListRowProps[] {
  const { say } = env
  return BOOK.flatMap((c) =>
    c.topics
      .filter((t) =>
        has(say({ key: `handbook.${t.key}.name` }), say({ key: `handbook.${t.key}.note` })),
      )
      .map((t): ListRowProps => ({
        icon: t.icon,
        key: t.key,
        name: say({ key: `handbook.${t.key}.name` }),
        note: say({ key: `handbook.${c.key}.name` }),
        on: { press: { page: 0, topic: t.key, type: 'handbook' } },
      })),
  )
}
