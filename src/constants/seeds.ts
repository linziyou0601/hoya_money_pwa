/** 開一本新的帳時種進去的科目、可選的鏡頭與內建的面板的計畫，與照語系的歸帳的單位：名稱是語系的鍵 */

import type { Weekday } from '@/types/ledger'
import type { SeedLens } from '@/types/lens'
import type { Locale } from '@/types/message'
import type { MessageKey } from '@/types/message'
import type { BoardPlan, CardSize } from '@/types/world'

import { WHERES } from './lens'

/** 可選的鏡頭：損益表是收入與支出照類別、每個月一段；資產負債表照帳本設定的那一層分組、每個月底的現值；支出的類別是每個月照類別 */
export const SEED_LENSES: SeedLens[] = [
  {
    id: 'pnl',
    name: 'seeds.lenses.pnl',
    badge: { base: 'square', main: 'ph:file-text', hue: 'teal' },
    where: WHERES.pnl(),
    by: ['level', 'month'],
    take: '-sum(amount)',
  },
  {
    id: 'balance',
    name: 'seeds.lenses.balance',
    badge: { base: 'square', main: 'ph:scales', hue: 'blue' },
    where: WHERES.held(),
    by: ['level', 'month'],
    take: 'worth()',
  },
  {
    id: 'spendByCat',
    name: 'seeds.lenses.spendByCat',
    badge: { base: 'circle', main: 'ph:chart-pie-slice', hue: 'orange' },
    where: WHERES.spend(),
    by: ['level', 'month'],
    take: 'abs(sum(amount))',
  },
]

/** 島上那一個面板的識別：它的卡畫在任務追蹤的釘選那一段 */
export const PINNED_BOARD = 'island'

/** 釘選的卡能用的大小：任務追蹤是四欄寬的格子，只用四欄寬的小・橫、中與大 */
export const PINNED_SIZES: CardSize[] = ['w', 'm', 'l']

/** 內建的面板：照十二欄排成一帶一帶、每一帶排滿，同一個面板裡的視角不重複，數字、走勢、圖與表都看得到 */
export const BOARD_PLAN: BoardPlan[] = [
  // 總覽：最矮的一帶是小的與小・橫，再來是中的一帶與大的一帶
  {
    id: 'stats',
    name: 'seeds.boards.stats',
    cards: [
      { lens: '@netWorth', view: 'figure', size: 's' },
      { lens: '@worthMonthly', view: 'spark', size: 's' },
      { lens: '@outAvg', view: 'spark', size: 's' },
      { lens: '@streakDays', view: 'spark', size: 's' },
      { lens: '@flowMonthly', view: 'periods', size: 'w' },
      { lens: '@assetsMonthly', view: 'area', size: 'm' },
      { lens: '@flowMonthly', view: 'bars', size: 'm' },
      { lens: 'spendByCat', view: 'pie', size: 'm' },
      { lens: '@boats', view: 'flow', size: 'l' },
      { lens: '@booked', view: 'heatmap', size: 'l' },
      { lens: '@boats', view: 'waterfall', size: 'l' },
    ],
  },
  // 資產：中的一帶，寬的加大的一帶，最後是滿版的表
  {
    id: 'assets',
    name: 'seeds.boards.assets',
    cards: [
      { lens: '@assets', view: 'pie', size: 'm' },
      { lens: '@assets', view: 'ranking', size: 'm' },
      { lens: '@debtsMonthly', view: 'line', size: 'm' },
      { lens: '@assetsMonthly', view: 'bars', size: 'xl' },
      { lens: '@worthMonthly', view: 'area', size: 'l' },
      { lens: '@assetsMonthly', view: 'table', size: 'full' },
    ],
  },
  // 報表：每一張都是滿版
  {
    id: 'reports',
    name: 'seeds.boards.reports',
    cards: [
      { lens: 'pnl', view: 'report', size: 'full' },
      { lens: 'balance', view: 'report', size: 'full' },
      { lens: 'spendByCat', view: 'table', size: 'full' },
    ],
  },
  // 預算：每一個用途是預算的鏡頭一張小的進度環
  { id: 'budgets', name: 'seeds.boards.budgets', cards: 'budgets' },
  // 島上：畫在任務追蹤裡
  {
    id: PINNED_BOARD,
    name: 'seeds.boards.island',
    cards: [{ lens: '@flowMonthly', view: 'bars', size: 'm' }],
  },
]

/** 新帳本最上層的科目：識別、名稱的鍵與計入比例，資產與負債算進淨值，收入與支出是來去的理由 */
export const STARTER_NODES: Array<{ id: string; name: MessageKey; worth?: number }> = [
  { id: 'assets', name: 'seeds.nodes.assets', worth: 1 },
  { id: 'liabilities', name: 'seeds.nodes.liabilities', worth: 1 },
  { id: 'income', name: 'seeds.nodes.income' },
  { id: 'expense', name: 'seeds.nodes.expense' },
]

/** 新帳本照語系的歸帳的單位、它的小數位數與一週由哪一天開始 */
export const STARTER_BY_LOCALE: Record<Locale, { decimals: number; unit: string; week: Weekday }> =
  {
    en: { decimals: 2, unit: 'USD', week: 'SU' },
    'zh-CN': { decimals: 2, unit: 'CNY', week: 'MO' },
    'zh-TW': { decimals: 0, unit: 'TWD', week: 'SU' },
  }
