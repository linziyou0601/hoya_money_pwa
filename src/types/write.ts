/** 寫入：帳本裡的每一種東西、寫入的結果與問題 */

import type { Entry, Ledger, LedgerNode, Rule, Source, Unit } from './ledger'
import type { Lens } from './lens'
import type { Message } from './message'

/** 新增的內容：識別可以沒有，新增時產生 */
export type Draft<T extends { id: string }> = Omit<T, 'id'> & { id?: string }

/** 帳本裡的東西的種類 */
export type ItemKind = 'entry' | 'lens' | 'node' | 'rule' | 'source' | 'unit'

/** 每一種東西的形狀 */
export interface ItemOf {
  /** 交易 */
  entry: Entry
  /** 鏡頭 */
  lens: Lens
  /** 科目 */
  node: LedgerNode
  /** 規則 */
  rule: Rule
  /** 資料源 */
  source: Source
  /** 單位 */
  unit: Unit
}

/** 寫入的對象：一種東西，或帳本的設定 */
export type WriteKind = ItemKind | 'ledger'

/** 整本的檢查的一個問題：哪一種、哪一個、哪裡不對 */
export interface LedgerProblem {
  /** 種類 */
  kind: WriteKind
  /** 識別，設定是空字串 */
  id: string
  /** 哪裡不對 */
  problem: Message
}

/** 寫入的結果：新的帳本，或問題 */
export type WriteResult = { ledger: Ledger } | { problems: Message[] }

/** 新增的結果：新的帳本與新增的識別，或問題 */
export type AddResult = { id: string; ledger: Ledger } | { problems: Message[] }

/** 入帳的結果：一筆還沒新增進帳本的交易，或問題 */
export type RealizeResult = Omit<Entry, 'id'> | { problems: Message[] }
