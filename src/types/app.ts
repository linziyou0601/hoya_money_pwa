/** 應用程式的狀態與事件、表單的草稿、視窗與開放介面 */

import type { Locale } from '@/types/message'

import type {
  Backup,
  DeviceCopy,
  DeviceRecord,
  OAuthSecret,
  SealResult,
  Secret,
  StorageSpace,
  StorageTarget,
  SyncStatus,
  UnsealResult,
} from './file'
import type {
  Entry,
  Hue,
  Ledger,
  LedgerNode,
  Line,
  Phase,
  Rule,
  Source,
  SourceMarket,
  TemplateLine,
  Unit,
  Weekday,
} from './ledger'
import type { DateSpan, Grain, Lens, LineKind } from './lens'
import type { BarsReply, Candidate, MarketReader, Quote } from './market'
import type { Message, Translate } from './message'
import type {
  NavBarProps,
  PageView,
  ScreenSize,
  ToastView,
  TopBarProps,
  TrackerProps,
} from './page'
import type { BadgeProps, ButtonKind, IconId } from './parts'
import type { ScreenChoice } from './screen'
import type {
  DetailThing,
  Env,
  HowTopic,
  IconIndex,
  LensRowProps,
  NodeSide,
  PressOn,
  ReplayProps,
  SourceAsk,
  TableState,
} from './widgets'
import type { Board, CardSize, ViewKey, WorldConfig, WorldState } from './world'
import type { Draft, WriteKind } from './write'

/** 每一頁的鍵 */
export type RouteKey =
  | 'island'
  | 'entries'
  | 'boards'
  | 'nodes'
  | 'lenses'
  | 'progress'
  | 'rules'
  | 'units'
  | 'sync'
  | 'settings'
  | 'market'
  | 'handbook'

/** 每一頁的鍵、名稱、圖示與快捷鍵 */
export interface Place {
  /** 鍵 */
  key: RouteKey
  /** 名稱 */
  name: string
  /** 圖示 */
  icon: IconId
  /** 快捷鍵 */
  shortcut: string
}

/** 事件從哪一塊來：agent 是 AI 代理經瀏覽器的 WebMCP 或本地的 MCP 伺服器的工具送出的 */
export type From = 'hud' | 'nav' | 'tracker' | 'main' | 'open' | 'island' | 'agent'

/** 島上點到的東西的種類 */
export type IslandPick = 'holding' | 'loan' | 'flag' | 'flow'

/** 進展的詳細的種類 */
export type ProgressKind = 'task' | 'goal' | 'signal'

/** 記下的一份備份 */
export interface BackupLogItem extends Backup {
  /** 存的那一刻 */
  at: string
}

/** 記下每一份備份的儲存空間 */
export interface BackupStore extends StorageSpace {
  /** 每一份備份 */
  log: BackupLogItem[]
}

/** 可以選的市場 */
export interface MarketOption {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 說明 */
  hint?: string
}

/** 可以選的語系 */
export interface LocaleOption {
  /** 語系的代號 */
  key: Locale
  /** 名稱：那一種語言自己的寫法 */
  name: string
}

/** 內建的儲存的地方要填的一欄：值存在 StorageTarget 的 url */
export interface StoreField {
  /** 名稱 */
  name: string
  /** 提示 */
  hint: string
}

/** 內建的儲存的地方 */
export interface StoreOption {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 說明 */
  note: string
  /** 驗證的方式 */
  auth?: AuthKind
  /** 要填的一欄 */
  field?: StoreField
  /** 登入的按鈕的字，沒有宣告時寫登入 */
  login?: string
}

/** 資料源的實作 */
export interface PlugListing {
  /** 鍵 */
  key: string
  /** 名稱 */
  name: string
  /** 說明 */
  note?: string
  /** 要網址 */
  url?: boolean
  /** 驗證的方式 */
  auth?: AuthKind
  /** 自訂的 */
  custom?: boolean
}

/** 正在等的那一件事：備份、接上儲存的地方、登入的視窗與同步 */
export type Doing = 'backup' | 'link' | 'login' | 'sync'

/** 本裝置上的憑證的狀態 */
export interface Cred {
  /** 有憑證 */
  has: boolean
  /** 過期了 */
  expired?: boolean
  /** 登入的人 */
  who?: string
  /** 正在等登入的視窗 */
  busy?: boolean
}

/** 應用程式的設定 */
export interface AppConfig {
  /** 時區 */
  tz: string
  /** 今天 */
  today: string
  /** 現在 */
  now: string
  /** 市場的價格 */
  market?: MarketReader
  /** 本裝置的名稱 */
  device?: string
  /** 本裝置的螢幕：手機上任務追蹤一律收起，平板上打開一頁時收起 */
  size?: ScreenSize
  /** 一句字照語系換成字 */
  say: Translate
  /** 語系：畫面的選擇沒有選語系時用它 */
  locale: Locale
  /** 可以選的語系 */
  locales: LocaleOption[]
  /** 資料源的實作 */
  plugs: PlugListing[]
  /** 儲存空間 */
  space: StorageSpace
  /** 第一次打開 */
  firstRun?: boolean
  /** 內建的儲存的地方 */
  stores?: StoreOption[]
  /** 讀服務的規格：等網路回來 */
  discover?: (url: string | null) => Promise<unknown>
  /** 向資料源問一個市場裡照代號找得到的候選：帳本的資料源與本裝置的憑證決定問誰，等網路回來 */
  candidates?: (
    ledger: Ledger,
    secrets: Record<string, Secret>,
    market: string,
    query: string,
  ) => Promise<Candidate[]>
  /** 向資料源問一個市場上的東西在期間裡每一天的 K 棒：帳本的資料源與本裝置的憑證決定問誰，等網路回來 */
  bars?: (
    ledger: Ledger,
    secrets: Record<string, Secret>,
    thing: Quote,
    since: string,
    until: string,
  ) => Promise<BarsReply>
  /** OAuth2 登入那一個地方：等登入的視窗回來，沒有登入時是沒有 */
  login?: (target: StorageTarget, who?: string) => Promise<OAuthSecret | undefined>
  /** 轉移到另一台裝置：用轉移碼封裝本裝置的那一筆，轉移碼是空的時產生一個 */
  seal?: (record: DeviceRecord, code: string) => Promise<SealResult>
  /** 從另一台裝置接收：用轉移碼解開轉移的內容 */
  unseal?: (text: string, code: string) => Promise<UnsealResult>
  /** 把字放進剪貼簿 */
  copyText?: (text: string) => Promise<void>
  /** 把字存成一個檔，下載到這台裝置 */
  saveText?: (name: string, text: string) => void
  /** 選一個檔讀出它的檔名與裡面的字，沒有選時是沒有 */
  pickText?: () => Promise<PickedFile | undefined>
  /** 刪掉本裝置上這個應用程式存的每一樣：本機的那一份、憑證、選的儲存的地方與這個瀏覽器裡的備份 */
  erase?: () => Promise<void>
  /** 挑圖示用的資料，載入圖示之後讀出來的 */
  icons?: IconIndex
}

