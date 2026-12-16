/** 島嶼與進展：配置、存在檔案裡的狀態、面板、內建的任務的開啟與獎勵，與世界的描述 */

import type { BuiltinLens, Level } from './lens'
import type { Message, MessageKey } from './message'
import type { PropKind, ScreenChoice } from './screen'

/** 配置：可以調的數字 */
export interface WorldConfig {
  /** 時代退一級要跌破那一級起點的幾成 */
  buffer: number
  /** 對帳點幾天沒有通過是迷霧 */
  fogDays: number
  /** 財務自由的目標：淨值夠過幾個月 */
  freedom: number
}

/** 梯子：門檻的起點、一格是起點的幾分之一、一輪的倍數 */
export interface Ladder {
  /** 第一個門檻 */
  base: number
  /** 一格是那一級的起點的幾分之一 */
  per: number
  /** 一輪的倍數 */
  steps: number[]
}

/** 資訊卡的視角 */
export type ViewKey =
  | 'figure'
  | 'ring'
  | 'ruler'
  | 'spark'
  | 'bars'
  | 'line'
  | 'area'
  | 'heatmap'
  | 'periods'
  | 'pie'
  | 'ranking'
  | 'segments'
  | 'waterfall'
  | 'flow'
  | 'table'
  | 'report'
  | 'entries'

/** 資訊卡的大小 */
export type CardSize = 's' | 'w' | 't' | 'm' | 'l' | 'xl' | 'full'

/** 面板上的一張資訊卡 */
export interface StoredCard {
  /** 識別 */
  id: string
  /** 讀哪一個鏡頭 */
  lens: string
  /** 視角 */
  view: ViewKey
  /** 大小 */
  size: CardSize
}

/** 面板：一組資訊卡 */
export interface Board {
  /** 識別 */
  id: string
  /** 名稱 */
  name: string
  /** 每一張卡 */
  cards: StoredCard[]
}

/** 內建的面板上的一張卡的計畫 */
export interface SeedCard {
  /** 讀哪一個鏡頭 */
  lens: string
  /** 視角 */
  view: ViewKey
  /** 大小 */
  size: CardSize
}

/** 內建的面板的計畫 */
export interface BoardPlan {
  /** 識別 */
  id: string
  /** 名稱的語系的鍵 */
  name: MessageKey
  /** 每一張卡；budgets 是每一個用途是預算的鏡頭一張進度環 */
  cards: SeedCard[] | 'budgets'
}

/** 存在檔案裡的狀態：不可逆的達成與人的選擇 */
export interface WorldState {
  /** 到過的時代的門檻的鍵 */
  era?: string[]
  /** 達成的目標的鍵 */
  goals?: string[]
  /** 成就卡到過的門檻的鍵 */
  cards?: string[]
  /** 人調過的配置 */
  config?: Partial<WorldConfig>
  /** 畫面的選擇 */
  screen?: Partial<ScreenChoice>
  /** 面板，沒有存過時是預設的面板 */
  boards?: Board[]
}

/** 鏡頭讀出的狀態：目標、任務與成就卡共用 */
export interface LensState {
  /** 今天所在的那一段的等級是 good */
  done: boolean
  /** 值 */
  value?: number
  /** 離目標值還差多少 */
  left?: number
  /** 到目標值的進度，0 到 1，目標值小於或等於 0 時是 null */
  progress?: number | null
  /** 分了組時今天成立的有幾列 */
  rows?: number
  /** 一期一段時成立過幾期 */
  times?: number
  /** 一期一段時連續成立幾期 */
  streak?: number
  /** 一期一段時一共幾期 */
  periods?: number
}

/** 一片地：一個持有的科目的一種單位 */
export interface Land {
  /** 類別的科目的識別 */
  group: string
  /** 類別的名稱 */
  groupName: string
  /** 科目的識別 */
  node: string
  /** 單位的代號 */
  unit: string
  /** 現值 */
  worth: number
  /** 成本 */
  cost: number
  /** 格數 */
  cells: number
  /** 沉下去幾格 */
  sunk: number
  /** 虧了幾成 */
  cloud: number
  /** 離最近一次通過對帳幾天，沒有對帳點時是 null */
  fogDays: number | null
  /** 有迷霧 */
  fog: boolean
}

/** 一座島嶼：一個類別的地 */
export interface Island {
  /** 類別的科目的識別 */
  group: string
  /** 類別的名稱 */
  name: string
  /** 每一片地 */
  lands: Land[]
}

/** 一筆負債：沉在水下的格數 */
export interface Debt {
  /** 類別的科目的識別 */
  group: string
  /** 科目的識別 */
  node: string
  /** 單位的代號 */
  unit: string
  /** 欠多少 */
  owed: number
  /** 格數 */
  cells: number
}

/** 地與島嶼 */
export interface LandPart {
  /** 每一座島嶼 */
  islands: Island[]
  /** 每一筆負債 */
  debts: Debt[]
  /** 全部的格數 */
  cells: number
  /** 沉下去的格數 */
  sunk: number
  /** 負債比 */
  ratio: number
  /** 下一格：一格要多少、這一格走了多少 */
  next: { cost: number; progress: number }
  /** 資產 */
  assets: number
  /** 負債 */
  owed: number
}

