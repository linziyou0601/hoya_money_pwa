/** 元件的屬性：元件的純函式由環境與資料算出、元件照它畫 */

import type { Locale } from '@/types/message'

import type {
  AppEvent,
  BadgeEvent,
  CardEvent,
  CursorEvent,
  DayEvent,
  EntryEvent,
  FnEvent,
  GoEvent,
  HowEvent,
  KeyEvent,
  LedgerEvent,
  LensEvent,
  MonthEvent,
  NodeEvent,
  NoteEvent,
  OpenEvent,
  PickLensEvent,
  PlayEvent,
  PrizeEvent,
  ProgressItemEvent,
  QueryEvent,
  RealizeEvent,
  RuleEvent,
  SetEvent,
  SliderChange,
  SortEvent,
  SourceEvent,
  SyncEvent,
  TagsEvent,
  UnitEvent,
} from './app'
import type { Book, PriceStep } from './book'
import type { Badge, Hue, Ledger, LedgerNode } from './ledger'
import type { DateSpan, Lens, Level } from './lens'
import type { MarketReader } from './market'
import type { Message, Translate } from './message'
import type { ActionProps } from './page'
import type {
  AmountValue,
  AreaProps,
  BadgeProps,
  BarsProps,
  ButtonKind,
  CalendarProps,
  ChainProps,
  ChartSeries,
  Dir,
  FlowProps,
  HeatmapProps,
  IconId,
  IconMeta,
  KeypadKey,
  KlineProps,
  LineProps,
  MeterValue,
  MonthCell,
  MonthsProps,
  PeriodsProps,
  PieProps,
  ProgressProps,
  RankingProps,
  RowAct,
  RulerProps,
  SankeyProps,
  SegmentsProps,
  ShownHue,
  SliderProps,
  SortDir,
  SparkProps,
  StepperSide,
  SwitchOption,
  TipLine,
  WaterfallProps,
  WheelOption,
  WheelsProps,
} from './parts'
import type { Evaluator } from './result'
import type { Expression } from './scene'
import type { ColorWay, KeeperLook, StyleKey, Surface } from './screen'
import type { Section } from './sections'
import type { CardSize, ViewKey, World, WorldState } from './world'
import type { Draft } from './write'

/** 按了發出的事件 */
export interface PressOn {
  /** 按了發出的事件 */
  press: AppEvent
}

/** 樣子：徽章與色系 */
export interface Face {
  /** 徽章 */
  badge: BadgeProps
  /** 色系 */
  hue: Hue
}

/** 元件、區塊與頁面的函式要的環境 */
export interface Env {
  /** 帳本 */
  ledger: Ledger
  /** 引擎的書 */
  book: Book
  /** 時區 */
  tz: string
  /** 今天，年-月-日 */
  today: string
  /** 現在，世界時間 */
  now: string
  /** 求值 */
  evaluator: Evaluator
  /** 全部的鏡頭 */
  all: Lens[]
  /** 世界 */
  world: World
  /** 一句字照語系換成字 */
  say: Translate
  /** 語系的代號，數字與日期的寫法照它 */
  locale: Locale
  /** 正在向資料源問價格：換不了的數字寫正在詢問 */
  asking: boolean
}

/** 環境的設定 */
export interface EnvOptions {
  /** 時區 */
  tz: string
  /** 今天 */
  today: string
  /** 現在 */
  now: string
  /** 市場的價格 */
  market?: MarketReader
  /** 正在向資料源問價格 */
  asking?: boolean
}

/** 換不了的原因：[單位, 幾筆] × n */
export type ConvertFailure = [string, number][]

/** 列的標籤 */
export interface RowChip {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: Hue
  /** 提示 */
  tip?: TipLine[]
}

/** 列右邊的一顆動作，帶事件 */
export interface RowAction extends RowAct {
  /** 鍵 */
  key?: string
  /** 按了發出的事件 */
  on: PressOn
}

/** 有下層的列的收合，帶事件 */
export interface ListRowTwist {
  /** 展開 */
  open: boolean
  /** 按了發出的事件 */
  on: PressOn
}

/** 列的屬性 */
export interface ListRowProps {
  /** 鍵 */
  key: string
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 圖示 */
  icon?: IconId
  /** 等級的色點 */
  level?: Level
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 第一行靠右的數字 */
  amount?: AmountValue
  /** 第一行靠右的字 */
  value?: string
  /** 最後一行靠右的標籤 */
  chips?: RowChip[]
  /** 最後一行靠右的字 */
  minor?: string
  /** 長條 */
  meter?: MeterValue
  /** 選取 */
  selected?: boolean
  /** 淡掉 */
  away?: boolean
  /** 還沒成立 */
  ghost?: boolean
  /** 樹裡的第幾層 */
  depth?: number
  /** 上層的鍵 */
  parent?: string | null
  /** 有下層 */
  twist?: ListRowTwist
  /** 右邊的動作 */
  act?: RowAction | RowAction[]
  /** 拖曳的把手的名稱 */
  drag?: string
  /** 問題 */
  problem?: string
  /** 按了發出的事件 */
  on?: PressOn
}

/** 交易的卡的列 */
export interface EntryRowProps extends ListRowProps {
  /** 數字 */
  amount: AmountValue
  /** 帳戶與另一種日子 */
  minor: string
  /** 按了打開那一筆的收據 */
  on: { press: EntryEvent }
}

