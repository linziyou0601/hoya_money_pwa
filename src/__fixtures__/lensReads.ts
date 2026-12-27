/** 測試用的鏡頭的讀法：一個物件裡出現過的鍵、帳本特有的篩選的鍵與指名了帳本特有的東西的鍵，與一個鏡頭讀到的別的鏡頭，內建的鏡頭與成就卡的測試用它檢查 */

import type { BuiltinLens } from '@/types/lens'

/** 帳本特有的篩選的鍵：科目、單位、標籤、規則與備註，只有那一本帳讀得懂 */
export const LEDGER_SPECIFIC = ['under', 'against', 'tags', 'units', 'rules', 'text']

/**
 * 一個物件裡出現過的每一個鍵，含裡面的物件與清單。
 * @param value 物件、清單或值
 * @returns 每一個鍵
 */
export function keysIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysIn)
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysIn(inner)])
}

/**
 * 篩選裡指名了帳本特有的東西的鍵，含裡面的篩選：帳本特有的鍵的值都是參數時不算，參數在求值時由呼叫的地方給。
 * @param value 篩選或它的一部分
 * @returns 每一個指名了的鍵
 */
export function namedIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(namedIn)
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, inner]) => {
    const params = [inner].flat().every((v) => typeof v === 'string' && v.startsWith('$'))
    return [...(LEDGER_SPECIFIC.includes(key) && !params ? [key] : []), ...namedIn(inner)]
  })
}

/**
 * 一個鏡頭讀到的別的鏡頭的識別：篩選的 lenses、期間的 after 與算式裡的 result、aim。
 * @param lens 鏡頭
 * @returns 識別
 */
export function readLensesOf(lens: BuiltinLens): string[] {
  const where = JSON.stringify(lens.where ?? {})
  const listed = [...where.matchAll(/"lenses":\[([^\]]*)\]/g)].flatMap((m) =>
    [...(m[1] ?? '').matchAll(/"(@\w+)"/g)].map((x) => x[1] ?? ''),
  )
  const called = [
    ...JSON.stringify([lens.take, lens.then, lens.test]).matchAll(
      /(?:result|aim)\(\\"(@\w+)\\"\)/g,
    ),
  ]
  const after = lens.range && 'after' in lens.range ? [lens.range.after.lens] : []
  return [...listed, ...called.map((m) => m[1] ?? ''), ...after]
}
