/** 一頁、動作、頂列、導覽、任務追蹤與撐滿螢幕的幾層 */

import type {
  AppEvent,
  Doing,
  GoEvent,
  HandbookEvent,
  MoreEvent,
  PanelState,
  RouteKey,
  TopEvent,
} from './app'
import type { SyncRoute } from './file'
import type { Level } from './lens'
import type { ButtonKind, IconId, NavItemProps, TitlebarLead } from './parts'
import type { KeeperLook, SkyName, StyleKey } from './screen'
import type { Section } from './sections'
import type {
  BackupView,
  ChoiceOption,
  GaugeProps,
  KeeperProps,
  PressOn,
  ResourceTileProps,
} from './widgets'
import type { Board, StoredCard, World } from './world'

/** 動作的屬性 */
export interface ActionProps {
  /** 鍵 */
  key?: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 種類 */
  kind?: ButtonKind
  /** 只有圖示 */
  iconOnly?: boolean
  /** 快捷鍵 */
  shortcut?: string
  /** 停用 */
  disabled?: boolean
  /** 燈號的等級 */
  level?: Level
  /** 浮起來 */
  float?: boolean
  /** 按下 */
  pressed?: boolean
  /** 右上角的筆數 */
  count?: number
  /** 按了發出的事件 */
  on: PressOn
}

/** 標題列右邊的切換，下拉 */
export interface PagePick {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 選項 */
  options: ChoiceOption[]
}

/** 一頁彈出的一層 */
export interface PagePop {
  /** 鍵 */
  key: string
  /** 名稱 */
  name?: string
  /** 對著哪一段的鍵 */
  anchor?: string
  /** 和那一格的右緣對齊 */
  align?: 'end'
  /** 沒有名稱與完成那一列 */
  bare?: boolean
  /** 點幕或按完成發出的事件 */
  dismiss: AppEvent
  /** 每一段 */
  body: Section[]
}

/** 一頁的內容：由上到下的每一段與彈出的一層，一頁、一張卡與現場排的一組段都能交給畫內容的元件 */
export interface PageContentProps {
  /** 由上到下的每一段 */
  body: Section[]
  /** 彈出的一層 */
  pop?: Pick<PagePop, 'body'>
}

/** 一頁的屬性 */
export interface PageView {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 圖示 */
  icon?: IconId
  /** 開頭：back 是往下一層的頁面，close 是表單與視窗 */
  lead?: TitlebarLead
  /** 手機與桌機都畫成視窗 */
  dialog?: boolean
  /** 寫入成功了 */
  done?: boolean
  /** 標題列右邊的切換 */
  pick?: PagePick
  /** 標題旁邊的動作 */
  actions: ActionProps[]
  /** 由上到下的每一段 */
  body: Section[]
  /** 彈出的一層 */
  pop?: PagePop
  /** 一本書：有它時撐滿畫面，左邊是目錄、右邊是這一頁 */
  book?: BookView
}

/** 帶著書的一頁 */
export type BookPage = PageView & { book: BookView }

/** 書翻到的另一頁 */
export interface BookTurn {
  /** 翻到那一頁 */
  on: { press: HandbookEvent }
}

/** 書往前或往後走一步的結果：同一頁的另一步，或翻到下一頁、上一頁 */
export type BookMove = { kind: 'step'; step: number } | { kind: 'turn'; to: 'back' | 'on' }