/** 交易的卡的選項 */
export interface EntryCardOptions {
  /** 選取的交易 */
  selected?: string
  /** 清單的那一天 */
  day?: string
  /** 說明寫日期 */
  withDay?: boolean
}

/** 一個科目的一種單位的數字 */
export interface UnitSum {
  /** 單位 */
  unit: string
  /** 數量 */
  q: number
  /** 看成歸帳的單位 */
  w: number
}

/** 每一個科目的數字 */
export interface NodeSums {
  /** 科目 → 每一種單位 */
  own: Map<string, UnitSum[]>
  /** 沒有封存的下層 */
  kids: (id: string) => Draft<LedgerNode>[]
  /** 連同底下的合計 */
  worthOf: (id: string) => number
  /** 連同底下的餘額 */
  balanceOf: (id: string) => number
}

/** 科目的哪一邊 */
export type NodeSide = 'held' | 'reason'

/** 科目的卡的選項 */
export interface NodeCardOptions {
  /** 哪一邊，預設 held */
  side?: NodeSide
  /** 樹裡的第幾層 */
  depth?: number
  /** 選取的科目 */
  selected?: string
}

/** 科目的卡的列 */
export interface NodeRowProps extends ListRowProps {
  /** 數字 */
  amount: AmountValue
  /** 按了打開分類帳 */
  on: { press: NodeEvent }
}

/** 分類帳的列的選項 */
export interface LedgerRowOptions {
  /** 說明寫日期 */
  withDay?: boolean
  /** 餘額寫幣別 */
  withUnit?: boolean
}

/** 分類帳的列 */
export interface LedgerRowProps extends ListRowProps {
  /** 動了多少 */
  amount: AmountValue
  /** 餘額或累計 */
  minor: string
  /** 按了打開那一筆的收據 */
  on: { press: EntryEvent }
}

/** 範本的數字：數字或「算式」 */
export type TemplateAmount = { amount: AmountValue } | { value: string }

/** 規則的卡的選項 */
export interface RuleCardOptions {
  /** 往後看幾天，預設 366 */
  horizon?: number
}

/** 規則的卡的列 */
export interface RuleRowProps extends ListRowProps {
  /** 按了打開規則 */
  on: { press: RuleEvent }
}

/** 每一期的列 */
export interface PeriodRowProps extends ListRowProps {
  /** 狀態的標籤 */
  chips: RowChip[]
  /** 已實現的按了打開那一筆的收據，其餘按了入帳 */
  on: { press: EntryEvent | RealizeEvent }
}

/** 燈號的列 */
export interface SignalRowProps extends ListRowProps {
  /** 等級 */
  level: Level
  /** 等級的名稱 */
  note: string
  /** 現在的值 */
  value: string
  /** 按了打開鏡頭或進展的詳細，照參數求值的燈號沒有 */
  on?: { press: LensEvent | ProgressItemEvent }
}

/** K 線的指標的一條線：指標鏡頭的一欄 */
export interface IndicatorLine {
  /** 欄的名稱 */
  column: string
  /** 名稱 */
  name: Message
  /** 色系 */
  hue: Hue
}

/** K 線的指標的一種記號：指標鏡頭的一欄是 1 的那一根 */
export interface IndicatorMark {
  /** 欄的名稱 */
  column: string
  /** 名稱 */
  name: Message
  /** 說明 */
  note: Message
  /** 色系：交叉向上是漲、向下是跌 */
  hue: ShownHue
}

/** K 線的一個指標：一個指標鏡頭畫在主圖、成交量或副圖，畫哪幾欄 */
export interface KlineIndicator {
  /** 鏡頭的識別 */
  lens: string
  /** 畫在哪裡：主圖的線、每一根的成交量或副圖的線 */
  place: 'main' | 'panel' | 'volume'
  /** 每一條線，成交量畫第一條的那一欄 */
  lines: IndicatorLine[]
  /** 每一種記號 */
  marks: IndicatorMark[]
  /** 副圖的值域，沒有填寫時是每一條線的最小到最大 */
  range?: [number, number]
  /** 副圖的上下界 */
  bounds?: [number, number]
}

/** 任務的列 */
export interface TaskRowProps extends ListRowProps {
  /** 成立了沒有、還差多少 */
  note: string
  /** 走到哪裡 */
  meter: MeterValue
  /** 按了打開鏡頭或進展的詳細 */
  on: { press: LensEvent | ProgressItemEvent }
}

/** 目標的列 */
export interface GoalRowProps extends ListRowProps {
  /** 旗的狀態與還差多少 */
  note: string
  /** 現在的值 */
  amount: AmountValue
  /** 目標值 */
  minor: string
  /** 走到哪裡 */
  meter: MeterValue
  /** 按了打開鏡頭或進展的詳細 */
  on: { press: LensEvent | ProgressItemEvent }
}

/** 旗的狀態 */
export type FlagState = 'next' | 'later' | 'reached'

/** 同步的狀態的選項 */
export interface SyncRowOptions {
  /** 上次同步的那一刻 */
  last?: string
  /** 時區 */
  tz?: string
  /** 今天 */
  today?: string
  /** 儲存的地方的登入過期了 */
  expired?: boolean
}

/** 同步的狀態的列 */
export interface SyncRowProps extends ListRowProps {
  /** 等級 */
  level: Level
  /** 說明 */
  note: string
  /** 等級的名稱 */
  value: string
  /** 按了換到同步與備份 */
  on: { press: SyncEvent }
}

