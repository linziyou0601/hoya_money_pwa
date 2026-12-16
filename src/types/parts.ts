/** 零件的屬性：每一個零件收的資料，放進去的零件用同名的 slot */

import type { BadgeBase, BadgeTrim, Hue } from './ledger'
import type { Level } from './lens'
import type { Badge3dInput, BatchOptions, SceneWorld, StageInset, ThumbMaker } from './scene'
import type { SkyName } from './screen'
import type { PressOn } from './widgets'

/** 圖示的名稱：「圖示集:名稱」 */
export type IconId = `${string}:${string}`

/** 圖示的變體 */
export type IconVariant = 'line' | 'fill'

/** 圖示的大小：icon 是圖示的邊長，small 是排序的箭頭與標籤裡的圖示，face 是空的狀態的大圖示 */
export type IconSize = 'icon' | 'small' | 'face'

/** 圖示的一段路徑 */
export interface IconPath {
  /** SVG 的 d */
  d: string
  /** 填色的規則 */
  fillRule?: 'evenodd' | 'nonzero'
}

/** 圖示集的資料裡一個圖示的說明 */
export interface IconMeta {
  /** 名稱 */
  name: string
  /** 所屬的分類 */
  categories: string[]
  /** 搜尋用的標籤 */
  tags: string[]
}

/** 一個圖示集：名稱的開頭、邊長、每一種變體的每一個圖示與每一個圖示的說明 */
export interface IconSet {
  /** 名稱的開頭 */
  set: string
  /** 圖示的邊長 */
  box: number
  /** 變體 → 名稱 → 每一段路徑；沒有畫線條的圖示集只有實心 */
  shapes: Partial<Record<IconVariant, Record<string, IconPath[]>>>
  /** 每一個圖示的說明，挑圖示時分類與搜尋用 */
  meta: IconMeta[]
}

/** 圖示的屬性 */
export interface IconProps {
  /** 名稱：「圖示集:名稱」 */
  name: IconId
  /** 變體，預設線條 */
  variant?: IconVariant
  /** 大小，預設圖示的邊長 */
  size?: IconSize
}

/** 等級的圖示的屬性 */
export interface LevelIconProps {
  /** 等級 */
  level: Level
  /** 圖示，預設照等級 */
  icon?: IconId
}

/** 字裡的一段：一般的字、含小數點的小數，或隱藏金額時換成點的個人的金額 */
export type FractionPiece =
  | {
      /** 一般的字或小數 */
      kind: 'text' | 'fraction'
      /** 字 */
      text: string
    }
  | {
      /** 個人的金額 */
      kind: 'money'
      /** 金額裡的每一段 */
      pieces: Array<{
        /** 一般的字或小數 */
        kind: 'text' | 'fraction'
        /** 字 */
        text: string
      }>
    }

/** 月曆的一格 */
export interface CalendarDay {
  /** 那一天，YYYY-MM-DD */
  day: string
  /** 在這個月裡 */
  inside: boolean
}

/** 按鈕的種類 */
export type ButtonKind = 'primary' | 'danger' | 'ghost' | 'outline'

/** 字的大小 */
export type TextSize = 'micro' | 'note' | 'body' | 'title' | 'figure' | 'display' | 'inherit'

/** 字的語氣 */
export type TextTone = 'dim' | 'faint' | 'critical' | 'up' | 'down'

/** 字的元素 */
export type TextTag = 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4'

/** 增減的方向 */
export type Dir = 'up' | 'down'

/** 數字的種類，交易的流向 */
export type MoneyKind = 'inflow' | 'outflow' | 'transfer'

/** 數字的大小 */
export type AmountSize = 'large' | 'title'

/** 徽章大小的基準線 */
export type BadgeFit = 'round' | 'square'

/** 買賣的記號 */
export type TradeSide = 'buy' | 'sell'

/** 畫面上的色系：帳本裡的色系，或增減與流向；增減與流向畫成同名的設計變數，隨畫面的選擇對調 */
export type ShownHue = Hue | Dir | MoneyKind

/** 圖例的記號 */
export type LegendMark = 'line' | 'dash' | 'bar' | 'up' | 'down' | 'wash'

/** 時間軸的引線 */
export type TimelineLines = 'faint' | 'hue' | 'none'

/** 表的排序方向 */
export type SortDir = 'ascending' | 'descending'

/** 標題列的開頭 */
export type TitlebarLead = 'back' | 'close'

/** 提示的一行：字，或 [字, 快捷鍵] */
export type TipLine = string | [string, string]

/** 徽章的屬性 */
export interface BadgeProps {
  /** 底形，預設 circle */
  base?: BadgeBase
  /** 主體的實心圖示 */
  main?: IconId
  /** 名稱，沒有主體時畫第一個字 */
  name?: string
  /** 主色，預設 ink */
  hue?: ShownHue
  /** 輔色 */
  secondary?: Hue | 'none'
  /** 裝飾，預設 none */
  trim?: BadgeTrim
  /** 大小：small 是圖示的邊長，沒有填寫時是按鈕與輸入框的高，large 是標題旁邊大的徽章 */
  size?: 'small' | 'large'
}

