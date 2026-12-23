/** 一頁裡的每一段：區塊與頁面的純函式交出、一頁的內容照 ui 畫 */

import type {
  AppEvent,
  BareEvent,
  CardOrderEvent,
  FoldEvent,
  InputChange,
  OpenEvent,
  QueryEvent,
  ReorderEvent,
  SliderChange,
  ToggleChange,
} from './app'
import type { Hue } from './ledger'
import type { Level } from './lens'
import type { ActionProps } from './page'
import type { AmountValue, BadgeProps, FlowProps, IconId, MenuItem, TimelineProps } from './parts'
import type {
  BadgeFace,
  BadgePickerProps,
  CalendarPickProps,
  ChoiceOption,
  CyclePickerProps,
  DetailCardProps,
  DetailTotal,
  EndRowProps,
  EntryHeadProps,
  FormulaPart,
  IconGridProps,
  InfoCardProps,
  ListRowProps,
  LookArt,
  LookHero,
  LookOption,
  NumberCardProps,
  PadProps,
  PlotSpec,
  PressOn,
  PrizeCardProps,
  ProgressHeadProps,
  ResultTableProps,
  SearchListProps,
  SeriesChartProps,
  SpanPickerProps,
  StepSide,
  SuggestItem,
  TagPickerProps,
  WheelColumn,
} from './widgets'

/** 每一段共有的欄位 */
export interface SectionBase {
  /** 鍵 */
  key: string
  /** 釘住 */
  pin?: boolean
}

/** 期間的切換的事件 */
export interface PeriodOn {
  /** 上一段 */
  prev?: AppEvent
  /** 下一段 */
  next?: AppEvent
  /** 開挑選 */
  open: OpenEvent
}

/** 一段：期間的切換 */
export interface PeriodSection extends SectionBase {
  /** 種類 */
  ui: 'period'
  /** 名稱 */
  name: string
  /** 事件 */
  on: PeriodOn
}

/** 一段：換一種看法的切換鈕 */
export interface SwitchSection extends SectionBase {
  /** 種類 */
  ui: 'switch'
  /** 名稱 */
  name: string
  /** 選項 */
  options: ChoiceOption[]
}

/** 一段：總數 */
export interface TotalSection extends SectionBase {
  /** 種類 */
  ui: 'total'
  /** 名稱 */
  name: string
  /** 數字 */
  amount?: AmountValue
  /** 寫成字的值 */
  value?: string
  /** 說明寫成算式 */
  parts?: FormulaPart[]
  /** 說明，一行或幾行 */
  note?: string | string[]
}

/** 一段：收合列與它底下的東西 */
export interface GroupSection extends SectionBase {
  /** 種類 */
  ui: 'group'
  /** 名稱 */
  name: string
  /** 數量 */
  count?: number
  /** 展開 */
  open?: boolean
  /** 淡的小標、不能收合 */
  heading?: boolean
  /** 合計 */
  total?: AmountValue
  /** 底下的列 */
  rows?: ListRowProps[]
  /** 底下的分開的清單的每一張 */
  cards?: ListRowProps[]
  /** 底下的成就卡 */
  prizes?: PrizeCardProps[]
  /** 底下的資訊卡排成的格子 */
  board?: InfoCardProps[]
  /** 底下的推導圖 */
  flow?: FlowProps
  /** 底下的表單的幾欄 */
  fields?: Section[]
  /** 底下的設定的幾列 */
  settings?: Section[]
  /** 排好之後的事件 */
  reorder?: ReorderEvent
  /** 按收合列的事件 */
  on?: { press: FoldEvent }
}

/** 一段：清單 */
export interface ListSection extends SectionBase {
  /** 種類 */
  ui: 'list'
  /** 列 */
  rows: ListRowProps[]
  /** 放在設定的卡裡 */
  card?: boolean
}

/** 一段：設定的列排成一張卡 */
export interface CardSection extends SectionBase {
  /** 種類 */
  ui: 'card'
  /** 每一列，表單的欄的那幾種段 */
  rows: Section[]
}

/** 一段：分開的清單 */
export interface CardsSection extends SectionBase {
  /** 種類 */
  ui: 'cards'
  /** 列 */
  rows: ListRowProps[]
}

/** 一段：數字卡 */
export interface FiguresSection extends SectionBase {
  /** 種類 */
  ui: 'figures'
  /** 數字卡 */
  cards: NumberCardProps[]
}