/** 差在哪一筆的列 */
export interface DiffRowProps extends ListRowProps {
  /** 種類的徽章 */
  badge: BadgeProps
  /** 差在哪一邊的色系 */
  hue: Hue
  /** 差在哪一邊 */
  chips: RowChip[]
}

/** 一份備份 */
export interface BackupView {
  /** 鍵 */
  key: string
  /** 存的那一刻 */
  at: string
  /** 寫它的裝置 */
  device?: string
  /** 交易的筆數 */
  entries: number
}

/** 備份的卡的選項 */
export interface BackupCardOptions {
  /** 本裝置的名稱 */
  me?: string
  /** 今天 */
  today?: string
}

/** 備份的卡的列 */
export interface BackupRowProps extends ListRowProps {
  /** 裝置的徽章 */
  badge: BadgeProps
  /** 交易幾筆 */
  minor: string
  /** 還原與刪除 */
  act: RowAction[]
}

/** 單位的列的選項 */
export interface UnitRowOptions {
  /** 選取的單位 */
  selected?: string
}

/** 單位的列 */
export interface UnitRowProps extends ListRowProps {
  /** 名稱與歸帳的單位 */
  note: string
  /** 按了打開單位 */
  on: { press: UnitEvent }
}

/** 資料源最近一次詢問的結果 */
export interface SourceAsk {
  /** 有沒有讀到 */
  ok: boolean
  /** 讀到哪一天 */
  day: string
  /** 讀不到的原因 */
  why?: string
}

/** 資料源的列 */
export interface SourceRowProps extends ListRowProps {
  /** 等級 */
  level: Level
  /** 讀到哪一天或原因 */
  note: string
  /** 第幾順位 */
  value: string
  /** 按了打開資料源的表單 */
  on: { press: SourceEvent }
}

/** 鏡頭的一列的選項 */
export interface LensRowOptions {
  /** 說明 */
  note?: string
  /** 寫在右邊的一句 */
  value?: string
  /** 選取的鏡頭 */
  selected?: string
}

/** 鏡頭的一列 */
export interface LensRowProps extends ListRowProps {
  /** 按了打開鏡頭 */
  on: { press: LensEvent | PickLensEvent }
}

/** 數字卡上撐滿的一顆動作 */
export interface CardAct {
  /** 名稱 */
  name: string
  /** 種類 */
  kind?: ButtonKind
  /** 按了發出的事件 */
  on: PressOn
}

/** 數字卡的屬性 */
export interface NumberCardProps {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 數字 */
  amount?: AmountValue
  /** 寫成字的值 */
  value?: string
  /** 等級 */
  level?: Level
  /** 說明 */
  note?: string
  /** 長條 */
  meter?: MeterValue
  /** 選取 */
  selected?: boolean
  /** 問題 */
  problem?: string
  /** 名稱前面的圖示 */
  icon?: IconId
  /** 最下面撐滿的動作 */
  act?: CardAct
  /** 放在資訊卡裡 */
  inline?: boolean
  /** 小的卡 */
  compact?: boolean
  /** 按了發出的事件 */
  on?: PressOn
}

/** 資源格的一行變動 */
export interface ResourceDelta {
  /** 變動 */
  text: string
  /** 方向 */
  dir?: Dir
}

/** 資源格的屬性 */
export interface ResourceTileProps {
  /** 鍵 */
  key: 'net' | 'assets' | 'debts' | 'month'
  /** 圖示 */
  icon: IconId
  /** 名稱 */
  name: string
  /** 數字 */
  amount: AmountValue
  /** 一行變動 */
  delta?: ResourceDelta
  /** 提示 */
  tip: TipLine[]
  /** 按了打開鏡頭 */
  on: { press: LensEvent }
}

/** 等級的長條的屬性 */
export interface GaugeProps {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 靠右的值 */
  value: string
  /** 說明 */
  note?: string
  /** 長條 */
  meter: MeterValue
  /** 提示 */
  tip?: TipLine[]
  /** 按了發出的事件 */
  on?: PressOn
}

/** 頭像上島主的心情：照財務的等級，是島主的表情裡的幾種 */
export type KeeperMood = Extract<Expression, 'panic' | 'worried' | 'focus' | 'smile'>

/** 島主的頭像的屬性 */
export interface KeeperProps {
  /** 鍵 */
  key: 'keeper'
  /** 名稱 */
  name: string
  /** 表情 */
  expression: KeeperMood
  /** 物種與穿戴，沒有時照畫面的選擇的預設 */
  look?: KeeperLook
  /** 提示 */
  tip: TipLine[]
  /** 按了打開進展 */
  on: { press: GoEvent }
}

/** 進展最上面那一張的時代 */
export interface EraHead {
  /** 名稱 */
  name: string
  /** 第幾級 */
  value: string
  /** 起訖 */
  note: string
  /** 走到哪裡，0 到 1 */
  meter: number
}

/** 進展最上面那一張的財務自由 */
export interface FreedomHead {
  /** 名稱 */
  name: string
  /** 走了幾成 */
  value: number
  /** 夠過幾個月與目標 */
  note: string
  /** 等級 */
  level?: Level
}

/** 進展最上面那一張的屬性 */
export interface ProgressHeadProps {
  /** 時代 */
  era: EraHead
  /** 財務自由 */
  freedom: FreedomHead
}