/** 一本書：目錄、章名、翻到第幾頁與上一頁、下一頁 */
export interface BookView {
  /** 目錄：最上面是整本的進度，接著每一章一段，底下每一個主題一列 */
  toc: Section[]
  /** 目錄的名稱 */
  tocName: string
  /** 手機上目錄打開了 */
  index: boolean
  /** 打開或收起目錄 */
  toggle: ActionProps
  /** 關閉這本書 */
  close: ActionProps
  /** 頁首：章名與主題 */
  head: string
  /** 這一頁的小標 */
  title: string
  /** 整本書的第幾頁，由 1 起 */
  at: number
  /** 整本書共幾頁 */
  total: number
  /** 這一頁在主題裡的位置，寫成字 */
  where: string
  /** 整本書翻到第幾頁，寫成字 */
  page: string
  /** 往回一步的名稱 */
  stepPrev: string
  /** 往下一步的名稱 */
  stepNext: string
  /** 上一頁的名稱 */
  pagePrev: string
  /** 下一頁的名稱 */
  pageNext: string
  /** 上一頁，第一頁沒有 */
  prev?: BookTurn
  /** 下一頁，最後一頁沒有 */
  next?: BookTurn
}

/** 一頁照走到的步驟切成的三塊 */
export interface BookParts {
  /** 插圖後面的每一段 */
  after: Section[]
  /** 插圖前面的每一段 */
  before: Section[]
  /** 手機最下面固定的每一段 */
  foot: Section[]
}

/** 翻頁的一排 */
export interface BookPager {
  /** 右邊那一顆的名稱 */
  next: string
  /** 右邊那一顆停用 */
  nextOff: boolean
  /** 左邊那一顆的名稱 */
  prev: string
  /** 左邊那一顆停用 */
  prevOff: boolean
  /** 走到第幾步 */
  step: number
  /** 這一頁有幾步 */
  steps: number
}

/** 一頁放進哪一種框：撐滿的書、捲動的面板、視窗或整頁 */
export type PageFrameKind = 'book' | 'dialog' | 'page' | 'panel'

/** 一頁放進框裡的選項 */
export interface ShellOptions {
  /** 桌機 */
  desk?: boolean
  /** 貼底 */
  edge?: 'bottom'
  /** 標題列多一顆關閉 */
  close?: boolean
}

/** 頂列的屬性 */
export interface TopBarProps {
  /** 島主的頭像 */
  keeper: KeeperProps
  /** 時代 */
  gauge: GaugeProps
  /** 四格資源 */
  resources: ResourceTileProps[]
  /** 搜尋 */
  search: ActionProps
  /** 同步的狀態，圖示與顏色照等級 */
  sync: ActionProps
  /** 隱藏金額的眼睛 */
  mask: ActionProps
  /** 任務追蹤的開關 */
  tracker: ActionProps
  /** 手機上四格資源展開 */
  open: boolean
  /** 按下緣的把手 */
  on: { fold: TopEvent }
}

/** 頂列的選項 */
export interface TopBarOptions {
  /** 走了哪一條 */
  route?: SyncRoute
  /** 本裝置有還沒上傳的修改 */
  dirty?: boolean
  /** 儲存的地方的登入過期了 */
  expired?: boolean
  /** 展開 */
  open?: boolean
  /** 隱藏金額 */
  masked?: boolean
  /** 任務追蹤收起 */
  shut?: boolean
  /** 島主的樣子 */
  keeper?: KeeperLook
}

/** 導覽的一項 */
export interface NavEntry extends NavItemProps {
  /** 鍵 */
  key: RouteKey | 'more'
  /** 按了發出的事件 */
  on: { press: GoEvent | MoreEvent }
}

/** 導覽的屬性 */
export interface NavBarProps {
  /** 平板與桌機的那一排 */
  items: NavEntry[]
  /** 手機的那一條 */
  main: NavEntry[]
  /** 收在更多裡的 */
  rest: NavEntry[]
  /** 更多 */
  more: NavEntry
  /** 更多開著 */
  open: boolean
  /** 記一筆 */
  add: ActionProps
}

/** 導覽的選項 */
export interface NavOptions {
  /** 目前在哪一頁 */
  current?: RouteKey
  /** 更多開著 */
  open?: boolean
  /** 手機上放幾個，預設 4 */
  most?: number
  /** 頁面自己用的快捷鍵 */
  taken?: string[]
}

/** 任務追蹤的屬性 */
export interface TrackerProps {
  /** 鍵 */
  key: 'tracker'
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 到期的、任務、燈號、釘選各一段 */
  body: Section[]
}