/** 一艘船：這個月一個類別的流入或流出 */
export interface Boat {
  /** 類別的科目的識別 */
  group: string
  /** 類別的名稱 */
  name: string
  /** 流入或流出 */
  kind: string
  /** 多少 */
  amount: number
}

/** 時代 */
export interface EraPart {
  /** 第幾個時代 */
  era: number
  /** 這個時代走了幾成 */
  xp: number
  /** 這個時代的起點 */
  from: number
  /** 下一個時代的起點 */
  to: number
  /** 到過的門檻 */
  reached: number[]
}

/** 財務自由 */
export interface FreedomPart {
  /** 淨值夠過幾個月 */
  months: number
  /** 目標：幾個月 */
  aim: number
  /** 進度，0 到 1 */
  progress: number
}

/** 目標 */
export interface Goal extends LensState {
  /** 鏡頭的識別 */
  id: string
  /** 目標值 */
  aim: number
  /** 單位的代號 */
  unit: string
  /** 淨值的目標：主線上的旗 */
  main: boolean
  /** 開啟了 */
  open: boolean
}

/** 任務 */
export interface Task extends Partial<LensState> {
  /** 鏡頭的識別 */
  id: string
  /** 開啟了 */
  open: boolean
  /** 熟練：成立過幾期過了幾個級距 */
  skill: number
}

/** 內建的一個任務的開啟與獎勵 */
export interface TaskPlan {
  /** 任務的鏡頭的識別 */
  id: string
  /** 開啟它的科技樹的節點的鍵：節點亮了、鏡頭也開啟了，任務才開啟 */
  node: string
  /** 道具：配對的成就卡到過第一級時解鎖 */
  reward?: { card: string; prop: PropKind }
}

/** 成就卡 */
export interface CardPart extends Partial<LensState> {
  /** 鏡頭的識別 */
  id: string
  /** 開啟了 */
  open: boolean
  /** 達成了 */
  done: boolean
  /** 有數字的目標值，達成一次 */
  once?: boolean
  /** 分級的數 */
  n?: number
  /** 第幾級 */
  level: number
  /** 到過的門檻 */
  reached: number[]
}

/** 燈號 */
export interface Signal {
  /** 鏡頭的識別 */
  id: string
  /** 開啟了 */
  open: boolean
  /** 現在的等級，還沒開啟或沒有等級時是 null */
  level: Level | null
}

/** 科技樹的一個節點 */
export interface TechNode {
  /** 鍵 */
  key: string
  /** 名稱的語系的鍵 */
  name: MessageKey
  /** 上一個節點的鍵，根是 null */
  up: string | null
  /** 帳本裡有這一種東西 */
  lit: boolean
}

/** 一面旗：主線上的淨值的目標 */
export interface Flag {
  /** 鏡頭的識別 */
  id: string
  /** 目標值 */
  aim: number
  /** 單位的代號 */
  unit: string
  /** 看成島嶼幣的目標值，換算不到時是 null */
  at: number | null
  /** 達成、下一面、之後的 */
  flag: 'later' | 'next' | 'reached'
}

/** 燈塔 */
export interface Lighthouse {
  /** 塔身的層數：記帳的天數過了幾個級距 */
  floors: number
  /** 燈室：時代 */
  room: number
  /** 光：財務自由的進度 */
  light: number
}

/** 世界：每一個元件交出的量 */
export interface World {
  /** 地與島嶼 */
  land: LandPart
  /** 每一艘船 */
  boats: Boat[]
  /** 科目的識別 → 離最近一次通過對帳幾天 */
  fog: Map<string, number>
  /** 時代 */
  era: EraPart
  /** 財務自由 */
  freedom: FreedomPart
  /** 每一個目標 */
  goals: Goal[]
  /** 每一個任務 */
  tasks: Task[]
  /** 每一張成就卡 */
  cards: CardPart[]
  /** 每一個燈號 */
  signals: Signal[]
  /** 科技樹 */
  tech: TechNode[]
  /** 燈塔 */
  lighthouse: Lighthouse
  /** 每一面旗 */
  flags: Flag[]
  /** 奇蹟：達成的支線目標的識別 */
  wonders: string[]
  /** 用途的鏡頭不合格的問題 */
  problems: Array<{ lens: string; problem: Message }>
}

/** 成就卡的領域 */
export type CardArea = 'allocation' | 'assets' | 'debts' | 'flow' | 'habit' | 'planning'

/** 成就卡的形狀：累積、連續、轉折、數量 */
export type CardShape = 'accumulate' | 'count' | 'streak' | 'turn'

/** 成就卡的定義：領域、形狀與它的鏡頭 */
export interface CardDef {
  /** 領域 */
  area: CardArea
  /** 形狀 */
  shape: CardShape
  /** 鏡頭 */
  lens: BuiltinLens
}
