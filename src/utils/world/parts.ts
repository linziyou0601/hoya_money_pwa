/** 每一個元件：讀出鏡頭的結果換算成世界的量，依比例分整數，有不可逆的達成的元件另外有儲存與恢復，存的鍵記門檻本身的值 */

import type { Ledger } from '@/types/ledger'
import type { Lens } from '@/types/lens'
import type { Evaluator, LensResult, ResultRow } from '@/types/result'
import type {
  Boat,
  CardPart,
  EraPart,
  FreedomPart,
  Goal,
  Island,
  Land,
  LandPart,
  LensState,
  Signal,
  Task,
  TechNode,
  World,
  WorldConfig,
  WorldState,
} from '@/types/world'

import { LADDER, TASKS } from '@/constants/world'
import { sumOf } from '@/utils/ledger/decimal'
import { isFiniteNumber } from '@/utils/ledger/value'
import { lastGoodDay } from '@/utils/lens/evaluator'
import { hasParams, sourcesOf } from '@/utils/lens/lensSpec'
import { whereValues } from '@/utils/lens/match'

import { cellsOf, eraOf, passed, rungs, thresholdAt } from './ladder'
import { isOpen, stateOf, tierCount, useProblems } from './lensUse'
import { techOf } from './tech'

/** 每一個元件：讀出換算成世界的量，任務另外讀科技樹的節點，不可逆的達成另外有儲存與恢復，其餘的量每一次重算 */
const PARTS = {
  // 地與島嶼：全部的格數由資產與梯子決定，再依價值的比例分，沉下去的格數照負債比
  land: { read: (input): LandPart => landOf(byId(input.evaluator, '@lands').rows) },
  // 船：這個月的流入與流出，一個類別一艘
  boats: {
    read: (input): Boat[] => {
      const result = byId(input.evaluator, '@boats')
      return result.rows
        .map((row) => {
          const [group = '', kind = ''] = row.id.split('|')
          const amount = Math.abs(row.value[result.todayIndex] ?? 0)
          return { amount, group, kind, name: row.label.split(' / ')[0] ?? '' }
        })
        .filter((boat) => boat.amount > 0)
    },
  },
  // 迷霧：對帳點看的科目寫在鏡頭的 where.under，離最近一次通過幾天，沒有對帳點的科目沒有迷霧
  fog: {
    read: (input): Map<string, number> => {
      const out = new Map<string, number>()
      for (const lens of input.all.filter((l) => l.show === 'checkpoint' && !hasParams(l))) {
        const result = input.evaluator.resultOf(lens)
        const last = lastGoodDay(result, input.today) ?? -Infinity
        for (const node of whereValues(lens.where, 'under'))
          out.set(node, Math.min(out.get(node) ?? Infinity, input.today - last))
      }
      return out
    },
  },
  // 時代：照每個月底的淨值與梯子，會退、有黏性，到過的門檻不可逆，存下來給稱號用；淨值算不出來時這一級走了 0 成
  era: {
    read: (input): EraPart => {
      const series = byId(input.evaluator, '@worthMonthly').rows[0]?.value ?? []
      const now = series.at(-1) ?? 0
      const peak = series.length ? Math.max(...series) : 0
      const era = eraOf(series, LADDER, input.config.buffer).at(-1) ?? 0
      const from = era ? thresholdAt(LADDER, era - 1) : 0
      const to = thresholdAt(LADDER, era)
      const xp = isFiniteNumber(now) ? Math.min(1, Math.max(0, (now - from) / (to - from))) : 0
      return { era, from, reached: passed(peak, LADDER), to, xp }
    },
    restore: (own: string[], value: EraPart): EraPart => ({
      ...value,
      reached: [...new Set([...value.reached, ...own.map((key) => partsOf(key)[1])])].sort(
        (a, b) => a - b,
      ),
    }),
    store: (value: EraPart, prev: string[]): string[] =>
      union(
        prev,
        value.reached.map((t) => thresholdKey('era', t)),
      ),
  },
  // 財務自由：內建的財務自由算出淨值夠過幾個月，除以配置的目標，會上下
  freedom: {
    read: (input): FreedomPart => {
      const months = byId(input.evaluator, '@freedom').value
      const aim = input.config.freedom
      const progress =
        isFiniteNumber(months) && aim > 0 ? Math.min(1, Math.max(0, months / aim)) : 0
      return { aim, months: isFiniteNumber(months) ? months : 0, progress }
    },
  },
  // 目標：淨值的目標是主線上的旗，其餘是支線，達成不可逆，鍵記目標值
  goals: {
    read: (input): Goal[] =>
      collect(input, 'goal').flatMap(({ lens, open, state }) =>
        isFiniteNumber(lens.aim)
          ? [
              {
                ...(state ?? { done: false }),
                aim: lens.aim,
                id: lens.id,
                main: isMain(lens),
                open,
                unit: lens.in,
              },
            ]
          : [],
      ),
    restore: (own: string[], value: Goal[]): Goal[] =>
      value.map((goal) => ({
        ...goal,
        done: goal.done || own.includes(thresholdKey(goal.id, goal.aim)),
      })),
    store: (value: Goal[], prev: string[]): string[] =>
      union(
        prev,
        value.filter((goal) => goal.done).map((goal) => thresholdKey(goal.id, goal.aim)),
      ),
  },
  // 任務：每一期重新開始，可逆，成立過幾期過了幾個級距是熟練，內建的任務在開啟它的節點亮了之後才開啟
  tasks: {
    read: (input, tech): Task[] =>
      collect(input, 'task').map(({ lens, open, state }) => {
        const node = TASKS.find((t) => t.id === lens.id)?.node
        const on = open && (node === undefined || tech.some((t) => t.key === node && t.lit))
        return {
          id: lens.id,
          open: on,
          ...(on ? state : {}),
          skill: on ? rungs(state?.times ?? 0).length : 0,
        }
      }),
  },
  // 成就卡：有數字的目標值的達成一次，沒有的照級距分級，達成不可逆，鍵記門檻的值
  cards: {
    read: (input): CardPart[] =>
      collect(input, 'card').map(({ lens, open, state }): CardPart => {
        if (!open || state === undefined)
          return { done: false, id: lens.id, level: 0, open: false, reached: [] }

        // 達成一次的：今天成立，或一期一段的在過去任何一期成立過
        const aim = lens.aim
        if (isFiniteNumber(aim)) {
          const reached = state.done || (state.times ?? 0) > 0 ? [aim] : []
          return { ...state, id: lens.id, level: reached.length, once: true, open: true, reached }
        }

        // 分級的：分級的數過了幾個級距
        const n = tierCount(lens, state)
        const reached = rungs(n)
        return { ...state, id: lens.id, level: reached.length, n, once: false, open: true, reached }
      }),
    restore: (own: string[], value: CardPart[]): CardPart[] =>
      value.map((card) => {
        const kept = own
          .map(partsOf)
          .filter(([id]) => id === card.id)
          .map(([, t]) => t)
        const reached = [...new Set([...card.reached, ...kept])].sort((a, b) => a - b)
        const done = card.done || (card.once === true && reached.length > 0)
        return { ...card, done, level: reached.length, reached }
      }),
    store: (value: CardPart[], prev: string[]): string[] =>
      union(
        prev,
        value.flatMap((card) => card.reached.map((t) => thresholdKey(card.id, t))),
      ),
  },
  // 燈號：現在的等級，可逆，每一次重算
  signals: {
    read: (input): Signal[] =>
      collect(input, 'signal').map(({ lens, open }) => ({
        id: lens.id,
        level: open ? (input.evaluator.resultOf(lens).level ?? null) : null,
        open,
      })),
  },
  // 科技樹：帳本與狀態裡有沒有每一種東西
  tech: { read: (input): TechNode[] => techOf(input) },
} satisfies Record<
  string,
  {
    read: (input: Parameters<typeof readParts>[0], tech: TechNode[]) => unknown
    restore?: (own: string[], value: never) => unknown
    store?: (value: never, prev: string[]) => string[]
  }