/** 設定裡照語系寫的名稱：資料源的實作與內建的儲存的地方，換了語系時重寫 */
export type ConfigNames = Pick<AppConfig, 'plugs' | 'stores'>

/** 月份的回放的狀態 */
export interface ReplayState {
  /** 正在看的月份 */
  month: string
  /** 播放中 */
  playing: boolean
}

/** 選到的檔：檔名與檔裡的字 */
export interface PickedFile {
  /** 檔名 */
  name: string
  /** 檔裡的字 */
  text: string
}

/** 畫面上的 K 棒：市場那一頁與單位那一頁打開時要的單位與一根多長，與向資料源問到的結果；只在畫面上，不保存、不同步 */
export interface LiveBars {
  /** 單位的代號 */
  code: string
  /** 一根多長：問的期間照它的根數 */
  grain: Grain
  /** 問到的每一天一根與問不到的原因，還在問時是沒有 */
  reply?: BarsReply
}

/** 讀進來的檔案 */
export interface ImportFile {
  /** 檔名 */
  name: string
  /** 帳本 */
  ledger?: Ledger
  /** 讀不出來的原因 */
  problem?: Message
}

/** 一頁自己記著的狀態，面板、往下一層的頁面與視窗 */
export interface PanelState {
  /** 收合的 */
  closed?: string[]
  /** 哪一邊 */
  side?: NodeSide | 'export' | 'import'
  /** 哪一個月 */
  month?: string
  /** 看法 */
  view?: 'list' | 'calendar' | ViewKey
  /** 選的那一天 */
  day?: string
  /** 選取的單位 */
  selected?: string
  /** 開著的挑選 */
  open?: string
  /** 每一張卡看哪一段期間，檢視器與分類帳那一頁各用一個固定的鍵；沒有記的照預設，null 是全部 */
  spans?: Record<string, DateSpan | null>
  /** 期間的挑選開著的那一張卡 */
  spanCard?: string
  /** 正在選的那一頭 */
  spanEdge?: 'since' | 'until'
  /** 正在自訂 */
  spanCustom?: boolean
  /** 每一張卡的表照哪一欄排、方向與選取的列，檢視器用一個固定的鍵；沒有記的照結果的順序 */
  tables?: Record<string, TableState>
  /** 選取的市場 */
  market?: string
  /** 開著的選單 */
  menu?: string
  /** 拖放之後的順序 */
  order?: string[]
  /** 排序的模式 */
  sorting?: boolean
  /** 看哪一個面板 */
  board?: string
  /** 編輯中 */
  editing?: boolean
  /** 打的字 */
  q?: string
  /** 怎麼算選取的節點 */
  node?: string
  /** 中間的轉移一起刪除 */
  dropBetween?: boolean
  /** 讀進來的檔案 */
  file?: ImportFile
  /** 正在改名的標籤 */
  renaming?: string
  /** 每一個資料源最近一次詢問的結果 */
  asked?: Record<string, SourceAsk>
  /** 檔案裡的狀態 */
  state?: WorldState
  /** 往後看幾天 */
  horizon?: number
  /** 過去最多幾期 */
  limit?: number
  /** K 棒一根多長 */
  grain?: Grain
  /** 開著的指標的鏡頭 */
  shown?: string[]
  /** 轉移碼 */
  code?: string
  /** 轉移的內容 */
  text?: string
  /** 轉移的問題 */
  problem?: Message
  /** 解開的那一筆 */
  record?: DeviceRecord
}

/** 打開的那一頁的種類 */
export type OpenKind =
  | 'ledger'
  | 'rule'
  | 'lens'
  | 'unit'
  | 'entry'
  | 'worse'
  | 'addCard'
  | 'thing'
  | 'how'
  | 'guide'
  | 'wipe'
  | 'erase'
  | 'drop'
  | 'dropTag'
  | 'prize'
  | 'progressItem'
  | 'search'
  | 'merge'
  | 'transfer'
  | 'dropBackup'
  | 'restore'
  | 'conflict'
  | 'handbook'
  | 'handoff'
  | 'receive'
  | 'backupAsk'

/** 疊裡的一頁：表單以外的 */
export interface OpenPage {
  /** 種類 */
  kind: OpenKind
  /** 科目、規則、鏡頭、成就卡或交易的識別 */
  id?: string
  /** 單位的代號 */
  code?: string
  /** 面板的鍵 */
  board?: string
  /** 島上的東西 */
  thing?: DetailThing
  /** 存了一筆交易之後變嚴重的每一列 */
  worse?: LensRowProps[]
  /** 怎麼算或百科的主題 */
  topic?: string
  /** 開始使用的第幾步，百科的主題裡的第幾頁 */
  step?: number
  /** 按了確認要刪除的：帳本裡的一樣東西或一個面板 */
  drop?: Board | RemoveWrite
  /** 標籤 */
  tag?: string
  /** 進展的詳細的種類 */
  what?: ProgressKind
  /** 併入的甲 */
  from?: string
  /** 併入的乙 */
  to?: string
  /** 備份的鍵 */
  key?: string
  /** 雲端的帳本 */
  remote?: Ledger
  /** 這一頁自己記著的狀態 */
  page?: PanelState
}

/** 疊裡的一張表單：種類與那一種的草稿 */
export type OpenForm =
  | { form: 'sheet'; draft: SheetDraft }
  | { form: 'node'; draft: NodeDraft }
  | { form: 'rule'; draft: RuleDraft }
  | { form: 'lens'; draft: LensDraft }
  | { form: 'unit'; draft: UnitDraft }
  | { form: 'source'; draft: SourceDraft }
  | { form: 'storage'; draft: StorageDraft }
  | { form: 'realize'; draft: RealizeDraft }

/** 疊裡的一頁 */
export type StackItem = OpenPage | OpenForm