/** 徽章裡的一個 SVG 元素：標籤與屬性，畫在 100 見方裡 */
export interface BadgeShape {
  /** 標籤 */
  tag: 'circle' | 'ellipse' | 'path' | 'polygon' | 'rect'
  /** 屬性 */
  attrs: Record<string, number | string>
}

/** 徽章的一塊的用途：ring 是框，deco 是貼著底形的裝飾，pip 是角落的記號，pipMain 是記號裡的小圖示 */
export type BadgePieceRole = 'ring' | 'deco' | 'pip' | 'pipMain'

/** 徽章的一塊：一個元素、一個實心的圖示，或再畫一次同一個底形 */
export type BadgePiece =
  | {
      /** 一個元素 */
      kind: 'shape'
      /** 用途 */
      role: BadgePieceRole
      /** 元素 */
      shape: BadgeShape
    }
  | {
      /** 一個實心的圖示 */
      kind: 'glyph'
      /** 用途 */
      role: BadgePieceRole
      /** 圖示的名稱 */
      name: IconId
      /** 左上角的 x */
      x: number
      /** 左上角的 y */
      y: number
      /** 邊長 */
      size: number
    }
  | {
      /** 同一個底形 */
      kind: 'base'
      /** 用途 */
      role: BadgePieceRole
      /** 加在底形上的屬性 */
      attrs: Record<string, number | string>
      /** 外面再包一層的 transform */
      transform?: string
    }

/** 徽章的一塊的屬性 */
export interface BadgePieceProps {
  /** 這一塊 */
  piece: BadgePiece
  /** 底形的形狀，框再畫一次它 */
  base?: BadgeShape
  /** 輔色 */
  secondary?: Hue
  /** 畫在底形前面：貼著底形的裝飾沿自己的外形描一圈框 */
  front: boolean
}

/** 一種底形的畫法 */
export interface BadgeBaseShape {
  /** 底形，「無」沒有 */
  shape?: BadgeShape
  /** 主體的邊長 */
  room: number
  /** 主體往上移多少，對準形狀的重心 */
  lift: number
  /** 大小的基準線 */
  fit: BadgeFit
  /** 最外緣離中心多遠，含框線的一半；沒有底形時是主體的半邊加框線的一半 */
  reach: number
}

/** 一種裝飾的畫法 */
export interface BadgeTrimShape {
  /** 底形縮成幾成；laurel 照底形的最外緣算 */
  scale: number | 'laurel'
  /** 底形的中心往下移多少 */
  drop: number
  /** 畫在底形前面的 */
  front: BadgePiece[]
  /** 畫在底形後面的 */
  back: BadgePiece[]
}

/** 標籤的屬性 */
export interface ChipProps {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 前面的圖示 */
  icon?: IconId
  /** 筆數的樣子，兩端全圓 */
  count?: boolean
  /** 大的 */
  large?: boolean
  /** 可以按，一顆按鈕 */
  press?: boolean
  /** 按下 */
  pressed?: boolean
  /** 建議的樣子 */
  suggest?: boolean
  /** 後面的小字 */
  tail?: number
  /** 牌的樣子 */
  plate?: boolean
  /** 買賣 */
  trade?: TradeSide
  /** 滑過時的提示 */
  tip?: TipLine[]
}

/** 按鈕的屬性 */
export interface ButtonProps {
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 種類，預設沒有 */
  kind?: ButtonKind
  /** 選取 */
  pressed?: boolean
  /** 圖示一律實心 */
  solid?: boolean
  /** 停用 */
  disabled?: boolean
  /** 快捷鍵 */
  shortcut?: string
  /** 只有圖示 */
  iconOnly?: boolean
  /** 撐滿 */
  wide?: boolean
  /** 燈號的等級 */
  level?: Level
  /** 浮起來 */
  float?: boolean
  /** 右上角的筆數 */
  count?: number
  /** 框裡的小按鈕 */
  inner?: boolean
  /** 連到的路徑或網址：有它時是一個連結，站內的路徑與錨點由路由換頁 */
  href?: string
}

/** 切換鈕的一個選項 */
export interface SwitchOption {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 只有圖示 */
  iconOnly?: boolean
  /** 快捷鍵 */
  shortcut?: string
  /** 停用 */
  disabled?: boolean
  /** 選取 */
  selected?: boolean
}

/** 切換鈕的屬性 */
export interface SwitchesProps {
  /** 選項 */
  options: SwitchOption[]
  /** 選取的那一個的鍵 */
  picked?: string
  /** 等寬 */
  equal?: boolean
  /** 分開 */
  apart?: boolean
  /** 格數，一列幾顆 */
  columns?: number
}