>

/**
 * 一個鏡頭的結果：識別找到鏡頭，用自己的單位看。
 * @param evaluator 求值
 * @param id 鏡頭的識別
 * @returns 結果
 */
function byId(evaluator: Evaluator, id: string): LensResult {
  return evaluator.resultOf(evaluator.lensById(id))
}

/**
 * 宣告了一種用途、沒有參數而且合格的每一個鏡頭，開啟了沒有與讀出的狀態。
 * @param input 求值、全部的鏡頭與帳本
 * @param input.evaluator 求值
 * @param input.all 全部的鏡頭
 * @param input.ledger 帳本
 * @param show 用途
 * @returns 每一個鏡頭、開啟了沒有、狀態，還沒開啟時狀態是沒有
 */
function collect(
  input: { evaluator: Evaluator; all: readonly Lens[]; ledger: Ledger },
  show: string,
): Array<{ lens: Lens; open: boolean; state: LensState | undefined }> {
  return input.all
    .filter((l) => l.show === show && !hasParams(l) && useProblems(l).length === 0)
    .map((lens) => {
      const open = isOpen(lens, input.all, input.ledger)
      return { lens, open, state: open ? stateOf(lens, input.evaluator.resultOf(lens)) : undefined }
    })
}

/**
 * 判斷一個目標是淨值的目標：讀內建的淨值。
 * @param lens 目標的鏡頭
 * @returns 是淨值的目標時是 true
 */
