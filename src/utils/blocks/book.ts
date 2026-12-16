/** 書的步驟：一頁的編號一步一步出現，往下一步、往回一步與翻頁之後從哪一步開始，一頁照走到的步驟切成插圖前後的幾段，翻頁的一排 */

import type { BookMove, BookPager, BookParts, BookView } from '@/types/page'
import type { Section } from '@/types/sections'

/**
 * 進到一頁時的第一步：有編號時是第 1 步，沒有編號時是 0，整頁一次顯示。
 * @param steps 這一頁有幾步
 * @returns 第幾步
 */
export function firstStep(steps: number): number {
  return steps > 0 ? 1 : 0
}

/**
 * 翻頁之後從哪一步開始：往後翻與跳到一頁時是第一步，往回翻時是那一頁的最後一步。
 * @param steps 那一頁有幾步
 * @param to 往前或往後
 * @returns 第幾步
 */
export function landStep(steps: number, to: 'back' | 'on'): number {
  return to === 'back' ? steps : firstStep(steps)
}

/**
 * 往下一步：這一頁還有下一步時是下一步，走完時翻到下一頁。
 * @param step 現在第幾步
 * @param steps 這一頁有幾步
 * @returns 同一頁的下一步或翻到下一頁
 */
export function stepOn(step: number, steps: number): BookMove {
  return step < steps ? { kind: 'step', step: step + 1 } : { kind: 'turn', to: 'on' }
}

/**
 * 往回一步：第一步之後退一步，第一步再往回翻回上一頁。
 * @param step 現在第幾步
 * @returns 同一頁的上一步或翻回上一頁
 */
export function stepBack(step: number): BookMove {
  return step > 1 ? { kind: 'step', step: step - 1 } : { kind: 'turn', to: 'back' }
}

/**
 * 一頁照走到的步驟切成三塊：說明的列裡正在走的那一步與滑過的那一列是選取的，還沒走到的淡掉；手機最下面只放正在走的那一列，走完最後一步時加上提示。
 * @param body 這一頁的每一段
 * @param keys 插圖上每一個記號對著的鍵，照編號
 * @param step 走到第幾步
 * @param lit 滑過而亮起的記號對著的鍵，沒有時是沒有
 * @returns 插圖前面、後面與手機最下面的每一段
 */
export function splitPage(
  body: Section[],
  keys: string[],
  step: number,
  lit: string | undefined,
): BookParts {
  const marked = body.map((s): Section =>
    s.ui === 'list'
      ? {
          ...s,
          rows: s.rows.map((r) => {
            const n = keys.indexOf(r.key) + 1
            if (!n) return r
            if (n === step || r.key === lit) return { ...r, selected: true }
            return n > step ? { ...r, away: true } : r
          }),
        }
      : s,
  )
  const at = marked.findIndex((s) => s.ui === 'figure')
  const after = at < 0 ? [] : marked.slice(at + 1)
  const tips = after.filter((s) => s.ui !== 'list')
  const now = after.flatMap((s): Section[] =>
    s.ui === 'list' ? [{ ...s, rows: s.rows.filter((r) => r.key === keys[step - 1]) }] : [],
  )
  return {
    after,
    before: at < 0 ? marked : marked.slice(0, at),
    foot: [
      ...now.filter((s) => s.ui === 'list' && s.rows.length),
      ...(step >= keys.length ? tips : []),
    ],
  }
}

/**
 * 翻頁的一排：左右對稱，還有上一步、下一步時寫步，其餘寫上一頁、下一頁，走到整本的頭或尾的那一邊停用。
 * @param book 這一頁的書
 * @param step 走到第幾步
 * @param steps 這一頁有幾步
 * @returns 兩邊的名稱與停用、步驟點
 */
export function pagerOf(book: BookView, step: number, steps: number): BookPager {
  const back = step > 1
  const on = step < steps
  return {
    next: on ? book.stepNext : book.pageNext,
    nextOff: !on && !book.next,
    prev: back ? book.stepPrev : book.pagePrev,
    prevOff: !back && !book.prev,
    step,
    steps,
  }
}