/** 世界裡的一張成就卡，成就卡與進展的詳細的輸入 */
export interface PrizeState {
  /** 開啟了 */
  open?: boolean
  /** 達成一次就算 */
  once?: boolean
  /** 達成了 */
  done?: boolean
  /** 還差多少 */
  left?: number
  /** 走到哪裡，目標值小於或等於 0 時是 null */
  progress?: number | null
  /** 現在的數 */
  n?: number
  /** 第幾級 */
  level?: number
  /** 現在的值 */
  value?: number
  /** 到過的級 */
  reached?: number[]
}

/** 成就卡的屬性 */
export interface PrizeCardProps {
  /** 鍵 */
  key: string
  /** 徽章 */
  badge: BadgeProps
  /** 色系 */
  hue: Hue
  /** 名稱 */
  name: string
  /** 說明 */
  note: string
  /** 第幾級 */
  count?: number
  /** 長條 */
  meter?: MeterValue
  /** 達成 */
  done?: boolean
  /** 淡掉 */
  away?: boolean
  /** 放大的一張 */
  large?: boolean
  /** 按了打開放大的成就卡 */
  on: { press: PrizeEvent }
}

/** 島上的一樣東西 */
export type DetailThing =
  | { kind: 'land'; node: string; unit: string }
  | { kind: 'island'; cls: string }
  | { kind: 'debt'; node: string }
  | { kind: 'boat'; cls: string; flow: 'inflow' | 'outflow' }
  | { kind: 'flag'; id: string }
  | { kind: 'wonder'; id: string }
  | { kind: 'lighthouse' }

/** 一樣東西在島上的樣子 */
export type DetailArt =
  | { kind: 'building'; island: number; tier: number }
  | { kind: 'crane'; cleared: boolean }
  | { kind: 'boat'; flow: 'inflow' | 'outflow'; tier: number }
  | { kind: 'flag'; state: FlagState }
  | { kind: 'wonder'; badge: Badge | null; name: string }
  | { kind: 'lighthouse'; floors: number; room: number; light: number }

/** 怎麼算的主題 */
export type HowTopic = 'resources' | 'land' | 'era' | 'freedom' | 'lighthouse' | 'flags' | 'boats'

/** 詳細的卡與收據的大的數字 */
export interface DetailTotal {
  /** 名稱 */
  name: string
  /** 數字 */
  amount: AmountValue
}

/** 詳細的卡的屬性 */
export interface DetailCardProps {
  /** 鍵 */
  key: string
  /** 在島上的樣子 */
  art: DetailArt
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 大的數字 */
  total?: DetailTotal
  /** 幾列 */
  rows: ListRowProps[]
  /** 怎麼算的主題 */
  how?: HowTopic
  /** 打開它的事件 */
  open?: LedgerEvent | NodeEvent | LensEvent
}

/** 搜尋清單的選項 */
export interface SearchListOptions {
  /** 提示，預設「搜尋」 */
  hint?: string
  /** 關鍵字，預設 '' */
  query?: string
  /** 選取的那一個的鍵 */
  picked?: string
}

/** 搜尋清單的屬性 */
export interface SearchListProps {
  /** 提示 */
  hint: string
  /** 關鍵字 */
  query: string
  /** 每一個項目 */
  items: ListRowProps[]
}

/** 月曆的選項 */
export interface CalendarOfOptions {
  /** 翻到哪一個月，預設這個月 */
  month?: string
  /** 選取的那一天 */
  picked?: string
}

/** 月曆的事件 */
export interface CalendarOn {
  /** 按一天，日子由畫的地方補上 */
  pick: DayEvent
  /** 上個月 */
  prev: MonthEvent
  /** 下個月 */
  next: MonthEvent
  /** 上一年的同一個月 */
  prevYear: MonthEvent
  /** 下一年的同一個月 */
  nextYear: MonthEvent
}

/** 月曆的屬性，帶事件 */
export interface CalendarPickProps extends CalendarProps {
  /** 事件 */
  on: CalendarOn
}

/** 挑圖示時的一個分類的鍵：自己的圖示與 Phosphor 的每一個分類 */
export type IconSetKey =
  | 'own'
  | 'finances'
  | 'commerce'
  | 'travel'
  | 'objects'
  | 'health'
  | 'people'
  | 'nature'
  | 'weather'
  | 'games'
  | 'media'
  | 'communications'
  | 'office'
  | 'technology'
  | 'design'
  | 'editor'
  | 'arrows'
  | 'system'
  | 'brands'

/** 挑圖示用的資料：載入圖示之後讀出來，照語系分成每一個分類 */
export interface IconIndex {
  /** 自己的每一個圖示的說明 */
  own: IconMeta[]
  /** Phosphor 的每一個圖示的說明 */
  meta: IconMeta[]
}

/** 挑圖示時的一個分類：鍵、名稱與每一個圖示，圖示帶搜尋用的標籤 */
export interface IconSetGroup {
  /** 鍵 */
  key: IconSetKey
  /** 名稱 */
  name: string
  /** 每一個圖示 */
  icons: Array<{ id: IconId; tags?: string | string[] }>
}

/** 徽章的挑選的選項 */
export interface BadgePickerOptions {
  /** 名稱 */
  name?: string
  /** 上層的徽章 */
  inherited?: Badge
}

/** 徽章現在的樣子 */
export interface BadgeFace {
  /** 徽章 */
  badge: BadgeProps
  /** 色系 */
  hue: Hue
  /** 名稱 */
  name: string
}