/** 一段：小標 */
export interface HeadingSection extends SectionBase {
  /** 種類 */
  ui: 'heading'
  /** 名稱 */
  name: string
  /** 淡的，畫的地方沒有讀 */
  quiet?: boolean
  /** 靠右的動作 */
  action?: ActionProps
}

/** 一段：每一段的圖 */
export interface ChartSection extends SectionBase {
  /** 種類 */
  ui: 'chart'
  /** 圖 */
  chart: SeriesChartProps
}

/** 一段：視角的一張圖 */
export interface PlotSection extends SectionBase {
  /** 種類 */
  ui: 'plot'
  /** 圖 */
  plot: PlotSpec
}

/** 一段：資訊卡排成的格子 */
export interface BoardSection extends SectionBase {
  /** 種類 */
  ui: 'board'
  /** 資訊卡 */
  cards: InfoCardProps[]
  /** 排好之後的事件 */
  reorder?: CardOrderEvent
  /** 觸控長按的事件 */
  hold?: BareEvent
  /** 編輯中 */
  editing?: boolean
}

/** 一段：時間軸 */
export interface TimelineSection extends SectionBase {
  /** 種類 */
  ui: 'timeline'
  /** 時間軸 */
  timeline: TimelineProps
}

/** 一段：推導圖 */
export interface FlowSection extends SectionBase {
  /** 種類 */
  ui: 'flow'
  /** 推導圖 */
  flow: FlowProps
}

/** 一段：一樣東西的詳細 */
export interface DetailSection extends SectionBase {
  /** 種類 */
  ui: 'detail'
  /** 詳細的卡 */
  card: DetailCardProps
}

/** 一段：一筆交易的收據 */
export interface SlipSection extends SectionBase {
  /** 種類 */
  ui: 'slip'
  /** 名稱 */
  name: string
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 日期、星期與時間 */
  when: string
  /** 備註 */
  note?: string
  /** 規則的戳記上的字，由規則入帳的才有 */
  stamp?: string
  /** 分錄：科目、借方與貸方 */
  table: ResultTableProps
  /** 總計 */
  total: DetailTotal
  /** 總計的說明：共幾項 */
  count: string
  /** 總計下面的幾列：標籤與入帳的規則 */
  rows: Array<Pick<ListRowProps, 'key' | 'name' | 'on' | 'value'>>
}

/** 一段：一張成就卡 */
export interface PrizeSection extends SectionBase {
  /** 種類 */
  ui: 'prize'
  /** 成就卡 */
  card: PrizeCardProps
}

/** 一段：結果的表 */
export interface TableSection extends SectionBase {
  /** 種類 */
  ui: 'table'
  /** 表 */
  table: ResultTableProps
}

/** 一段：進展最上面那一張 */
export interface ProgressHeadSection extends SectionBase {
  /** 種類 */
  ui: 'progress-head'
  /** 時代與財務自由 */
  head: ProgressHeadProps
}

/** 對照的表的一列 */
export interface CompareRow {
  /** 名稱 */
  name: string
  /** 每一格 */
  cells: string[]
}

/** 一段：對照的表 */
export interface CompareSection extends SectionBase {
  /** 種類 */
  ui: 'compare'
  /** 名稱 */
  name?: string
  /** 欄名 */
  head: string[]
  /** 每一列 */
  rows: CompareRow[]
}

/** 一段：一排按鈕 */
export interface ButtonsSection extends SectionBase {
  /** 種類 */
  ui: 'buttons'
  /** 動作 */
  actions: ActionProps[]
}

/** 一段：一句話 */
export interface SaySection extends SectionBase {
  /** 種類 */
  ui: 'say'
  /** 一句話，寫成「名稱：值」的是一欄 */
  text: string
}

/** 一段：空的狀態 */
export interface EmptySection extends SectionBase {
  /** 種類 */
  ui: 'empty'
  /** 圖示 */
  icon?: IconId
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 唯一能做的那一顆 */
  action?: ActionProps
}

/** 一段：輸入框 */
export interface InputSection extends SectionBase {
  /** 種類 */
  ui: 'input'
  /** 名稱 */
  name: string
  /** 值 */
  value: string
  /** 提示 */
  hint?: string
  /** 數字的鍵盤 */
  number?: boolean
  /** 多行的行數 */
  lines?: number
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 停用 */
  disabled?: boolean
  /** 不寫名稱 */
  hideName?: boolean
  /** 交進 input 的事件，留在物件裡 */
  event?: InputChange
  /** 打完才送：按 Enter 或離開這一格時送出一次，打字當中不送；把打的字加進清單的欄位用它 */
  commit?: boolean
  /** 打字，值由畫的地方補上 */
  on: { change: InputChange }
}