/** 一排籤的屬性，籤或小按鈕 × n 放在預設的 slot */
export interface StripProps {
  /** 放不下時換行 */
  wrap?: boolean
}

/** 滾輪的一格 */
export interface WheelOption {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
}

/** 滾輪的屬性 */
export interface WheelProps {
  /** 名稱 */
  name: string
  /** 每一格 */
  options: WheelOption[]
  /** 選了的那一格的鍵 */
  picked?: string
}

/** 一排滾輪的屬性，滾輪 × n 放在預設的 slot */
export interface WheelsProps {
  /** 滾輪之間的分隔的字，預設 '' */
  joint?: string
}

/** 開關的屬性 */
export interface ToggleProps {
  /** 名稱 */
  name: string
  /** 開 */
  on?: boolean
  /** 停用 */
  disabled?: boolean
}

/** 幾顆勾選框的屬性，勾選框 × n 放在預設的 slot */
export interface ChecksProps {
  /** 直排 */
  column?: boolean
}

/** 勾選框的屬性 */
export interface CheckboxProps {
  /** 名稱 */
  name: string
  /** 勾選，預設 false */
  checked?: boolean | 'mixed'
  /** 停用 */
  disabled?: boolean
  /** 寫出名稱 */
  label?: boolean
}

/** 字的屬性，內容：字或零件放在預設的 slot */
export interface TextProps {
  /** 大小，預設 body */
  size?: TextSize
  /** 加粗 */
  strong?: boolean
  /** 語氣 */
  tone?: TextTone
  /** 數字等寬 */
  numeric?: boolean
  /** 太長時省略 */
  clip?: boolean
  /** 小標的字距 */
  caption?: boolean
  /** 元素，預設 span */
  as?: TextTag
  /** 色系：沒有語氣時字是這個色系的顏色 */
  hue?: Hue
}

/** 色點的屬性 */
export interface DotProps {
  /** 等級 */
  level?: Level
  /** 色系 */
  hue?: ShownHue
}

/** 長條的屬性 */
export interface MeterProps extends MeterValue {
  /** 名稱，aria-label */
  title?: string
}

/** 算不出來的數字 */
export interface AmountError {
  /** 錯誤的名稱 */
  name: string
  /** 提示的每一行 */
  tip: string[]
}

/** 數字的屬性：小數位數、單位、顏色、大小與算不出來的；數值在 AmountValue */
export interface AmountProps {
  /** 小數位數，預設 0 */
  decimals?: number
  /** 單位 */
  unit?: string
  /** 方向 */
  dir?: Dir
  /** 種類 */
  kind?: MoneyKind
  /** 照正負號上色 */
  balance?: boolean
  /** 帶正號 */
  signed?: boolean
  /** 大小 */
  size?: AmountSize
  /** 算不出來 */
  error?: AmountError
}

/** 帶數值的數字，元件交出、交給數字的那一份 */
export interface AmountValue extends AmountProps {
  /** 數值 */
  value: number
}

/** 總數的屬性，slot：body */
export interface TotalProps {
  /** 名稱 */
  name: string
  /** 數字 */
  amount?: AmountValue
  /** 寫成字的值 */
  value?: string
  /** 說明，一行或幾行 */
  note?: string | string[]
  /** 靠左 */
  start?: boolean
  /** 可以按 */
  press?: boolean
}

/** 輸入框的屬性 */
export interface InputProps {
  /** 名稱 */
  name: string
  /** 值，預設 '' */
  value?: string
  /** 提示，預設 '' */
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
  /** 沒有框 */
  bare?: boolean
}

/** 一欄的屬性，內容放在預設的 slot */
export interface FieldProps {
  /** 名稱 */
  name?: string
  /** 說明 */
  note?: string
  /** 問題 */
  problem?: string
}

/** 加減的一邊 */
export interface StepperSide {
  /** 名稱 */
  name: string
  /** 停用 */
  disabled?: boolean
}

/** 加減的屬性 */
export interface StepperProps {
  /** 現在的值 */
  value: string
  /** 減 */
  less: StepperSide
  /** 加 */
  more: StepperSide
}

/** 滑桿的屬性 */
export interface SliderProps {
  /** 名稱 */
  name: string
  /** 值 */
  value: number
  /** 最小，預設 0 */
  min?: number
  /** 最大，預設 1 */
  max?: number
  /** 一格，預設 0.1 */
  step?: number
  /** 刻度的段數 */
  ticks?: number
  /** 刻度的字，預設 [] */
  labels?: number[]
}

/** 標籤的輸入的屬性 */
export interface TagInputProps {
  /** 名稱 */
  name: string
  /** 標籤 */
  tags: string[]
  /** 提示，預設 '' */
  hint?: string
  /** 打的字，預設 '' */
  query?: string
}

/** 期間的切換的屬性 */
export interface PeriodSwitchProps {
  /** 名稱 */
  name: string
  /** 有上一段，預設 true */
  prev?: boolean
  /** 有下一段，預設 true */
  next?: boolean
}