/** 徽章的挑選上面的一顆按鈕 */
export interface PickButton {
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 停用 */
  disabled?: boolean
  /** 按了發出的事件 */
  on: PressOn
}

/** 徽章的挑選的一格 */
export interface BadgeTile {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 選了它之後的徽章 */
  badge: BadgeProps
  /** 色系 */
  hue: Hue
  /** 選取 */
  selected?: boolean
  /** 淡掉 */
  away?: boolean
  /** 按了發出的事件，沒有時不能按 */
  on?: PressOn
}

/** 徽章的挑選的一組 */
export interface BadgeTileGroup {
  /** 鍵 */
  key: 'hue' | 'base' | 'trim' | 'secondary'
  /** 名稱 */
  name: string
  /** 淡掉 */
  away?: boolean
  /** 每一格 */
  tiles: BadgeTile[]
}

/** 徽章的挑選的屬性 */
export interface BadgePickerProps {
  /** 現在的樣子 */
  face: BadgeFace
  /** 選圖示 */
  main: PickButton
  /** 不用圖示 */
  clear: PickButton
  /** 沿用上層 */
  inherit?: PickButton
  /** 每一組 */
  groups: BadgeTileGroup[]
}

/** 徽章的摘要 */
export interface BadgeSummary {
  /** 現在的樣子 */
  face: BadgeFace
  /** 一句話 */
  text: string
}

/** 圖示的格子的一格 */
export interface IconItem {
  /** 鍵 */
  key: string
  /** 圖示 */
  icon: IconId
  /** 名稱 */
  name: string
  /** 選取 */
  selected?: boolean
  /** 搜尋的標籤 */
  tags?: string | string[]
  /** 按了發出的事件 */
  on: { press: BadgeEvent }
}

/** 圖示的格子的一段 */
export interface IconGroup {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 每一格 */
  items: IconItem[]
}

/** 圖示的格子的屬性 */
export interface IconGridProps {
  /** 提示 */
  hint: string
  /** 關鍵字 */
  query?: string
  /** 項目 */
  items?: IconItem[]
  /** 分段 */
  groups?: IconGroup[]
}

/** 週期的頻率 */
export type CycleFreq = 'none' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'

/** 遇到週末怎麼辦 */
export type WeekendShift = 'none' | 'before' | 'after'

/** 分解的週期 */
export interface CycleParts {
  /** 頻率 */
  freq: CycleFreq | string
  /** 每幾個一次 */
  interval: number
  /** 幾月 */
  bymonth: string | null
  /** 星期幾 */
  byday: string[]
  /** 幾號，-1 是月底 */
  monthday: string | null
  /** 遇到週末怎麼辦 */
  weekend: WeekendShift
  /** 認不得的段 */
  rest: Record<string, string>
  /** 照 RRULE 沒有那一號的月份跳過 */
  strict?: boolean
}

/** 選項，帶事件 */
export interface ChoiceOption extends SwitchOption {
  /** 按了發出的事件 */
  on?: PressOn
}

/** 加減的一邊，帶事件 */
export interface StepSide extends StepperSide {
  /** 按了發出的事件 */
  on?: PressOn
}

/** 週期的挑選的每幾個一次 */
export interface CycleEvery {
  /** 寫成字 */
  text: string
  /** 少一個 */
  less: StepSide
  /** 多一個 */
  more: StepSide
}

/** 週期的挑選的頻率 */
export interface CycleFreqs {
  /** 選了的 */
  picked: CycleFreq | string
  /** 選項 */
  options: ChoiceOption[]
}

/** 週期的挑選的週末 */
export interface CycleWeekend {
  /** 選了的 */
  picked: WeekendShift
  /** 選項 */
  options: ChoiceOption[]
}

/** 週期的挑選的屬性 */
export interface CyclePickerProps {
  /** 寫成結果的一句 */
  text: string
  /** 頻率 */
  freqs: CycleFreqs
  /** 每幾個一次 */
  every?: CycleEvery
  /** 星期幾 */
  weekdays?: ChoiceOption[]
  /** 幾月 */
  months?: ChoiceOption[]
  /** 幾號 */
  monthdays?: ChoiceOption[]
  /** 遇到週末怎麼辦 */
  weekend?: CycleWeekend
}

/** 建議的籤 */
export interface SuggestItem {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 色系 */
  hue?: Hue
  /** 選取 */
  selected?: boolean
  /** 後面的小字 */
  tail?: number
  /** 用過幾次 */
  count?: number
  /** 按了發出的事件 */
  on?: PressOn
}

/** 標籤的挑選的事件 */
export interface TagPickerOn {
  /** 換了選了的標籤，值由畫的地方補上 */
  change: TagsEvent
  /** 打字，值由畫的地方補上 */
  query: QueryEvent
}

/** 標籤的挑選的屬性 */
export interface TagPickerProps {
  /** 選了的標籤 */
  tags: string[]
  /** 提示 */
  hint: string
  /** 關鍵字 */
  query: string
  /** 用過的標籤與新增 */
  suggestions: SuggestItem[]
  /** 事件 */
  on: TagPickerOn
}

/** 月份的回放的一格，帶事件 */
export interface ReplayMonth extends MonthCell {
  /** 按了看那一個月 */
  on: { press: MonthEvent }
}

/** 月份的回放的屬性 */
export interface ReplayProps extends MonthsProps {
  /** 每一個月 */
  months: ReplayMonth[]
  /** 播放中 */
  playing: boolean
  /** 播放或暫停 */
  on: { play: PlayEvent }
}

