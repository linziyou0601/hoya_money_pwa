/** 測試用的小帳本：今天、時區、帳本、只有新台幣的空帳本、讀記下來的市場與 K 棒、規則展開的預計的交易，與讀這本帳的鏡頭，金額與名稱都是虛構的，資料寫成 JSON 再讀回來的複本也在這裡 */

import type { Book } from '@/types/book'
import type { Bar, DueFact } from '@/types/fact'
import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { MarketReader } from '@/types/market'
import type { PlannedEntry } from '@/types/rule'

import { dayNumber } from '@/utils/ledger/date'
import { keptOf } from '@/utils/ledger/market'
import { endsOf } from '@/utils/ledger/posting'

import data from './lensLedger.json'

/** 今天 */
export const TODAY = '2026-12-07'

/** 時區 */
export const TZ = 'Asia/Taipei'

/** ACME 每一天的收盤 */
export const ACME_CLOSES: number[] = data.ACME_CLOSES

/** ACME 每一天的 K 棒 */
export const ACME_BARS: Bar[] = data.ACME_BARS.map(({ day, ...bar }) => ({ ...bar, t: day }))

/** 預計的交易：規則在今天展開到 2027-12-31，還沒入帳的每一期，金額照範本的算式算好 */
const PLANNED: PlannedEntry[] = [
  {
    id: 'salary@2026-12-05',
    at: '2026-12-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'due',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2026-12-10',
    at: '2026-12-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 237, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4061, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2026-12-20',
    at: '2026-12-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-01-05',
    at: '2027-01-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-01-10',
    at: '2027-01-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 234, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4064, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-01-20',
    at: '2027-01-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-02-05',
    at: '2027-02-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-02-10',
    at: '2027-02-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 224, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4074, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-02-20',
    at: '2027-02-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-03-05',
    at: '2027-03-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-03-10',
    at: '2027-03-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 193, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4105, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-03-20',
    at: '2027-03-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-04-05',
    at: '2027-04-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-04-10',
    at: '2027-04-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 203, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4095, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-04-20',
    at: '2027-04-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-05-05',
    at: '2027-05-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-05-10',
    at: '2027-05-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 186, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4112, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-05-20',
    at: '2027-05-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-06-05',
    at: '2027-06-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-06-10',
    at: '2027-06-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 182, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4116, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-06-20',
    at: '2027-06-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-07-05',
    at: '2027-07-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-07-10',
    at: '2027-07-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 166, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4132, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-07-20',
    at: '2027-07-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-08-05',
    at: '2027-08-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-08-10',
    at: '2027-08-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 161, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4137, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-08-20',
    at: '2027-08-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-09-05',
    at: '2027-09-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-09-10',
    at: '2027-09-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 150, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4148, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-09-20',
    at: '2027-09-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-10-05',
    at: '2027-10-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-10-10',
    at: '2027-10-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 135, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4163, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-10-20',
    at: '2027-10-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-11-05',
    at: '2027-11-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-11-10',
    at: '2027-11-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 129, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4169, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-11-20',
    at: '2027-11-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
  {
    id: 'salary@2027-12-05',
    at: '2027-12-04T16:00:00.000Z',
    note: '薪資',
    rule: 'salary',
    state: 'planned',
    lines: [{ from: 'salary', to: 'bankA', amount: 60000, unit: 'TWD' }],
  },
  {
    id: 'loan@2027-12-10',
    at: '2027-12-09T16:00:00.000Z',
    note: '信貸',
    rule: 'loan',
    state: 'planned',
    lines: [
      { from: 'bankA', to: 'tax', amount: 115, unit: 'TWD' },
      { from: 'bankA', to: 'loanA', amount: 4183, unit: 'TWD' },
    ],
  },
  {
    id: 'sub@2027-12-20',
    at: '2027-12-19T16:00:00.000Z',
    note: '串流訂閱',
    rule: 'sub',
    state: 'planned',
    lines: [{ from: 'cardX', to: 'fun', amount: 390, unit: 'TWD' }],
  },
]

/** 預計的交易展開到哪一天 */
const PLANNED_UNTIL = '2027-12-31'

/** 這本帳讀的例子的鏡頭：淨值、餘額、收支、統計、報表、分類帳、試算表、持倉、記帳的習慣、技術指標、任務與成就卡 */
export const EXAMPLE_LENSES: Lens[] = [
  {
    id: 'netWorth',
    name: '淨值',
    in: 'TWD',
    where: { held: true },
    take: 'worth()',
    show: 'number',
  },
  {
    id: 'balances',
    name: '每一個帳戶的餘額',
    in: 'TWD',
    where: { held: true },
    by: ['node', 'unit'],
    take: { qty: 'balance()', w: 'worth()' },
    show: 'table',
  },
  {
    id: 'monthEnd',
    name: '月底預計的餘額',
    in: 'TWD',
    from: ['lines', 'dues'],
    where: { held: true },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'worth()',
    show: 'number',
  },
  {
    id: 'tide',
    name: '收支',
    in: 'TWD',
    where: { all: [{ held: true }, { kinds: ['inflow', 'outflow'] }] },
    by: ['month', 'kind'],
    take: 'sum(amount)',
    show: 'tide',
  },
  {
    id: 'stats',
    name: '統計',
    in: 'TWD',
    where: { all: [{ held: false }, { kinds: ['outflow'] }] },
    by: ['level', { every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'sum(amount)',
    show: 'segments',
  },
  {
    id: 'report',
    name: '報表',
    in: 'TWD',
    where: { all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] },
    by: ['level', 'month'],
    take: 'sum(amount)',
    show: 'table',
  },
  {
    id: 'ledgerView',
    name: '分類帳',
    in: 'TWD',
    where: { under: ['$node'] },
    by: ['entry'],
    take: { amt: 'amount' },
    then: [{ bal: 'cum(amt)' }],
    show: 'list',
  },
  {
    id: 'trial',
    name: '試算表',
    in: 'TWD',
    by: ['node', 'unit'],
    take: { dr: 'quantity(max(amount, 0))', cr: 'quantity(min(amount, 0))', bal: 'balance()' },
    show: 'table',
  },
  {
    id: 'holdings',
    name: '持倉',
    in: 'TWD',
    where: { all: [{ held: true }, { not: { units: ['TWD'] } }] },
    by: ['node', 'unit'],
    take: { qty: 'balance()', c: 'cost()', w: 'worth()' },
    then: [{ gain: 'w - c' }],
    show: 'table',
  },
  {
    id: 'fixedAvg',
    name: '固定支出的月平均',
    in: 'TWD',
    from: 'dues',
    where: { all: [{ held: false }, { kinds: ['outflow'] }] },
    range: { next: { n: 1, unit: 'year' } },
    take: 'sum(amount) / 12',
    show: 'number',
  },
  {
    id: 'booked',
    name: '有記帳的日子',
    in: 'TWD',
    where: { held: true },
    by: ['day'],
    take: 'count()',
    show: 'calendar',
  },
  {
    id: 'bookDays',
    name: '記帳的天數',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['booked'] },
    take: 'count(result)',
    show: 'number',
  },
  {
    id: 'streakDays',
    name: '連續記帳的天數',
    in: 'TWD',
    where: { held: true },
    by: ['day'],
    take: { has: 'count() > 0' },
    then: [{ s: 'streak(has)' }],
    show: 'number',
  },
  {
    id: 'dueCount',
    name: '到期的期數',
    in: 'TWD',
    from: 'dues',
    take: 'entries()',
    show: 'number',
  },
  {
    id: 'monthsPassed',
    name: '有通過對帳的月份',
    in: 'TWD',
    from: 'results',
    where: { shows: ['checkpoint'] },
    by: ['month'],
    take: 'count(passed)',
    show: 'calendar',
  },
  {
    id: 'ind_ma',
    name: '均線 MA5',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [{ ma5: 'mean(c, 5)' }],
    show: 'kline',
  },
  {
    id: 'ind_rsi',
    name: 'RSI14',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [
      { d: 'diff(c, 1)' },
      { up: 'max(d, 0)' },
      { dn: 'max(-d, 0)' },
      { au: 'wilder(up, 14)' },
      { ad: 'wilder(dn, 14)' },
      { rsi: '100 - 100 / (1 + au / ad)' },
    ],
    show: 'kline',
  },
  {
    id: 'ind_macd',
    name: 'MACD 12/26/9',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [
      { f: 'ema(c, 12)' },
      { s: 'ema(c, 26)' },
      { macd: 'f - s' },
      { sig: 'ema(macd, 9)' },
      { hist: 'macd - sig' },
    ],
    show: 'kline',
  },
  {
    id: 'ind_boll',
    name: '布林通道 20/2',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [
      { mid: 'mean(c, 20)' },
      { sd: 'std(c, 20)' },
      { upper: 'mid + 2 * sd' },
      { lower: 'mid - 2 * sd' },
    ],
    show: 'kline',
  },
  {
    id: 'ind_kd',
    name: 'KD 9',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close', h: 'high', l: 'low' },
    then: [
      { rsv: '(c - lowest(l, 9)) / (highest(h, 9) - lowest(l, 9)) * 100' },
      { k: 'ema(rsv, 5, 50)' },
      { d: 'ema(k, 5, 50)' },
    ],
    show: 'kline',
  },
  {
    id: 'task_book',
    name: '任務：記帳',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['booked'] },
    by: [{ every: { rrule: 'FREQ=WEEKLY;BYDAY=MO', since: '2026-10-05' } }],
    take: 'count(result)',
    aim: 3,
    test: [['value >= aim', 'good']],
    show: 'task',
  },
  {
    id: 'task_realize',
    name: '任務：入帳',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['dueCount'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'sum(result)',
    test: [['value == 0', 'good']],
    show: 'task',
  },
  {
    id: 'task_reconcile',
    name: '任務：對帳',
    in: 'TWD',
    from: 'results',
    where: { shows: ['checkpoint'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { n: 'count()', ok: 'count(passed)' },
    test: [['n >= 1 and ok == n', 'good']],
    show: 'task',
  },
  {
    id: 'task_budget',
    name: '任務：預算',
    in: 'TWD',
    from: 'results',
    where: { shows: ['budget'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { n: 'count()', ok: 'count(passed)' },
    test: [['n >= 1 and ok == n', 'good']],
    show: 'task',
  },
  {
    id: 'task_review',
    name: '任務：回顧',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['monthsPassed'] },
    by: [{ every: { rrule: 'FREQ=YEARLY', since: '2026-01-01' } }],
    take: 'count(result)',
    test: [['value >= 12', 'good']],
    show: 'task',
  },
  {
    id: 'card_first',
    name: '成就卡：第一筆',
    in: 'TWD',
    take: 'entries()',
    test: [['value >= 1', 'good']],
    show: 'card',
  },
  {
    id: 'card_week',
    name: '成就卡：一週不間斷',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['streakDays'] },
    take: 'count(result >= 7)',
    test: [['value >= 1', 'good']],
    show: 'card',
  },
  {
    id: 'card_100',
    name: '成就卡：百日',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['bookDays'] },
    take: 'sum(result)',
    test: [['value >= 100', 'good']],
    show: 'card',
  },
  {
    id: 'card_365',
    name: '成就卡：一年',
    in: 'TWD',
    from: 'results',
    where: { lenses: ['bookDays'] },
    take: 'sum(result)',
    test: [['value >= 365', 'good']],
    show: 'card',
  },
  {
    id: 'card_match',
    name: '成就卡：帳實相符',
    in: 'TWD',
    from: 'results',
    where: { shows: ['checkpoint'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { n: 'count()', ok: 'count(passed)' },
    then: [{ hit: 'n >= 1 and ok == n' }, { times: 'times(hit)' }, { streak: 'streak(hit)' }],
    test: [['hit', 'good']],
    show: 'card',
  },
  {
    id: 'card_budget',
    name: '成就卡：守住預算',
    in: 'TWD',
    from: 'results',
    where: { shows: ['budget'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { n: 'count()', ok: 'count(passed)' },
    then: [{ hit: 'n >= 1 and ok == n' }, { times: 'times(hit)' }, { streak: 'streak(hit)' }],
    test: [['hit', 'good']],
    show: 'card',
  },
  {
    id: 'card_save',
    name: '成就卡：存下三成',
    in: 'TWD',
    where: { all: [{ held: true }, { kinds: ['inflow', 'outflow'] }] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { inc: 'sum(max(amount, 0))', net: 'sum(amount)' },
    then: [
      { r: 'net / inc' },
      { hit: 'r >= 0.3' },
      { times: 'times(hit)' },
      { streak: 'streak(hit)' },
    ],
    test: [['hit', 'good']],
    show: 'card',
  },
  {
    id: 'card_high',
    name: '成就卡：淨值新高',
    in: 'TWD',
    where: { held: true },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { w: 'worth()' },
    then: [
      { hi: 'highest(w)' },
      { hit: 'w >= hi' },
      { times: 'times(hit)' },
      { streak: 'streak(hit)' },
    ],
    test: [['hit', 'good']],
    show: 'card',
  },
  {
    id: 'card_nodebt',
    name: '成就卡：沒有負債',
    in: 'TWD',
    where: { held: true },
    by: ['node'],
    take: 'worth()',
    test: [
      ['value < 0', 'serious'],
      ['1', 'good'],
    ],
    show: 'card',
  },
]

/** 使用者存在這本帳裡的鏡頭：預算、目標、對帳點、專案與信用卡的對帳單 */
export const USER_LENSES: Lens[] = [
  {
    id: 'bud_food',
    name: '餐飲每月預算',
    in: 'TWD',
    where: { under: ['food'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'sum(amount)',
    aim: 800,
    test: [
      ['value > aim', 'critical'],
      ['value >= aim * 0.8', 'warning'],
      ['1', 'good'],
    ],
    show: 'budget',
  },
  {
    id: 'bud_fun2w',
    name: '娛樂每兩週預算',
    in: 'TWD',
    where: { under: ['fun'] },
    by: [{ every: { rrule: 'FREQ=WEEKLY;INTERVAL=2', since: '2026-10-05' } }],
    take: 'sum(amount)',
    aim: 1500,
    test: [
      ['value > aim', 'critical'],
      ['value >= aim * 0.8', 'warning'],
      ['1', 'good'],
    ],
    show: 'budget',
  },
  {
    id: 'bud_25',
    name: '支出每月 25 日起算的預算',
    in: 'TWD',
    where: { under: ['expense'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=25', since: '2026-09-25' } }],
    take: 'sum(amount)',
    aim: 2500,
    test: [
      ['value > aim', 'critical'],
      ['value >= aim * 0.8', 'warning'],
      ['1', 'good'],
    ],
    show: 'budget',
  },
  {
    id: 'goal_save',
    name: '活存存到 30 萬',
    in: 'TWD',
    where: { under: ['bankA'] },
    take: 'balance()',
    aim: 300000,
    test: [
      ['value >= aim', 'good'],
      ['value >= aim * 0.8', 'warning'],
    ],
    show: 'goal',
  },
  {
    id: 'goal_nw1',
    name: '淨值 20 萬',
    in: 'TWD',
    from: 'netWorth',
    take: 'worth()',
    aim: 200000,
    test: [['value >= aim', 'good']],
    show: 'goal',
  },
  {
    id: 'goal_nw2',
    name: '淨值 100 萬',
    in: 'TWD',
    from: 'netWorth',
    take: 'worth()',
    aim: 1000000,
    test: [['value >= aim', 'good']],
    show: 'goal',
  },
  {
    id: 'ck_bankA',
    name: '活存對帳點',
    in: 'TWD',
    where: { under: ['bankA'] },
    take: 'balance()',
    aim: { '2026-10-31': 210550, '2026-11-30': 259000 },
    test: [
      ['value == aim', 'good'],
      ['1', 'serious'],
    ],
    show: 'checkpoint',
  },
  {
    id: 'proj_trip',
    name: '專案：旅行',
    in: 'TWD',
    where: { all: [{ held: false }, { tags: ['旅行'] }] },
    take: 'sum(amount)',
    show: 'number',
  },
  {
    id: 'stmt_card',
    name: '虛構卡的對帳單（每月 15 日結帳）',
    in: 'TWD',
    where: { all: [{ under: ['cardX'] }, { kinds: ['inflow', 'outflow'] }] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=16', since: '2026-09-16' } }],
    take: '-sum(amount)',
    aim: { '2026-11-15': 3810 },
    test: [
      ['value == aim', 'good'],
      ['aim > 0', 'serious'],
    ],
    show: 'number',
  },
]

/** 另外看的鏡頭：別的單位看的淨值、期間、補測的函式與分組的鍵、年繳與歸帳的日期、多個分段的鍵 */
export const EXTRA_LENSES: Lens[] = [
  { id: 'nwUSD', name: '淨值 USD', where: { held: true }, in: 'USD', take: 'worth()' },
  { id: 'nwJPY', name: '淨值 JPY', where: { held: true }, in: 'JPY', take: 'worth()' },
  {
    id: 'after_demo',
    name: 'after',
    in: 'TWD',
    where: { under: ['bankA'] },
    range: { after: { lens: 'ck_bankA', n: 30, unit: 'day' } },
    take: 'sum(amount)',
  },
  {
    id: 'q_span',
    name: 'span',
    in: 'TWD',
    where: { under: ['food'] },
    range: { span: { since: '2026-10-01', until: '2026-10-31' } },
    take: 'sum(amount)',
  },
  {
    id: 'q_last',
    name: 'last',
    in: 'TWD',
    where: { under: ['food'] },
    range: { last: { n: 1, unit: 'month' } },
    take: 'sum(amount)',
  },
  {
    id: 'q_all',
    name: 'all',
    in: 'TWD',
    where: { under: ['fun'] },
    range: { all: {} },
    take: 'sum(amount)',
  },
  { id: 'x_asif', name: 'asif', in: 'TWD', take: 'asif(32000, "2026-10-06", "USD")' },
  {
    id: 'x_pace',
    name: 'pace',
    in: 'TWD',
    where: { under: ['food'] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: { spent: 'sum(amount)' },
    then: [{ e: 'elapsed' }, { l: 'left' }, { pace: 'spent / elapsed * days' }],
  },
  {
    id: 'x_week',
    name: 'week',
    in: 'TWD',
    where: { under: ['food'] },
    range: { span: { since: '2026-11-01', until: '2026-11-30' } },
    by: ['week'],
    take: 'sum(amount)',
  },
  {
    id: 'x_win',
    name: 'windows',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [
      { ma: 'mean(c, 5)' },
      { x: 'cross(c, ma)' },
      { nx: 'total(x)' },
      { ab: 'above(c, ma)' },
      { be: 'below(c, ma)' },
      { nab: 'total(ab)' },
      { sx: 'since(x)' },
      { r: 'ratio(c, 1)' },
    ],
  },
  {
    id: 'x_within',
    name: 'within',
    in: 'TWD',
    from: 'bars',
    where: { units: ['$unit'] },
    take: { c: 'close' },
    then: [
      { d: 'diff(c, 1)' },
      { up: 'max(d, 0)' },
      { dn: 'max(-d, 0)' },
      { au: 'wilder(up, 14)' },
      { ad: 'wilder(dn, 14)' },
      { rsi: '100 - 100 / (1 + au / ad)' },
      { w: 'within(rsi, 30, 70)' },
      { nw: 'total(w)' },
    ],
    show: 'kline',
  },
  {
    id: 'x_qty',
    name: 'quantity',
    in: 'TWD',
    where: { under: ['bankUSD'] },
    take: { q: 'quantity(amount)', s: 'sum(amount)' },
  },
  {
    id: 'x_tag',
    name: 'tag',
    in: 'TWD',
    where: { all: [{ held: false }, { kinds: ['outflow'] }] },
    by: ['tag'],
    take: 'sum(amount)',
  },
  {
    id: 'z_net',
    name: '網路年繳每月',
    in: 'TWD',
    where: { all: [{ under: ['housing'] }, { text: ['網路年繳'] }] },
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }],
    take: 'sum(amount)',
  },
  {
    id: 'z_tide',
    name: '網路年繳的收支',
    in: 'TWD',
    where: { all: [{ held: true }, { text: ['網路年繳'] }] },
    by: ['month'],
    take: 'sum(amount)',
  },
  {
    id: 'z_at',
    name: '電費 帳戶',
    in: 'TWD',
    where: { all: [{ held: true }, { text: ['電費'] }] },
    range: { span: { since: '2026-12-01', until: '2027-01-31' } },
    by: ['month'],
    take: 'sum(amount)',
  },
  {
    id: 'z_on',
    name: '電費 分類',
    in: 'TWD',
    where: { all: [{ held: false }, { text: ['電費'] }] },
    range: { span: { since: '2026-12-01', until: '2027-01-31' } },
    by: ['month'],
    take: 'sum(amount)',
  },
  {
    id: 'z_bal',
    name: '活存 月底',
    in: 'TWD',
    where: { under: ['bankA'] },
    range: { span: { since: '2026-12-01', until: '2027-01-31' } },
    by: ['month'],
    take: 'balance()',
  },
  {
    id: 'z_asif',
    name: 'asif day',
    in: 'TWD',
    where: { under: ['food'] },
    take: { paid: 'sum(amount)', now: 'sum(asif(amount, day, "USD"))' },
  },
  {
    id: 'z_everyday',
    name: 'every 加 day',
    in: 'TWD',
    by: [{ every: { rrule: 'FREQ=MONTHLY;BYMONTHDAY=1', since: '2026-10-01' } }, 'day'],
    take: 'count()',
  },
]

/** 寫法不對的鏡頭：多一個欄位、篩選的鍵不在清單、沒有括號的函式與不在清單的名稱 */
export const BAD_LENS: Lens = JSON.parse(
  '{"id": "q_bad", "name": "壞的", "in": "TWD", "foo": 1, "where": {"memo": ["x"]}, "take": "sum(amount) + worth + bogus()"}',
)

/**
 * 這本帳本：沒有存鏡頭時鏡頭的清單是空的。
 * @param lenses 存在帳本裡的鏡頭
 * @returns 帳本
 */
export function lensLedger(lenses: Lens[] = []): Ledger {
  const { entries, level, nodes, rules, units, unit } = data.ledger
  return { entries, lenses, level, nodes, rules, sources: [], unit, units, week: 'MO' }
}

/**
 * 空的帳本：只有新台幣，沒有科目。
 * @returns 帳本
 */
export function emptyLedger(): Ledger {
  return {
    entries: [],
    lenses: [],
    level: 2,
    nodes: [],
    rules: [],
    sources: [],
    unit: 'TWD',
    units: [{ code: 'TWD', decimals: 0, market: 'fiat', name: '新台幣', symbol: 'TWD' }],
    week: 'MO',
  }
}

/**
 * 寫成 JSON 再讀回來的值：例子的資料照 JSON 讀進來，徽章的色系是字串。
 * @param value 任何值
 * @returns 讀回來的值，型別由呼叫的地方宣告
 */
export function copied<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value))
}

/**
 * 這本帳讀的市場：價格讀記下來的每一天的收盤；資料源答的 K 棒是 ACME 每一天的，美元與日圓是記下來的每一個價格一根、開高低收相同。
 * @returns 一問就答的市場
 */
export function lensMarket(): MarketReader {
  const kept = keptOf(data.marketData)
  const flat = (market: string, symbol: string): Bar[] =>
    (kept.price(market, symbol, '0000-01-01', '9999-12-31')?.values ?? []).map(([t, v]) => ({
      close: v,
      high: v,
      low: v,
      open: v,
      t,
    }))
  return {
    bars: (market, symbol) =>
      market === 'us' && symbol === 'ACME' ? ACME_BARS : flat(market, symbol),
    price: kept.price,
  }
}

/**
 * 這本帳的預計的一端：預計的交易過帳，帶著那一期的狀態。
 * @param book 這本帳的帳本的書
 * @returns 到第幾天為止 → 那一天以前的每一端
 * @throws 要的那一天晚於預計的交易展開到的那一天時
 */
export function lensDues(book: Book): (horizon: number) => DueFact[] {
  const facts = PLANNED.flatMap((entry) =>
    entry.lines.flatMap((line) =>
      endsOf(book, entry, line).map((end): DueFact => ({
        ...end,
        src: 'dues',
        state: entry.state,
      })),
    ),
  )
  return (horizon) => {
    if (horizon > dayNumber(PLANNED_UNTIL))
      throw new Error(`planned entries end at ${PLANNED_UNTIL}`)
    return facts.filter((f) => f.dayNumber <= horizon)
  }
}
