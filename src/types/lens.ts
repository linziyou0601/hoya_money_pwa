/** 鏡頭：讀取哪些事實、怎麼篩選、期間、分組與分段、每一段算什麼、和什麼比較，事實上的欄位與一段裡的量的名稱，與算式的語法樹 */

import type { Badge } from './ledger'
import type { MessageKey } from './message'

/** 參數：帶參數的鏡頭裡還沒給的值，寫成 $ 開頭的名稱 */
export type ParamRef = `$${string}`

/** 明細的種類：流入、流出、轉移、兌換、重新歸類 */
export type LineKind = 'inflow' | 'outflow' | 'transfer' | 'exchange' | 'regroup'

/** 日曆的粒度 */
export type Grain = 'day' | 'week' | 'month' | 'year'

/** 等級：良好、注意、嚴重、危急，neutral 是沒有等級 */
export type Level = 'good' | 'warning' | 'serious' | 'critical' | 'neutral'

/** 事實的來源：明細、預計的明細、K 棒、別的鏡頭的結果 */
export type SourceName = 'lines' | 'dues' | 'bars' | 'results'

/** 鏡頭的參數是哪一種東西：寫法的檢查照它，指到別的東西的參數分成取用與比對 */
export type ParamKind =
  | 'bool'
  | 'day'
  | 'grain'
  | 'int'
  | 'kind'
  | 'lens'
  | 'lensIn'
  | 'node'
  | 'num'
  | 'rrule'
  | 'rule'
  | 'show'
  | 'tag'
  | 'text'
  | 'unit'
  | 'unitOf'

/** 篩選：留下哪些事實，鍵之間都要成立 */
export interface Where {
  /** 每一個都成立 */
  all?: Where[]
  /** 任何一個成立 */
  any?: Where[]
  /** 不成立 */
  not?: Where
  /** 這一端的科目在這幾個科目底下 */
  under?: string[]
  /** 另一端的科目在這幾個科目底下 */
  against?: string[]
  /** 這一端的科目是持有的科目 */
  held?: boolean | ParamRef
  /** 有這幾個標籤裡的任何一個 */
  tags?: string[]
  /** 單位的代號是這幾個裡的一個 */
  units?: string[]
  /** 明細的種類是這幾種裡的一種 */
  kinds?: LineKind[]
  /** 交易的戳記是這幾條規則裡的一條 */
  rules?: string[]
  /** 備註含這幾段字裡的任何一段 */
  text?: string[]
  /** 數字的絕對值在下限與上限之間，含兩端 */
  amount?: [number | ParamRef, number | ParamRef]
  /** 結果的用途是這幾種裡的一種 */
  shows?: string[]
  /** 結果是這幾個鏡頭裡的一個 */
  lenses?: string[]
}

/** 幾個粒度：由今天往前或往後 */
export interface GrainSpan {
  /** 幾個 */
  n: number | ParamRef
  /** 粒度 */
  unit: Grain
}

/** 期間 */
export interface DateSpan {
  /** 第一天 */
  since: string
  /** 最後一天 */
  until: string
}

/** 期間：一段時間的寫法 */
export type Range =
  | { all: Record<string, never> }
  | { span: DateSpan }
  | { last: GrainSpan }
  | { next: GrainSpan }
  | { after: { lens: string; n: number | ParamRef; unit: Grain } }

/** 分組或分段的鍵：沒有參數的是名稱，有參數的是只有一個鍵的物件；level 沒有寫層數時取帳本的設定 */
export type ByKey =
  | 'level'
  | 'node'
  | 'tag'
  | 'unit'
  | 'kind'
  | 'entry'
  | Grain
  | { level: number | ParamRef }
  | { every: { rrule: string; since: string } }

/** 條件與等級：算式成立時是那一個等級 */
export type Test = [string, Level]

/** 鏡頭：一份存下來的定義 */
export interface Lens {
  /** 識別，內建的以 @ 開頭 */
  id: string
  /** 名稱 */
  name: string
  /** 來源的名稱，或一個鏡頭的識別，沒有填寫時是明細 */
  from?: string | string[]
  /** 篩選，沒有填寫時全部留下 */
  where?: Where
  /** 期間，沒有填寫時是 all */
  range?: Range
  /** 金額與目標值的單位的代號 */
  in: string
  /** 分組與分段的鍵，沒有填寫時不分組、整個期間一段 */
  by?: ByKey[]
  /** 每一段算什麼：一句算式，或欄的名稱對算式 */
  take: string | Record<string, string>
  /** 在一段一段的值上接著計算：每一步是欄的名稱對算式 */
  then?: Array<Record<string, string>>
  /** 目標值：一個數字，或列的識別或日期對數字 */
  aim?: number | Record<string, number> | ParamRef
  /** 條件與等級，採用第一個成立的 */
  test?: Test[]
  /** 用途 */
  show?: string
  /** 徽章 */
  badge?: Badge
}

/** 內建的鏡頭：名稱是語系的鍵，其餘和鏡頭相同 */
export type BuiltinLens = Omit<Lens, 'name'> & {
  /** 名稱的語系的鍵 */
  name: MessageKey
}

/** 開一本新的帳時種進去的可選的鏡頭：單位照帳本的歸帳單位，名稱是語系的鍵 */
export type SeedLens = Omit<BuiltinLens, 'in'>

/** 算式的運算子 */
export type Operator = '+' | '-' | '*' | '/' | '<' | '<=' | '>' | '>=' | '==' | '!=' | 'and' | 'or'

/** 算式的語法樹 */
export type FormulaTree =
  | { kind: 'number'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'name'; name: string; at: number }
  | { kind: 'call'; name: string; args: FormulaTree[]; at: number }
  | { kind: 'binary'; operator: Operator; left: FormulaTree; right: FormulaTree }
  | { kind: 'negate'; operand: FormulaTree }
  | { kind: 'not'; operand: FormulaTree }

/** 事實上的欄位的名稱：算式讀事實時可以用的名稱 */
export type FactName =
  'amount' | 'open' | 'high' | 'low' | 'close' | 'volume' | 'result' | 'passed' | 'day'

/** 一段裡可以用的量的名稱：目標值、天數、過了幾天、還剩幾天 */
export type CellName = 'aim' | 'days' | 'elapsed' | 'left'

/** 算式的值：一個數字、一段一個的序列，或只用來指名的字串 */
export type FormulaValue = number | number[] | string

/** 值的種類：金額依求值的單位換算，數量與數不換算 */
export type ValueKind = 'money' | 'quantity' | 'number' | 'unknown'