/** 應用程式的狀態 */
export interface AppState {
  /** 設定 */
  cfg: AppConfig
  /** 記下每一份備份的儲存空間 */
  store: BackupStore
  /** 本裝置 */
  dev: DeviceCopy
  /** 目前在哪一頁 */
  route: RouteKey
  /** 每一頁自己記著的狀態 */
  pages: Partial<Record<RouteKey | 'tracker', PanelState>>
  /** 打開的那幾頁 */
  stack: StackItem[]
  /** 隱藏金額 */
  masked: boolean
  /** 正在向資料源問價格 */
  asking: boolean
  /** 正在等儲存的地方或登入的視窗做完的那一件事 */
  doing?: Doing
  /** 手機上頂列的四格資源展開 */
  top: boolean
  /** 導覽的更多開著 */
  more: boolean
  /** 同步的狀態 */
  sync: SyncStatus
  /** 本裝置存的憑證 */
  secrets: Record<string, Secret>
  /** 任務追蹤收起 */
  trackerShut: boolean
  /** 提示訊息 */
  toast?: ToastView | null
  /** 月份的回放 */
  replay?: ReplayState
  /** 儲存的地方 */
  target?: StorageTarget
  /** 備份的提醒按否的那一刻 */
  declined?: string
  /** 畫面上的 K 棒，沒有打開 K 線時是沒有 */
  bars?: LiveBars
}

/** 一個畫面要畫的每一塊 */
export interface ScreenView {
  /** 環境 */
  env: Env
  /** 島與頂列用的環境 */
  island: Env
  /** 回放看的月份 */
  month?: string
  /** 提示訊息 */
  toast: ToastView | null
  /** 島嶼那一頁的月份的回放 */
  replay: ReplayProps | null
  /** 畫面的選擇 */
  look: ScreenChoice
  /** 隱藏金額 */
  masked: boolean
  /** 目前在哪一頁 */
  route: RouteKey
  /** 頂列 */
  top: TopBarProps
  /** 導覽 */
  nav: NavBarProps
  /** 任務追蹤 */
  tracker: TrackerProps | null
  /** 目前的頁面 */
  main: PageView | null
  /** 打開的那一頁 */
  open: PageView | null
  /** 島上選取的一片地，寫成「科目|單位」：打開它的詳細時選取，收起時沒有 */
  picked?: string
}

/** 撐滿螢幕的應用程式的屬性 */
export interface AppProps {
  /** 一個畫面要畫的每一塊 */
  view: ScreenView
  /** 螢幕，預設 phone */
  size?: ScreenSize
  /** 島可以操作 */
  live?: boolean
}

/** 沒有其餘欄位的事件的種類 */
export type BareEventType =
  | 'close'
  | 'back'
  | 'toast'
  | 'wipe'
  | 'erase'
  | 'backup'
  | 'export'
  | 'import'
  | 'save'
  | 'delete'
  | 'copy'
  | 'commit'
  | 'add'
  | 'addLine'
  | 'removeLine'
  | 'newPhase'
  | 'removePhase'
  | 'addPrice'
  | 'removePrice'
  | 'clearUnder'
  | 'editBoard'
  | 'newBoard'
  | 'dropBoard'
  | 'discover'
  | 'login'
  | 'logout'

/** 事件：沒有其餘欄位的那幾種 */
export interface BareEvent {
  /** 種類 */
  type: BareEventType
}

/** 事件：同步 */
export interface SyncEvent {
  /** 種類 */
  type: 'sync'
}

/** 事件：月份的回放的播放、暫停與往後一拍 */
export interface PlayEvent {
  /** 種類 */
  type: 'play' | 'pause' | 'tick'
}

/** 事件：換頁 */
export interface GoEvent {
  /** 種類 */
  type: 'go'
  /** 換到哪一頁 */
  to: RouteKey
  /** 面板那一頁看哪一個面板 */
  board?: string
}

/** 打開什麼 */
export type OpenWhat =
  | 'search'
  | 'transfer'
  | 'wipe'
  | 'erase'
  | 'dropTag'
  | 'target'
  | 'month'
  | 'span'
  | 'since'
  | 'until'
  | 'icon'
  | 'badge'
  | 'from'
  | 'to'
  | 'unit'
  | 'toUnit'
  | 'day'
  | 'on'
  | 'time'
  | 'tags'
  | 'rule'
  | 'spread'
  | 'keypad'
  | 'merge'
  | 'up'
  | 'cycle'
  | 'amount'
  | 'fn'
  | 'vars'
  | 'newVar'
  | 'lineName'
  | 'under'
  | 'aim'
  | 'aimRow'
  | 'cutSince'
  | 'take'
  | 'quote'
  | 'value'
  | 'handoff'
  | 'receive'
  | (string & {})

/** 事件：打開一個挑選或一頁 */
export interface OpenEvent {
  /** 種類 */
  type: 'open'
  /** 打開什麼，入帳那一張是參數的名稱 */
  what: OpenWhat
  /** 哪一張卡 */
  card?: string
  /** 標籤 */
  tag?: string
  /** 打開哪一列的目標值，列的識別 */
  row?: string
}

/** 事件：收合或展開一段 */
export interface FoldEvent {
  /** 種類 */
  type: 'fold'
  /** 那一段的鍵 */
  id: string
}

/** 事件：打開一筆交易的收據 */
export interface EntryEvent {
  /** 種類 */
  type: 'entry'
  /** 交易的識別 */
  id: string
}

/** 事件：打開記帳單的數字鍵盤 */
export interface EditEvent {
  /** 種類 */
  type: 'edit'
  /** 第幾筆明細 */
  index?: number
  /** 哪一個數字 */
  field?: 'amount' | 'toAmount'
}

/** 事件：一個科目或推導圖的一個節點 */
export interface NodeEvent {
  /** 種類 */
  type: 'node'
  /** 科目的識別 */
  id?: string
  /** 節點的鍵 */
  key?: string
}

/** 事件：打開一條規則 */
export interface RuleEvent {
  /** 種類 */
  type: 'rule'
  /** 規則的識別 */
  id: string
}

/** 事件：打開一個鏡頭 */
export interface LensEvent {
  /** 種類 */
  type: 'lens'
  /** 鏡頭的識別 */
  id: string
}

/** 事件：一個單位 */
export interface UnitEvent {
  /** 種類 */
  type: 'unit'
  /** 單位的代號 */
  code: string
  /** 記帳單的第幾筆明細 */
  index?: number
  /** 記帳單的哪一個單位 */
  field?: 'unit' | 'toUnit'
}

/** 事件：打開一個資料源 */
export interface SourceEvent {
  /** 種類 */
  type: 'source'
  /** 資料源的鍵 */
  key: string
}

/** 事件：入帳一期 */
export interface RealizeEvent {
  /** 種類：realize 是有週期的那一期，apply 是交易範本 */
  type: 'realize' | 'apply'
  /** 規則的識別 */
  rule: string
  /** 那一期的日 */
  day: string
  /** 填的參數 */
  params?: Record<string, number>
}

