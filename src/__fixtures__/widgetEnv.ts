/** 測試用的元件的環境：虛構的帳本與市場，時區台北，今天 2026-12-07，字照正體中文；與比對元件的屬性用的小工具 */

import type { Ledger } from '@/types/ledger'
import type { Env } from '@/types/widgets'

import { dayNumber, dayText } from '@/utils/ledger/date'
import { envOf } from '@/utils/widgets/shared'
import { periodsOf } from '@/utils/write/rule'

import { say } from './say'
import { lensLedger, lensMarket, TODAY, TZ } from './smallLedger'

/** 現在：今天的當地中午 */
export const NOW = '2026-12-07T04:00:00.000Z'

/**
 * 元件的環境。
 * @param ledger 帳本，沒有時是虛構的帳本
 * @param today 今天，沒有時是 2026-12-07
 * @returns 環境
 */
export function widgetEnv(ledger: Ledger = lensLedger(), today: string = TODAY): Env {
  return envOf(ledger, { market: lensMarket(), now: NOW, today, tz: TZ }, {}, say, 'zh-TW')
}

/**
 * 比對用的樣子：寫成 JSON 再讀回來，金額前後看不見的隔離符號去掉，沒有值的欄位不見、NaN 是 null。
 * @param value 任何值
 * @returns 讀回來的值
 */
export function seen(value: unknown): unknown {
  const text = JSON.stringify(value)
  return text === undefined ? undefined : JSON.parse(text.replace(/[⁨⁩]/g, ''))
}

/**
 * 一列上看得到的那幾樣：名稱、說明、數字或字、標籤的名稱或數字下面的字，沒有的是 null。
 * @param row 列的屬性
 * @param row.name 名稱
 * @param row.note 說明
 * @param row.amount 數字
 * @param row.value 字
 * @param row.chips 標籤
 * @param row.minor 數字下面的字
 * @returns 比對用的樣子
 */
export function face(row: {
  name: string
  note?: string
  amount?: unknown
  value?: string
  chips?: Array<{ name: string }>
  minor?: string
}): unknown {
  return seen([
    row.name,
    row.note ?? null,
    row.amount ?? row.value ?? null,
    row.chips ? row.chips.map((c) => c.name) : (row.minor ?? null),
  ])
}

/**
 * 一個週期照核心展開的日子：規則由 2027-01-01 起，看到 2027-12-31。
 * @param env 環境
 * @param rrule 週期
 * @returns 每一期的日
 */
export function cycleDays(env: Env, rrule: string): string[] {
  const end = dayNumber('2027-12-31')
  const rule = {
    id: 'c',
    name: 'c',
    phases: [
      {
        lines: [{ amount: 1, from: 'bankA', to: 'food', unit: 'TWD' }],
        rrule,
        since: '2027-01-01',
      },
    ],
  }
  return periodsOf(env.book, rule, dayNumber('2026-12-01'), end)
    .filter((p) => p.dayNumber <= end)
    .map((p) => dayText(p.dayNumber))
}
