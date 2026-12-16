/** 排好的清單：在照條件排好的清單上二分找一個位置 */

/**
 * 條件成立的最後一個位置的後面：清單由前往後先是條件成立的、後是不成立的，找到第一個不成立的位置。
 * @param count 清單的長度
 * @param holds 第幾個位置條件成立
 * @returns 第一個不成立的位置，都成立時是長度
 */
export function partitionPoint(count: number, holds: (i: number) => boolean): number {
  let lo = 0
  let hi = count
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (holds(mid)) lo = mid + 1
    else hi = mid
  }
  return lo
}