/** 月份的回放的一格 */
export interface MonthCell {
  /** 鍵，年-月 */
  key: string
  /** 名稱 */
  name: string
  /** 完整的名稱 */
  full?: string
  /** 一年的第一格上面的年 */
  year?: string
  /** 正在看的那一個月 */
  selected?: boolean
  /** 這個月 */
  current?: boolean
}

/** 月份的回放的屬性 */
export interface MonthsProps {
  /** 名稱 */
  name: string
  /** 現在看的月份 */
  label: string
  /** 每一個月 */
  months: MonthCell[]
  /** 播放中 */
  playing?: boolean
}

/** 拖曳的把手的屬性 */
export interface HandleProps {
  /** 名稱 */
  name: string
}

/** 收合列的屬性，slot：total */
export interface FoldProps {
  /** 名稱 */
  name: string
  /** 筆數 */
  count?: number
  /** 展開，預設 true */
  open?: boolean
}

/** 小標的屬性，靠右的 × n 放在預設的 slot */
export interface HeadingProps {
  /** 名稱 */
  name: string
  /** 淡的 */
  quiet?: boolean
}

/** 有下層的列的收合 */
export interface RowTwist {
  /** 展開 */
  open: boolean
}

/** 列右邊的一顆動作 */
export interface RowAct {
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 種類 */
  kind?: ButtonKind
  /** 只有圖示 */
  iconOnly?: boolean
  /** 按下 */
  pressed?: boolean
}

/** 長條的量與上色 */
export interface MeterValue {
  /** 量，0 到 1 */
  value: number
  /** 等級 */
  level?: Level
  /** 色系 */
  hue?: ShownHue
}

/** 清單的列的屬性，slot：name、tail、tailNote、foot */
export interface RowProps {
  /** 徽章 */
  badge?: BadgeProps
  /** 圖示 */
  icon?: IconId
  /** 等級的色點 */
  level?: Level
  /** 色系 */
  hue?: ShownHue
  /** 名稱，字或零件 */
  name: string
  /** 名稱上面一行 */
  over?: string
  /** 說明 */
  note?: string
  /** 第一行靠右的數字或字 */
  tail?: string
  /** 數字下面的字或標籤 × n */
  tailNote?: string
  /** 數字下面的標籤，每一個最少留的字數照標籤的多寡與名稱 */
  tailChips?: ChipProps[]
  /** 長條，量或 { 量, 等級, 色系 } */
  meter?: number | MeterValue
  /** 選取 */
  selected?: boolean
  /** 淡掉 */
  away?: boolean
  /** 還沒成立 */
  ghost?: boolean
  /** 不能按 */
  still?: boolean
  /** 樹裡的第幾層 */
  depth?: number
  /** 有下層 */
  twist?: RowTwist
  /** 右邊的動作，一顆或幾顆 */
  act?: RowAct | RowAct[]
  /** 往右的箭頭 */
  go?: boolean
  /** 問題 */
  problem?: string
  /** 還沒選擇 */
  empty?: boolean
  /** 徽章下面往下的箭頭 */
  down?: boolean
  /** 拖曳的把手的名稱 */
  drag?: string
  /** 名稱放不下時換行，左邊那一格對著第一行 */
  wrap?: boolean
  /** 連到的路徑或網址：整列是一個連結，站內的路徑與錨點由路由換頁 */
  href?: string
}

/** 設定的一列的屬性，按鈕或輸入框放在預設的 slot，slot：face */
export interface SettingProps {
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 現在的值，有它時整列是一顆按鈕 */
  value?: string
  /** 現在的值是淡的 */
  faint?: boolean
}

/** 格子的屬性，slot：art */
export interface TileProps {
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 名稱 */
  name: string
  /** 選取 */
  selected?: boolean
  /** 選取時打勾 */
  check?: boolean
  /** 淡掉 */
  away?: boolean
}

/** 一片格子的屬性，格子 × n 放在預設的 slot */
export interface TilesProps {
  /** 欄數，預設 5 */
  columns?: number
  /** 照放得下排，一列最多欄數格，一格窄於十四格加左右各一行時少一格 */
  fit?: boolean
}

/** 空的狀態的屬性，slot：action */
export interface EmptyProps {
  /** 圖示 */
  icon?: IconId
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
}

/** 表格的一列，slot：cells */
export interface TableRow {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 每一格，字或零件 */
  cells: string[]
  /** 樹裡的第幾層 */
  depth?: number
}

/** 表格的合計，slot：cells */
export interface TableTotal {
  /** 名稱 */
  name: string
  /** 每一格 */
  cells: string[]
}

/** 表格的屬性 */
export interface TableProps {
  /** 名稱 */
  name?: string
  /** 欄名 */
  head: string[]
  /** 每一列 */
  rows: TableRow[]
  /** 合計 */
  total?: TableTotal
  /** 排序依據的欄 */
  sort?: number
  /** 方向，預設 descending */
  dir?: SortDir
  /** 選到的列 */
  picked?: number
  /** 不能排序 */
  fixed?: boolean
}

