/** 帳本的書：一本帳本加上索引、科目的樹、換算與過帳用的查詢，一本帳本建一次 */

import type { BarFact } from './fact'
import type { Badge, Ledger, LedgerNode, Line, Unit } from './ledger'
import type { LineKind } from './lens'
import type { MarketReader } from './market'

/** 換算路上的一站：一個單位在某一天值多少個下一站 */
export interface PriceStep {
  /** 一個值多少個下一站 */
  value: number
  /** 下一站：帳本裡的單位是代號，帳本外的是 @ 加上市場上的東西 */
  next: string
  /** 那一個價格是哪一天的，定價沒有寫日期時是 null */
  day: string | null
  /** 價格由哪裡來：市場或定價 */
  by: 'market' | 'pricing'
}

/** 一個數字換成別的單位要看的那一端：數字、單位、另一端的數字與單位、哪一天 */
export interface Convertible {
  /** 這一端的數字 */
  amount: number
  /** 這一端的單位的代號 */
  unit: string
  /** 另一端的數字 */
  otherAmount?: number
  /** 另一端的單位的代號 */
  otherUnit?: string
  /** 哪一天，由 1970-01-01 起第幾天 */
  dayNumber: number
}

/** 帳本的書 */
export interface Book {
  /** 帳本 */
  ledger: Ledger
  /** 識別 → 科目 */
  nodes: Map<string, LedgerNode>
  /** 代號 → 單位 */
  units: Map<string, Unit>
  /** 單位的代號 → 那個單位的每一根 K 棒，照日期排序 */
  bars: Map<string, BarFact[]>
  /** 時區 */
  tz: string
  /** 讀價格的市場 */
  market: MarketReader
  /** 類別預設取第幾層 */
  level: number
  /** 一個科目由自己往上到最上層的每一個科目，識別不在帳本裡時是空的 */
  chain: (id: string) => LedgerNode[]
  /** 計入比例：由自己往上第一個填寫了的，都沒有填寫時是沒有 */
  ratioOf: (id: string) => number | undefined
  /** 持有的科目：計入比例有值 */
  isHeld: (id: string) => boolean
  /** 一個時間在帳本的時區當地是哪一天 */
  dayOf: (at: string) => string
  /** 單位的小數位數，單位不在帳本裡時是沒有 */
  decimalsOf: (code: string) => number | undefined
  /** 預設的單位：由自己往上第一個填寫了的，都沒有時是沒有 */
  unitOf: (id: string) => string | undefined
  /** 徽章：由自己往上第一個填寫了的，都沒有時是沒有 */
  badgeOf: (id: string) => Badge | undefined
  /** 一個科目或它的上層在這幾個科目裡 */
  under: (id: string, ids: string[]) => boolean
  /** 一個科目在第幾層的類別，識別不在帳本裡時是沒有 */
  groupOf: (id: string, level: number) => LedgerNode | undefined
  /** 下層：上層是它的科目，照順序，沒有給時是最上層的科目 */
  kidsOf: (up: string | null) => LedgerNode[]
  /** 底下每一層的科目的識別：照科目樹由上到下的先後，沒有給時是整棵樹 */
  below: (up: string | null) => string[]
  /** 換算路上的一站，那一天問不到時是沒有 */
  stepOf: (stop: string, dayNumber: number) => PriceStep | undefined
  /** 由 a 換到 c 要走幾段，走不到是 Infinity */
  hopsOf: (a: string, c: string, dayNumber: number) => number
  /** 換算時兩邊走到的那一站，走不到時是沒有 */
  meetOf: (a: string, c: string, dayNumber: number) => string | undefined
  /** 一端的數字看成另一個單位，查不到價格時是 NaN */
  valueIn: (end: Convertible, unit: string) => number
  /** 那一天一個 a 值多少 c，走不到時是 0 */
  priceOf: (a: string, c: string, dayNumber: number) => number
  /** 一筆明細的種類 */
  kindOf: (line: Line) => LineKind
}
