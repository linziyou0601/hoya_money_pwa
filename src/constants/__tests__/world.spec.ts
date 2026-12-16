/** world.ts 的測試：島嶼幣、梯子的級距、配置的預設的範圍、內建的任務的開啟與獎勵、建築與船的門檻與不讓出的範圍 */

import { describe, expect, it } from 'vitest'

import { exampleLedger, worldInput } from '@/__fixtures__/smallWorld'
import { techOf } from '@/utils/world/tech'

import { BUILTIN } from '../builtinLenses'
import { CARDS } from '../cards'
import { KEEPER_PROPS } from '../screen'
import {
  BOAT_TIERS,
  BUILDING_TIERS,
  COIN,
  COIN_DECIMALS,
  CONFIG,
  LADDER,
  NO_INSET,
  TASKS,
} from '../world'

describe('world.ts', () => {
  it('島嶼幣 → 一個大寫的單位的代號，小數位數是 0 以上的整數', () => {
    expect(COIN).toMatch(/^[A-Z]+$/)
    expect(Number.isInteger(COIN_DECIMALS) && COIN_DECIMALS >= 0).toBe(true)
  })

  it('梯子的起點與一格 → 都是正整數', () => {
    expect(Number.isInteger(LADDER.base)).toBe(true)
    expect(LADDER.base).toBeGreaterThan(0)
    expect(Number.isInteger(LADDER.per)).toBe(true)
    expect(LADDER.per).toBeGreaterThan(0)
  })

  it('梯子一輪的倍數 → 由 1 開始，由小到大，都小於 10', () => {
    expect(LADDER.steps[0]).toBe(1)
    expect(LADDER.steps).toEqual([...LADDER.steps].sort((a, b) => a - b))
    expect(new Set(LADDER.steps).size).toBe(LADDER.steps.length)
    expect(Math.max(...LADDER.steps)).toBeLessThan(10)
  })

  it('梯子的第一個門檻 → 切成一格之後仍是整數', () => {
    expect(LADDER.base % LADDER.per).toBe(0)
  })

  it('時代退一級的比例 → 在 0 到 1 之間，不含兩端', () => {
    expect(CONFIG.buffer).toBeGreaterThan(0)
    expect(CONFIG.buffer).toBeLessThan(1)
  })

  it('迷霧的天數與財務自由的月數 → 都是正整數', () => {
    expect(Number.isInteger(CONFIG.fogDays)).toBe(true)
    expect(CONFIG.fogDays).toBeGreaterThan(0)
    expect(Number.isInteger(CONFIG.freedom)).toBe(true)
    expect(CONFIG.freedom).toBeGreaterThan(0)
  })

  it('不讓出的範圍 → 四邊都是 0', () => {
    expect(NO_INSET).toEqual({ bottom: 0, left: 0, right: 0, top: 0 })
  })

  it('建築與船的門檻 → 都是正數，由小到大', () => {
    for (const tiers of [BUILDING_TIERS, BOAT_TIERS]) {
      expect(tiers.every((t) => t > 0)).toBe(true)
      expect(tiers).toEqual([...tiers].sort((a, b) => a - b))
    }
  })

  it('內建的任務 → 每一個用途是任務的內建的鏡頭在表上一次，照內建的鏡頭的順序', () => {
    expect(TASKS.map((t) => t.id)).toEqual(
      BUILTIN.filter((l) => l.show === 'task').map((l) => l.id),
    )
  })

  it('開啟任務的節點 → 都是科技樹的節點', () => {
    const keys = techOf({ ...worldInput(exampleLedger()), state: {} }).map((n) => n.key)
    expect(TASKS.filter((t) => !keys.includes(t.node)).map((t) => t.id)).toEqual([])
  })

  it('任務的道具 → 配對的成就卡的第一個門檻是 1，道具不重複，都是可以拿的道具', () => {
    const rewards = TASKS.flatMap((t) => (t.reward ? [t.reward] : []))
    const firstIsOne = (id: string): boolean =>
      CARDS.some((c) => c.lens.id === id && (c.lens.aim === undefined || c.lens.aim === 1))
    expect([
      rewards.filter((r) => !firstIsOne(r.card)).map((r) => r.card),
      new Set(rewards.map((r) => r.prop)).size === rewards.length,
      rewards.every((r) => KEEPER_PROPS.slice(1).includes(r.prop)),
    ]).toEqual([[], true, true])
  })
})