/** 自訂的期間的一頭 */
export interface SpanEnd {
  /** 名稱 */
  name: string
  /** 日子 */
  value: string
  /** 按了開月曆 */
  on: { press: OpenEvent }
}

/** 自訂的起訖 */
export interface SpanCustom {
  /** 起 */
  since: SpanEnd
  /** 訖 */
  until: SpanEnd
}

/** 期間的挑選的屬性 */
export interface SpanPickerProps {
  /** 寫成結果的一句 */
  text: string
  /** 預設的期間與自訂 */
  options: SuggestItem[]
  /** 自訂的起訖 */
  custom?: SpanCustom
}

/** 期間的挑選的選項 */
export interface SpanPickerOptions {
  /** 今天 */
  today: string
  /** 正在自訂，預設 false */
  custom?: boolean
}

/** 怎麼算的選項 */
export interface HowOptions {
  /** 選取的節點 */
  selected?: string
  /** 檔案裡的狀態 */
  state?: WorldState
}

/** 換算路上的一站：站、換到這一站的那一段與問哪一個市場 */
export interface RouteStop {
  /** 站：帳本裡的單位是代號，帳本外的是 @ 加上市場上的東西 */
  stop: string
  /** 換到這一站的那一段 */
  step?: PriceStep
  /** 那一段問哪一個市場 */
  market?: string
}

/** 怎麼算的結果 */
export interface HowView {
  /** 名稱 */
  name: string
  /** 推導圖 */
  flow: FlowProps
  /** 選取的節點與它的輸入 */
  rows: ListRowProps[]
  /** 代入數字的算式 */
  worked?: string
}

/** 鏡頭輸出的形狀 */
export type OutputShape = 'value' | 'series' | 'groups' | 'matrix'

/** 編輯一張卡的一個選項 */
export interface CardChoice {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 選取 */
  selected?: boolean
  /** 按了改那一張卡 */
  on: { press: CardEvent }
}

/** 移除一張卡 */
export interface CardRemove {
  /** 鍵 */
  key: 'remove'
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 種類 */
  kind: 'danger'
  /** 按了移除 */
  on: { press: CardEvent }
}

/** 編輯一張卡的幾樣 */
export interface CardEdit {
  /** 視角 */
  views: CardChoice[]
  /** 大小 */
  sizes: CardChoice[]
  /** 移除 */
  remove: CardRemove
}

/** 資訊卡的事件 */
export interface InfoCardOn {
  /** 打開鏡頭的檢視器 */
  press: LensEvent
  /** 怎麼算 */
  how: HowEvent
}

/** 資訊卡的屬性 */
export interface InfoCardProps {
  /** 鍵 */
  key: string
  /** 大小 */
  size: CardSize
  /** 視角 */
  view?: ViewKey
  /** 名稱 */
  name: string
  /** 鏡頭的徽章 */
  badge?: Badge
  /** 鏡頭不見了 */
  missing?: boolean
  /** 視角的幾段 */
  body: Section[]
  /** 事件 */
  on?: InfoCardOn
  /** 編輯中的幾樣 */
  edit?: CardEdit
}

/** 資訊卡的選項 */
export interface CardOfOptions {
  /** 編輯中 */
  editing?: boolean
  /** 能用的大小 */
  sizes?: CardSize[]
  /** 報表與交易清單看哪一段期間：undefined 照預設，null 是全部 */
  span?: DateSpan | null
  /** 表照哪一欄排、方向與選取的列 */
  table?: TableState
}

/** 一個視角的內容的選項 */
export interface ViewOfOptions {
  /** 報表與交易清單看哪一段期間：undefined 照預設，null 是全部 */
  span?: DateSpan | null
  /** 哪一張卡 */
  card?: string
  /** 表照哪一欄排、方向與選取的列 */
  table?: TableState
}

/** 結果的表的選項 */
export interface ResultTableOptions {
  /** 最多幾段，預設 6 */
  last?: number
  /** 排序依據的欄 */
  sort?: number
  /** 方向，預設 descending */
  dir?: SortDir
  /** 選取的列 */
  selected?: string
  /** 留著的列 */
  keep?: Set<string>
  /** 期間 */
  span?: DateSpan
  /** 哪一張卡，預設檢視器的那一張 */
  card?: string
}

/** 一張表記著的：照哪一欄排、方向與選取的列 */
export type TableState = Pick<ResultTableOptions, 'dir' | 'selected' | 'sort'>

/** 結果的表的一格，有值的 */
export interface ResultCellValue extends AmountValue {
  /** 核心交出的換不了的原因 */
  fail?: ConvertFailure
}

/** 結果的表的一格，沒有值時是 null */
export type ResultCell = ResultCellValue | null

/** 結果的表的一列 */
export interface ResultRowView {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 每一格 */
  cells: ResultCell[]
  /** 選取 */
  selected?: boolean
  /** 層 */
  depth?: number
  /** 按了發出的事件 */
  on: PressOn
}

/** 結果的表的合計 */
export interface ResultTotal {
  /** 名稱 */
  name: string
  /** 每一格 */
  cells: ResultCell[]
}