/** 事件：打開進展的詳細 */
export interface ProgressItemEvent {
  /** 種類 */
  type: 'progressItem'
  /** 任務、目標或燈號 */
  what: ProgressKind
  /** 鏡頭的識別 */
  id: string
}

/** 事件：打開放大的成就卡 */
export interface PrizeEvent {
  /** 種類 */
  type: 'prize'
  /** 鏡頭的識別 */
  id: string
}

/** 事件：打開怎麼算 */
export interface HowEvent {
  /** 種類 */
  type: 'how'
  /** 主題或鏡頭的識別 */
  topic: HowTopic | string
}

/** 事件：打開百科的一個主題 */
export interface HandbookEvent {
  /** 種類 */
  type: 'handbook'
  /** 主題的鍵：章與主題 */
  topic: string
  /** 主題裡的第幾頁，由 0 起，沒有時是第一頁 */
  page?: number
}

/** 事件：島上的一樣東西 */
export interface ThingEvent {
  /** 種類 */
  type: 'thing'
  /** 那一樣東西 */
  thing: DetailThing
}

/** 事件：打開修改它的表單 */
export interface FormEvent {
  /** 種類 */
  type: 'form'
  /** 科目、規則、鏡頭或交易的識別 */
  id?: string
  /** 單位的代號 */
  code?: string
}

/** 事件：打開分類帳 */
export interface LedgerEvent {
  /** 種類 */
  type: 'ledger'
  /** 科目的識別 */
  id: string
}

/** 事件：選一個 */
export interface PickEvent {
  /** 種類 */
  type: 'pick'
  /** 選的是哪一種 */
  what?: 'from' | 'to' | 'unit' | IslandPick
  /** 識別或索引 */
  id?: string | number
  /** 第幾筆明細 */
  index?: number
  /** 市場上的代號 */
  symbol?: string
  /** 市場上的名稱 */
  name?: string
}

/** 事件：選一天 */
export interface DayEvent {
  /** 種類 */
  type: 'day'
  /** 那一天，月曆補上 */
  value?: string
  /** 填進哪一欄 */
  field?: 'at' | 'cutSince' | 'on' | 'since' | 'until'
}

/** 事件：換月份 */
export interface MonthEvent {
  /** 種類 */
  type: 'month'
  /** 月份 */
  value?: string
  /** 回放的月份 */
  month?: string
}

/** 徽章的哪一樣 */
export type BadgePart = 'hue' | 'base' | 'trim' | 'secondary' | 'main'

/** 事件：改徽章的一樣 */
export interface BadgeEvent {
  /** 種類 */
  type: 'badge'
  /** 哪一樣 */
  part: BadgePart
  /** 值，null 是清掉 */
  value: string | null
}

/** 事件：清掉自己的，沿用上層 */
export interface InheritEvent {
  /** 種類 */
  type: 'inherit'
  /** 哪一個欄位 */
  field?: 'badge' | 'worth' | 'unit'
}

/** 事件：換週期 */
export interface CycleEvent {
  /** 種類 */
  type: 'cycle'
  /** rrule，沒有是不重複 */
  value?: string
}

/** 事件：備註 */
export interface NoteEvent {
  /** 種類 */
  type: 'note'
  /** 備註 */
  value?: string
}

/** 事件：換標籤 */
export interface TagsEvent {
  /** 種類 */
  type: 'tags'
  /** 選了的標籤，畫的地方補上 */
  value?: string[]
  /** 記帳單的第幾筆明細 */
  index?: number
}

/** 事件：打字搜尋 */
export interface QueryEvent {
  /** 種類 */
  type: 'query'
  /** 打的字，畫的地方補上 */
  value?: string
}

/** 事件：換期間 */
export interface SpanEvent {
  /** 種類 */
  type: 'span'
  /** 期間，null 是全部 */
  value?: DateSpan | null
  /** 自訂 */
  custom?: boolean
  /** 哪一張卡 */
  card?: string
}

/** 事件：按一個鍵 */
export interface KeyEvent {
  /** 種類 */
  type: 'key'
  /** 鍵，畫的地方補上 */
  key?: string
}

/** 事件：把游標移到一格 */
export interface CursorEvent {
  /** 種類 */
  type: 'cursor'
  /** 位置，畫的地方補上 */
  at?: number
}

/** 事件：放進一個函式 */
export interface FnEvent {
  /** 種類 */
  type: 'fn'
  /** 函式的名稱 */
  name: string
}

/** 事件：放進一個參數或名稱 */
export interface TokenEvent {
  /** 種類 */
  type: 'token'
  /** 參數或名稱 */
  text: string
}

/** 事件：改一張資訊卡 */
export interface CardEvent {
  /** 種類 */
  type: 'card'
  /** 卡的識別 */
  id: string
  /** 換視角 */
  view?: ViewKey
  /** 換大小 */
  size?: CardSize
  /** 移除 */
  remove?: boolean
}

/** 事件：按結果的表的一列 */
export interface RowEvent {
  /** 種類 */
  type: 'row'
  /** 哪一張卡 */
  card: string
  /** 列的識別 */
  row: string
}

/** 事件：排序 */
export interface SortEvent {
  /** 種類 */
  type: 'sort'
  /** 哪一張卡的表，排序的模式沒有 */
  card?: string
  /** 第幾欄，畫的地方補上 */
  column?: number
}

/** 事件：設定一個欄位 */
export interface SetEvent {
  /** 種類 */
  type: 'set'
  /** 欄位 */
  field: string
  /** 值，型別照欄位 */
  value?: unknown
}

/** 事件：隱藏或顯示金額 */
export interface MaskEvent {
  /** 種類 */
  type: 'mask'
  /** 隱藏 */
  value: boolean
}

/** 事件：任務追蹤展開或收起 */
export interface TrackerEvent {
  /** 種類 */
  type: 'tracker'
  /** 展開 */
  open: boolean
}

/** 事件：手機上頂列的四格資源 */
export interface TopEvent {
  /** 種類 */
  type: 'top'
  /** 展開 */
  open: boolean
}

/** 事件：導覽的更多 */
export interface MoreEvent {
  /** 種類 */
  type: 'more'
  /** 開著 */
  open: boolean
}

/** 事件：新增 */
export interface NewEvent {
  /** 種類 */
  type: 'new'
  /** 單位與資料源那一頁新增哪一種 */
  kind?: 'unit' | 'source'
}

/** 事件：開始使用的一步 */
export interface GuideEvent {
  /** 種類 */
  type: 'guide'
  /** 第幾步 */
  step: number
}

/** 事件：併入或合併 */
export interface MergeEvent {
  /** 種類 */
  type: 'merge'
  /** 併入的寫入 */
  action?: MergeWrite
  /** 併入到哪一個科目 */
  to?: string
}

