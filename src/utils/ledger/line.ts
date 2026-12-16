/** 明細的操作：記帳時把一筆明細分攤到幾個月、把幾筆明細合併成一筆，數字以最小單位的整數計算 */

import type { Line } from '@/types/ledger'

import { shares, total } from './minor'

/**
 * 分攤：流出與流入的數字各自平分到自己單位的小數位數，差額在最後一期，每一期的歸帳的日期是那個月的 1 號，其餘欄位照原來的。
 * @param line 明細
 * @param first 第一期的月份，寫成 YYYY-MM
 * @param n 期數，1 以上的整數
 * @param decimalsOf 單位的代號 → 小數位數
 * @returns 每一期的明細，數字不在最小單位上、單位沒有小數位數或期數不合格時是沒有
 */
export function spread(
  line: Line,
  first: string,
  n: number,
  decimalsOf: (code: string) => number | undefined,
): Line[] | undefined {
  const [firstYear = NaN, firstMonth = NaN] = first.split('-').map(Number)
  const outDecimals = decimalsOf(line.unit)
  const inDecimals = decimalsOf(line.toUnit ?? line.unit)

  // 兩邊各自平分
  const outShares = outDecimals === undefined ? undefined : shares(line.amount, n, outDecimals)
  const inShares =
    line.toAmount === undefined || inDecimals === undefined
      ? undefined
      : shares(line.toAmount, n, inDecimals)
  if (!outShares || (line.toAmount !== undefined && !inShares)) return undefined

  // 每一期是第一期之後的第幾個月的 1 號
  return outShares.map((x, i) => {
    const month = ((firstMonth - 1 + i) % 12) + 1
    const year = firstYear + Math.floor((firstMonth - 1 + i) / 12)
    const into = inShares?.[i]
    return {
      ...line,
      amount: x,
      ...(into === undefined ? {} : { toAmount: into }),
      on: `${year}-${String(month).padStart(2, '0')}-01`,
    }
  })
}

/**
 * 合併：兩端、單位、標籤都相同的幾筆加成一筆，數字相加，歸帳的日期取第一筆的。
 * @param lines 明細
 * @param decimalsOf 單位的代號 → 小數位數
 * @returns 合併的明細，沒有明細、有一筆不同、數字不在最小單位上或合計超過上限時是沒有
 */
export function merge(
  lines: Line[],
  decimalsOf: (code: string) => number | undefined,
): Line | undefined {
  const key = (l: Line): string =>
    JSON.stringify([l.from, l.to, l.unit, l.toUnit, [...(l.tags ?? [])].sort()])
  const head = lines[0]
  if (!head || lines.some((l) => key(l) !== key(head))) return undefined

  // 兩邊各自相加
  const outDecimals = decimalsOf(head.unit)
  const inDecimals = decimalsOf(head.toUnit ?? head.unit)
  const out =
    outDecimals === undefined
      ? undefined
      : total(
          lines.map((l) => l.amount),
          outDecimals,
        )
  const into =
    head.toAmount === undefined || inDecimals === undefined
      ? undefined
      : total(
          lines.map((l) => l.toAmount ?? l.amount),
          inDecimals,
        )
  if (out === undefined || (head.toAmount !== undefined && into === undefined)) return undefined
  return { ...head, amount: out, ...(into === undefined ? {} : { toAmount: into }) }
}
