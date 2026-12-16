/** 過帳：一筆明細記到流出與流入的科目，交出到那一端與從那一端，一本書過帳一次 */

import type { Book } from '@/types/book'
import type { LineFact } from '@/types/fact'
import type { Entry, Line } from '@/types/ledger'

import { dayNumber, dayText } from './date'

/** 帳本的書 → 過帳的結果 */
const posted = new WeakMap<Book, LineFact[]>()

/**
 * 一筆明細的兩端：持有的科目那一端算交易發生的那一天，來去的理由那一端算歸帳的日期。
 * @param book 帳本的書
 * @param entry 交易
 * @param line 那一筆交易的一筆明細
 * @returns 到那一端與從那一端，另一端的數字帶著這一端的正負
 */
export function endsOf(book: Book, entry: Entry, line: Line): [LineFact, LineFact] {
  const happened = dayNumber(book.dayOf(entry.at))
  const toAmount = line.toAmount ?? line.amount
  const toUnit = line.toUnit ?? line.unit

  // 一端：數字、單位與另一端的數字、單位
  const end = (
    node: string,
    other: string,
    amount: number,
    unit: string,
    otherAmount: number,
    otherUnit: string,
  ): LineFact => {
    const day = !book.isHeld(node) && line.on ? dayNumber(line.on) : happened
    return {
      amount,
      at: entry.at,
      day: dayText(day),
      dayNumber: day,
      entry: entry.id,
      kind: book.kindOf(line),
      node,
      note: entry.note || '',
      other,
      otherAmount,
      otherUnit,
      rule: entry.rule,
      src: 'lines',
      tags: line.tags ?? [],
      time: Date.parse(entry.at),
      unit,
    }
  }
  return [
    end(line.to, line.from, toAmount, toUnit, line.amount, line.unit),
    end(line.from, line.to, -line.amount, line.unit, -toAmount, toUnit),
  ]
}

/**
 * 整本帳本的每一筆明細過帳。
 * @param book 帳本的書
 * @returns 每一筆明細的到那一端與從那一端，照帳本裡的順序
 */
export function linesFacts(book: Book): LineFact[] {
  let facts = posted.get(book)
  if (!facts) {
    facts = book.ledger.entries.flatMap((e) => e.lines.flatMap((l) => endsOf(book, e, l)))
    posted.set(book, facts)
  }
  return facts
}
