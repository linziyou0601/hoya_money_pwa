/** unlock.ts 的測試：梯子上的與道具還要做什麼才解鎖，畫出來的畫面的選擇照解鎖了沒有 */

import { describe, expect, it } from 'vitest'

import type { WorldState } from '@/types/world'

import { SCREEN, UNLOCKS } from '@/constants/screen'

import { lockOf, shownLook } from '../unlock'

/**
 * 狀態裡存了幾個成就卡的鍵。
 * @param n 幾個
 * @param more 另外的鍵
 * @returns 狀態
 */
function keptCards(n: number, more: string[] = []): WorldState {
  return { cards: [...Array.from({ length: n }, (_, i) => `@x${i}@1`), ...more] }
}

describe('unlock.ts', () => {
  describe('lockOf', () => {
    it('原有的風格、物種、穿戴與道具 → 一開始就能選', () => {
      expect([
        lockOf({}, 'style', 'neoclassical'),
        lockOf({}, 'keeper', 'owl'),
        lockOf({}, 'outfit', 'none'),
        lockOf({}, 'headwear', 'hood'),
        lockOf({}, 'prop', 'telescope'),
      ]).toEqual([undefined, undefined, undefined, undefined, undefined])
    })

    it('梯子上的 → 成就卡的鍵不到門檻時寫還差幾個，到門檻時解鎖', () => {
      const first = UNLOCKS[0]
      const at = first?.at ?? 0
      expect([
        first && lockOf({}, first.pick, first.key),
        first && lockOf(keptCards(at - 1), first.pick, first.key),
        first && lockOf(keptCards(at), first.pick, first.key),
      ]).toEqual([{ cards: at }, { cards: 1 }, undefined])
    })

    it('任務給的道具 → 配對的成就卡到過第一級才解鎖，鎖住時寫那一個任務', () => {
      expect([
        lockOf({}, 'prop', 'pouch'),
        lockOf(keptCards(0, ['@a_settle@2']), 'prop', 'pouch'),
        lockOf(keptCards(0, ['@a_settle@1']), 'prop', 'pouch'),
        lockOf({}, 'prop', 'abacus'),
      ]).toEqual([
        { task: '@task_settle' },
        { task: '@task_settle' },
        undefined,
        { task: '@task_realize' },
      ])
    })
  })

  describe('shownLook', () => {
    it('沒有狀態 → 預設', () => {
      expect(shownLook({})).toEqual(SCREEN)
    })

    it('選了還沒解鎖的 → 那幾項照預設畫，其餘的照選的', () => {
      const state: WorldState = {
        screen: {
          keeper: 'cat',
          outfit: 'rain',
          prop: 'pouch',
          style: 'futurist',
          surface: 'paper',
        },
      }
      expect(shownLook(state)).toEqual({
        ...SCREEN,
        outfit: 'rain',
        surface: 'paper',
      })
    })

    it('解鎖之後 → 照選的畫', () => {
      const top = Math.max(...UNLOCKS.map((u) => u.at))
      const state: WorldState = {
        ...keptCards(top, ['@a_settle@1']),
        screen: { keeper: 'cat', prop: 'pouch', style: 'futurist' },
      }
      expect(shownLook(state)).toEqual({
        ...SCREEN,
        keeper: 'cat',
        prop: 'pouch',
        style: 'futurist',
      })
    })
  })
})
