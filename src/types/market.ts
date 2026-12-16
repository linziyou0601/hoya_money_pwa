/** 市場：價格、K 棒與候選的問法與回答，記下來的市場，與回答它們的實作 */

import type { Bar } from './fact'
import type { Message } from './message'

/** K 棒一根多長 */
export type BarSpan = 'minute' | 'hour' | 'day' | 'week' | 'month'

/** 以什麼計價：市場上的一樣東西 */
export interface Quote {
  /** 市場 */
  market: string
  /** 那個市場上的代號 */
  symbol: string
}

/** 一天的價格：日期與值，值大於 0 */
export type PricePoint = [string, number]

/** 價格的回答 */
export interface PriceAnswer {
  /** 以什麼計價 */
  quote: Quote
  /** 期間裡每一天的值，加上期間開始以前最近的一筆，照日期排序 */
  values: PricePoint[]
}

/** K 棒的回答 */
export interface BarsAnswer {
  /** 以什麼計價 */
  quote: Quote
  /** 期間裡的每一根，照時間排序 */
  bars: Bar[]
}

/** 候選：市場上的一樣東西與它的名稱 */
export interface Candidate {
  /** 市場 */
  market: string
  /** 代號 */
  symbol: string
  /** 名稱 */
  name: string
}

/** 記下來的市場的一樣東西：每一天的價格 */
export interface KeptMarket {
  /** 市場 */
  market: string
  /** 代號 */
  symbol: string
  /** 以什麼計價 */
  quote: Quote
  /** 每一天的值，照日期排序 */
  values: PricePoint[]
}

/** 帳本計算時讀的市場：價格讀記下來的，K 棒讀打開市場時向資料源問到的，一問就答 */
export interface MarketReader {
  /** 價格：期間裡每一天的值與期間開始以前最近的一筆，沒有時是沒有 */
  price: (market: string, symbol: string, since: string, until: string) => PriceAnswer | undefined
  /** K 棒：問到的每一根，沒有問到時是空的；只讀記下來的市場時沒有 */
  bars?: (market: string, symbol: string) => Bar[]
}

/** 更新記下來的市場時要問的一段：市場上的一樣東西、期間與它的起點 */
export interface KeptAsk extends Quote {
  /** 期間的第一天 */
  since: string
  /** 期間的最後一天 */
  until: string
  /** 起點：這一樣東西要有價格的第一天 */
  start: string
}

/** 向資料源問 K 棒的結果：問到的每一根，問不到時是空的並寫原因 */
export interface BarsReply {
  /** 問到的每一根，照時間排序 */
  bars: Bar[]
  /** 問不到的原因：沒有網路、資料源都答不出來 */
  why?: 'offline' | 'unanswered'
}

/** 向資料源詢問的市場：照資料源的順序問，第一個答得出來的是答案 */
export interface Market {
  /** 價格，每一個資料源都答不出來時是沒有 */
  price: (
    market: string,
    symbol: string,
    since: string,
    until: string,
  ) => Promise<PriceAnswer | undefined>
  /** K 棒，每一個資料源都答不出來時是沒有 */
  bars: (
    market: string,
    symbol: string,
    since: string,
    until: string,
    span: BarSpan,
  ) => Promise<BarsAnswer | undefined>
  /** 候選，沒有時是空的 */
  candidates: (market: string, query: string) => Promise<Candidate[]>
}

/** 資料源的一份實作接上之後交出的問法，答不出來的問法沒有 */
export interface PlugAnswers {
  /** 價格 */
  price?: Market['price']
  /** K 棒 */
  bars?: Market['bars']
  /** 候選 */
  candidates?: Market['candidates']
}

/** 接上一份實作要的值 */
export interface PlugValues {
  /** 網址 */
  url?: string
  /** 金鑰 */
  secret?: string
}

/** 一個市場的宣告：資料源的實作回答它，指數是以 ^ 開頭的代號 */
export interface MarketDef {
  /** 鍵：一個小寫的識別 */
  key: string
  /** 名稱 */
  name: Message
  /** 代號的寫法 */
  symbol: RegExp
  /** 代號的寫法的說明 */
  hint: Message
}

/** 資料源的一份實作 */
export interface Plug {
  /** 宣告的市場：鍵、名稱與代號的寫法 */
  markets: MarketDef[]
  /** 鍵，和資料源的 key 相同 */
  key: string
  /** 帳本裡沒有這一份資料源時的開關 */
  on: boolean
  /** 需要哪幾個值 */
  fields: { url: boolean; secret: boolean }
  /** 接上：網址與金鑰 → 問法 */
  connect: (values: PlugValues) => PlugAnswers
}

/** 接上之後的一份資料源：問法，或接不上的原因 */
export type ConnectedSource =
  | ({ key: string } & PlugAnswers)
  | { key: string; why: 'disabled' | 'missingSecret' | 'missingUrl' | 'unknownPlug' }