/** 按了開挑選的一列的事件 */
export interface PressSectionOn {
  /** 打開挑選或照它送出 */
  press: AppEvent
  /** 清除 */
  clear?: AppEvent
}

/** 一段：按了開挑選的一列 */
export interface PressSection extends SectionBase {
  /** 種類 */
  ui: 'press'
  /** 名稱 */
  name: string
  /** 現在的值 */
  value?: string
  /** 值前面的徽章 */
  face?: BadgeFace
  /** 值是淡的 */
  faint?: boolean
  /** 問題 */
  problem?: string
  /** 說明 */
  note?: string
  /** 清除的事件，留在物件裡 */
  clear?: AppEvent
  /** 事件 */
  on: PressSectionOn
}

/** 一段：一排選項 */
export interface ChoiceSection extends SectionBase {
  /** 種類 */
  ui: 'choice'
  /** 名稱 */
  name: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 選項 */
  options: ChoiceOption[]
  /** 等寬 */
  equal?: boolean
  /** 可以選幾個 */
  multi?: boolean
  /** 格數 */
  columns?: number
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
}

/** 一段：開關 */
export interface ToggleSection extends SectionBase {
  /** 種類 */
  ui: 'toggle'
  /** 名稱 */
  name: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 開 */
  value: boolean
  /** 換開關，值由畫的地方補上 */
  on: { change: ToggleChange }
}

/** 一段：加減 */
export interface StepperSection extends SectionBase {
  /** 種類 */
  ui: 'stepper'
  /** 名稱 */
  name: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 現在的值 */
  value: string
  /** 減 */
  less: StepSide
  /** 加 */
  more: StepSide
}

/** 一段：滑桿 */
export interface SliderSection extends SectionBase {
  /** 種類 */
  ui: 'slider'
  /** 名稱 */
  name: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 值 */
  value: number
  /** 最小 */
  min?: number
  /** 最大 */
  max?: number
  /** 一格 */
  step?: number
  /** 刻度的段數 */
  ticks?: number
  /** 刻度的字 */
  labels?: number[]
  /** 照現在的值算出來的樣子 */
  preview?: LookArt
  /** 修改，值由畫的地方補上 */
  on: { change: SliderChange }
}

/** 一段：整筆的問題 */
export interface ProblemsSection extends SectionBase {
  /** 種類 */
  ui: 'problems'
  /** 每一句問題 */
  lines: string[]
}

/** 一段：記帳單的表頭 */
export interface EntryHeadSection extends SectionBase {
  /** 種類 */
  ui: 'entry-head'
  /** 表頭 */
  head: EntryHeadProps
}

/** 一段：從與到 */
export interface EndRowsSection extends SectionBase {
  /** 種類 */
  ui: 'end-rows'
  /** 兩端 */
  rows: EndRowProps[]
}

/** 一段：搜尋清單 */
export interface SearchSection extends SectionBase {
  /** 種類 */
  ui: 'search'
  /** 搜尋清單 */
  list: SearchListProps
}

/** 一段：搜尋那一頁最上面的一格 */
export interface FindSection extends SectionBase {
  /** 種類 */
  ui: 'find'
  /** 提示 */
  hint: string
  /** 打的字 */
  value: string
  /** 打字，值由畫的地方補上 */
  on: { change: QueryEvent }
}

/** 一段：圖示的格子 */
export interface IconsSection extends SectionBase {
  /** 種類 */
  ui: 'icons'
  /** 圖示的格子 */
  grid: IconGridProps
}

/** 一段：月曆 */
export interface CalendarSection extends SectionBase {
  /** 種類 */
  ui: 'calendar'
  /** 月曆 */
  calendar: CalendarPickProps
}

/** 一段：期間的挑選 */
export interface SpanSection extends SectionBase {
  /** 種類 */
  ui: 'span'
  /** 期間的挑選 */
  picker: SpanPickerProps
}

/** 一段：一排可以按的籤 */
export interface ChipsSection extends SectionBase {
  /** 種類 */
  ui: 'chips'
  /** 每一顆 */
  items: SuggestItem[]
}

/** 選單的一項，帶事件 */
export interface MenuActionItem extends MenuItem {
  /** 按了發出的事件 */
  on: PressOn
}

/** 一段：選單 */
export interface MenuSection extends SectionBase {
  /** 種類 */
  ui: 'menu'
  /** 名稱 */
  name: string
  /** 每一項或分隔線 */
  items: (MenuActionItem | '-')[]
}