/** 圖例的一項，slot：value */
export interface LegendItem {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 記號，預設 bar */
  mark?: LegendMark
  /** 名稱後面的數字 */
  amount?: AmountValue
  /** 名稱後面的值，寫成字 */
  value?: string
}

/** 圖例的屬性 */
export interface LegendProps {
  /** 每一項 */
  items: LegendItem[]
}

/** 圖的一欄字的屬性：刻度欄或末端的字 */
export interface ChartColumnProps {
  /** 每一個字 */
  marks: Array<{
    /** 位置，0 到 100、往上 */
    at: number
    /** 字 */
    text: string
    /** 色系 */
    hue?: ShownHue
    /** 種類：線的末端的值，或實心的標籤 */
    kind?: 'end' | 'tag'
    /** 是金額 */
    money?: boolean
  }>
  /** 在捲動框的右邊 */
  after?: boolean
}

/** 有橫軸的圖的外框的屬性，slot：main、panel */
export interface ChartFrameProps {
  /** 圖的種類 */
  kind: 'area' | 'bars' | 'kline' | 'line' | 'waterfall'
  /** 名稱，aria-label */
  title: string
  /** 段的名稱 */
  labels: string[]
  /** 每一張繪圖區：種類、名稱、刻度線、刻度欄與末端的字 */
  plots: Array<{
    /** 主圖或副圖 */
    kind: 'main' | 'panel'
    /** 寫在左上角的名稱 */
    name?: string
    /** 刻度線：位置與零那一條 */
    grid?: Array<{
      /** 位置，0 到 100 */
      at: number
      /** 零那一條 */
      zero: boolean
    }>
    /** 刻度欄的字 */
    y: ChartColumnProps['marks']
    /** 末端的字 */
    end?: ChartColumnProps['marks']
  }>
  /** 圖例 */
  legend?: LegendItem[]
  /** 刻度欄在右邊 */
  right?: boolean
  /** 錨點：第幾段捲到中間 */
  anchor?: number
  /** 堆疊的長條圖 */
  stacked?: boolean
}

/** 圖的一個數列 */
export interface ChartSeries {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 每一段的值，缺值是 NaN */
  values: number[]
  /** 照正負上色 */
  signed?: boolean
}

/** 長條圖的屬性 */
export interface BarsProps {
  /** 數列 */
  series: ChartSeries[]
  /** 段的名稱 */
  labels: string[]
  /** 今天是第幾段 */
  today?: number
  /** 名稱 */
  title: string
  /** 堆疊 */
  stacked?: boolean
}

/** 期間條的一欄 */
export interface PeriodItem {
  /** 名稱 */
  name: string
  /** 值 */
  value: number
  /** 一行小字 */
  note?: string
  /** 選取 */
  selected?: boolean
}

/** 期間條的屬性 */
export interface PeriodsProps {
  /** 每一欄 */
  items: PeriodItem[]
  /** 名稱 */
  title: string
}

/** 折線圖的屬性 */
export interface LineProps {
  /** 數列 */
  series: ChartSeries[]
  /** 段的名稱 */
  labels: string[]
  /** 今天是第幾段 */
  today?: number
  /** 名稱 */
  title: string
}

/** 面積圖的屬性 */
export interface AreaProps {
  /** 數列 */
  series: ChartSeries[]
  /** 段的名稱 */
  labels: string[]
  /** 多一條淨值的線 */
  net?: boolean
  /** 名稱 */
  title: string
}

/** 瀑布圖的一步 */
export interface WaterfallStep {
  /** 名稱 */
  name: string
  /** 值 */
  value: number
  /** 合計 */
  total?: boolean
}

/** 瀑布圖的屬性 */
export interface WaterfallProps {
  /** 每一步 */
  steps: WaterfallStep[]
  /** 名稱 */
  title: string
}

/** 圓餅的一片 */
export interface PieSlice {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 值 */
  value: number
}

/** 圓餅的屬性 */
export interface PieProps {
  /** 每一片 */
  slices: PieSlice[]
  /** 名稱 */
  title: string
  /** 合計的名稱，預設「合計」 */
  totalName?: string
}

/** 分段條的一段 */
export interface SegmentPart {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 值 */
  value: number
}

/** 分段條的屬性 */
export interface SegmentsProps {
  /** 每一段 */
  parts: SegmentPart[]
  /** 名稱 */
  title: string
}

/** 一串箭頭的一站 */
export interface ChainStation {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 值，預設 - */
  value?: string
  /** 說明 */
  note?: string
  /** 提示 */
  tip?: TipLine[]
}

/** 一串箭頭的屬性 */
export interface ChainProps {
  /** 名稱 */
  name: string
  /** 每一站 */
  stations: ChainStation[]
}