function isMain(lens: Lens): boolean {
  return sourcesOf(lens.from).includes('@netWorth')
}

/**
 * 狀態裡的一個鍵讀回識別與門檻：由最後一個 @ 分開，門檻是數字、裡面沒有 @。
 * @param key 鍵
 * @returns 識別與門檻
 */
function partsOf(key: string): [string, number] {
  const at = key.lastIndexOf('@')
  return [key.slice(0, at), Number(key.slice(at + 1))]
}

/**
 * 鍵合起來，不重複、照字的順序排。
 * @param a 一份鍵
 * @param b 另一份鍵
 * @returns 合起來的鍵
 */
function union(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])].sort()
}

/**
 * 最大餘數法：一個整數依比例分成幾份，每一份有上限。
 * @param total 要分的整數
 * @param weights 每一份的比例，負的當成 0
 * @param caps 每一份的上限，沒有給時沒有上限
 * @returns 每一份的整數，比例合起來是 0 時每一份都是 0
 */
export function apportion(
  total: number,
  weights: number[],
  caps: number[] = weights.map(() => Infinity),
): number[] {
  const sum = weights.reduce((a, w) => a + Math.max(0, w), 0)
  if (!sum) return weights.map(() => 0)

  // 先給整數的部分，再把剩下的依小數部分由大到小一份一份補
  const shares = weights.map((w, i) => {
    const exact = (total * Math.max(0, w)) / sum
    return {
      cap: caps[i] ?? Infinity,
      fraction: exact - Math.floor(exact),
      index: i,
      n: Math.min(caps[i] ?? Infinity, Math.floor(exact)),
    }
  })
  let left = total - shares.reduce((a, s) => a + s.n, 0)
  for (const share of [...shares].sort((a, b) => b.fraction - a.fraction)) {
    if (left > 0 && share.n < share.cap) {
      share.n++
      left--
    }
  }
  return shares.map((s) => s.n)
}

/**
 * 地與島嶼：資產照梯子換成全部的格數，依價值的比例分給每一片地。沉下去的格數是全部的格數乘上負債比，依每一片地的格數分，也依餘額分給每一筆負債。
 * @param rows 內建的地的每一列：欄 w 是現值、欄 c 是成本，取最後一段
 * @returns 地與島嶼，迷霧另外寫上
 */
