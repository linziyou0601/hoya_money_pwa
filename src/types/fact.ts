/** 事實：鏡頭讀取的最小單位，有明細的一端、預計的明細的一端、K 棒與別的鏡頭的結果 */

import type { LineKind } from './lens'

/** 明細的一端：一筆明細記到一個科目一次 */
export interface LineFact {
  /** 來源 */
  src: 'lines'
  /** 這一端的科目的識別 */
  node: string
  /** 另一端的科目的識別 */
  other: string
  /** 這一端的數字：到是正的，從是負的 */
  amount: number
  /** 這一端的單位的代號 */
  unit: string
  /** 另一端的數字，正負和這一端相同 */
  otherAmount: number
  /** 另一端的單位的代號 */
  otherUnit: string
  /** 這一端算哪一天，寫成 YYYY-MM-DD */
  day: string
  /** 這一端算哪一天，由 1970-01-01 起第幾天 */
  dayNumber: number
  /** 那一筆交易的時間 */
  at: string
  /** 那一筆交易的時間，毫秒 */
  time: number
  /** 那一筆明細的種類 */
  kind: LineKind
  /** 那一筆明細的標籤 */
  tags: string[]
  /** 那一筆交易的識別 */
  entry: string
  /** 那一筆交易的備註 */
  note: string
  /** 那一筆交易的戳記 */
  rule: string | undefined
}

/** 預計的明細的一端：還沒入帳的每一期的範本過帳的結果 */
export interface DueFact extends Omit<LineFact, 'src'> {
  /** 來源 */
  src: 'dues'
  /** 那一期的狀態：到期或預計 */
  state: 'due' | 'planned'
}

/** 一根 K 棒 */
export interface Bar {
  /** 那一根由哪一天或哪一刻開始 */
  t: string
  /** 開盤 */
  open: number
  /** 最高 */
  high: number
  /** 最低 */
  low: number
  /** 收盤 */
  close: number
  /** 成交量 */
  volume?: number
}

/** K 棒的事實：一個單位的一根 K 棒 */
export interface BarFact extends Bar {
  /** 來源 */
  src: 'bars'
  /** 單位的代號 */
  unit: string
  /** 那一根算哪一天 */
  day: string
  /** 那一根算哪一天，由 1970-01-01 起第幾天 */
  dayNumber: number
}

/** 別的鏡頭的結果的事實：一個鏡頭的一段 */
export interface ResultFact {
  /** 來源 */
  src: 'results'
  /** 那一段的最後一天，晚於今天時是今天 */
  day: string
  /** 同一天，由 1970-01-01 起第幾天 */
  dayNumber: number
  /** 鏡頭的識別 */
  lens: string
  /** 鏡頭的用途，沒有用途的是 number */
  show: string
  /** 那一段的值 */
  result: number
  /** 那一段的等級是 good 時是 1，其餘是 0 */
  passed: number
  /** 鏡頭的識別與第幾段 */
  entry: string
}

/** 事實 */
export type Fact = BarFact | DueFact | LineFact | ResultFact

/** 篩選看的事實：明細與預計的一端、K 棒，與別的鏡頭的結果的用途與識別 */
export type Matchable = BarFact | DueFact | LineFact | Pick<ResultFact, 'lens' | 'show' | 'src'>