/** 任務追蹤的選項 */
export interface TrackerOptions {
  /** 收合的 */
  closed?: string[]
  /** 釘選的卡 */
  pinned?: StoredCard[]
}

/** 提示訊息 */
export interface ToastView {
  /** 說明 */
  name: string
  /** 等級 */
  level: Level
  /** 編號，每一次不同 */
  n: number
}

/** 螢幕的大小 */
export type ScreenSize = 'phone' | 'tablet' | 'desk'

/** 底部面板停的每一段 */
export type Detent = 'full' | 'normal' | 'summary' | 'low'

/** 視窗的幾種寬 */
export type WidthStep = 'pane' | 'cols8' | 'cols12' | 'cols16' | 'full'

/** 視窗記下的寬 */
export interface WidthSpot {
  /** 哪一種寬 */
  at: WidthStep
  /** 量出來的 px */
  px: number
}

/** 記下的位置：拖過的距離 [dx, dy]，或「鍵|width」的寬 */
export type SpotValue = [number, number] | WidthSpot

/** 底部面板停在哪一段 */
export interface SheetSpot {
  /** 現在那一段 */
  at: () => Detent
  /** 上一次的上緣 */
  y?: () => number | undefined
  /** 記下那一段與上緣 */
  set: (k: Detent, y: number) => void
}

/** 撐滿螢幕的一頁的幾層，slot：island、top、nav、tracker、main、open、toast */
export interface ScreenLayers {
  /** 螢幕，預設 phone */
  size?: ScreenSize
  /** 隱藏金額 */
  masked?: boolean
  /** 記下的位置 */
  spots?: Map<string, SpotValue>
  /** 底部面板停在哪一段 */
  sheet?: SheetSpot
  /** 打開的一頁是整頁、視窗或撐滿畫面的書，沒有時沒有打開的一頁 */
  open?: 'page' | 'dialog' | 'book'
}

/** 島現在畫什麼 */
export interface IslandSource {
  /** 世界 */
  world: World
  /** 科目的名稱，給了單位時連單位一起寫 */
  nameOf: (id: string, unit?: string) => string
  /** 建築風格 */
  style: StyleKey
  /** 島主的樣子 */
  keeper: KeeperLook
  /** 選取的一片地，寫成「科目|單位」，沒有時沒有選取 */
  picked?: string
}

/** 島現在畫的一份：內容相同時是同一份 */
export interface IslandScene {
  /** 風格、島主與選取的一片地寫成的鍵 */
  key: string
  /** 排一批的選項 */
  options: Omit<IslandSource, 'world'>
  /** 同一張圖共用的鍵 */
  reuse: string
  /** 世界 */
  world: World
}

/** 島的屬性 */
export interface IslandProps {
  /** 交出現在畫什麼的函式 */
  source: () => IslandSource
  /** 晝夜，預設 noon */
  sky?: SkyName
  /** 可以操作 */
  live?: boolean
}

/** 鏡頭的用途 */
export type LensUse = 'goal' | 'signal' | 'budget' | 'checkpoint'

/** 同步與備份那一頁的輸入 */
export interface SyncPanelInput extends PanelState {
  /** 走了哪一條 */
  route?: SyncRoute
  /** 本裝置有還沒上傳的修改 */
  dirty?: boolean
  /** 每一份備份 */
  backups?: BackupView[]
  /** 時區 */
  tz: string
  /** 本裝置的名稱 */
  me?: string
  /** 上次同步的那一刻 */
  last?: string
  /** 今天 */
  today?: string
  /** 儲存的地方的名稱 */
  target?: string
  /** 正在等儲存的地方或登入的視窗做完的那一件事 */
  doing?: Doing
  /** 儲存的地方的登入過期了 */
  expired?: boolean
}

/** 面板的事件的結果 */
export interface BoardsEventResult {
  /** 面板 */
  boards: Board[]
  /** 面板那一頁的狀態 */
  page: PanelState
}
