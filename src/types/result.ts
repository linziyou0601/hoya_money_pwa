/** 鏡頭的結果與求值的介面，與求值時一路加好的合計 */

import type { Fact, ResultFact } from './fact'
import type { Entry } from './ledger'
import type { Lens, Level, Range, Where } from './lens'

/** 一段時間：由 1970-01-01 起第幾天到第幾天，含兩端 */
export interface DaySpan {
  /** 起點 */
  since: number
  /** 終點 */
  until: number
}

/** 段：結果的一格 */
export interface Cell extends DaySpan {
  /** 屬於第幾期 */
  period: number
  /** 名稱：日期、日期的範圍或那一筆的日期 */
  label: string
  /** 一筆事實一段時，那一筆事實 */
  fact?: Fact
}

/** 現值的一組：同一個單位、同一個計入比例 */
export interface WorthGroup {
  /** 單位的代號 */
  code: string
  /** 科目的計入比例 */
  ratio: number
  /** 這一組加起來的數量 */
  quantity: number
  /** 這一組有幾筆 */
  n: number
}

/** 一串有數字的事實一路加好的合計：每一樣取的是前幾筆 */
export interface HeldRun {
  /** 前幾筆的餘額 */
  balance: (end: number) => number
  /** 前幾筆裡現值的每一組 */
  groups: (end: number) => WorthGroup[]
  /** 前幾筆裡持有的科目和單位，照第一次出現的先後 */
  pairs: (end: number) => Array<{ node: string; code: string }>
}

/** 換算不了的單位與筆數 */
export type ConvertError = Array<[string, number]>

/** 結果的一列：分組的一組 */
export interface ResultRow {
  /** 識別：分組的每一個鍵的值以 | 相接，沒有分組時是空字串 */
  id: string
  /** 名稱：分組的每一個鍵的名稱以 / 相接 */
  label: string
  /** 每一段 */
  cells: Cell[]
  /** 欄的名稱 → 每一段的值 */
  columns: Record<string, number[]>
  /** 每一段的值 */
  value: number[]
  /** 每一段的等級，沒有成立的條件時是沒有 */
  levels: Array<Level | undefined>
  /** 每一段換算不了的，那一段有值時是沒有 */
  errors: Array<ConvertError | undefined>
}

/** 鏡頭的結果 */
export interface LensResult {
  /** 鏡頭 */
  lens: Lens
  /** 求值的單位的代號 */
  unit: string
  /** 每一期 */
  periods: DaySpan[]
  /** 每一列 */
  rows: ResultRow[]
  /** 第一列每一段的最後一天 */
  cellEnds: number[]
  /** 整個鏡頭的值：今天所在的那一段，分組時是各列的合計 */
  value: number
  /** 整個鏡頭的值換算不了的，有值時是沒有 */
  error: ConvertError | undefined
  /** 整個鏡頭的等級：各列裡最嚴重的，都沒有時是沒有 */
  level: Level | undefined
  /** 今天所在的那一段是第幾段，沒有列時是 -1 */
  todayIndex: number
  /** 每一列最後一段的每一欄的值 */
  current: Record<string, Record<string, number>>
  /** 第幾段的值，分組時是各列的合計 */
  cellValue: (index: number) => number
  /** 第幾段換算不了的，有值時是沒有 */
  cellError: (index: number) => ConvertError | undefined
  /** 第幾段的等級，都沒有時是沒有 */
  cellLevel: (index: number) => Level | undefined
  /** 第幾段的目標值，每一列各有時是各列的合計，沒有時是 NaN */
  cellAim: (index: number) => number
  /** 第幾期的值 */
  periodValue: (index: number) => number
  /** 第幾期換算不了的，有值時是沒有 */
  periodError: (index: number) => ConvertError | undefined
  /** 第幾期的等級，都沒有時是沒有 */
  periodLevel: (index: number) => Level | undefined
}

/** 求值：一本帳在今天的每一個鏡頭的結果 */
export interface Evaluator {
  /** 識別 → 鏡頭 */
  lensById: (id: string) => Lens
  /** 鏡頭用一組參數、一個單位看的結果 */
  resultOf: (lens: Lens, params?: Record<string, unknown>, unit?: string) => LensResult
  /** 鏡頭用一個單位看的結果，算過的留著 */
  cached: (lens: Lens, unit?: string) => LensResult
  /** 一個鏡頭在那一天以前最近的一段的值，沒有時是 NaN */
  valueAt: (id: string, dayNumber: number, unit?: string) => number
  /** 和 valueAt 同一段換算不了的，有值時是沒有 */
  errorAt: (id: string, dayNumber: number, unit?: string) => ConvertError | undefined
  /** 別的鏡頭的結果當成事實 */
  resultsFacts: (where: Where | undefined, unit: string) => ResultFact[]
  /** 篩選與期間符合的交易 */
  entriesOf: (where: Where | undefined, range: Range | undefined) => Entry[]
}
