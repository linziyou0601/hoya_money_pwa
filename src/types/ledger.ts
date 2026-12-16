/** 帳本與它存下來的東西：設定、科目、單位、資料源、交易、規則，欄位的名稱是檔案裡的鍵 */

import type { Lens } from './lens'

/** 色系的名稱 */
export type Hue =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'lime'
  | 'green'
  | 'teal'
  | 'sky'
  | 'blue'
  | 'violet'
  | 'pink'
  | 'ink'

/** 徽章的底形 */
export type BadgeBase =
  | 'none'
  | 'circle'
  | 'square'
  | 'diamond'
  | 'pentagon'
  | 'hex'
  | 'octagon'
  | 'shield'
  | 'scallop'
  | 'burst'
  | 'gear'
  | 'banner'
  | 'leaf'

/** 徽章的裝飾 */
export type BadgeTrim =
  | 'none'
  | 'ring'
  | 'double'
  | 'dashed'
  | 'pip'
  | 'star'
  | 'check'
  | 'lock'
  | 'crown'
  | 'ribbon'
  | 'laurel'
  | 'sparkle'

/** 一週由哪一天開始 */
export type Weekday = 'MO' | 'TU' | 'WE' | 'TH' | 'FR' | 'SA' | 'SU'

/** 內建的資料源宣告的市場：法幣、加密貨幣、台灣股市、美國股市 */
export type BuiltinMarket = 'crypto' | 'fiat' | 'tw' | 'us'

/** 徽章：底形、主體、主色、輔色與裝飾疊成的一個圖 */
export interface Badge {
  /** 底形，沒有填寫時是 circle */
  base?: BadgeBase
  /** 主體：圖示的名稱，寫成「圖示集:名稱」，沒有填寫時畫名稱的第一個字 */
  main?: string
  /** 主色：底形的色系 */
  hue: Hue
  /** 輔色：裝飾的色系，沒有填寫時是主色 */
  secondary?: Hue
  /** 裝飾，沒有填寫時是 none */
  trim?: BadgeTrim
}

/** 帳本的設定 */
export interface LedgerSettings {
  /** 歸帳的單位的代號 */
  unit: string
  /** 一週由哪一天開始 */
  week: Weekday
  /** 類別預設取第幾層 */
  level: number
}

/** 科目：一棵樹上的一個節點，持有的科目是放東西的地方，其餘是錢來去的理由 */
export interface LedgerNode {
  /** 識別 */
  id: string
  /** 名稱 */
  name: string
  /** 上層的科目的識別，最上層的是 null */
  up: string | null
  /** 順序，由小到大，沒有填寫時排在填寫了的後面 */
  rank?: number
  /** 計入比例：餘額算進淨值的比例，0 到 1，沒有填寫時沿用上層的 */
  worth?: number
  /** 封存 */
  hidden?: boolean
  /** 預設的單位的代號，沒有填寫時沿用上層的 */
  unit?: string
  /** 備註 */
  note?: string
  /** 徽章，沒有填寫時沿用上層的 */
  badge?: Badge
}

/** 自訂的單位的定價：由那一天起一個值多少個計價的單位 */
export interface PricingStep {
  /** 由哪一天起，沒有填寫時由一開始適用 */
  since?: string
  /** 一個值多少 */
  value: number
  /** 計價的單位的代號 */
  quote: string
}

/** 單位：記帳時數的東西 */
export interface Unit {
  /** 代號 */
  code: string
  /** 名稱 */
  name: string
  /** 小數位數 */
  decimals: number
  /** 市場的鍵：一個小寫的識別，由資料源的實作宣告，和 symbol 一起填寫 */
  market?: string
  /** 那個市場上的代號 */
  symbol?: string
  /** 自訂的單位的定價 */
  pricing?: PricingStep[]
}

/** 自訂的資料源宣告的一個市場：照服務的規格寫進帳本 */
export interface SourceMarket {
  /** 鍵：一個小寫的識別，和內建的市場不重複 */
  key: string
  /** 名稱 */
  name: string
  /** 代號的寫法：一段正規表示式，整個代號要符合 */
  symbol: string
}

/** 資料源：單位的價格向誰詢問 */
export interface Source {
  /** 用哪一份實作 */
  key: string
  /** 啟用 */
  on: boolean
  /** 順序，由小到大詢問 */
  rank: number
  /** 那一份實作需要的網址 */
  url?: string
  /** 自訂的服務在規格裡宣告的市場 */
  markets?: SourceMarket[]
}

/** 明細：多少東西由一個科目到另一個科目 */
export interface Line {
  /** 流出的那一端的科目的識別 */
  from: string
  /** 流入的那一端的科目的識別 */
  to: string
  /** 流出的數字 */
  amount: number
  /** 流出的單位的代號 */
  unit: string
  /** 流入的數字，沒有填寫時和流出的相同 */
  toAmount?: number
  /** 流入的單位的代號，沒有填寫時和流出的相同 */
  toUnit?: string
  /** 歸帳的日期，沒有填寫時是交易的時間在當地的那一天 */
  on?: string
  /** 標籤 */
  tags?: string[]
}

/** 交易：一次發生的事，同一個時間、同一張單 */
export interface Entry {
  /** 識別 */
  id: string
  /** 錢動的時候，世界時間，寫法是 toISOString 的 */
  at: string
  /** 備註 */
  note: string
  /** 戳記：這一筆關聯到哪一條規則 */
  rule?: string
  /** 明細，一筆以上 */
  lines: Line[]
}

/** 範本的明細：規則的一個階段每一期的明細 */
export interface TemplateLine {
  /** 流出的那一端的科目的識別 */
  from: string
  /** 流入的那一端的科目的識別 */
  to: string
  /** 數字，或算出數字的算式 */
  amount: number | string
  /** 單位的代號 */
  unit: string
  /** 標籤 */
  tags?: string[]
  /** 給後面的明細的算式引用的名字 */
  name?: string
}

/** 規則的一個階段 */
export interface Phase {
  /** 由哪一天起 */
  since: string
  /** 週期，寫法是 RRULE，沒有填寫時這個階段沒有期數 */
  rrule?: string
  /** 範本的明細，一筆以上 */
  lines: TemplateLine[]
  /** 參數的名稱：範本的算式裡要人填寫的值 */
  vars?: string[]
  /** 入帳帶進交易的備註，沒有填寫時是規則的名稱 */
  note?: string
}

/** 規則：會重複發生的交易，整條都沒有週期時是交易範本 */
export interface Rule {
  /** 識別 */
  id: string
  /** 名稱 */
  name: string
  /** 結束的那一天，沒有填寫時沒有結束 */
  until?: string
  /** 階段，照開始日由早到晚 */
  phases: Phase[]
  /** 徽章 */
  badge?: Badge
}

/** 帳本：設定加上每一種東西的清單 */
export interface Ledger extends LedgerSettings {
  /** 科目 */
  nodes: LedgerNode[]
  /** 單位 */
  units: Unit[]
  /** 資料源 */
  sources: Source[]
  /** 交易 */
  entries: Entry[]
  /** 規則 */
  rules: Rule[]
  /** 鏡頭 */
  lenses: Lens[]
}