/** 事件：中間的轉移一起刪除 */
export interface DropEvent {
  /** 種類 */
  type: 'drop'
  /** 一起刪除，畫的地方補上 */
  value?: boolean
}

/** 事件：選一邊或選一個檔案 */
export interface ChooseEvent {
  /** 種類 */
  type: 'choose'
  /** 採用哪一邊，選檔案時沒有 */
  side?: 'local' | 'remote'
}

/** 事件：換哪一邊 */
export interface SideEvent {
  /** 種類 */
  type: 'side'
  /** 哪一邊 */
  value: NodeSide | 'export' | 'import'
}

/** 事件：刪除標籤 */
export interface RemoveTagEvent {
  /** 種類 */
  type: 'removeTag'
  /** 標籤 */
  tag: string
}

/** 事件：加一張卡時選了一個鏡頭 */
export interface PickLensEvent {
  /** 種類 */
  type: 'pickLens'
  /** 鏡頭的識別 */
  lens: string
}

/** 事件：放進或移除一個面板 */
export interface PlaceEvent {
  /** 種類 */
  type: 'place'
  /** 面板的鍵 */
  board: string
  /** 鏡頭的識別 */
  lens: string
  /** 放進去 */
  value: boolean
}

/** 事件：換看法 */
export interface ViewEvent {
  /** 種類 */
  type: 'view'
  /** 看法：清單、日曆或視角 */
  value: 'list' | 'calendar' | ViewKey
}

/** 事件：拖放排好之後 */
export interface ReorderEvent {
  /** 種類 */
  type: 'reorder'
  /** 哪一種 */
  what: 'node' | 'source'
  /** 由上到下的鍵，畫的地方補上 */
  order?: string[]
}

/** 事件：資訊卡排好之後 */
export interface CardOrderEvent {
  /** 種類 */
  type: 'cardOrder'
  /** 由上到下的鍵，畫的地方補上 */
  order?: string[]
}

/** 事件：還原或刪除一份備份 */
export interface BackupEvent {
  /** 種類 */
  type: 'restore' | 'dropBackup'
  /** 備份的鍵 */
  key: string
}

/** 事件：寫入 */
export interface WriteEvent {
  /** 種類 */
  type: 'write'
  /** 寫入的動作 */
  action: WriteAction
}

/** 事件：島嶼的配置 */
export interface ConfigEvent {
  /** 種類 */
  type: 'config'
  /** 哪一個 */
  key: keyof WorldConfig
  /** 值，畫的地方補上 */
  value?: number
}

/** 事件：畫面的選擇 */
export interface ScreenEvent {
  /** 種類 */
  type: 'screen'
  /** 哪一個 */
  key: keyof ScreenChoice
  /** 值 */
  value: string
}

/** 事件：開始或停止改名一個標籤 */
export interface RenamingEvent {
  /** 種類 */
  type: 'renaming'
  /** 標籤，沒有是停止 */
  tag?: string
}

/** 事件：標籤改名 */
export interface RenameTagEvent {
  /** 種類 */
  type: 'renameTag'
  /** 原來的名稱 */
  from: string
  /** 新的名稱，畫的地方補上 */
  value?: string
}

/** 事件：加一張卡 */
export interface AddCardEvent {
  /** 種類 */
  type: 'addCard'
  /** 面板的鍵 */
  board?: string
}

/** 事件：換一個面板 */
export interface BoardEvent {
  /** 種類 */
  type: 'board'
  /** 面板的鍵 */
  id: string
}

/** 事件：面板的名稱 */
export interface BoardNameEvent {
  /** 種類 */
  type: 'boardName'
  /** 名稱，畫的地方補上 */
  value?: string
}

/** 事件：選市場 */
export interface MarketEvent {
  /** 種類 */
  type: 'market'
  /** 市場的鍵，null 是全部 */
  key?: string | null
  /** 市場的鍵 */
  value?: string
}

/** 事件：開或關頁首的選單 */
export interface MenuEvent {
  /** 種類 */
  type: 'menu'
  /** 選單的鍵，null 是關 */
  id: string | null
}

/** 事件：寫入交回來 */
export interface WrittenEvent {
  /** 種類 */
  type: 'written'
  /** 問題 */
  problems?: Message[]
}

/** 事件：讀到服務的規格 */
export interface SpecEvent {
  /** 種類 */
  type: 'spec'
  /** 規格 */
  doc: unknown
}

/** 事件：金鑰 */
export interface SecretEvent {
  /** 種類 */
  type: 'secret'
  /** 金鑰 */
  value?: string
}

/** 事件：歸帳的日期或資料源的啟用 */
export interface OnEvent {
  /** 種類 */
  type: 'on'
  /** 值 */
  value?: string | boolean | null
  /** 第幾筆明細 */
  index?: number
}

/** 事件：記帳單的時間 */
export interface AtEvent {
  /** 種類 */
  type: 'at'
  /** 世界時間 */
  value?: string
  /** 日期或時間那一格 */
  part?: 'day' | 'time'
}

/** 事件：換到一筆明細或一個階段 */
export interface IndexEvent {
  /** 種類 */
  type: 'line' | 'remove' | 'price' | 'pickPhase'
  /** 第幾個 */
  index: number
}

/** 事件：記帳單打字 */
export interface TypeEvent {
  /** 種類 */
  type: 'type'
  /** 第幾筆明細 */
  index: number
  /** 哪一個數字 */
  field?: 'amount' | 'toAmount'
  /** 打的字 */
  text?: string
}

/** 事件：分攤的打算 */
export interface PlanEvent {
  /** 種類 */
  type: 'plan'
  /** 期數或第一期的月份 */
  field: 'n' | 'first'
  /** 值 */
  value?: string | number
}

/** 事件：分攤一筆明細 */
export interface SpreadEvent {
  /** 種類 */
  type: 'spread'
  /** 第幾筆明細 */
  index: number
  /** 第一期的月份 */
  first: string
  /** 期數 */
  n: number
}

/** 事件：規則的戳記 */
export interface StampEvent {
  /** 種類 */
  type: 'stamp'
  /** 規則的識別，null 是斷開 */
  value: string | null
}

/** 事件：選一端的科目 */
export interface EndPickEvent {
  /** 種類 */
  type: 'from' | 'to'
  /** 第幾筆明細 */
  index?: number
  /** 科目的識別 */
  node: string
}

/** 事件：裝上的範本 */
export interface TemplateEvent {
  /** 種類 */
  type: 'template'
  /** 規則的識別 */
  id: string
}

/** 事件：記帳單的時刻 */
export interface TimeEvent {
  /** 種類 */
  type: 'time'
  /** 幾點幾分 */
  value: string
}