/** 結果的表的屬性 */
export interface ResultTableProps {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name?: string
  /** 欄名 */
  head: string[]
  /** 每一列 */
  rows: ResultRowView[]
  /** 合計 */
  total?: ResultTotal
  /** 排序依據的欄 */
  sort?: number
  /** 方向 */
  dir?: SortDir
  /** 欄名不能排序 */
  fixed?: boolean
  /** 沒有值的格子空著，預設是一槓 */
  blank?: boolean
  /** 按欄名排序，欄由畫的地方補上，欄名不能排序的可以沒有 */
  on?: { sort: SortEvent }
}

/** 每一段的圖的屬性 */
export interface SeriesChartProps {
  /** 鍵 */
  key: string
  /** 哪一種圖 */
  kind: 'bars' | 'line'
  /** 名稱 */
  title: string
  /** 段的名稱 */
  labels: string[]
  /** 今天是第幾段 */
  today?: number
  /** 堆疊 */
  stacked: boolean
  /** 數列 */
  series: ChartSeries[]
}

/** 一張圖：種類加上那一種圖的屬性 */
export type PlotSpec =
  | ({ kind: 'bars' } & BarsProps)
  | ({ kind: 'line' } & LineProps)
  | ({ kind: 'area' } & AreaProps)
  | ({ kind: 'periods' } & PeriodsProps)
  | ({ kind: 'waterfall' } & WaterfallProps)
  | ({ kind: 'pie' } & PieProps)
  | ({ kind: 'ranking' } & RankingProps)
  | ({ kind: 'ruler' } & RulerProps)
  | ({ kind: 'segments' } & SegmentsProps)
  | ({ kind: 'heatmap' } & HeatmapProps)
  | ({ kind: 'spark' } & SparkProps)
  | ({ kind: 'progress' } & ProgressProps)
  | ({ kind: 'kline' } & KlineProps)
  | ({ kind: 'sankey' } & SankeyProps)
  | ({ kind: 'chain' } & ChainProps)

/** 算式的記號的種類 */
export type TokenKind = 'num' | 'name' | 'str' | 'op' | 'open' | 'close' | 'comma'

/** 算式的記號 */
export interface FormulaToken {
  /** 種類 */
  t: TokenKind
  /** 字 */
  text: string
  /** 開始的位置 */
  at: number
  /** 結束的位置 */
  end: number
}

/** 函式的一個參數的格 */
export interface FormulaArg {
  /** 開始的位置 */
  at: number
  /** 結束的位置 */
  end: number
  /** 格裡的段 */
  parts: FormulaPart[]
  /** 這一格要填什麼 */
  hint: string
  /** 游標在這一格 */
  active?: boolean
}

/** 算式的一段 */
export type FormulaPart =
  | { k: 'num'; text: string; at?: number; end?: number }
  | { k: 'var'; name: string; at?: number; end?: number }
  | {
      k: 'ref'
      /** 參數的鍵 */
      id: string
      name: string
      at?: number
      end?: number
    }
  | { k: 'node'; id: string; name: string; at?: number; end?: number }
  | { k: 'lens'; id: string; name: string; at?: number; end?: number }
  | { k: 'op'; text: string; at?: number; end?: number }
  | { k: 'call'; fn: string; name: string; at: number; end?: number; args: FormulaArg[] }
  | { k: 'caret' }

/** 算式的樣子與一句話的選項 */
export interface FormulaViewOptions {
  /** 參數 */
  vars?: string[]
  /** 名稱的寫法 */
  names?: Record<string, string>
  /** 科目的名稱 */
  nodeName?: (id: string) => string
  /** 鏡頭的名稱 */
  lensName?: (id: string) => string
}

/** 函式的一列 */
export interface FnRowProps extends ListRowProps {
  /** 函式的圖示 */
  icon: IconId
  /** 色系 */
  hue: Hue
  /** 要填的參數 */
  chips: RowChip[]
  /** 按了放進這個函式 */
  on: { press: FnEvent }
}

/** 鍵盤的選項 */
export interface PadOptions {
  /** 游標，預設在最後 */
  cursor?: number
  /** 單位 */
  unit?: string
  /** 小數位數：有給時照它四捨五入並補齊，沒有給時照數字自己的位數 */
  decimals?: number
  /** 打算式 */
  formula?: boolean
  /** 參數 */
  vars?: string[]
  /** 名稱的寫法 */
  names?: Record<string, string>
  /** 科目的名稱 */
  nodeName?: (id: string) => string
  /** 鏡頭的名稱 */
  lensName?: (id: string) => string
  /** 試算的一句 */
  trial?: string
}

/** 鍵盤的事件 */
export interface PadOn {
  /** 按一個鍵，鍵由畫的地方補上 */
  key: KeyEvent
  /** 按算式的一格，位置由畫的地方補上 */
  cursor?: CursorEvent
}

/** 鍵盤的屬性 */
export interface PadProps {
  /** 打了什麼 */
  view: FormulaPart[]
  /** 試算的一句 */
  trial?: string
  /** 參數的籤 */
  vars?: SuggestItem[]
  /** 多的一列 */
  extra: KeypadKey[]
  /** 算出來的數字，寫成字 */
  value?: string
  /** 問題 */
  problem?: string
  /** 單位 */
  unit?: string
  /** 事件 */
  on: PadOn
}

/** 一個科目的兩行：[上一行, 下一行] */
export type PathLines = [string | null, string]

/** 備註的屬性 */
export interface NoteFieldProps {
  /** 名稱 */
  name: string
  /** 值 */
  value: string
  /** 提示 */
  hint: string
  /** 沒有框 */
  bare?: boolean
  /** 打字，值由畫的地方補上 */
  on: { change: NoteEvent | SetEvent }
}