export function landOf(rows: ResultRow[]): LandPart {
  // 每一列是「類別|科目|單位」，取最後一段的現值與成本
  const parsed = rows.map((row) => {
    const [group = '', node = '', unit = ''] = row.id.split('|')
    const groupName = row.label.split(' / ')[0] ?? ''
    const worth = row.columns.w?.at(-1) ?? NaN
    return { cost: row.columns.c?.at(-1) ?? NaN, group, groupName, node, unit, worth }
  })
  const plots = parsed.filter((x) => x.worth > 0)
  const owing = parsed.filter((x) => x.worth < 0)

  // 格數：資產照梯子，負債比決定沉下去幾格
  const assets = sumOf(plots.map((x) => x.worth))
  const owed = sumOf(owing.map((x) => -x.worth))
  const { cells, cost, progress } = cellsOf(assets, LADDER)
  const ratio = assets > 0 ? Math.min(1, owed / assets) : 0
  const sunk = Math.round(cells * ratio)
  const plotCells = apportion(
    cells,
    plots.map((x) => x.worth),
  )
  const plotSunk = apportion(sunk, plotCells, plotCells)
  const debtCells = apportion(
    sunk,
    owing.map((x) => -x.worth),
  )

  // 每一片地：價值低於成本的有雨雲，差的比例是雲的濃淡
  const lands: Land[] = plots.map((x, i) => ({
    ...x,
    cells: plotCells[i] ?? 0,
    cloud:
      isFiniteNumber(x.cost) && x.cost > 0 && x.worth < x.cost ? (x.cost - x.worth) / x.cost : 0,
    fog: false,
    fogDays: null,
    sunk: plotSunk[i] ?? 0,
  }))

  // 一個類別一座島嶼，照第一片地出現的順序
  const islands: Island[] = []
  for (const land of lands) {
    const island = islands.find((x) => x.group === land.group)
    if (island) island.lands.push(land)
    else islands.push({ group: land.group, lands: [land], name: land.groupName })
  }
  const debts = owing.map((x, i) => ({
    cells: debtCells[i] ?? 0,
    group: x.group,
    node: x.node,
    owed: -x.worth,
    unit: x.unit,
  }))
  return { assets, cells, debts, islands, next: { cost, progress }, owed, ratio, sunk }
}

/**
 * 讀出每一個元件：鏡頭的結果換算成世界的量，科技樹先讀，任務照它開啟，還沒恢復存下來的達成。
 * @param input 求值、全部的鏡頭、帳本、判斷持有的科目、今天、配置與存在檔案裡的狀態
 * @param input.evaluator 求值
 * @param input.all 全部的鏡頭
 * @param input.ledger 帳本
 * @param input.held 判斷一個科目是持有的科目
 * @param input.today 今天，由 1970-01-01 起第幾天
 * @param input.config 配置
 * @param input.state 存在檔案裡的狀態
 * @returns 每一個元件的量
 */
export function readParts(input: {
  evaluator: Evaluator
  all: readonly Lens[]
  ledger: Ledger
  held: (node: string) => boolean
  today: number
  config: WorldConfig
  state: WorldState
}): Omit<World, 'flags' | 'lighthouse' | 'problems' | 'wonders'> {
  const tech = PARTS.tech.read(input)
  return {
    land: PARTS.land.read(input),
    boats: PARTS.boats.read(input),
    fog: PARTS.fog.read(input),
    era: PARTS.era.read(input),
    freedom: PARTS.freedom.read(input),
    goals: PARTS.goals.read(input),
    tasks: PARTS.tasks.read(input, tech),
    cards: PARTS.cards.read(input),
    signals: PARTS.signals.read(input),
    tech,
  }
}

/**
 * 恢復：有儲存的元件把狀態裡自己存的達成併回這一次讀出的量。
 * @param parts 讀出的量
 * @param state 存在檔案裡的狀態
 * @returns 恢復之後的量，其餘的元件原樣
 */
export function restoreParts<T extends Pick<World, 'cards' | 'era' | 'goals'>>(
  parts: T,
  state: WorldState,
): T {
  return {
    ...parts,
    era: PARTS.era.restore(state.era ?? [], parts.era),
    goals: PARTS.goals.restore(state.goals ?? [], parts.goals),
    cards: PARTS.cards.restore(state.cards ?? [], parts.cards),
  }
}

/**
 * 儲存：有儲存的元件把這一次的達成併進自己上一份存的，存過的鍵一直留著。
 * @param parts 世界的量
 * @param prev 上一份狀態
 * @returns 狀態，人的選擇與配置原樣留著；沒有新的達成時是上一份狀態
 */
export function storeParts(
  parts: Pick<World, 'cards' | 'era' | 'goals'>,
  prev: WorldState,
): WorldState {
  const next = {
    era: PARTS.era.store(parts.era, prev.era ?? []),
    goals: PARTS.goals.store(parts.goals, prev.goals ?? []),
    cards: PARTS.cards.store(parts.cards, prev.cards ?? []),
  }
  const same = (['era', 'goals', 'cards'] as const).every(
    (k) => next[k].length === (prev[k]?.length ?? 0),
  )
  return same ? prev : { ...prev, ...next }
}

/**
 * 狀態裡的一個鍵：識別與門檻以 @ 相接。
 * @param id 識別
 * @param threshold 門檻
 * @returns 鍵
 */
export function thresholdKey(id: string, threshold: number): string {
  return `${id}@${threshold}`
}