/** 事件：兩端對調 */
export interface SwapEvent {
  /** 種類 */
  type: 'swap'
  /** 第幾筆明細 */
  index?: number
}

/** 事件：規則的階段的一個欄位 */
export interface PhaseEvent {
  /** 種類 */
  type: 'phase'
  /** 欄位 */
  field: string
  /** 值 */
  value?: unknown
}

/** 事件：帶一個字的值 */
export interface TextValueEvent {
  /** 種類 */
  type: 'vars' | 'lineName' | 'amount' | 'addVar' | 'aim' | 'value'
  /** 值 */
  value?: string
}

/** 輸入框打字送出的事件：值是打的字，由畫的地方補上 */
export type InputChange =
  | AtEvent
  | BoardNameEvent
  | MarketEvent
  | NoteEvent
  | OnEvent
  | PlanEvent
  | QueryEvent
  | RenameTagEvent
  | SecretEvent
  | SetEvent
  | TextValueEvent

/** 開關換了送出的事件：值是開或關，由畫的地方補上 */
export type ToggleChange = DropEvent | HeldEvent | MaskEvent | OnEvent | PlaceEvent | SetEvent

/** 滑桿換了送出的事件：值是滑到的數，由畫的地方補上 */
export type SliderChange = ConfigEvent | PlanEvent | SetEvent

/** 事件：規則的明細選一端 */
export interface EndEvent {
  /** 種類 */
  type: 'end'
  /** 哪一端 */
  end: 'from' | 'to'
  /** 科目的識別 */
  node: string
}

/** 事件：移除一個參數 */
export interface RemoveVarEvent {
  /** 種類 */
  type: 'removeVar'
  /** 參數的名稱 */
  name: string
}

/** 事件：鏡頭的種類或單位的種類 */
export interface KindEvent {
  /** 種類 */
  type: 'kind'
  /** 值 */
  value: LineKind | 'own' | 'market'
  /** 市場 */
  market?: string
}

/** 事件：鏡頭看哪一端 */
export interface HeldEvent {
  /** 種類 */
  type: 'held'
  /** 帳戶那一端是 true，收入與支出那一端是 false，全部是沒有 */
  value?: boolean
}

/** 事件：鏡頭在哪個科目底下 */
export interface UnderEvent {
  /** 種類 */
  type: 'under'
  /** 科目的識別 */
  node: string
}

/** 事件：鏡頭的分段與分組 */
export interface ByEvent {
  /** 種類 */
  type: 'by'
  /** 分段或分組 */
  part: 'cut' | 'group'
  /** 鍵，'' 是不分 */
  value: string
}

/** 事件：單位的小數位數 */
export interface DecimalsEvent {
  /** 種類 */
  type: 'decimals'
  /** 加減幾位 */
  by: -1 | 1
}

/** 事件：定價的單位 */
export interface QuoteEvent {
  /** 種類 */
  type: 'quote'
  /** 單位的代號 */
  code: string
}

/** 應用程式處理的每一種事件 */
export type AppEvent =
  | BareEvent
  | SyncEvent
  | PlayEvent
  | GoEvent
  | OpenEvent
  | FoldEvent
  | EntryEvent
  | EditEvent
  | NodeEvent
  | RuleEvent
  | LensEvent
  | UnitEvent
  | SourceEvent
  | RealizeEvent
  | ProgressItemEvent
  | PrizeEvent
  | HowEvent
  | HandbookEvent
  | ThingEvent
  | FormEvent
  | LedgerEvent
  | PickEvent
  | DayEvent
  | MonthEvent
  | BadgeEvent
  | InheritEvent
  | CycleEvent
  | NoteEvent
  | TagsEvent
  | QueryEvent
  | SpanEvent
  | KeyEvent
  | CursorEvent
  | FnEvent
  | TokenEvent
  | CardEvent
  | RowEvent
  | SortEvent
  | SetEvent
  | MaskEvent
  | TrackerEvent
  | TopEvent
  | MoreEvent
  | NewEvent
  | GuideEvent
  | MergeEvent
  | DropEvent
  | ChooseEvent
  | SideEvent
  | RemoveTagEvent
  | PickLensEvent
  | PlaceEvent
  | ViewEvent
  | ReorderEvent
  | CardOrderEvent
  | BackupEvent
  | WriteEvent
  | ConfigEvent
  | ScreenEvent
  | RenamingEvent
  | RenameTagEvent
  | AddCardEvent
  | BoardEvent
  | BoardNameEvent
  | MarketEvent
  | MenuEvent
  | WrittenEvent
  | SpecEvent
  | SecretEvent
  | OnEvent
  | AtEvent
  | IndexEvent
  | TypeEvent
  | PlanEvent
  | SpreadEvent
  | StampEvent
  | EndPickEvent
  | TemplateEvent
  | TimeEvent
  | SwapEvent
  | PhaseEvent
  | TextValueEvent
  | EndEvent
  | RemoveVarEvent
  | KindEvent
  | HeldEvent
  | UnderEvent
  | ByEvent
  | DecimalsEvent
  | QuoteEvent

/** 範本或入帳交出的交易的內容 */
export interface EntryContent {
  /** 備註 */
  note?: string
  /** 規則的戳記 */
  rule?: string
  /** 明細 */
  lines: Line[]
}

/** 帳本的設定 */
export interface SettingsDraft {
  /** 歸帳的單位 */
  unit?: string
  /** 一週由哪一天開始 */
  week?: Weekday
  /** 類別的層 */
  level?: number
}

/** 寫入：新增或修改 */
export interface UpsertWrite {
  /** 寫入的種類 */
  write: 'add' | 'update'
  /** 東西的種類 */
  kind: WriteKind
  /** 內容：記帳單與規則的表單的草稿原樣交出，兩端沒有選的由寫入的檢查指出 */
  body:
    | Draft<Entry>
    | Draft<LedgerNode>
    | Draft<Rule>
    | Draft<Lens>
    | Unit
    | Source
    | SettingsDraft
    | SheetEntry
    | RuleBody
  /** 存在本裝置的憑證 */
  secret?: Secret
}

/** 寫入：刪除 */
export interface RemoveWrite {
  /** 寫入的種類 */
  write: 'remove' | 'removeRule'
  /** 東西的種類 */
  kind: WriteKind
  /** 識別 */
  id: string
}

/** 寫入：併入科目 */
export interface MergeWrite {
  /** 寫入的種類 */
  write: 'merge'
  /** 東西的種類 */
  kind: 'node'
  /** 甲 */
  from: string
  /** 乙 */
  to: string
  /** 中間的轉移一起刪除 */
  dropBetween?: boolean
}

