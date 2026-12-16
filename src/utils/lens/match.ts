/** 篩選：看一筆事實答是或否，篩選的每一個鍵都要成立，與篩選裡一個鍵寫的每一個值 */

import type { Book } from '@/types/book'
import type { Matchable } from '@/types/fact'
import type { Where } from '@/types/lens'

import { SPEC } from '@/constants/lens'
import { message, MessageError } from '@/utils/ledger/message'

/** 把幾個篩選合起來的鍵：每一個成立、任一個成立與不成立 */
const COMBINATORS = ['all', 'any', 'not']

/**
 * 判斷一個字是篩選的鍵。
 * @param key 字
 * @returns 是篩選的鍵時是 true
 */
function isWhereKey(key: string): key is keyof Where {
  return COMBINATORS.includes(key) || Object.hasOwn(SPEC.where, key)
}

/**
 * 一個鍵對一筆事實成立了沒有。
 * @param book 帳本的書
 * @param where 篩選
 * @param key 鍵
 * @param fact 事實
 * @returns 成立時是 true
 */
function matchKey(book: Book, where: Where, key: keyof Where, fact: Matchable): boolean {
  // 組合：每一個、任何一個、不成立
  if (key === 'all') return (where.all ?? []).every((w) => isMatch(book, w, fact))
  if (key === 'any') return (where.any ?? []).some((w) => isMatch(book, w, fact))
  if (key === 'not') return !isMatch(book, where.not, fact)

  // K 棒只看單位，別的鏡頭的結果只看用途與識別
  if (fact.src === 'bars') return key === 'units' && (where.units ?? []).includes(fact.unit)
  if (fact.src === 'results') {
    if (key === 'shows') return (where.shows ?? []).includes(fact.show)
    return key === 'lenses' && (where.lenses ?? []).includes(fact.lens)
  }

  // 明細與預計的一端
  switch (key) {
    case 'against':
      return book.under(fact.other, where.against ?? [])
    case 'amount': {
      const [lo, hi] = where.amount ?? []
      const size = Math.abs(fact.amount)
      return typeof lo === 'number' && typeof hi === 'number' && size >= lo && size <= hi
    }
    case 'held':
      return book.isHeld(fact.node) === where.held
    case 'kinds':
      return (where.kinds ?? []).includes(fact.kind)
    case 'lenses':
    case 'shows':
      return false
    case 'rules':
      return fact.rule !== undefined && (where.rules ?? []).includes(fact.rule)
    case 'tags':
      return fact.tags.some((tag) => (where.tags ?? []).includes(tag))
    case 'text':
      return (where.text ?? []).some((text) => fact.note.includes(text))
    case 'under':
      return book.under(fact.node, where.under ?? [])
    case 'units':
      return (where.units ?? []).includes(fact.unit)
  }
}

/**
 * 一筆事實在篩選裡留不留下：每一個鍵都要成立。
 * @param book 帳本的書
 * @param where 篩選
 * @param fact 事實
 * @returns 留下時是 true，沒有篩選時是 true
 * @throws 篩選裡有清單以外的鍵時
 */
export function isMatch(book: Book, where: Where | undefined, fact: Matchable): boolean {
  if (!where) return true
  return Object.keys(where).every((key) => {
    if (!isWhereKey(key)) throw new MessageError(message('problems.whereKeyUnknown', { key }))
    return matchKey(book, where, key, fact)
  })
}

/**
 * 篩選裡一個鍵寫的每一個值，含 all、any 與 not 裡面的。
 * @param where 篩選，沒有填寫時是沒有篩選
 * @param key 篩選的鍵
 * @returns 每一個值，沒有篩選或沒有寫這個鍵時是空的
 */
export function whereValues(where: Where | undefined, key: 'lenses' | 'shows' | 'under'): string[] {
  if (!where) return []
  return [
    ...(where[key] ?? []),
    ...(where.all ?? []).flatMap((w) => whereValues(w, key)),
    ...(where.any ?? []).flatMap((w) => whereValues(w, key)),
    ...whereValues(where.not, key),
  ]
}
