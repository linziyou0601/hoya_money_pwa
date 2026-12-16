/** 島嶼與進展的固定數值：島嶼幣、梯子、配置的預設、內建的任務的開啟與獎勵、建築與船的規模的門檻，與畫面四邊都不讓出的範圍 */

import type { StageInset } from '@/types/scene'
import type { Ladder, TaskPlan, WorldConfig } from '@/types/world'

/** 島嶼幣：世界裡的金額都用它，以這個單位計價，一島嶼幣值一個這個單位 */
export const COIN = 'TWD'

/** 島嶼幣的單位的小數位數：開帳本時建立的島嶼幣的單位照它 */
export const COIN_DECIMALS = 0

/** 梯子：起點是多少島嶼幣、每一級的起點除以 per 是一格、一輪的倍數，人不能調 */
export const LADDER: Ladder = { base: 100000, per: 50, steps: [1, 2, 5] }

/** 配置的預設：人調過的存在狀態的 config 裡，沒有調過的照這裡 */
export const CONFIG: WorldConfig = {
  buffer: 0.8,
  fogDays: 35,
  freedom: 300,
}

/** 內建的任務：每一個由科技樹的一個節點開啟，有道具的配對一張成就卡，照內建的鏡頭的順序 */
export const TASKS: TaskPlan[] = [
  { id: '@task_book', node: 'entry' },
  { id: '@task_realize', node: 'rule', reward: { card: '@p_realize', prop: 'abacus' } },
  { id: '@task_reconcile', node: 'checkpoint', reward: { card: '@p_match', prop: 'scales' } },
  { id: '@task_budget', node: 'budget' },
  { id: '@task_review', node: 'checkpoint' },
  { id: '@task_twelve', node: 'entry' },
  { id: '@task_settle', node: 'lend', reward: { card: '@a_settle', prop: 'pouch' } },
  { id: '@task_repay', node: 'debt', reward: { card: '@d_down', prop: 'key' } },
  { id: '@task_invest', node: 'invest', reward: { card: '@i_months', prop: 'can' } },
  { id: '@task_save', node: 'income', reward: { card: '@f_save10', prop: 'piggy' } },
  { id: '@season', node: 'entry' },
]

/** 島的畫面四邊都不讓出：沒有被導覽、頂列或任務追蹤遮住的範圍 */
export const NO_INSET: StageInset = { top: 0, right: 0, bottom: 0, left: 0 }

/** 建築的規模照那一片地的格數分級：每過一個門檻升一級 */
export const BUILDING_TIERS: number[] = [6, 20]

/** 船的規模照那一個月流了多少島嶼幣分級：每過一個門檻升一級 */
export const BOAT_TIERS: number[] = [10000, 50000]
