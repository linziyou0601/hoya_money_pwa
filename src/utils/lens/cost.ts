/** 成本：一個科目裡一個單位的移動平均成本，取得的每一筆看成要看的單位，減少時照比例減少 */

import type { Book } from '@/types/book'
import type { LineFact } from '@/types/fact'

import { minus, over, plus, times } from '@/utils/ledger/decimal'

/**
 * 移動平均成本：取得的每一筆照明細上離要看的單位最近的數字與那一天的換算加起來，減少時照減少的比例減少，數量歸零以後由 0 重新開始。
 * @param book 帳本的書
 * @param lines 每一筆明細的兩端
 * @param node 科目的識別
 * @param unit 單位的代號
 * @param until 到第幾天為止，含那一天
 * @param view 要看的單位的代號
 * @returns 成本，查不到價格時是 NaN
 */
export function costOf(
  book: Book,
  lines: LineFact[],
  node: string,
  unit: string,
  until: number,
  view: string,
): number {
  const facts = lines
    .filter((f) => f.node === node && f.unit === unit && f.dayNumber <= until)
    .sort((a, c) => a.dayNumber - c.dayNumber || a.time - c.time)

  // 取得的加上它看成要看的單位的數字，減少的照比例減少
  let quantity = 0
  let cost = 0
  for (const f of facts) {
    if (f.amount > 0) {
      cost = plus(cost, book.valueIn(f, view))
      quantity = plus(quantity, f.amount)
    } else {
      const out = -f.amount
      cost = quantity > 0 ? times(cost, Math.max(0, minus(1, over(out, quantity)))) : 0
      quantity = minus(quantity, out)
    }
  }
  return cost
}
