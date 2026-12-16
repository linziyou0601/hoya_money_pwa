/** 世界與狀態：每一個元件讀出再恢復，燈塔、旗與奇蹟由幾個元件的量組出來，狀態是各個元件自己要存的收在一起 */

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Evaluator } from '@/types/result'
import type { Flag, World, WorldState } from '@/types/world'

import { COIN, CONFIG } from '@/constants/world'

import { rungs } from './ladder'
import { useProblems } from './lensUse'
import { readParts, restoreParts, storeParts } from './parts'

/**
 * 世界：今天的帳本換算成島嶼與進展的描述，世界裡的金額都是多少島嶼幣。
 * @param input 求值、全部的鏡頭、帳本、判斷持有的科目、今天、換算與存在檔案裡的狀態
 * @param input.evaluator 求值
 * @param input.all 全部的鏡頭
 * @param input.ledger 帳本
 * @param input.held 判斷一個科目是持有的科目
 * @param input.today 今天，由 1970-01-01 起第幾天
 * @param input.price 今天一個單位值多少另一個單位，走不到是 0，沒有給時同一個單位是 1、其餘是 0
 * @param input.state 存在檔案裡的狀態，沒有給時是空的
 * @returns 世界的描述
 */
export function worldOf(input: {
  evaluator: Evaluator
  all: readonly Lens[]
  ledger: Ledger
  held: (node: string) => boolean
  today: number
  price?: (from: string, to: string) => number
  state?: WorldState
}): World {
  const { all, evaluator, ledger } = input
  const state = input.state ?? {}
  const config = { ...CONFIG, ...state.config }
  const price = input.price ?? ((from: string, to: string): number => (from === to ? 1 : 0))
  const parts = restoreParts(readParts({ ...input, config, state }), state)

  // 迷霧寫到每一片地上：由地的科目往上找第一個有對帳點的科目
  const nodes = new Map(ledger.nodes.map((n) => [n.id, n]))
  const fogDaysOf = (id: string): number | null => {
    for (let n = nodes.get(id); n; n = n.up === null ? undefined : nodes.get(n.up)) {
      const days = parts.fog.get(n.id)
      if (days !== undefined) return days
    }
    return null
  }
  const islands = parts.land.islands.map((island) => ({
    ...island,
    lands: island.lands.map((land) => {
      const fogDays = fogDaysOf(land.node)
      return { ...land, fog: fogDays !== null && fogDays > config.fogDays, fogDays }
    }),
  }))

  // 燈塔：塔身是記帳的天數過了幾個級距，燈室是時代，光是財務自由的進度
  const bookDays = evaluator.resultOf(evaluator.lensById('@bookDays')).value
  const lighthouse = {
    floors: rungs(bookDays || 0).length,
    light: parts.freedom.progress,
    room: parts.era.era,
  }

  // 旗：淨值的目標看成島嶼幣，依大小排在梯子上，換算不到的沒有位置，排在最後
  const rate = (unit: string): number => (unit === COIN ? 1 : price(unit, COIN))
  const main = parts.goals
    .filter((g) => g.main)
    .map((g) => ({ ...g, at: rate(g.unit) ? g.aim * rate(g.unit) : null }))
    .sort(
      (a, b) => Number(a.at === null) - Number(b.at === null) || (a.at ?? a.aim) - (b.at ?? b.aim),
    )
  const next = main.findIndex((g) => !g.done)
  const flags: Flag[] = main.map((g, i) => ({
    aim: g.aim,
    at: g.at,
    flag: g.done ? 'reached' : i === next ? 'next' : 'later',
    id: g.id,
    unit: g.unit,
  }))
  return {
    ...parts,
    flags,
    land: { ...parts.land, islands },
    lighthouse,
    problems: all.flatMap((l) => useProblems(l).map((problem) => ({ lens: l.id, problem }))),
    wonders: parts.goals.filter((g) => !g.main && g.done).map((g) => g.id),
  }
}

/**
 * 儲存：各個元件自己要存的收在一起，人做了動作的那一次寫入時呼叫。
 * @param world 世界的描述
 * @param prev 上一份狀態，沒有給時是空的
 * @returns 狀態，人調過的配置、畫面的選擇與面板原樣留著；沒有新的達成時是上一份狀態
 */
export function store(
  world: Pick<World, 'cards' | 'era' | 'goals'>,
  prev: WorldState = {},
): WorldState {
  return storeParts(world, prev)
}