/** 錢的流向的一項 */
export interface SankeyItem {
  /** 名稱 */
  name: string
  /** 值 */
  value: number
  /** 寫成字的值 */
  text?: string
}

/** 錢的流向的屬性 */
export interface SankeyProps {
  /** 名稱 */
  name: string
  /** 中間的名稱 */
  middle: string
  /** 流入 */
  ins: SankeyItem[]
  /** 流出 */
  outs: SankeyItem[]
}

/** 偏離尺的一項 */
export interface RulerItem {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: Hue
  /** 現在，0 到 1 */
  now: number
  /** 目標，0 到 1 */
  target: number
  /** 下限，0 到 1 */
  low: number
  /** 上限，0 到 1 */
  high: number
}

/** 偏離尺的屬性 */
export interface RulerProps {
  /** 每一項 */
  items: RulerItem[]
  /** 名稱 */
  title: string
}

/** 橫條排行的一項 */
export interface RankingItem {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 值 */
  value: number
}

/** 橫條排行的屬性 */
export interface RankingProps {
  /** 每一項 */
  items: RankingItem[]
  /** 名稱 */
  title: string
}

/** 進度環的屬性 */
export interface ProgressProps {
  /** 量，0 到 1 */
  value: number
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 色系 */
  hue?: Hue
  /** 等級 */
  level?: Level
  /** 不寫名稱 */
  quiet?: boolean
  /** 大的 */
  large?: boolean
}

/** 熱度月曆的屬性 */
export interface HeatmapProps {
  /** 第一天，年-月-日 */
  from: string
  /** 每一天的值 */
  values: number[]
  /** 一週由星期幾開始，預設 1 */
  weekStart?: number
  /** 色系 */
  hue?: Hue
  /** 名稱 */
  title: string
}

/** 時間軸的一件事 */
export interface TimelineEvent {
  /** 日，年-月-日 */
  day: string
  /** 名稱 */
  name: string
  /** 值 */
  value?: number
  /** 色系 */
  hue?: Hue
  /** 種類 */
  kind?: 'inflow' | 'outflow'
  /** 說明 */
  note?: string
}

/** 時間軸的屬性 */
export interface TimelineProps {
  /** 第一天 */
  from: string
  /** 最後一天 */
  to: string
  /** 今天 */
  today?: string
  /** 每一件事 */
  events: TimelineEvent[]
  /** 引線，預設 faint */
  lines?: TimelineLines
  /** 名稱 */
  title: string
}

/** K 線的一根 */
export interface KlineBar {
  /** 段的名稱 */
  label: string
  /** 開 */
  o: number
  /** 高 */
  h: number
  /** 低 */
  l: number
  /** 收 */
  c: number
  /** 成交量 */
  v?: number
}

/** K 線的一條線 */
export interface KlineLine {
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: Hue
  /** 每一根的值，缺值是 null */
  values: (number | null)[]
}

/** K 線的副圖 */
export interface KlinePanel {
  /** 名稱 */
  name: string
  /** 每一條線 */
  lines: KlineLine[]
  /** 值域 */
  range?: [number, number]
  /** 上下界 */
  bounds?: [number, number]
}

/** K 線上的記號 */
export interface KlineMark {
  /** 第幾根 */
  at: number
  /** 名稱 */
  name: string
  /** 色系 */
  hue?: ShownHue
  /** 說明 */
  note?: string
  /** 買賣 */
  trade?: TradeSide
}

/** K 線的屬性 */
export interface KlineProps {
  /** 每一根 */
  candles: KlineBar[]
  /** 線，預設 [] */
  lines?: KlineLine[]
  /** 畫成交量 */
  volume?: boolean
  /** 副圖 */
  panel?: KlinePanel
  /** 記號，預設 [] */
  marks?: KlineMark[]
  /** 名稱 */
  title: string
}

/** 小走勢的屬性 */
export interface SparkProps {
  /** 每一點的值 */
  values: number[]
  /** 色系 */
  hue?: ShownHue
  /** 名稱 */
  title: string
}

/** 搜尋框的屬性 */
export interface SearchBoxProps {
  /** 提示 */
  hint: string
  /** 打的字，預設 '' */
  query?: string
}

/** 搜尋清單的一段 */
export interface PickerGroup<T> {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name?: string
  /** 項目 */
  items: T[]
}

/** 搜尋清單的屬性，slot：item */
export interface PickerProps<T> {
  /** 項目 */
  items?: T[]
  /** 分段 */
  groups?: PickerGroup<T>[]
  /** 提示 */
  hint: string
  /** 一格一個 */
  grid?: boolean
  /** 交出要比對的字的函式 */
  textOf: (item: T) => string
  /** 關鍵字，預設 '' */
  query?: string
  /** 一次畫幾個，預設 120 */
  step?: number
}

/** 月曆的屬性 */
export interface CalendarProps {
  /** 年 */
  year: number
  /** 月 */
  month: number
  /** 一週由星期幾開始，預設 0 */
  weekStart?: number
  /** 今天 */
  today?: string
  /** 選取的那一天 */
  picked?: string
  /** 有交易的日子，預設 [] */
  marks?: string[]
}