/** 寫入：標籤改名 */
export interface RenameTagWrite {
  /** 寫入的種類 */
  write: 'renameTag'
  /** 原來的名稱 */
  from: string
  /** 新的名稱 */
  to: string
}

/** 寫入：刪除標籤 */
export interface RemoveTagWrite {
  /** 寫入的種類 */
  write: 'removeTag'
  /** 標籤 */
  tag: string
}

/** 寫入的動作 */
export type WriteAction = UpsertWrite | RemoveWrite | MergeWrite | RenameTagWrite | RemoveTagWrite

/** 表單交出的寫入以外的動作 */
export type FormSideAction =
  | { type: 'apply'; rule: string; day: string }
  | { type: 'target'; body: StorageTarget; secret?: Secret }
  | { type: 'merge'; from: string; to: string }

/** 表單交出的動作 */
export type FormAction = WriteAction | FormSideAction

/** 表單的事件的結果 */
export interface FormResult<D> {
  /** 新的草稿 */
  draft: D
  /** 動作 */
  action?: FormAction
}

/** 每一種草稿共有的欄位 */
export interface DraftCommon {
  /** 問題 */
  problems: Message[]
  /** 修改的 */
  existing?: boolean
  /** 開著哪一個挑選 */
  open?: OpenWhat
  /** 月曆翻到哪一個月 */
  month?: string
  /** 展開的段 */
  unfolded?: string[]
  /** 寫入成功了 */
  done?: boolean
}

/** 打算式時的字與游標 */
export interface FormulaTyping {
  /** 打了什麼 */
  text: string
  /** 游標 */
  cursor?: number
}

/** 記帳單還在打的數字 */
export interface SheetTyping {
  /** 哪一個數字 */
  field: 'amount' | 'toAmount'
  /** 打了什麼 */
  text: string
}

/** 分攤的打算 */
export interface SpreadPlan {
  /** 期數 */
  n?: number
  /** 第一期的月份 */
  first?: string
}

/** 記帳單的一筆明細：兩端選好之前沒有那一端 */
export interface SheetLine extends Omit<Line, 'from' | 'to'> {
  /** 流出的那一端的科目的識別，還沒選時沒有 */
  from?: string
  /** 流入的那一端的科目的識別，還沒選時沒有 */
  to?: string
}

/** 記帳單裡的交易的內容：明細的兩端可以還沒選 */
export interface SheetEntry extends Omit<Draft<Entry>, 'lines'> {
  /** 明細 */
  lines: SheetLine[]
}

/** 記帳單的草稿 */
export interface SheetDraft {
  /** 交易的內容 */
  entry: SheetEntry
  /** 目前在哪一筆明細 */
  cur: number
  /** 還在打的數字 */
  typing?: SheetTyping
  /** 開著哪一個挑選 */
  open?: OpenWhat
  /** 選來合併的明細 */
  picked: number[]
  /** 人自己選過單位的明細 */
  touched: number[]
  /** 入帳的那一期的日 */
  day?: string
  /** 自動補上 on 的明細 */
  auto: number[]
  /** 問題 */
  problems: Message[]
  /** 人選的種類 */
  mode?: 'outflow' | 'inflow' | 'transfer'
  /** 分攤的打算 */
  plan?: SpreadPlan
  /** 標籤的關鍵字 */
  query?: string
  /** 月曆翻到哪一個月 */
  month?: string
  /** 寫入成功了 */
  done?: boolean
}

/** 科目的表單的草稿 */
export interface NodeDraft extends DraftCommon {
  /** 科目 */
  body: Draft<LedgerNode>
}

/** 規則的表單的一筆範本的明細：兩端選好之前沒有那一端 */
export interface RuleLine extends Omit<TemplateLine, 'from' | 'to'> {
  /** 流出的那一端的科目的識別，還沒選時沒有 */
  from?: string
  /** 流入的那一端的科目的識別，還沒選時沒有 */
  to?: string
}

/** 規則的表單的一個階段 */
export interface RulePhase extends Omit<Phase, 'lines'> {
  /** 範本的明細 */
  lines: RuleLine[]
}

/** 規則的表單的規則：範本的明細的兩端可以還沒選 */
export interface RuleBody extends Omit<Draft<Rule>, 'phases'> {
  /** 階段 */
  phases: RulePhase[]
}

/** 規則的表單的草稿 */
export interface RuleDraft extends DraftCommon {
  /** 規則 */
  body: RuleBody
  /** 目前在哪一筆明細 */
  cur: number
  /** 一開始有幾個階段 */
  phasesAt?: number
  /** 選的階段 */
  ph?: number
  /** 打算式 */
  typing?: FormulaTyping
  /** 標籤的關鍵字 */
  query?: string
}

/** 鏡頭的表單的草稿 */
export interface LensDraft extends DraftCommon {
  /** 鏡頭 */
  body: Draft<Lens>
  /** 打算式、目標值或一列的目標值 */
  typing?: FormulaTyping
  /** 打目標值的是哪一列，列的識別 */
  row?: string
  /** 標籤的關鍵字 */
  query?: string
}

/** 單位的表單的草稿 */
export interface UnitDraft extends DraftCommon {
  /** 單位 */
  body: Unit
  /** 選的定價 */
  price?: number
  /** 打定價 */
  typing?: FormulaTyping
  /** 打的代號向資料源問到的候選 */
  found?: Candidate[]
}

/** 資料源的表單的草稿 */
export interface SourceDraft extends DraftCommon {
  /** 資料源 */
  body: Source
  /** 打的金鑰 */
  secret?: string
  /** 讀到的規格 */
  spec?: SpecRead
}

/** 儲存的地方的表單的草稿 */
export interface StorageDraft extends DraftCommon {
  /** 儲存的地方 */
  body: StorageTarget
  /** 打的金鑰 */
  secret?: string
  /** 讀到的規格 */
  spec?: SpecRead
}

/** 填參數入帳的草稿 */
export interface RealizeDraft extends DraftCommon {
  /** 規則的識別 */
  rule: string
  /** 那一期的日 */
  day: string
  /** 參數 → 值 */
  values: Record<string, number>
  /** 打參數 */
  typing?: FormulaTyping
}

/** 記帳單畫出來的一顆按鈕 */
export interface SheetButton {
  /** 種類 */
  ui: 'button'
  /** 鍵 */
  key?: string
  /** 名稱 */
  label?: string
  /** 只有圖示時的名稱 */
  title?: string
  /** 圖示 */
  icon?: IconId
  /** 種類 */
  kind?: ButtonKind
  /** 筆數 */
  count?: number
  /** 停用 */
  disabled?: true
  /** 鍵帽 */
  keycap?: string
  /** 事件 */
  on: PressOn
}