/** 一段：一排滾輪 */
export interface WheelsSection extends SectionBase {
  /** 種類 */
  ui: 'wheels'
  /** 名稱，有它時放在一欄裡 */
  name?: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 滾輪之間的分隔的字 */
  joint?: ':' | '/'
  /** 每一欄 */
  columns: WheelColumn[]
}

/** 一段：算式與數字鍵盤 */
export interface KeypadSection extends SectionBase {
  /** 種類 */
  ui: 'keypad'
  /** 鍵盤 */
  pad: PadProps
}

/** 一段：徽章的挑選 */
export interface BadgeSection extends SectionBase {
  /** 種類 */
  ui: 'badge'
  /** 徽章的挑選 */
  picker: BadgePickerProps
  /** 問題 */
  problem?: string
}

/** 一段：週期的挑選 */
export interface CycleSection extends SectionBase {
  /** 種類 */
  ui: 'cycle'
  /** 週期的挑選 */
  cycle: CyclePickerProps
  /** 問題 */
  problem?: string
}

/** 一段：標籤的挑選 */
export interface TagsSection extends SectionBase {
  /** 種類 */
  ui: 'tags'
  /** 名稱，有它時放在一欄裡 */
  name?: string
  /** 寫在欄上的名稱 */
  label?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
  /** 標籤的挑選 */
  tags: TagPickerProps
}

/** 一段：有預覽的選項，畫在設定的卡與收合的設定裡 */
export interface LooksSection extends SectionBase {
  /** 種類 */
  ui: 'looks'
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string | null
  /** 選項 */
  options: LookOption[]
  /** 放大的那一個 */
  hero?: LookHero
  /** 打開那一頁的一列 */
  open?: PressSection
}

/** 一段：文章的一段字，一般的字 */
export interface ProseSection extends SectionBase {
  /** 種類 */
  ui: 'prose'
  /** 一段字 */
  text: string
}

/** 插圖上的一個記號：對著插圖裡的段或零件的 data-key，編號照順序 */
export interface FigureMark {
  /** 對著的 data-key */
  key: string
  /** 說明 */
  text: string
}

/** 一段：一張插圖，裡面的每一段照段的畫法，整張不能操作；記號在圖上標出那一塊與它的編號 */
export interface FigureSection extends SectionBase {
  /** 種類 */
  ui: 'figure'
  /** 插圖裡由上到下的每一段 */
  body: Section[]
  /** 記號 */
  marks?: FigureMark[]
  /** 記號的色系，和說明的列的編號同一個 */
  hue?: Hue
  /** 放不下時只畫的那幾段的鍵：裡面有記號對著的鍵的段 */
  focus?: string[]
}

/** 一段：提醒框 */
export interface CalloutSection extends SectionBase {
  /** 種類 */
  ui: 'callout'
  /** 等級 */
  level: Level
  /** 圖示，預設照等級 */
  icon?: IconId
  /** 名稱 */
  name: string
  /** 一句或幾句說明 */
  note: string
}

/** 一頁的一段 */
export type Section =
  | PeriodSection
  | SwitchSection
  | TotalSection
  | GroupSection
  | ListSection
  | CardSection
  | CardsSection
  | FiguresSection
  | HeadingSection
  | ChartSection
  | PlotSection
  | BoardSection
  | TimelineSection
  | FlowSection
  | DetailSection
  | SlipSection
  | PrizeSection
  | TableSection
  | ProgressHeadSection
  | CompareSection
  | ButtonsSection
  | SaySection
  | EmptySection
  | InputSection
  | PressSection
  | ChoiceSection
  | ToggleSection
  | StepperSection
  | SliderSection
  | ProblemsSection
  | EntryHeadSection
  | EndRowsSection
  | SearchSection
  | FindSection
  | IconsSection
  | CalendarSection
  | SpanSection
  | ChipsSection
  | MenuSection
  | WheelsSection
  | KeypadSection
  | BadgeSection
  | CycleSection
  | TagsSection
  | LooksSection
  | ProseSection
  | FigureSection
  | CalloutSection

/** 一段的種類 */
export type SectionUi = Section['ui']

/** 一頁排好的一塊：一段，或排在一起的欄與它們上面的小標 */
export interface SectionBlock {
  /** 鍵 */
  key: string
  /** 一段 */
  one?: Section
  /** 卡的標題 */
  title?: HeadingSection
  /** 卡裡的每一欄 */
  rows?: Section[]
}
