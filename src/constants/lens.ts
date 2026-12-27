/** 鏡頭的寫法：存下來的鍵、事實的來源、分段與分組的鍵、內建的鏡頭共用的篩選，與每一個參數是哪一種東西 */

import type {
  ByKey,
  Grain,
  Level,
  LineKind,
  ParamKind,
  SourceName,
  Test,
  Where,
} from '@/types/lens'

/** 鏡頭裡由人填寫的鍵，順序是讀取、篩選、期間、單位、分組、算什麼、接著計算、目標值、條件與用途 */
export const LENS_KEYS: Array<
  'aim' | 'by' | 'from' | 'in' | 'range' | 'show' | 'take' | 'test' | 'then' | 'where'
> = ['from', 'where', 'range', 'in', 'by', 'take', 'then', 'aim', 'test', 'show']

/** 事實的來源 */
export const SOURCES: SourceName[] = ['lines', 'dues', 'bars', 'results']

/** 日曆的粒度，由小到大 */
export const GRAINS: Grain[] = ['day', 'week', 'month', 'year']

/** 明細的種類 */
export const LINE_KINDS: LineKind[] = ['inflow', 'outflow', 'transfer', 'exchange', 'regroup']

/** 分段的鍵：日曆的粒度、every 照週期一期一段、entry 一筆交易一段，一個鏡頭最多一個 */
export const CUT_KEYS: Array<Grain | 'entry' | 'every'> = [...GRAINS, 'every', 'entry']

/** 分組與分段的鍵裡不帶參數的名稱，every 要帶週期所以不在裡面 */
export const BY_NAMES: Array<Extract<ByKey, string>> = [
  'level',
  'node',
  'tag',
  'unit',
  'kind',
  'entry',
  ...GRAINS,
]

/** 等級由重到輕，neutral 與沒有等級的不算 */
export const SEVERITY: Level[] = ['critical', 'serious', 'warning', 'good']

/** 預算的判定：超過目標值是危急，到八成是注意，其餘良好；鏡頭表單的「不超過目標值」照這一份辨認 */
export const BUDGET_TEST: Test[] = [
  ['value > aim', 'critical'],
  ['value >= aim * 0.8', 'warning'],
  ['1', 'good'],
]

/** 內建的鏡頭、成就卡與種子的鏡頭共用的篩選：持有的科目、持有的科目的流入與流出、收支那一側的流入與流出、支出、收入、持有的科目之間的兌換；每一次呼叫交出新的物件，不共用參考 */
export const WHERES = {
  exchange: (): Where => ({ all: [{ held: true }, { kinds: ['exchange'] }] }),
  flow: (): Where => ({ all: [{ held: true }, { kinds: ['inflow', 'outflow'] }] }),
  held: (): Where => ({ held: true }),
  income: (): Where => ({ all: [{ held: false }, { kinds: ['inflow'] }] }),
  pnl: (): Where => ({ all: [{ held: false }, { kinds: ['inflow', 'outflow'] }] }),
  spend: (): Where => ({ all: [{ held: false }, { kinds: ['outflow'] }] }),
}

/** 合計的函式的名稱：算式裡只能在 take 與 test 用 */
export const AGG_NAMES: string[] = [
  'sum',
  'quantity',
  'count',
  'entries',
  'balance',
  'worth',
  'cost',
  'result',
  'aim',
]

/**
 * 每一個參數是哪一種東西。清單寫成 [種類]，成對的寫成 [種類, 種類]，沒有參數的寫 null。
 * call 是算式裡指名的參數：函式的第幾個參數是哪一種。
 */
export const SPEC: {
  by: Record<string, Record<string, ParamKind> | ParamKind | null>
  call: Record<string, Array<[number, ParamKind]>>
  range: Record<string, Record<string, ParamKind>>
  where: Record<Exclude<keyof Where, 'all' | 'any' | 'not'>, ParamKind | ParamKind[]>
} = {
  by: {
    node: null,
    level: 'int',
    tag: null,
    unit: null,
    kind: null,
    entry: null,
    day: null,
    week: null,
    month: null,
    year: null,
    every: { rrule: 'rrule', since: 'day' },
  },
  call: { result: [[0, 'lens']], aim: [[0, 'lens']], asif: [[2, 'unitOf']] },
  range: {
    all: {},
    span: { since: 'day', until: 'day' },
    last: { n: 'int', unit: 'grain' },
    next: { n: 'int', unit: 'grain' },
    after: { lens: 'lens', n: 'int', unit: 'grain' },
  },
  where: {
    under: ['node'],
    against: ['node'],
    held: 'bool',
    tags: ['tag'],
    units: ['unit'],
    kinds: ['kind'],
    rules: ['rule'],
    text: ['text'],
    amount: ['num', 'num'],
    shows: ['show'],
    lenses: ['lensIn'],
  },
}

/** 分組與分段的鍵 */
export const BY_KEYS: string[] = Object.keys(SPEC.by)