/** 記帳單畫出來的一欄的事件 */
export interface SheetFieldOn {
  /** 按了 */
  press?: AppEvent
  /** 打字 */
  change?: AppEvent
  /** 打完 */
  commit?: AppEvent
}

/** 記帳單畫出來的一欄 */
export interface SheetField {
  /** 種類 */
  ui: 'field'
  /** 鍵 */
  key: string
  /** 名稱 */
  label: string
  /** 數字 */
  number?: true
  /** 值 */
  value: string
  /** 提示 */
  hint?: string
  /** 問題 */
  problem?: string
  /** 事件 */
  on: SheetFieldOn
}

/** 記帳單畫出來的一端 */
export interface SheetEnd {
  /** 種類 */
  ui: 'end'
  /** 哪一端 */
  key: 'from' | 'to'
  /** 名稱 */
  label: string
  /** 放什麼 */
  role: 'held' | 'reason'
  /** 科目的名稱或請選擇 */
  value: string
  /** 還沒選擇 */
  empty?: true
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 問題 */
  problem?: string
  /** 按了開挑選 */
  on: PressOn
}

/** 記帳單畫出來的一組明細的數字 */
export interface SheetTail {
  /** 種類 */
  ui: 'amount'
  /** 數值 */
  value: number
  /** 小數位數 */
  decimals: number
  /** 單位 */
  unit: string
}

/** 記帳單畫出來的流入的合計 */
export interface SheetToTail {
  /** 數值 */
  value?: number
  /** 小數位數 */
  decimals: number
  /** 單位 */
  unit: string
}

/** 記帳單畫出來的一組明細 */
export interface SheetRow {
  /** 種類 */
  ui: 'row'
  /** 徽章 */
  badge?: BadgeProps
  /** 色系 */
  hue?: Hue
  /** 名稱 */
  title: string
  /** 兩端的名稱 */
  pair: { from?: string; to?: string }
  /** 流入的合計 */
  toTail?: SheetToTail
  /** 種類、歸帳、標籤，全形空白隔開 */
  note: string
  /** 數字 */
  tail: SheetTail
  /** 目前這一組 */
  selected: boolean
  /** 選來合併 */
  picked?: true
  /** 按了換到這一組 */
  on: PressOn
}

/** 記帳單畫出來的樣子 */
export interface SheetView {
  /** 種類 */
  ui: 'sheet'
  /** 標題 */
  title: string
  /** 寫入成功了 */
  done?: true
  /** 標題列的動作 */
  actions: SheetButton[]
  /** 整筆的問題 */
  problem?: string
  /** 放不到任何一格旁邊的問題 */
  problems: string[]
  /** 日期、時間、備註 */
  head: SheetField[]
  /** 每一組明細 */
  rows: SheetRow[]
  /** 新增一筆明細 */
  add: SheetButton
  /** 目前這一筆的種類 */
  kind?: string
  /** 目前這一筆的每一欄 */
  form: (SheetEnd | SheetButton | SheetField)[]
  /** 目前這一筆的兩端 */
  ids: { from?: string; to?: string }
}

/** 當地的日子與時刻 */
export interface LocalTime {
  /** 年-月-日 */
  day: string
  /** 時:分 */
  time: string
}

/** 問題放在哪一個欄位旁邊 */
export interface ProblemPlace {
  /** 第幾筆明細 */
  line?: number
  /** 欄位，對不到的是 whole */
  field: string
}

/** 設定那一頁的選項 */
export interface SettingsBlockOptions {
  /** 檔案裡的狀態 */
  state?: WorldState
  /** 開著的挑選 */
  open?: string
  /** 收合的 */
  closed?: string[]
  /** 正在改名的標籤 */
  renaming?: string
  /** 可以選的語系 */
  locales?: LocaleOption[]
}

/** 收合的 × n 的選項 */
export interface ClosedOptions {
  /** 收合的 */
  closed?: string[]
}

/** 還原的確認的選項 */
export interface RestoreOptions {
  /** 讀檔交回的問題 */
  problem?: Message
  /** 本裝置的名稱 */
  me?: string
  /** 那一份備份的帳本 */
  theirs?: Ledger
}

/** 匯出與匯入的選項 */
export interface TransferOptions {
  /** 哪一邊，預設 export */
  side?: 'export' | 'import'
  /** 讀進來的檔案 */
  file?: ImportFile
}

/** 搜尋與加一張卡的選項 */
export interface QueryOptions extends ClosedOptions {
  /** 打的字 */
  q?: string
}

/** 開放介面的一項能力 */
export type Capability =
  'price' | 'bars' | 'candidates' | 'read' | 'write' | 'keep' | 'list' | 'drop'

/** 一項能力怎麼呼叫：服務在規格裡寫明的方法與路徑 */
export interface CapabilityCall {
  /** HTTP 的方法 */
  method: string
  /** 路徑：以 / 開頭，接在服務的網址的根後面，刪除一份備份的路徑裡有 {id} */
  path: string
}

/** 服務寫明的每一項能力怎麼呼叫，沒有寫的能力不在裡面 */
export type CapabilityCalls = Partial<Record<Capability, CapabilityCall>>

/** 驗證的方式 */
export type AuthKind = 'none' | 'key' | 'oauth2'

/** 服務的用途 */
export type SpecUse = 'source' | 'storage'

/** 服務的 OAuth2 登入：授權碼加 PKCE */
export interface OAuthSpec {
  /** 授權的網址：登入的視窗打開它 */
  authorize: string
  /** 換權杖的網址：授權碼與更新用的權杖在這裡換成權杖 */
  token: string
  /** 用戶端的識別 */
  client: string
  /** 範圍：以空白分開，沒有宣告時是空的 */
  scope: string
}

/** 讀規格裡的驗證：驗證的方式，OAuth2 另外有登入的網址與用戶端 */
export interface SpecAuth {
  /** 驗證的方式 */
  auth: AuthKind
  /** OAuth2 的登入，驗證的方式是 oauth2 時有 */
  oauth?: OAuthSpec
}

/** 讀規格的結果：讀到的 */
export interface SpecOk extends SpecAuth {
  /** 名稱 */
  name: string
  /** 能做的事：每一項能力怎麼呼叫 */
  capabilities: CapabilityCalls
  /** 服務宣告的市場 */
  markets: SourceMarket[]
}

/** 讀規格的結果：問題 */
export interface SpecProblem {
  /** 問題 */
  problem: Message
}

/** 讀規格的結果 */
export type SpecRead = SpecOk | SpecProblem

/** 讀規格裡的驗證的結果 */
export type SpecAuthRead = SpecAuth | SpecProblem