/** 算式的函式的屬性，格 × n 放在預設的 slot */
export interface CallProps {
  /** 名稱 */
  name: string
}

/** 算式的一格的屬性，內容 × n 放在預設的 slot */
export interface FormulaCellProps {
  /** 游標在這一格 */
  active?: boolean
  /** 空的時候寫的提示 */
  hint?: string | null
  /** 可以按 */
  press?: boolean
}

/** 數字鍵盤多的一顆鍵 */
export interface KeypadKey {
  /** 發出的鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 只有圖示 */
  iconOnly?: boolean
  /** 色系 */
  hue?: Hue
}

/** 數字鍵盤的屬性 */
export interface KeypadProps {
  /** 多的一列，預設 [] */
  extra?: KeypadKey[]
}

/** 一張卡的屬性，內容 × n 放在預設的 slot */
export interface CardProps {
  /** 可以按 */
  press?: boolean
  /** 選取 */
  selected?: boolean
  /** 圓角，預設是按鈕的 */
  round?: 'panel'
  /** 色系 */
  hue?: Hue
  /** 達成 */
  done?: boolean
  /** 淡掉 */
  away?: boolean
  /** 底窗 */
  well?: boolean
}

/** 面板往下拉出更多 */
export interface PanelPull {
  /** 把手的名稱 */
  name: string
  /** 展開 */
  open: boolean
}

/** 把手的屬性 */
export interface GrabProps {
  /** 名稱 */
  name: string
  /** 貼在視窗的哪一側：end 是右緣調寬度的，沒有時是橫的 */
  side?: 'end'
  /** 展開，往下拉出更多的把手才有 */
  open?: boolean
}

/** 面板的屬性，內容 × n 放在預設的 slot，slot：actions、head */
export interface PanelProps {
  /** 名稱 */
  name?: string
  /** 圖示 */
  icon?: IconId
  /** 捲動 */
  scroll?: boolean
  /** 貼底 */
  edge?: 'bottom'
  /** 往下拉出更多 */
  pull?: PanelPull
  /** 名稱的元素，預設 h3；一頁的主要內容的面板用 h1 */
  nameAs?: 'h1' | 'h2' | 'h3'
}

/** 整頁的屬性，內容 × n 放在預設的 slot，slot：bar、actions、head */
export interface PageProps {
  /** 名稱 */
  name: string
}

/** 捲動的容器的屬性，內容 × n 放在預設的 slot */
export interface ScrollerProps {
  /** 名稱 */
  name?: string
  /** 最高幾行，預設 6 */
  rows?: number
}

/** 一層漸淡的底的屬性 */
export interface ShadeProps {
  /** 在哪一邊，預設在下緣、由下往上淡出；top 在上緣、由上往下淡出 */
  edge?: 'top'
}

/** 視窗的屬性，內容 × n 放在預設的 slot，slot：actions、tools、head */
export interface DialogProps {
  /** 圖示 */
  icon?: IconId
  /** 名稱 */
  name: string
}

/** 彈出的一層的屬性，內容 × n 放在預設的 slot */
export interface PopProps {
  /** 名稱 */
  name?: string
  /** 桌機 */
  desk?: boolean
  /** 平板與桌機上的視窗 */
  dock?: boolean
  /** 沒有名稱與完成那一列 */
  bare?: boolean
  /** 桌機上對著的那一格的錨點的名字，那一格的 anchor-name 寫同一個 */
  anchor?: string
  /** 桌機上和那一格的右緣對齊 */
  end?: boolean
}

/** 選單的一項 */
export interface MenuItem {
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 快捷鍵 */
  shortcut?: string
  /** 種類 */
  kind?: ButtonKind
  /** 停用 */
  disabled?: boolean
  /** 目前的 */
  current?: boolean
}

/** 選單的一項或分隔線 */
export type MenuEntry = MenuItem | '-'

/** 選單的屬性 */
export interface MenuProps {
  /** 名稱 */
  name: string
  /** 項目 */
  items: MenuEntry[]
}

/** 下拉的選單的屬性 */
export interface SelectProps {
  /** 名稱 */
  name: string
  /** 現在的值 */
  value?: string
  /** 項目 */
  items: MenuEntry[]
  /** 圖示 */
  icon?: IconId
  /** 種類，預設是按鈕的底；ghost 是透明的，和透明按鈕同一種 */
  kind?: 'ghost'
}

/** 提示的屬性 */
export interface TipProps {
  /** 每一行：字，或字與快捷鍵 */
  lines: TipLine[]
  /** 浮著的 */
  float?: boolean
}

/** 提示訊息的屬性，slot：action */
export interface ToastProps {
  /** 等級，預設 neutral */
  level?: Level
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 圖示，預設照等級 */
  icon?: IconId
}

