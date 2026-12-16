/** 梯子：一把尺的幾種讀法，資產讀成格數、淨值讀成時代、值讀成到過的門檻與級距 */

import type { Ladder } from '@/types/world'

import { minus, over, times } from '@/utils/ledger/decimal'

/** 級距的倍數：1、2、5、10、20、50 … */
const RUNG_STEPS = [1, 2, 5]

/**
 * 守得住的級數：起點乘上緩衝不超過那個淨值的有幾級，恰好相等時守得住。
 * @param worth 淨值
 * @param ladder 梯子
 * @param buffer 緩衝，0 到 1
 * @returns 級數
 */
function heldAt(worth: number, ladder: Ladder, buffer: number): number {
  let n = 0
  while (times(thresholdAt(ladder, n), buffer) <= worth) n++
  return n
}

/**
 * 第幾個門檻的值：起點、起點的二倍、五倍、十倍 …
 * @param ladder 梯子
 * @param i 第幾個，由 0 起
 * @returns 門檻的值
 */
export function thresholdAt(ladder: Ladder, i: number): number {
  const steps = ladder.steps
  const step = steps[i % steps.length] ?? 1
  const first = steps[0] ?? 1
  return ((ladder.base * step) / first) * 10 ** Math.floor(i / steps.length)
}

/**
 * 級距：不超過一個數的每一個 1、2、5 乘上 10 的次方。
 * @param x 數
 * @returns 每一個門檻，由小到大，x 小於 1 時是空的
 */
export function rungs(x: number): number[] {
  const out: number[] = []
  for (let e = 0; ; e++) {
    for (const m of RUNG_STEPS) {
      const t = m * 10 ** e
      if (t > x) return out
      out.push(t)
    }
  }
}

/**
 * 到過的門檻：不超過一個值的每一個門檻。
 * @param value 值
 * @param ladder 梯子
 * @returns 每一個門檻，由小到大，比起點小時是空的
 */
export function passed(value: number, ladder: Ladder): number[] {
  const out: number[] = []
  for (let i = 0; thresholdAt(ladder, i) <= value; i++) out.push(thresholdAt(ladder, i))
  return out
}

/**
 * 格數：每一級一格是那一級的起點除以 per，格數接在上一級後面。
 * @param value 資產
 * @param ladder 梯子
 * @returns 格數、下一格要多少、這一格走了幾成，資產小於或等於 0 時是 0 格
 */
export function cellsOf(
  value: number,
  ladder: Ladder,
): { cells: number; cost: number; progress: number } {
  if (!(value > 0)) return { cells: 0, cost: ladder.base / ladder.per, progress: 0 }
  let cells = 0
  for (let i = -1; ; i++) {
    const lo = i < 0 ? 0 : thresholdAt(ladder, i)
    const hi = thresholdAt(ladder, i + 1)
    const cost = (i < 0 ? ladder.base : lo) / ladder.per
    if (value < hi) {
      // 這一級裡走了幾格：格數乘上一格的大小不超過走進這一級的量，用十進位比
      const into = minus(value, lo)
      let n = Math.floor(over(into, cost))
      while (times(n, cost) > into) n--
      while (times(n + 1, cost) <= into) n++
      return { cells: cells + n, cost, progress: over(minus(into, times(n, cost)), cost) }
    }
    cells += (hi - lo) / cost
  }
}

/**
 * 時代：升級看有沒有到那一級的起點，退級要跌破起點乘上緩衝。
 * @param series 每個月底的淨值
 * @param ladder 梯子
 * @param buffer 緩衝，0 到 1
 * @returns 每個月的時代
 */
export function eraOf(series: number[], ladder: Ladder, buffer: number): number[] {
  let previous = 0
  return series.map((worth) => {
    previous = Math.max(
      passed(worth, ladder).length,
      Math.min(previous, heldAt(worth, ladder, buffer)),
    )
    return previous
  })
}
