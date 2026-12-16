/** 解鎖：建築風格與島主的物種、衣服、頭飾照解鎖的梯子讀狀態裡成就卡的鍵的個數，道具照內建的任務配對的成就卡到過第一級。讀的鍵不可逆，解鎖之後不再鎖回去，選了還沒解鎖的照預設畫 */

import type { Lock, LockedPick, ScreenChoice } from '@/types/screen'
import type { WorldState } from '@/types/world'

import { SCREEN, UNLOCKS } from '@/constants/screen'
import { TASKS } from '@/constants/world'

import { thresholdKey } from './parts'

/** 分級的成就卡的第一級的門檻 */
const FIRST_LEVEL = 1

/**
 * 畫面的選擇的一項的一個鍵還要做什麼才解鎖。
 * @param state 存在檔案裡的狀態
 * @param pick 畫面的選擇的哪一項
 * @param key 那一項的鍵
 * @returns 還要做的事，解鎖了或一開始就能選時是沒有
 */
export function lockOf(state: WorldState, pick: LockedPick, key: string): Lock | undefined {
  const kept = state.cards ?? []

  // 道具：任務配對的成就卡到過第一級
  if (pick === 'prop') {
    const plan = TASKS.find((t) => t.reward?.prop === key)
    const card = plan?.reward?.card
    return plan && card && !kept.includes(thresholdKey(card, FIRST_LEVEL))
      ? { task: plan.id }
      : undefined
  }

  // 梯子上的：成就卡的鍵的個數到門檻
  const step = UNLOCKS.find((u) => u.pick === pick && u.key === key)
  return step && kept.length < step.at ? { cards: step.at - kept.length } : undefined
}

/**
 * 畫出來的畫面的選擇：選了還沒解鎖的建築風格與島主的樣子照預設，匯入別人的狀態也一樣。
 * @param state 存在檔案裡的狀態
 * @returns 畫面的選擇，語系以外的每一項
 */
export function shownLook(state: WorldState): Omit<ScreenChoice, 'locale'> {
  const chosen = { ...SCREEN, ...state.screen }
  const locked = (pick: LockedPick): boolean => lockOf(state, pick, chosen[pick]) !== undefined
  return {
    ...chosen,
    style: locked('style') ? SCREEN.style : chosen.style,
    keeper: locked('keeper') ? SCREEN.keeper : chosen.keeper,
    outfit: locked('outfit') ? SCREEN.outfit : chosen.outfit,
    headwear: locked('headwear') ? SCREEN.headwear : chosen.headwear,
    prop: locked('prop') ? SCREEN.prop : chosen.prop,
  }
}
