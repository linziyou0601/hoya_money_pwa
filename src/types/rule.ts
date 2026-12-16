/** 規則展開的每一期與預計的交易 */

import type { DueFact, LineFact } from './fact'
import type { Entry, Phase } from './ledger'

/** 一期的狀態：已實現、預計、到期、跳過 */
export type PeriodState = 'done' | 'due' | 'planned' | 'skipped'

/** 規則的一期 */
export interface RulePeriod {
  /** 那一期的日，由 1970-01-01 起第幾天 */
  dayNumber: number
  /** 屬於第幾個階段 */
  phaseIndex: number
  /** 那一個階段 */
  phase: Phase
  /** 上一期的日，第一期是開始日的前一天 */
  previous: number
  /** 對到的交易的識別 */
  entries: string[]
  /** 狀態 */
  state: PeriodState
}

/** 預計的交易：還沒入帳的一期，形狀和交易相同 */
export interface PlannedEntry extends Entry {
  /** 規則的識別 */
  rule: string
  /** 到期或預計 */
  state: 'due' | 'planned'
}

/** 範本裡算一筆明細要的值 */
export interface TemplateContext {
  /** 讀得到的一端：帳本裡的與更早的預計的 */
  known: Array<DueFact | LineFact>
  /** 那一期的日，由 1970-01-01 起第幾天 */
  dayNumber: number
  /** 這一期幾天：上一期的隔天到這一期，兩端都算 */
  days: number
  /** 參數的值 */
  params?: Record<string, number>
}
