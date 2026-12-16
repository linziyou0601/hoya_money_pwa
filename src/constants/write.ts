/** 寫入的清單：帳本裡每一種東西放在哪一個清單、設定與每一種東西的欄位，一週的七天與週期的頻率 */

import type { Ledger, LedgerSettings, Weekday } from '@/types/ledger'
import type { ItemKind } from '@/types/write'

/** 帳本的鍵：設定與每一種東西的清單，多了或少了鍵的都不能當成帳本 */
export const LEDGER_KEYS: Array<keyof Ledger> = [
  'unit',
  'week',
  'level',
  'nodes',
  'units',
  'sources',
  'entries',
  'rules',
  'lenses',
]

/** 帳本裡的每一種東西，照整本的檢查的順序 */
export const ITEM_KINDS: ItemKind[] = ['entry', 'node', 'unit', 'source', 'rule', 'lens']

/** 每一種東西在帳本裡的清單，與清單裡當成識別的欄位 */
export const KINDS: Record<ItemKind, { key: string; list: keyof Ledger }> = {
  entry: { key: 'id', list: 'entries' },
  node: { key: 'id', list: 'nodes' },
  unit: { key: 'code', list: 'units' },
  source: { key: 'key', list: 'sources' },
  rule: { key: 'id', list: 'rules' },
  lens: { key: 'id', list: 'lenses' },
}

/** 帳本自己的設定 */
export const SETTINGS: Array<keyof LedgerSettings> = ['unit', 'week', 'level']

/** 每一種東西的欄位：結尾有 ? 的是選填，其餘必填 */
export const FIELDS: Record<
  | 'badge'
  | 'entry'
  | 'ledger'
  | 'lens'
  | 'line'
  | 'node'
  | 'phase'
  | 'pricing'
  | 'rule'
  | 'source'
  | 'template'
  | 'unit',
  string[]
> = {
  entry: ['id', 'at', 'note', 'rule?', 'lines'],
  line: ['from', 'to', 'amount', 'unit', 'toAmount?', 'toUnit?', 'on?', 'tags?'],
  node: ['id', 'name', 'up', 'rank?', 'worth?', 'hidden?', 'unit?', 'note?', 'badge?'],
  badge: ['base?', 'main', 'hue', 'secondary?', 'trim?'],
  unit: ['code', 'name', 'decimals', 'market?', 'symbol?', 'pricing?'],
  pricing: ['since?', 'value', 'quote'],
  ledger: ['unit', 'week', 'level'],
  source: ['key', 'on', 'rank', 'url?', 'markets?'],
  lens: [
    'id',
    'name',
    'from?',
    'where?',
    'range?',
    'in',
    'by?',
    'take',
    'then?',
    'aim?',
    'test?',
    'show?',
    'badge?',
  ],
  rule: ['id', 'name', 'until?', 'phases', 'badge?'],
  phase: ['since', 'rrule?', 'lines', 'vars?', 'note?'],
  template: ['from', 'to', 'amount', 'unit', 'tags?', 'name?'],
}

/** 一週的七天，照一週由哪一天開始的寫法 */
export const WEEK: Weekday[] = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** 週期的頻率，照 RRULE，不含不重複 */
export const REPEATS = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const