/** 表頭的日期與時間的一顆小籤 */
export interface WhenChip {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 按了彈出挑選 */
  on: PressOn
}

/** 表頭寫成算式的總金額 */
export interface FormulaTotal {
  /** 算式的段 */
  parts: FormulaPart[]
}

/** 表頭的屬性 */
export interface EntryHeadProps {
  /** 名稱 */
  name: string
  /** 總金額：數字，或規則的表頭寫的算式 */
  total?: AmountValue | FormulaTotal
  /** 別的單位與換成的 */
  sub?: string
  /** 日期與時間 */
  when: WhenChip[]
  /** 備註 */
  note: NoteFieldProps
  /** 用過的備註的建議 */
  suggest?: SuggestItem[]
  /** 總金額按了的事件 */
  on?: PressOn
}

/** 從與到的一格 */
export interface EndCell {
  /** 哪一個欄位 */
  field: string
  /** 數字 */
  text?: string
  /** 幣別 */
  name?: string
  /** 算式的段 */
  parts?: FormulaPart[]
  /** 按了開鍵盤或換幣別 */
  on: PressOn
}

/** 從與到的一列 */
export interface EndRowProps {
  /** 哪一端 */
  key: 'from' | 'to'
  /** 哪一端的名稱 */
  side: string
  /** 名稱上面一行 */
  top: string
  /** 名稱 */
  main: string
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 還沒選擇 */
  empty?: boolean
  /** 問題 */
  problem?: string
  /** 數字那一格 */
  amount?: EndCell
  /** 幣別那一格 */
  unit?: EndCell
  /** 按了開科目的樹 */
  on: PressOn
}

/** 數字那一條的一列 */
export interface AmountBarRow {
  /** 鍵 */
  key: 'amount' | 'toAmount'
  /** 名稱 */
  label: string
  /** 單位與按了換 */
  unit: { name: string; on: PressOn }
  /** 畫面上的數字 */
  text: string
  /** 不寫名稱 */
  quiet?: boolean
  /** 問題 */
  problem?: string
  /** 按了開鍵盤 */
  on: PressOn
}

/** 日期那幾格的一格 */
export interface DateCell {
  /** 鍵 */
  key: 'day' | 'time' | 'on' | 'tags'
  /** 名稱 */
  label: string
  /** 值 */
  value: string
  /** 淡的字 */
  faint?: boolean
  /** 問題 */
  problem?: string
  /** 按了彈出挑選 */
  on: PressOn
}

/** 明細的清單 */
export interface LinesListProps {
  /** 每一組明細一列 */
  rows: ListRowProps[]
  /** 新增、分攤或合併、刪除 */
  actions: ActionProps[]
}

/** 一排可以按的的選項 */
export interface ChoicesOptions {
  /** 等寬 */
  equal?: boolean
  /** 格數 */
  columns?: number
  /** 可以選幾個 */
  multi?: boolean
  /** 名稱 */
  name?: string
  /** 一律下拉 */
  drop?: boolean
}

/** 加減的屬性，帶事件 */
export interface StepProps {
  /** 現在的值 */
  value: string
  /** 減 */
  less: StepSide
  /** 加 */
  more: StepSide
}

/** 滾輪的一格，帶事件 */
export interface WheelChoice extends WheelOption {
  /** 選了 */
  selected?: boolean
  /** 停在這一格時發出的事件 */
  on?: PressOn
}

/** 一排滾輪的一欄 */
export interface WheelColumn {
  /** 名稱 */
  name: string
  /** 每一格 */
  options: WheelChoice[]
}

/** 一排滾輪的屬性，帶事件 */
export interface WheelsSpec extends WheelsProps {
  /** 每一欄 */
  columns: WheelColumn[]
}

/** 滑桿的屬性，帶事件 */
export interface SliderSpec extends SliderProps {
  /** 修改，值由畫的地方補上 */
  on: { change: SliderChange }
}

/** 一個選項的樣子 */
export type LookArt =
  | { kind: 'keeper'; value: KeeperLook; name: string; whole?: boolean }
  | { kind: 'building'; value: StyleKey }
  | { kind: 'surface'; value: Surface; name: string; amount: AmountValue }
  | { kind: 'rise'; value: ColorWay; amounts: AmountValue[] }
  | { kind: 'trade'; value: ColorWay }
  | { kind: 'flow'; value: ColorWay; amounts: AmountValue[] }
  | { kind: 'chips'; names: string[]; first?: boolean; note?: string }
  | { kind: 'amount'; amount: AmountValue }
  | { kind: 'progress'; value: number; name: string }
  | { kind: 'meter'; value: number; note: string }

/** 有預覽的選項的一個 */
export interface LookOption {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 選取 */
  selected?: boolean
  /** 還沒解鎖：樣子畫成灰的、右下角一個鎖，說明寫解鎖的條件 */
  locked?: boolean
  /** 樣子 */
  art: LookArt
  /** 按了發出的事件 */
  on: PressOn
}

/** 放大的那一個 */
export interface LookHero {
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 樣子 */
  art: LookArt
}

/** 有預覽的選項的屬性 */
export interface LookPickProps {
  /** 選項 */
  options: LookOption[]
  /** 放大的那一個 */
  hero?: LookHero
}

/** 送出事件的函式 */
export type Send = (e: AppEvent) => void