/** 提醒框的屬性，slot：default 放在說明下面的內容 */
export interface CalloutProps {
  /** 等級，預設 neutral */
  level?: Level
  /** 名稱 */
  name?: string
  /** 說明 */
  note?: string
  /** 圖示，預設照等級 */
  icon?: IconId
}

/** 標題列的屬性，slot：actions */
export interface TitlebarProps {
  /** 名稱 */
  name: string
  /** 開頭，預設 back */
  lead?: TitlebarLead
}

/** 翻頁的一排的屬性：往前與往後的名稱與停用、中間的字與這一頁的步驟點 */
export interface PagerProps {
  /** 中間的字 */
  at: string
  /** 往前的名稱 */
  prev: string
  /** 往後的名稱 */
  next: string
  /** 往前停用 */
  prevOff?: boolean
  /** 往後停用 */
  nextOff?: boolean
  /** 這一頁有幾步，沒有時不畫步驟點 */
  steps?: number
  /** 走到第幾步，由 1 起 */
  step?: number
}

/** 導覽的項目的屬性，只有圖示放在預設的 slot */
export interface NavItemProps {
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 目前 */
  current?: boolean
  /** 筆數 */
  count?: number
  /** 快捷鍵 */
  shortcut?: string
  /** 只有圖示：名稱與快捷鍵寫在提示 */
  bare?: boolean
}

/** 導覽的屬性 */
export interface NavProps {
  /** 名稱 */
  name: string
  /** 項目 */
  items: NavItemProps[]
  /** 只有圖示 */
  bare?: boolean
}

/** 推導圖的節點 */
export interface FlowNode {
  /** 鍵 */
  key: string
  /** 第幾欄 */
  column: number
  /** 第幾列 */
  row: number
  /** 名稱 */
  name: string
  /** 值 */
  value?: string
  /** 說明 */
  note?: string
  /** 亮了 */
  lit?: boolean
  /** 圖示：有時取代圓點 */
  icon?: IconId
  /** 色系 */
  hue?: Hue
  /** 提示 */
  tip?: TipLine[]
  /** 按了發出的事件 */
  on?: PressOn
}

/** 推導圖的連線 */
export interface FlowLink {
  /** 上游的鍵 */
  from: string
  /** 下游的鍵 */
  to: string
}

/** 推導圖的屬性 */
export interface FlowProps {
  /** 名稱 */
  name: string
  /** 欄名：[最左一欄, 最右一欄] */
  heads?: [string, string]
  /** 節點 */
  nodes: FlowNode[]
  /** 連線，預設 [] */
  links?: FlowLink[]
  /** 選到的節點的鍵 */
  picked?: string
}

/** 縮圖的屬性：做出 3D 物件的函式或 3D 的徽章、名稱、邊長與拍法 */
export interface SceneThumbProps {
  /** 名稱 */
  name: string
  /** 做出 3D 物件的函式，有 3D 的徽章時不用 */
  make?: ThumbMaker
  /** 3D 的徽章：拍正面、略為俯看 */
  badge?: Badge3dInput
  /** 邊長：樣式的長度，預設 var(--spacing-thumb) */
  size?: string
  /** 外框佔畫面的幾成，預設 0.8 */
  fill?: number
  /** 正對相機 */
  frontal?: boolean
  /** 俯仰，單位是弧度，沒有時和舞台相同 */
  pitch?: number
  /** 對準的點，有它時視野的半邊長是 half */
  focus?: [number, number, number]
  /** 對準一點時視野的半邊長 */
  half?: number
  /** 修掉透明的邊，只留畫到的範圍 */
  trim?: boolean
}

/** 可以操作的舞台的屬性：世界、排一批的選項、時刻、名稱、四邊讓出多少與撐滿 */
export interface SceneStageProps {
  /** 島嶼與進展的世界，沒有時是載入中 */
  world?: SceneWorld
  /** 排一批的選項：科目的名稱、風格、島主的樣子、檢視、目標的徽章與選取的一片地 */
  options?: Omit<BatchOptions, 'iconOf'>
  /** 時刻，預設中午 */
  sky?: SkyName
  /** 名稱，沒有時是島嶼 */
  name?: string
  /** 四邊讓出多少：每拍一張問一次，收到場景的一塊，交出四邊被遮住的像素 */
  inset?: (el: HTMLElement) => StageInset
  /** 撐滿所在的地方，沒有比例與圓角 */
  fill?: boolean
}

/** 場景的圖的屬性：舞台的屬性加上寬、高、四周多留幾格，與同一張圖共用的鍵 */
export interface ScenePictureProps extends SceneStageProps {
  /** 寬，單位是 CSS 像素，預設 320 */
  width?: number
  /** 高，單位是 CSS 像素，預設 240 */
  height?: number
  /** 四周多留幾個格子半徑，預設 1.2 */
  margin?: number
  /** 同一個鍵、同樣的大小與讓出的範圍拍過就用那一張 */
  reuse?: string
}
