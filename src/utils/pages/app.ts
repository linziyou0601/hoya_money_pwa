/** 應用程式：整個應用程式記著的狀態與事件，與一個畫面要畫的每一塊；打開的那幾頁疊成一疊，返回、關閉、儲存之後收掉最上面的那一頁。寫入交給寫入的那一層，本裝置、同步、備份與還原交給保存與同步的那一層；要碰儲存空間、網路、剪貼簿與檔的事件由 run 等它做完，儲存空間交回帶語系字的錯誤時寫成警告。K 線的那一頁打開、換了單位或一根多長時，畫面上的 K 棒先換成還在問的，向資料源問到之後再換上，都不保存；畫面與數字照畫面的選擇的語系，換了語系時設定裡照語系寫的名稱重寫。打開時最新的備份太久以前就問要不要備份。AI 代理經工具送出的寫入不看目前在哪一頁。刪除所有資料時回到第一次打開的樣子 */

import type {
  AppConfig,
  AppEvent,
  AppState,
  BackupLogItem,
  BackupStore,
  ConfigNames,
  From,
  LiveBars,
  OpenForm,
  OpenPage,
  PanelState,
  RouteKey,
  ScreenView,
  StackItem,
  WriteAction,
} from '@/types/app'
import type {
  DeviceCopy,
  DeviceRecord,
  OAuthSecret,
  StorageSpace,
  StorageTarget,
  SyncRoute,
} from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { Level } from '@/types/lens'
import type { BarsReply, KeptMarket, MarketReader } from '@/types/market'
import type { Locale, Message } from '@/types/message'
import type { PageView } from '@/types/page'
import type { BackupView, DetailThing, Env } from '@/types/widgets'
import type { Board } from '@/types/world'
import type { AddResult, WriteResult } from '@/types/write'

import { BUILTIN } from '@/constants/builtinLenses'
import { KLINE_GRAIN, KLINE_GRAINS } from '@/constants/kline'
import { PINNED_BOARD, PINNED_SIZES } from '@/constants/seeds'
import { BACKUP_QUIET_DAYS, BACKUP_STALE_DAYS } from '@/constants/storage'
import { navOf, topBar, trackerOf } from '@/utils/blocks/shell'
import {
  backup,
  deviceFrom,
  deviceOf,
  isDirty,
  restore,
  storedOf,
  write,
} from '@/utils/file/device'
import { hashOf } from '@/utils/file/hash'
import { readFile } from '@/utils/file/saveFile'
import { syncNow } from '@/utils/file/sync'
import { dayNumber, dayOf, dayText, isInstantText } from '@/utils/ledger/date'
import { keptOf } from '@/utils/ledger/market'
import { message, MessageError } from '@/utils/ledger/message'
import { isSystemLens } from '@/utils/lens/lensSpec'
import { iconSetsOf, replayOf } from '@/utils/widgets/picks'
import { worseRows } from '@/utils/widgets/rows'
import { envOf, marketOptions, monthEnd, monthPlus } from '@/utils/widgets/shared'
import { sizeOf, viewsOf } from '@/utils/widgets/views'
import { shownLook } from '@/utils/world/unlock'
import { store } from '@/utils/world/world'
import { itemIdOf, itemsOf } from '@/utils/write/check'
import { phaseOn } from '@/utils/write/rule'
import { realize, writeOf } from '@/utils/write/write'

import {
  addCardPage,
  backupAskDialog,
  conflictDialog,
  dropBackupConfirm,
  dropConfirm,
  dropTagConfirm,
  entryDialog,
  eraseConfirm,
  guideDialog,
  handoffDialog,
  howDialog,
  mergeConfirm,
  prizeDialog,
  progressDialog,
  receiveDialog,
  restoreConfirm,
  searchDialog,
  thingDialog,
  transferDialog,
  wipeConfirm,
  worseDialog,
} from './dialogs'
import {
  addLensDraft,
  addRuleDraft,
  addSourceDraft,
  addUnitDraft,
  editLensDraft,
  editRuleDraft,
  editSourceDraft,
  editUnitDraft,
  fillDraft,
  lensFormBlock,
  lensFormEvent,
  nodeFormBlock,
  nodeFormEvent,
  realizeFormBlock,
  realizeFormEvent,
  ruleFormBlock,
  ruleFormEvent,
  settingsBlock,
  sheetFormBlock,
  sheetFormEvent,
  sourceFormBlock,
  sourceFormEvent,
  storageDraft,
  storageFormBlock,
  storageFormEvent,
  unitFormBlock,
  unitFormEvent,
} from './forms'
import { handbookBook } from './handbook'
import { addNodeDraft, editNodeDraft } from './nodeForm'
import { credOf, customHost, isCustom, plugsOf, specUrl } from './openApi'
import {
  boardsEvent,
  boardsPanel,
  entriesPanel,
  lensesPanel,
  lensPage,
  marketPanel,
  marketUnitOf,
  nextOf,
  nodeLedger,
  nodesPanel,
  panelEvent,
  progressPanel,
  reorderWrites,
  rulePage,
  rulesPanel,
  syncPanel,
  unitPage,
  unitsPanel,
} from './panels'
import { defaultBoards, seeded, starterLedger } from './seeds'
import { addSheetDraft, copySheetDraft, editSheetDraft, realizeSheetDraft } from './sheet'

/** 記下來的市場讀成的市場：同一份記下來的市場共用一個 */
const READERS = new WeakMap<KeptMarket[], MarketReader>()

/** 轉移的內容下載時的檔名 */
const TRANSFER_FILE = 'hoya-money-transfer.txt'

/** 匯出時下載的檔名 */
const EXPORT_FILE = 'hoya-money.json'

/** 同步走完寫進帳本與狀態的那幾條：記下上次同步的那一刻 */
const SYNCED: SyncRoute[] = ['same', 'adoptRemote', 'upload', 'choseLocal', 'choseRemote']

/** 同步走完的一句的等級 */
const SYNC_LEVEL: Record<SyncRoute, Level> = {
  adoptRemote: 'good',
  choseLocal: 'good',
  choseRemote: 'good',
  interrupted: 'critical',
  needsChoice: 'neutral',
  same: 'neutral',
  tooManyRetries: 'critical',
  upload: 'good',
}

/**
 * 疊裡的一頁是表單。
 * @param o 疊裡的一頁
 * @returns 是表單時是 true
 */
function isForm(o: StackItem | undefined): o is OpenForm {
  return o !== undefined && 'form' in o
}

/**
 * 疊裡的一頁是表單以外的那一種。
 * @param o 疊裡的一頁
 * @returns 是表單以外的時是 true
 */
function isPage(o: StackItem | undefined): o is OpenPage {
  return o !== undefined && 'kind' in o
}

/**
 * 記下來的市場讀成一問就答的市場：同一份只讀一次。
 * @param kept 記下來的市場
 * @returns 一問就答的市場
 */
function readerOf(kept: KeptMarket[]): MarketReader {
  const known = READERS.get(kept)
  if (known) return known
  const reader = keptOf(kept)
  READERS.set(kept, reader)
  return reader
}

/**
 * 畫面用的語系：畫面的選擇選了語系時用它，沒有選時照設定。
 * @param s 狀態
 * @returns 語系
 */
function localeOf(s: AppState): Locale {
  return s.dev.file.state.screen?.locale ?? s.cfg.locale
}

/**
 * 狀態的環境：本裝置的帳本與狀態，照設定的時區、今天與畫面用的語系，帶著正在問價格與否；設定沒有市場時讀本裝置的檔案記下來的市場。
 * @param s 狀態
 * @param today 今天，沒有給時照設定
 * @returns 環境
 */
function envFor(s: AppState, today = s.cfg.today): Env {
  const { cfg, dev } = s
  return envOf(
    dev.file.ledger,
    {
      asking: s.asking,
      market: cfg.market ?? readerOf(dev.file.market),
      now: cfg.now,
      today,
      tz: cfg.tz,
    },
    dev.file.state,
    cfg.say,
    localeOf(s),
  )
}

/**
 * 換頁之後任務追蹤收不收起：手機上一律收起，平板上打開一頁時收起、回到島嶼時展開，桌機照原樣。
 * @param cfg 設定
 * @param to 換到哪一頁
 * @param now 現在收起了沒有
 * @returns 收起時是 true
 */
function shutOn(cfg: AppConfig, to: RouteKey, now: boolean): boolean {
  if (cfg.size === 'phone') return true
  return cfg.size === 'tablet' ? to !== 'island' : now
}

/**
 * 疊上一頁。
 * @param s 狀態
 * @param o 一頁
 * @returns 新的狀態
 */
function push(s: AppState, o: StackItem): AppState {
  return { ...s, more: false, stack: [...s.stack, o] }
}

/**
 * 收掉最上面的一頁。
 * @param s 狀態
 * @returns 新的狀態
 */
function pop(s: AppState): AppState {
  return { ...s, stack: s.stack.slice(0, -1) }
}

/**
 * 換掉最上面的一頁。
 * @param s 狀態
 * @param o 新的那一頁
 * @returns 新的狀態
 */
function swap(s: AppState, o: StackItem): AppState {
  return { ...s, stack: [...s.stack.slice(0, -1), o] }
}

/**
 * 做完一件事畫面下方出現一下的提示訊息，編號每一次不同。
 * @param s 狀態
 * @param words 說明
 * @param level 等級
 * @returns 新的狀態
 */
function said(s: AppState, words: Message, level: Level = 'good'): AppState {
  return { ...s, toast: { level, n: (s.toast?.n ?? 0) + 1, name: s.cfg.say(words) } }
}

/**
 * 本裝置換一本帳本或一份狀態：寫入有問題時不換。
 * @param s 狀態
 * @param r 寫入的結果
 * @param state 一起換上的狀態，沒有給時不換
 * @returns 新的狀態
 */
function apply(
  s: AppState,
  r: AddResult | WriteResult,
  state?: AppState['dev']['file']['state'],
): AppState {
  const dev: DeviceCopy = { ...s.dev }
  write(dev, r, state)
  return { ...s, dev }
}

/**
 * 面板：存在檔案的狀態，沒有存過時是種子的預設。
 * @param s 狀態
 * @param env 環境
 * @returns 每一個面板
 */
function boardsOf(s: AppState, env: Env): Board[] {
  return s.dev.file.state.boards ?? defaultBoards(env)
}

/**
 * 改面板：存進檔案的狀態，和畫面的選擇同一處，同步時一起上傳。
 * @param s 狀態
 * @param env 環境
 * @param f 改的函式
 * @returns 新的狀態
 */
function boardsTo(s: AppState, env: Env, f: (boards: Board[]) => Board[]): AppState {
  return apply(
    s,
    { ledger: s.dev.file.ledger },
    { ...s.dev.file.state, boards: f(boardsOf(s, env)) },
  )
}

/**
 * 加一張卡：用那個鏡頭的第一種視角，大小是那個視角預設的，島上那一個取它能用的；已經有同一個鏡頭時不加。
 * @param boards 每一個面板
 * @param id 面板的鍵
 * @param lensId 鏡頭的識別
 * @param env 環境
 * @returns 新的面板
 */
function withCard(boards: Board[], id: string, lensId: string, env: Env): Board[] {
  const lens = env.all.find((l) => l.id === lensId)
  const view = lens ? viewsOf(lens)[0] : undefined
  if (!view) return boards
  return boards.map((b) =>
    b.id !== id || b.cards.some((c) => c.lens === lensId)
      ? b
      : {
          ...b,
          cards: [
            ...b.cards,
            {
              id: `${b.id}-${nextOf(b.cards.map((c) => c.id))}`,
              lens: lensId,
              size: sizeOf(view, 'm', b.id === PINNED_BOARD ? PINNED_SIZES : undefined),
              view,
            },
          ],
        },
  )
}

/**
 * 每一份備份：儲存空間記下的每一份，讀出寫它的裝置與交易的筆數。
 * @param s 狀態
 * @returns 每一份備份
 */
function backupsOf(s: AppState): BackupView[] {
  return s.store.log.map((b) => {
    const read = readFile(b.body)
    return 'file' in read
      ? {
          at: b.at,
          device: read.file.device ?? '-',
          entries: read.file.ledger.entries.length,
          key: b.id,
        }
      : { at: b.at, device: '-', entries: 0, key: b.id }
  })
}

/**
 * 最新的一份備份的那一刻：記下的每一份備份裡最晚的。
 * @param s 狀態
 * @returns 那一刻，還沒有備份或讀不出時間時是沒有
 */
function lastBackupOf(s: AppState): string | undefined {
  return s.store.log
    .map((b) => b.at)
    .filter(isInstantText)
    .sort()
    .at(-1)
}

/**
 * 選的儲存的地方的登入過期了沒有：還沒選地方、不用登入與還沒登入時不算過期。
 * @param s 狀態
 * @returns 過期了時是 true
 */
function expiredOf(s: AppState): boolean {
  return s.target !== undefined && credOf(s.secrets[s.target.key], s.cfg.now).expired === true
}

/**
 * 登入一個地方：等登入的視窗，登入了存進本裝置的憑證；登入過時帶著上一次登入的人，同一個帳號不用再選。
 * @param s 狀態
 * @param target 儲存的地方或資料源
 * @returns 存了新憑證的狀態；沒有登入時是原來的狀態
 */
async function loggedIn(s: AppState, target: StorageTarget): Promise<AppState> {
  const got = await s.cfg.login?.(target, credOf(s.secrets[target.key], s.cfg.now).who)
  return got ? { ...s, secrets: { ...s.secrets, [target.key]: got } } : s
}

/**
 * 儲存的地方的名稱：內建的寫它的名稱，自訂的寫主機名稱。
 * @param s 狀態
 * @returns 字
 */
function targetName(s: AppState): string {
  const key = s.target?.key ?? s.cfg.stores?.[0]?.key ?? ''
  if (isCustom(key))
    return s.cfg.say({ key: 'pages.app.custom', params: { host: customHost(key) } })
  return s.cfg.stores?.find((x) => x.key === key)?.name ?? '-'
}

/**
 * 寫入：照動作交給寫入的那一層，寫上之後疊裡指到已經不在的東西的那幾頁收掉；有問題時狀態不變。
 * @param s 狀態
 * @param a 寫入的動作
 * @returns 新的狀態與問題
 */
function commit(s: AppState, a: WriteAction): { state: AppState; problems: Message[] } {
  const r = writeOf(s.dev.file.ledger, a, BUILTIN)
  if ('problems' in r) return { problems: r.problems, state: s }

  // 疊裡指到已經不在的科目、規則、單位、交易與鏡頭的那幾頁收掉，要刪除的東西已經不在的確認也收掉；需要留意的不再列鏡頭不在的，一列都沒有時收掉
  const next = apply(s, r)
  const l = next.dev.file.ledger
  const hasLens = (id: string): boolean => l.lenses.some((x) => x.id === id) || isSystemLens(id)
  const isThere = (drop: OpenPage['drop']): boolean => {
    if (!drop || 'cards' in drop || drop.kind === 'ledger') return true
    const { id, kind } = drop
    return itemsOf(l, kind).some((x) => itemIdOf(kind, x) === id)
  }
  const alive = (o: StackItem): boolean =>
    !isPage(o) ||
    (o.kind === 'ledger'
      ? l.nodes.some((n) => n.id === o.id)
      : o.kind === 'rule'
        ? l.rules.some((x) => x.id === o.id)
        : o.kind === 'unit'
          ? l.units.some((x) => x.code === o.code)
          : o.kind === 'entry'
            ? l.entries.some((x) => x.id === o.id)
            : o.kind === 'worse'
              ? Boolean(o.worse?.length)
              : o.kind === 'drop'
                ? isThere(o.drop)
                : o.kind !== 'lens' || hasLens(o.id ?? ''))
  const trimmed = (o: StackItem): StackItem =>
    isPage(o) && o.worse
      ? {
          ...o,
          worse: o.worse.filter(({ on: { press } }) => press.type !== 'lens' || hasLens(press.id)),
        }
      : o
  const secret =
    a.write !== 'merge' && 'secret' in a && a.secret !== undefined && 'key' in a.body
      ? { [a.body.key]: a.secret }
      : {}
  return {
    problems: [],
    state: {
      ...next,
      secrets: { ...s.secrets, ...secret },
      stack: next.stack.map(trimmed).filter(alive),
    },
  }
}

/**
 * 一連串寫入：有一個寫不進去就停在那裡。
 * @param s 狀態
 * @param actions 寫入的動作
 * @returns 新的狀態
 */
function commitAll(s: AppState, actions: WriteAction[]): AppState {
  const first: { state: AppState; problems: Message[] } = { problems: [], state: s }
  return actions.reduce((x, a) => (x.problems.length ? x : commit(x.state, a)), first).state
}

/**
 * 翻開百科：疊上那一頁，記下翻到的主題，下次由它翻開；導覽的更多收起。
 * @param s 狀態
 * @param topic 主題的鍵
 * @param page 主題裡的第幾頁
 * @param state 那一頁自己記著的狀態
 * @returns 新的狀態
 */
function readFlow(s: AppState, topic: string, page = 0, state: PanelState = {}): AppState {
  const pages = { ...s.pages, handbook: { ...s.pages.handbook, selected: topic } }
  return push({ ...s, more: false, pages }, { kind: 'handbook', page: state, step: page, topic })
}

/**
 * 入帳那一期：那一期要填參數時打開填參數的那一頁，其餘照入帳算好交易，打開記帳單。
 * @param s 狀態
 * @param ruleId 規則的識別
 * @param day 那一期的日
 * @param put 疊上或換掉
 * @returns 新的狀態
 */
function realizeFlow(s: AppState, ruleId: string, day: string, put = push): AppState {
  const rule = s.dev.file.ledger.rules.find((r) => r.id === ruleId)
  if (!rule) return s
  const phase = phaseOn(rule, day)
  if ((phase?.vars ?? []).length) return put(s, { draft: fillDraft(ruleId, day), form: 'realize' })
  const content = realize(s.dev.file.ledger, s.cfg.tz, ruleId, day, s.cfg.today)
  return 'problems' in content
    ? s
    : put(s, { draft: realizeSheetDraft(content, day), form: 'sheet' })
}

/**
 * 新增：頁首的新增照目前的頁面打開它的表單，其餘打開記帳單。
 * @param s 狀態
 * @param env 環境
 * @param kind 單位與資料源那一頁新增哪一種
 * @returns 新的狀態
 */
function create(s: AppState, env: Env, kind?: 'unit' | 'source'): AppState {
  const route = s.route
  const form: OpenForm =
    route === 'nodes'
      ? { draft: addNodeDraft(null), form: 'node' }
      : route === 'rules'
        ? { draft: addRuleDraft(env), form: 'rule' }
        : route === 'lenses'
          ? { draft: addLensDraft(env), form: 'lens' }
          : route === 'units' && kind === 'source'
            ? { draft: addSourceDraft(s.cfg.plugs, s.dev.file.ledger.sources), form: 'source' }
            : route === 'units' && kind === 'unit'
              ? { draft: addUnitDraft(), form: 'unit' }
              : { draft: addSheetDraft(env), form: 'sheet' }
  const pages =
    route === 'units'
      ? { ...s.pages, units: panelEvent(s.pages.units ?? {}, { type: 'new' }) }
      : s.pages
  return push({ ...s, pages }, form)
}

/**
 * 島上點到的東西：一片地、一台吊車、一面旗、一艘船。
 * @param env 環境
 * @param what 種類
 * @param id 識別或第幾個
 * @returns 一樣東西，點到的不在時是沒有
 */
function thingOf(
  env: Env,
  what: string | undefined,
  id: string | number | undefined,
): DetailThing | undefined {
  const w = env.world
  if (what === 'holding') {
    const [node, unit] = String(id).split('|')
    return node && unit ? { kind: 'land', node, unit } : undefined
  }
  const k = Number(id)
  if (what === 'loan') {
    const node = w.land.debts[k]?.node
    return node ? { kind: 'debt', node } : undefined
  }
  if (what === 'flag') {
    const flag = w.flags[k]?.id
    return flag ? { id: flag, kind: 'flag' } : undefined
  }
  const boat = what === 'flow' ? w.boats[k] : undefined
  return boat && (boat.kind === 'inflow' || boat.kind === 'outflow')
    ? { cls: boat.group, flow: boat.kind, kind: 'boat' }
    : undefined
}

/**
 * 目前的頁面：島嶼那一頁沒有。
 * @param s 狀態
 * @param env 環境
 * @returns 一頁的屬性，島嶼時是沒有
 */
function mainOf(s: AppState, env: Env): PageView | null {
  const ps = s.pages[s.route] ?? {}
  switch (s.route) {
    case 'entries':
      return entriesPanel(env, ps)
    case 'boards':
      return boardsPanel(env, boardsOf(s, env), ps)
    case 'nodes':
      return nodesPanel(env, ps)
    case 'lenses':
      return lensesPanel(env, { ...ps, boards: boardsOf(s, env) })
    case 'progress':
      return progressPanel(env, ps)
    case 'rules':
      return rulesPanel(env, ps)
    case 'units':
      return unitsPanel(env, ps)
    case 'market':
      return marketPanel(env, ps, s.bars)
    case 'sync':
      return syncPanel(env, {
        ...ps,
        backups: backupsOf(s),
        dirty: isDirty(s.dev),
        me: s.dev.file.device,
        ...(s.sync.route ? { route: s.sync.route } : {}),
        target: targetName(s),
        today: s.cfg.today,
        tz: s.cfg.tz,
        ...(s.sync.last ? { last: s.sync.last } : {}),
        ...(s.doing ? { doing: s.doing } : {}),
        expired: expiredOf(s),
      })
    case 'settings':
      return settingsBlock(env, {
        ...ps,
        locales: s.cfg.locales,
        state: store(env.world, s.dev.file.state),
      })
    default:
      return null
  }
}

/**
 * 一張表單畫成一頁。
 * @param s 狀態
 * @param env 環境
 * @param o 表單
 * @returns 一頁的屬性
 */
function formOf(s: AppState, env: Env, o: OpenForm): PageView {
  const { cfg, secrets } = s
  const icons = cfg.icons ? iconSetsOf(env, cfg.icons.own, cfg.icons.meta) : []
  const busy = s.doing === 'login' ? { busy: true } : {}
  switch (o.form) {
    case 'sheet':
      return sheetFormBlock(env, o.draft)
    case 'node':
      return nodeFormBlock(env, o.draft, icons)
    case 'rule':
      return ruleFormBlock(env, o.draft, icons)
    case 'lens':
      return lensFormBlock(env, o.draft, icons)
    case 'unit':
      return unitFormBlock(env, o.draft, marketOptions(env))
    case 'source':
      return sourceFormBlock(env, o.draft, plugsOf(env.ledger.sources, cfg.plugs), {
        cred: { ...credOf(secrets[o.draft.body.key], cfg.now), ...busy },
      })
    case 'storage':
      return storageFormBlock(env, o.draft, cfg.stores ?? [], {
        cred: { ...credOf(secrets[o.draft.body.key], cfg.now), ...busy },
      })
    default:
      return realizeFormBlock(env, o.draft)
  }
}

/**
 * 一張表單的事件：交給那一張表單，換掉它的草稿。
 * @param o 表單
 * @param e 事件
 * @param env 環境
 * @returns 新的表單與動作
 */
function formEvent(
  o: OpenForm,
  e: AppEvent,
  env: Env,
): { form: OpenForm; action?: ReturnType<typeof sheetFormEvent>['action'] } {
  switch (o.form) {
    case 'sheet': {
      const r = sheetFormEvent(o.draft, e, env)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'node': {
      const r = nodeFormEvent(o.draft, e, env)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'rule': {
      const r = ruleFormEvent(o.draft, e, env)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'lens': {
      const r = lensFormEvent(o.draft, e)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'unit': {
      const r = unitFormEvent(o.draft, e, env)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'source': {
      const r = sourceFormEvent(o.draft, e)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    case 'storage': {
      const r = storageFormEvent(o.draft, e)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
    default: {
      const r = realizeFormEvent(o.draft, e)
      return { action: r.action, form: { ...o, draft: r.draft } }
    }
  }
}

/**
 * 打開的那一頁畫成一頁。
 * @param s 狀態
 * @param env 環境
 * @param o 疊裡的一頁
 * @returns 一頁的屬性
 */
function openOf(s: AppState, env: Env, o: StackItem): PageView {
  if (isForm(o)) return formOf(s, env, o)
  const ps = o.page ?? {}
  const me = s.dev.file.device
  switch (o.kind) {
    case 'ledger':
      return nodeLedger(env, o.id ?? '', ps)
    case 'rule':
      return rulePage(env, o.id ?? '', ps)
    case 'lens':
      return lensPage(env, o.id ?? '', { ...ps, boards: boardsOf(s, env) })
    case 'unit':
      return unitPage(env, o.code ?? '', s.bars)
    case 'entry': {
      const entry = env.ledger.entries.find((x) => x.id === o.id)
      return entry ? entryDialog(env, entry) : guideDialog(env, 0)
    }
    case 'worse':
      return worseDialog(env, o.worse ?? [])
    case 'addCard':
      return addCardPage(env, ps)
    case 'thing':
      return o.thing ? thingDialog(env, o.thing) : guideDialog(env, 0)
    case 'how':
      return howDialog(env, o.topic ?? '', ps)
    case 'guide':
      return guideDialog(env, o.step ?? 0)
    case 'wipe':
      return wipeConfirm(env, s.dev.file.ledger)
    case 'erase':
      return eraseConfirm(env)
    case 'drop':
      return o.drop ? dropConfirm(env, o.drop) : guideDialog(env, 0)
    case 'dropTag':
      return dropTagConfirm(env, o.tag ?? '')
    case 'prize': {
      const card = env.world.cards.find((c) => c.id === o.id)
      return card
        ? prizeDialog(env, env.evaluator.lensById(o.id ?? ''), card, ps)
        : guideDialog(env, 0)
    }
    case 'progressItem':
      return progressDialog(env, o.what ?? 'task', o.id ?? '', ps)
    case 'search':
      return searchDialog(env, ps, { masked: s.masked })
    case 'merge':
      return mergeConfirm(env, o.from ?? '', o.to ?? '', ps)
    case 'transfer':
      return transferDialog(env, s.dev.file.ledger, {
        ...(ps.side === 'import' || ps.side === 'export' ? { side: ps.side } : {}),
        ...(ps.file ? { file: ps.file } : {}),
      })
    case 'dropBackup': {
      const b = backupsOf(s).find((x) => x.key === o.key)
      return b ? dropBackupConfirm(env, b, { me }) : guideDialog(env, 0)
    }
    case 'restore': {
      const b = backupsOf(s).find((x) => x.key === o.key)
      const log = s.store.log.find((x) => x.id === o.key)
      const read = log ? readFile(log.body) : undefined
      if (!b) return guideDialog(env, 0)
      return restoreConfirm(env, b, s.dev.file.ledger, {
        me,
        ...(read && 'file' in read ? { theirs: read.file.ledger } : {}),
        ...(read && 'problem' in read ? { problem: read.problem } : {}),
      })
    }
    case 'conflict':
      return conflictDialog(env, s.dev.file.ledger, o.remote ?? s.dev.file.ledger, ps)
    case 'handbook':
      return handbookBook(env, o.topic ?? '', o.step ?? 0, ps)
    case 'handoff':
      return handoffDialog(env, ps)
    case 'receive':
      return receiveDialog(env, ps)
    case 'backupAsk':
      return backupAskDialog(env, lastBackupOf(s))
  }
}

/**
 * 月份的回放的事件：按一個月看那一個月；播放由正在看的月往後，看的是這個月時由最早的一個月開始，每一拍往後一個月，到這個月停下。
 * @param s 狀態
 * @param e 事件
 * @param env 環境
 * @returns 新的狀態
 */
function onReplay(s: AppState, e: AppEvent, env: Env): AppState {
  const now = env.today.slice(0, 7)
  const at = s.replay?.month ?? now
  if (e.type === 'month')
    return { ...s, replay: { month: e.month ?? e.value ?? now, playing: false } }
  if (e.type === 'play')
    return {
      ...s,
      replay: { month: at === now ? (replayOf(env).months[0]?.key ?? now) : at, playing: true },
    }
  if (e.type === 'pause') return { ...s, replay: { month: at, playing: false } }
  const next = monthPlus(at, 1)
  return {
    ...s,
    replay: next >= now ? { month: now, playing: false } : { month: next, playing: true },
  }
}

/**
 * 面板那一頁的事件：面板存在檔案的狀態，選哪一個與編輯中存在那一頁。
 * @param s 狀態
 * @param e 事件
 * @param env 環境
 * @returns 新的狀態，面板以外的事件是沒有
 */
function onBoards(s: AppState, e: AppEvent, env: Env): AppState | undefined {
  const boards = boardsOf(s, env)
  const be = boardsEvent(boards, s.pages.boards ?? {}, e, env)
  if (!be) return undefined
  const w = be.boards === boards ? s : boardsTo(s, env, () => be.boards)
  return { ...w, pages: { ...w.pages, boards: be.page } }
}

/**
 * 打開的那一頁的事件：問要不要備份的視窗關閉時是按否，記下這一刻。
 * @param s 狀態
 * @param e 事件
 * @param env 環境
 * @returns 新的狀態
 */
function onOpen(s: AppState, e: AppEvent, env: Env): AppState {
  const o = s.stack.at(-1)
  if (!o) return s
  if (isPage(o) && o.kind === 'backupAsk' && (e.type === 'close' || e.type === 'back'))
    return { ...pop(s), declined: s.cfg.now }
  if (e.type === 'close' || (e.type === 'back' && !isForm(o))) return pop(s)
  if (isForm(o)) return onForm(s, o, e, env)
  const page = o.page ?? {}
  const keep = (next: typeof page): AppState => swap(s, { ...o, page: next })

  // 百科：翻頁與選目錄的主題換成那一頁、收起目錄；目錄的按鈕打開或收起目錄
  if (o.kind === 'handbook' && e.type === 'handbook') {
    const rest = { ...page }
    delete rest.open
    return readFlow({ ...s, stack: s.stack.slice(0, -1) }, e.topic, e.page, rest)
  }
  if (o.kind === 'handbook' && e.type === 'open' && e.what === 'toc')
    return keep({ ...page, open: page.open === 'toc' ? undefined : 'toc' })

  // 鏡頭的檢視器：放在哪幾個面板，島上那一個是釘選
  if (o.kind === 'lens' && e.type === 'place')
    return boardsTo(s, env, (bs) =>
      e.value
        ? withCard(bs, e.board, e.lens, env)
        : bs.map((b) =>
            b.id === e.board ? { ...b, cards: b.cards.filter((c) => c.lens !== e.lens) } : b,
          ),
    )

  // 鏡頭的檢視器與分類帳：換視角、期間與表的排序、選取記在那一頁
  if (
    (o.kind === 'lens' || o.kind === 'ledger') &&
    ['view', 'open', 'span', 'day', 'month', 'sort', 'row'].includes(e.type)
  )
    return keep(panelEvent(page, e))

  // 加一張卡與搜尋：打字記在那一頁；選了一個鏡頭加到那一個面板，搜尋按一列時收起再照它做
  if (o.kind === 'addCard') {
    if (e.type === 'query') return keep({ ...page, q: e.value })
    if (e.type === 'pickLens')
      return pop(boardsTo(s, env, (bs) => withCard(bs, o.board ?? '', e.lens, env)))
    return keep(panelEvent(page, e))
  }
  if (o.kind === 'search') {
    if (e.type === 'query') return keep({ ...page, q: e.value })
    return e.type === 'fold' ? keep(panelEvent(page, e)) : event(pop(s), e, 'hud')
  }

  // 轉移到另一台裝置與從另一台裝置接收：打的轉移碼與貼上的內容記在那一頁，改了之後要重新加密或解開
  if ((o.kind === 'handoff' || o.kind === 'receive') && e.type === 'set') {
    const value = typeof e.value === 'string' ? e.value : ''
    const kept = o.kind === 'receive' && page.text !== undefined ? { text: page.text } : {}
    if (e.field === 'code') return keep({ ...kept, code: value })
    if (e.field === 'text')
      return keep({ ...kept, ...(page.code ? { code: page.code } : {}), text: value })
    return s
  }

  // 每一種事件
  switch (e.type) {
    case 'form': {
      const ledger = s.dev.file.ledger
      const id = e.id
      if (o.kind === 'ledger') {
        const node = ledger.nodes.find((n) => n.id === id)
        return node ? push(s, { draft: editNodeDraft(node), form: 'node' }) : s
      }
      if (o.kind === 'rule') {
        const rule = ledger.rules.find((r) => r.id === id)
        return rule ? push(s, { draft: editRuleDraft(rule), form: 'rule' }) : s
      }
      if (o.kind === 'unit') {
        const unit = ledger.units.find((u) => u.code === e.code)
        return unit ? push(s, { draft: editUnitDraft(unit), form: 'unit' }) : s
      }
      if (o.kind === 'entry') {
        const entry = ledger.entries.find((x) => x.id === id)
        return entry ? push(s, { draft: editSheetDraft(entry), form: 'sheet' }) : s
      }
      const lens = ledger.lenses.find((l) => l.id === id)
      return lens ? push(s, { draft: editLensDraft(lens), form: 'lens' }) : s
    }
    case 'entry':
      return push(s, { id: e.id, kind: 'entry' })
    case 'realize':
      return realizeFlow(s, e.rule, e.day)
    case 'ledger':
      return push(s, { id: e.id, kind: 'ledger' })
    case 'node':
      return o.kind === 'how'
        ? keep({ ...page, node: e.key })
        : push(s, { id: e.id, kind: 'ledger' })
    case 'rule':
      return push(s, { id: e.id, kind: 'rule' })
    case 'lens':
      // 需要留意的只有一列時換成那個鏡頭，有幾列時疊上去，關掉還看得到其餘的
      return o.kind === 'worse' && o.worse?.length === 1
        ? swap(s, { id: e.id, kind: 'lens' })
        : push(s, { id: e.id, kind: 'lens' })
    case 'how':
      return push(s, { kind: 'how', topic: e.topic })
    case 'drop':
      return keep({ ...page, dropBetween: e.value })

    // 收據的複製換成記帳單，刪除先確認
    case 'copy': {
      const entry = s.dev.file.ledger.entries.find((x) => x.id === o.id)
      return entry ? swap(s, { draft: copySheetDraft(env, entry), form: 'sheet' }) : s
    }
    case 'delete':
      return o.kind === 'entry' && o.id !== undefined
        ? push(s, { drop: { id: o.id, kind: 'entry', write: 'remove' }, kind: 'drop' })
        : s

    // 確認刪除：寫上之後收掉確認、它下面的表單與指到那一樣東西的頁，寫不進去時回到表單，把問題放回草稿
    case 'write': {
      if (o.kind !== 'drop') return s
      const under = pop(s)
      const top = under.stack.at(-1)
      const form = top && isForm(top) ? top : undefined
      const w = commit(form ? pop(under) : under, e.action)
      if (w.problems.length)
        return form
          ? swap(under, formEvent(form, { problems: w.problems, type: 'written' }, env).form)
          : under
      const kind = 'kind' in e.action ? e.action.kind : 'ledger'
      return said(
        w.state,
        message('pages.app.removed', { kind: message(`pages.app.kinds.${kind}`) }),
      )
    }

    // 確認刪除面板：刪確認上寫的那一個，已經不在時只收掉確認
    case 'dropBoard': {
      const id = o.drop?.id
      if (o.kind !== 'drop' || id === undefined) return s
      const under = pop(s)
      if (!boardsOf(s, env).some((b) => b.id === id)) return under
      const boards = { ...under.pages.boards, board: id }
      return onBoards({ ...under, pages: { ...under.pages, boards } }, e, env) ?? under
    }

    // 併入：寫上之後收起確認與那一個科目的表單
    case 'merge': {
      if (!e.action) return s
      const from = e.action.from
      const w = commit(s, e.action)
      if (w.problems.length) return s
      const gone = (x: StackItem): boolean =>
        (isPage(x) && x.kind === 'merge') ||
        (isForm(x) && x.form === 'node' && x.draft.body.id === from)
      return { ...w.state, stack: w.state.stack.filter((x) => !gone(x)) }
    }
    case 'removeTag': {
      const w = commit(s, { tag: e.tag, write: 'removeTag' })
      return w.problems.length
        ? s
        : said(pop(w.state), message('pages.app.droppedTag', { tag: e.tag }))
    }
    case 'import': {
      const ledger = page.file?.ledger
      return ledger ? pop(apply(s, { ledger })) : s
    }
    default:
      return keep(panelEvent(page, e))
  }
}

/**
 * 表單的事件：交給那一張表單；讀服務的規格、登入與登出由應用程式處理；交出寫入的動作時寫入，寫上就收起，存了一筆交易讓鏡頭變嚴重時打開需要留意的，刪除寫得進去時先打開確認，寫不進去把問題放回草稿。
 * @param s 狀態
 * @param o 表單
 * @param e 事件
 * @param env 環境
 * @returns 新的狀態
 */
function onForm(s: AppState, o: OpenForm, e: AppEvent, env: Env): AppState {
  const { cfg } = s
  const key = o.form === 'source' || o.form === 'storage' ? o.draft.body.key : undefined

  // 讀服務的規格與登入要等網路與登入的視窗，由 run 處理
  if (e.type === 'discover' || e.type === 'login') return s
  if (e.type === 'logout' && key !== undefined) {
    return {
      ...s,
      secrets: Object.fromEntries(Object.entries(s.secrets).filter(([k]) => k !== key)),
    }
  }
  if (e.type === 'apply') {
    const content = realize(s.dev.file.ledger, cfg.tz, e.rule, e.day, cfg.today, e.params ?? {})
    return 'problems' in content
      ? s
      : swap(s, { draft: realizeSheetDraft(content, e.day), form: 'sheet' })
  }

  // 那一張表單交出的動作
  const r = formEvent(o, e, env)
  const mine = swap(s, r.form)
  const a = r.action
  if (!a) return mine
  if ('type' in a) {
    if (a.type === 'apply') return realizeFlow(mine, a.rule, a.day, swap)
    if (a.type === 'merge') return push(mine, { from: a.from, kind: 'merge', to: a.to })
    return pop({
      ...mine,
      target: a.body,
      ...(a.secret === undefined ? {} : { secrets: { ...mine.secrets, [a.body.key]: a.secret } }),
      ...(a.body.key === mine.target?.key && a.body.url === mine.target.url ? {} : { sync: {} }),
    })
  }
  const w = commit(mine, a)
  if (w.problems.length)
    return swap(mine, formEvent(r.form, { problems: w.problems, type: 'written' }, env).form)
  if (a.write === 'remove' || a.write === 'removeRule') return push(mine, { drop: a, kind: 'drop' })
  const kind = 'kind' in a ? a.kind : 'ledger'
  const next = said(
    pop(w.state),
    message(`pages.app.${a.write === 'add' ? 'added' : 'saved'}`, {
      kind: message(`pages.app.kinds.${kind}`),
    }),
  )
  const worse = kind === 'entry' ? worseRows(env, envFor(next)) : []
  return worse.length ? push(next, { kind: 'worse', worse }) : next
}

/**
 * 目前的頁面的事件。
 * @param s 狀態
 * @param e 事件
 * @param env 環境
 * @returns 新的狀態
 */
function onMain(s: AppState, e: AppEvent, env: Env): AppState {
  const route = s.route
  const page = s.pages[route] ?? {}
  const keep = (next: typeof page): AppState => ({ ...s, pages: { ...s.pages, [route]: next } })

  // 面板那一頁：刪除面板先確認，其餘的照面板的事件
  if (route === 'boards') {
    const next = onBoards(s, e, env)
    if (next && e.type === 'dropBoard') {
      const left = boardsOf(next, env)
      const drop = boardsOf(s, env).find((b) => left.every((x) => x.id !== b.id))
      return drop ? push(s, { drop, kind: 'drop' }) : s
    }
    if (next) return next
  }

  // 市場那一頁：關閉以外的每一個事件都換那一頁自己記著的狀態
  if (route === 'market' && e.type !== 'close') return keep(panelEvent(page, e))

  // 每一種事件
  switch (e.type) {
    case 'close':
      return {
        ...s,
        route: 'island',
        stack: [],
        trackerShut: shutOn(s.cfg, 'island', s.trackerShut),
      }
    case 'new':
      return create(s, env, e.kind)
    case 'entry':
      return push(s, { id: e.id, kind: 'entry' })
    case 'node':
      return e.id ? push(s, { id: e.id, kind: 'ledger' }) : s
    case 'rule':
      return push(s, { id: e.id, kind: 'rule' })
    case 'lens':
      return push(s, { id: e.id, kind: 'lens' })
    case 'addCard':
      return push(s, { kind: 'addCard', ...(e.board ? { board: e.board } : {}) })
    case 'prize':
      return push(s, { id: e.id, kind: 'prize' })
    case 'progressItem':
      return push(s, { id: e.id, kind: 'progressItem', what: e.what })
    case 'unit':
      return push(s, { code: e.code, kind: 'unit' })
    case 'source': {
      const source = s.dev.file.ledger.sources.find((x) => x.key === e.key)
      return source ? push(s, { draft: editSourceDraft(source), form: 'source' }) : s
    }
    case 'realize':
      return realizeFlow(s, e.rule, e.day)
    case 'reorder':
      return commitAll(keep(panelEvent(page, e)), reorderWrites(env, e.what, e.order ?? []))
    case 'restore':
      return push(s, { key: e.key, kind: 'restore' })
    case 'dropBackup':
      return push(s, { key: e.key, kind: 'dropBackup' })
    case 'open':
      if (e.what === 'transfer') return push(s, { kind: 'transfer' })
      if (e.what === 'handoff') return push(s, { kind: 'handoff' })
      if (e.what === 'receive') return push(s, { kind: 'receive' })
      if (e.what === 'wipe') return push(s, { kind: 'wipe' })
      if (e.what === 'erase') return push(s, { kind: 'erase' })
      if (e.what === 'dropTag')
        return push(s, { kind: 'dropTag', ...(e.tag ? { tag: e.tag } : {}) })
      if (e.what === 'target')
        return push(s, {
          draft: storageDraft(s.target ?? { key: s.cfg.stores?.[0]?.key ?? '' }),
          form: 'storage',
        })
      return keep(route === 'settings' ? { ...page, open: e.what } : panelEvent(page, e))
    case 'back': {
      const next = { ...page }
      delete next.open
      delete next.renaming
      return keep(next)
    }
    case 'write': {
      const w = commit(s, e.action)
      const settings = { ...page }
      delete settings.open
      return { ...w.state, pages: { ...w.state.pages, settings } }
    }
    case 'config':
      return apply(
        s,
        { ledger: s.dev.file.ledger },
        {
          ...s.dev.file.state,
          config: { ...s.dev.file.state.config, [e.key]: e.value },
        },
      )
    case 'renaming':
      return keep({ ...page, renaming: e.tag })
    case 'renameTag': {
      const w = commit(s, { from: e.from, to: e.value ?? e.from, write: 'renameTag' })
      const settings = { ...page }
      delete settings.renaming
      return { ...w.state, pages: { ...w.state.pages, settings } }
    }
    default:
      return keep(panelEvent(page, e))
  }
}

/**
 * 儲存空間記下每一次存的備份：照交進來的空間存，另外記下那一刻與內容。
 * @param space 儲存空間
 * @param now 現在
 * @returns 記著的空間與這一次記下的每一份
 */
function logged(space: StorageSpace, now: string): { space: StorageSpace; kept: BackupLogItem[] } {
  const kept: BackupLogItem[] = []
  return {
    kept,
    space: {
      drop: (id) => space.drop(id),
      keep: async (body) => {
        const id = await space.keep(body)
        kept.push({ at: now, body, id })
        return id
      },
      list: () => space.list(),
      read: () => space.read(),
      write: (body, expected) => space.write(body, expected),
    },
  }
}

/**
 * 狀態多記下幾份備份。
 * @param s 狀態
 * @param kept 這一次記下的每一份
 * @returns 新的狀態
 */
function withLog(s: AppState, kept: BackupLogItem[]): AppState {
  return kept.length ? { ...s, store: { ...s.store, log: [...s.store.log, ...kept] } } : s
}

/**
 * 單位的表單裡這個事件改了要問候選的東西：打完的代號、換了市場，或換成指到市場的。
 * @param e 事件
 * @returns 改了時是 true
 */
function changesSymbol(e: AppEvent): boolean {
  if (e.type === 'set') return e.field === 'symbol'
  return e.type === 'market' || (e.type === 'kind' && e.value === 'market')
}

/**
 * 單位的表單的候選：照草稿裡的市場與代號向資料源問，答案放回草稿；還沒有市場或代號、設定沒有問法或問不到時沒有候選。
 * @param s 狀態，最上面是單位的表單
 * @returns 草稿裡換上候選的狀態
 */
async function candidated(s: AppState): Promise<AppState> {
  const top = s.stack.at(-1)
  if (!isForm(top) || top.form !== 'unit') return s
  const { market, symbol } = top.draft.body
  const asked =
    market && symbol
      ? await s.cfg.candidates?.(s.dev.file.ledger, s.secrets, market, symbol).catch(() => [])
      : undefined
  return swap(s, { ...top, draft: { ...top.draft, found: asked ?? [] } })
}

/**
 * 畫面要的 K 棒：疊裡最上面的單位那一頁是那個單位與一開始的長度，沒有時在市場那一頁是選的單位與選的長度；歸帳的單位與沒有指到市場的單位不要。
 * @param s 狀態
 * @returns 單位的代號與一根多長，不要 K 棒時是沒有
 */
function barsWanted(s: AppState): LiveBars | undefined {
  const top = s.stack.findLast((o): o is OpenPage => isPage(o) && o.kind === 'unit')
  const market = s.pages.market ?? {}
  const code = top ? top.code : s.route === 'market' ? marketUnitOf(envFor(s), market) : undefined
  const ledger = s.dev.file.ledger
  const unit = ledger.units.find((u) => u.code === code)
  if (!unit || unit.code === ledger.unit || unit.market === undefined || unit.symbol === undefined)
    return undefined
  return { code: unit.code, grain: top ? KLINE_GRAIN : (market.grain ?? KLINE_GRAIN) }
}

/**
 * 畫面上的 K 棒換成畫面要的：K 線的那一頁打開、換了單位或一根多長時換成那個單位與長度、還在問的；已經是同一個單位與長度時留著，問過的不再問；沒有打開 K 線時不留。
 * @param s 狀態
 * @returns 換上畫面上的 K 棒的狀態
 */
function barsShown(s: AppState): AppState {
  const want = barsWanted(s)
  if (!want) {
    if (!s.bars) return s
    const next = { ...s }
    delete next.bars
    return next
  }
  return s.bars?.code === want.code && s.bars.grain === want.grain ? s : { ...s, bars: want }
}

/**
 * 現在的備份：本裝置這一份存進儲存空間，記下那一刻與內容。
 * @param s 狀態
 * @returns 多記一份備份的狀態
 */
async function backedUp(s: AppState): Promise<AppState> {
  const { kept, space } = logged(s.store, s.cfg.now)
  await space.keep(backup(s.dev))
  return withLog(s, kept)
}

/**
 * 同步：照同步的那一層走一次；兩邊都修改了而且還沒選時打開兩邊都修改了，其餘寫一句。
 * @param s 狀態
 * @param side 兩邊都修改了時選哪一邊
 * @returns 新的狀態
 */
async function syncFlow(s: AppState, side?: 'local' | 'remote'): Promise<AppState> {
  const dev: DeviceCopy = { ...s.dev }
  const { kept, space } = logged(s.store, s.cfg.now)
  const route = await syncNow(dev, space, side ? () => side : undefined)
  const base = withLog({ ...s, dev }, kept)
  if (typeof route === 'object') return said(base, route.problem, 'critical')
  const next = {
    ...base,
    sync: {
      route,
      ...(SYNCED.includes(route) ? { last: s.cfg.now } : s.sync.last ? { last: s.sync.last } : {}),
    },
  }
  if (route !== 'needsChoice')
    return said(next, message(`pages.app.synced.${route}`), SYNC_LEVEL[route])
  const head = await s.store.read()
  const read = head ? readFile(head.body) : undefined
  return read && 'file' in read ? push(next, { kind: 'conflict', remote: read.file.ledger }) : next
}

/**
 * 一個儲存空間與它記下的每一份備份。
 * @param space 儲存空間
 * @param log 記下的每一份備份
 * @returns 記下每一份備份的儲存空間
 */
function storeOf(space: StorageSpace, log: BackupLogItem[]): BackupStore {
  return {
    drop: (id) => space.drop(id),
    keep: (body) => space.keep(body),
    list: () => space.list(),
    log,
    read: () => space.read(),
    write: (body, expected) => space.write(body, expected),
  }
}

/**
 * 接收另一台裝置的那一筆：本裝置這一份先存成備份，整本換成收到的那一份，憑證與選的儲存的地方一起；儲存空間先留著，選的地方換了時由應用程式的 store 接上新的。
 * @param s 狀態
 * @param record 收到的那一筆
 * @returns 新的狀態；收到的那一份讀不出來時寫出問題，狀態不變
 */
async function adopt(s: AppState, record: DeviceRecord): Promise<AppState> {
  const next = record.copy
    ? resume(record, record.copy, s.cfg)
    : { problem: message('file.transfer.unreadable') }
  if ('problem' in next) return said(s, next.problem, 'warning')
  const kept = await backedUp(s)
  return said({ ...next, store: kept.store }, message('pages.app.received'))
}

/**
 * 匯出與匯入的事件：匯出下載整份檔案；匯入選一個檔讀出它的帳本，讀不出來時記下問題；照設定交進來的函式做。
 * @param s 狀態
 * @param o 打開的那一頁：匯出與匯入
 * @param e 事件
 * @returns 新的狀態，這一頁不處理這個事件時是沒有
 */
async function fileFlow(s: AppState, o: OpenPage, e: AppEvent): Promise<AppState | undefined> {
  const { cfg } = s
  if (e.type === 'export') {
    cfg.saveText?.(EXPORT_FILE, backup(s.dev))
    return pop(s)
  }
  if (e.type === 'choose') {
    const picked = await cfg.pickText?.()
    if (!picked) return s
    const read = readFile(picked.text)
    const file =
      'problem' in read
        ? { name: picked.name, problem: read.problem }
        : { ledger: read.file.ledger, name: picked.name }
    return swap(s, { ...o, page: { ...o.page, file } })
  }
  return undefined
}

/**
 * 轉移到另一台裝置與從另一台裝置接收的事件：加密、複製、下載、選檔、解開與接收，照設定交進來的函式做。
 * @param s 狀態
 * @param o 打開的那一頁：轉移或接收
 * @param e 事件
 * @returns 新的狀態，這一頁不處理這個事件時是沒有
 */
async function moveFlow(s: AppState, o: OpenPage, e: AppEvent): Promise<AppState | undefined> {
  const page = o.page ?? {}
  const { cfg } = s
  const keep = (next: PanelState): AppState => swap(s, { ...o, page: next })

  // 轉移：封裝本裝置的那一筆，交回的內容與用的轉移碼記在那一頁；複製與下載封裝之後的內容
  if (o.kind === 'handoff') {
    if (e.type === 'commit') {
      const record: DeviceRecord = {
        copy: storedOf(s.dev),
        secrets: s.secrets,
        ...(s.target ? { target: s.target } : {}),
      }
      const r = await cfg.seal?.(record, page.code ?? '')
      if (!r) return s
      return keep('problem' in r ? { ...page, problem: r.problem } : { code: r.code, text: r.text })
    }
    if (e.type === 'copy' && page.text) {
      await cfg.copyText?.(page.text)
      return said(s, message('pages.app.copied'))
    }
    if (e.type === 'export' && page.text) {
      cfg.saveText?.(TRANSFER_FILE, page.text)
      return s
    }
    return undefined
  }

  // 接收：選檔讀進內容；用轉移碼解開，解開的那一筆記在那一頁等確認；確認之後整本換掉
  if (e.type === 'choose') {
    const picked = await cfg.pickText?.()
    return picked === undefined
      ? s
      : keep({ ...(page.code ? { code: page.code } : {}), text: picked.text })
  }
  if (e.type === 'commit') {
    const r = await cfg.unseal?.(page.text ?? '', page.code ?? '')
    if (!r) return s
    const typed = {
      ...(page.code ? { code: page.code } : {}),
      ...(page.text ? { text: page.text } : {}),
    }
    return keep('problem' in r ? { ...typed, problem: r.problem } : { ...typed, record: r.record })
  }
  if (e.type === 'import' && page.record) return adopt(s, page.record)
  return undefined
}

/**
 * 跑一個事件一次：同步、備份、問要不要備份時按現在備份、清空記帳資料、刪除所有資料、還原、刪除一份備份、兩邊都修改了時選一邊、讀服務的規格與登入、轉移到另一台裝置與從另一台裝置接收，等儲存空間、網路、登入的視窗、剪貼簿與檔做完；其餘照 event。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 新的狀態
 */
async function step(s: AppState, e: AppEvent, where: From): Promise<AppState> {
  const top = s.stack.at(-1)
  const opened = where === 'open' && isPage(top) ? top : undefined

  // 搜尋按一列：收起搜尋再照那一列送出的做
  if (opened?.kind === 'search' && !['query', 'fold', 'close', 'back'].includes(e.type))
    return step(pop(s), e, 'hud')

  // 清空記帳資料：先存一份備份，交易、規則與自己的鏡頭刪除，科目、單位、資料源、帳本的設定與狀態留著
  if (e.type === 'wipe') {
    const ledger = s.dev.file.ledger
    const next = await backedUp(s)
    return said(
      pop(apply(next, { ledger: { ...ledger, entries: [], lenses: [], rules: [] } })),
      message('pages.app.wiped'),
      'warning',
    )
  }

  // 刪除所有資料：刪掉本裝置上這個應用程式存的每一樣，換成照語系的新帳、先打開開始使用，和第一次打開相同
  if (e.type === 'erase') {
    await s.cfg.erase?.()
    return start(starterLedger(s.cfg.say, s.cfg.locale), { ...s.cfg, firstRun: true })
  }
  if (opened?.kind === 'restore' && e.type === 'restore') {
    const log = s.store.log.find((x) => x.id === e.key)
    if (!log) return s
    const dev: DeviceCopy = { ...s.dev }
    const { kept, space } = logged(s.store, s.cfg.now)
    const r = await restore(dev, log.body, space)
    return 'problem' in r
      ? s
      : said(pop(withLog({ ...s, dev }, kept)), message('pages.app.restored'))
  }
  if (opened?.kind === 'dropBackup' && e.type === 'dropBackup') {
    await s.store.drop(e.key)
    const next = { ...s, store: { ...s.store, log: s.store.log.filter((x) => x.id !== e.key) } }
    return said(pop(next), message('pages.app.droppedBackup'))
  }
  if (opened?.kind === 'conflict' && e.type === 'choose' && e.side) return syncFlow(pop(s), e.side)

  // 單位的表單打完代號或換了市場：照事件改好草稿，再向資料源問候選
  const form = where === 'open' && isForm(top) ? top : undefined
  if (form?.form === 'unit' && changesSymbol(e)) return candidated(event(s, e, where))

  // 讀服務的規格：照設定去問網址根的規格，讀到的交給那一張表單；登入：等登入的視窗，登入了存進本裝置的憑證
  if (form && (form.form === 'source' || form.form === 'storage')) {
    const key = form.draft.body.key
    if (e.type === 'discover') {
      const doc = await s.cfg.discover?.(specUrl(form.draft.body.url))
      return swap(s, formEvent(form, { doc, type: 'spec' }, envFor(s)).form)
    }
    if (e.type === 'login' && key !== undefined) return loggedIn(s, form.draft.body)
  }

  // 匯出與匯入
  if (opened?.kind === 'transfer') {
    const filed = await fileFlow(s, opened, e)
    if (filed) return filed
  }

  // 轉移到另一台裝置與從另一台裝置接收
  if (opened?.kind === 'handoff' || opened?.kind === 'receive') {
    const moved = await moveFlow(s, opened, e)
    if (moved) return moved
  }

  // 要先登入選的地方：等登入的視窗
  if (s.target && needsLogin(s, e, where)) return loggedIn(s, s.target)

  // 現在同步與現在備份；問要不要備份時按現在備份，收起那個視窗再備份
  if (where !== 'open' && e.type === 'sync') return syncFlow(s)
  if (where !== 'open' && e.type === 'backup') {
    return said(await backedUp(s), message('pages.app.backedUp'))
  }
  if (opened?.kind === 'backupAsk' && e.type === 'backup')
    return said(await backedUp(pop(s)), message('pages.app.backedUp'))
  return event(s, e, where)
}

/**
 * 事件換成下一個狀態：要碰儲存空間的同步、備份、清空、還原與刪除備份，與讀服務的規格、登入由 run 處理，這裡不改狀態。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 新的狀態
 */
function reduce(s: AppState, e: AppEvent, where: From): AppState {
  const env = envFor(s)
  const top = s.stack.at(-1)

  // AI 代理經工具送出的：只收寫入，不看目前在哪一頁、打開了什麼
  if (where === 'agent') return e.type === 'write' ? commit(s, e.action).state : s

  // 畫面的選擇、任務追蹤、提示訊息、開始使用與搜尋：在哪裡都一樣，網站的語言選單也送畫面的選擇
  if (e.type === 'screen')
    return apply(
      s,
      { ledger: s.dev.file.ledger },
      {
        ...s.dev.file.state,
        screen: { ...s.dev.file.state.screen, [e.key]: e.value },
      },
    )
  if (e.type === 'tracker') return { ...s, trackerShut: !e.open }
  if (e.type === 'toast') return { ...s, toast: null }
  if (e.type === 'guide')
    return isPage(top) && top.kind === 'guide'
      ? swap(s, { kind: 'guide', step: e.step })
      : push(s, { kind: 'guide', step: e.step })
  if (e.type === 'open' && e.what === 'search')
    return isPage(top) && top.kind === 'search' ? s : push(s, { kind: 'search' })
  if (where === 'open' && s.stack.length) return onOpen(s, e, env)

  // 確認刪除面板連按時，收起之後多出來的不算
  if (where === 'open' && e.type === 'dropBoard') return s

  // 島上點到的東西、導覽上的月份的回放、任務追蹤裡按的
  if (where === 'island') {
    const thing = e.type === 'pick' ? thingOf(env, e.what, e.id) : undefined
    return thing ? push(s, { kind: 'thing', thing }) : s
  }
  if (where === 'nav' && ['month', 'play', 'pause', 'tick'].includes(e.type))
    return onReplay(s, e, env)
  if (where === 'tracker') {
    if (e.type === 'fold')
      return { ...s, pages: { ...s.pages, tracker: panelEvent(s.pages.tracker ?? {}, e) } }
    if (e.type === 'realize') return realizeFlow(s, e.rule, e.day)
    if (e.type === 'lens') return push(s, { id: e.id, kind: 'lens' })
    if (e.type === 'how') return push(s, { kind: 'how', topic: e.topic })
    return e.type === 'progressItem' ? push(s, { id: e.id, kind: 'progressItem', what: e.what }) : s
  }

  // 換頁、導覽的更多、頂列；百科是打開的一本書，不換頁
  switch (e.type) {
    case 'handbook':
      return readFlow(s, e.topic, e.page)
    case 'go':
      if (e.to === 'handbook') return readFlow(s, s.pages.handbook?.selected ?? '')
      return {
        ...s,
        more: false,
        route: e.to,
        stack: [],
        trackerShut: shutOn(s.cfg, e.to, s.trackerShut),
        ...(e.board
          ? { pages: { ...s.pages, boards: { ...s.pages.boards, board: e.board } } }
          : {}),
      }
    case 'more':
      return { ...s, more: e.open }
    case 'top':
      return { ...s, top: e.open }
    case 'mask':
      return { ...s, masked: e.value }
    case 'how':
      return push(s, { kind: 'how', topic: e.topic })
    case 'new':
      if (where !== 'main') return push(s, { draft: addSheetDraft(env), form: 'sheet' })
  }
  return onMain(s, e, env)
}

/**
 * 達成存進檔案：帳本換了的那一次，算出來的達成併進檔案裡存的，沒有新的達成時狀態不動。
 * @param s 事件之前的狀態
 * @param next 事件之後的狀態
 * @returns 新的狀態
 */
function kept(s: AppState, next: AppState): AppState {
  if (next.dev.file.ledger === s.dev.file.ledger) return next
  const state = store(envFor(next).world, next.dev.file.state)
  return state === next.dev.file.state ? next : apply(next, { ledger: next.dev.file.ledger }, state)
}

/**
 * 開始：在島嶼那一頁，什麼都沒有打開，沒有在問價格，本裝置的帳本是交進來的那一本、和雲端相同；第一次打開時種好可選的鏡頭，先打開開始使用。
 * @param ledger 帳本
 * @param cfg 設定
 * @returns 狀態
 */
export function start(ledger: Ledger, cfg: AppConfig): AppState {
  const book: Ledger = cfg.firstRun ? seeded(ledger, cfg.say) : ledger
  return {
    asking: false,
    cfg,
    dev: deviceOf(cfg.device ?? cfg.say({ key: 'pages.app.device' }), book, {}),
    masked: false,
    more: false,
    pages: {},
    route: 'island',
    secrets: {},
    stack: cfg.firstRun ? [{ kind: 'guide', step: 0 }] : [],
    store: storeOf(cfg.space, []),
    sync: { route: 'same' },
    top: false,
    trackerShut: shutOn(cfg, 'island', false),
  }
}

/**
 * 接著用：由本裝置存的那一筆開始，本機的那一份、憑證、選的儲存的地方與備份的提醒按否的那一刻照存的，同步的狀態存過時照存的、沒有存過而選了地方時是還沒同步，其餘和開始相同、不打開開始使用；儲存空間由應用程式的 store 照選的地方接上。
 * @param record 本裝置存的那一筆
 * @param copy 存的本機的那一份
 * @param cfg 設定
 * @returns 狀態，存的那一份讀不出來時是問題
 */
export function resume(
  record: DeviceRecord,
  copy: DeviceCopy,
  cfg: AppConfig,
): AppState | { problem: Message } {
  const dev = deviceFrom(cfg.device ?? cfg.say({ key: 'pages.app.device' }), copy)
  if ('problem' in dev) return dev
  return {
    ...start(dev.file.ledger, { ...cfg, firstRun: false }),
    dev,
    secrets: record.secrets,
    ...(record.target ? { target: record.target } : {}),
    ...(record.declined ? { declined: record.declined } : {}),
    ...(record.sync ? { sync: record.sync } : record.target ? { sync: {} } : {}),
  }
}

/**
 * 換上新的記下來的市場：本裝置的檔案的市場換成新的，其餘不動。
 * @param s 狀態
 * @param from 問之前的記下來的市場
 * @param market 新的記下來的市場
 * @returns 新的狀態；問的當中本裝置的市場被換過時是原來的狀態
 */
export function withMarket(s: AppState, from: KeptMarket[], market: KeptMarket[]): AppState {
  if (s.dev.file.market !== from) return s
  return { ...s, dev: { ...s.dev, file: { ...s.dev.file, market } } }
}

/**
 * 正在向資料源問價格，或問完了：換不了的數字照它寫正在詢問價格或無法換算。
 * @param s 狀態
 * @param asking 正在問
 * @returns 新的狀態；和原來相同時是原來的狀態
 */
export function withAsking(s: AppState, asking: boolean): AppState {
  return s.asking === asking ? s : { ...s, asking }
}

/**
 * 這個事件要先登入選的地方：選了地方、事件由打開的那一層以外的地方來，按的是登入，或登入過期時按的同步；登入之後接上新的儲存空間，再由應用程式的 store 接著同步。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 要先登入時是 true
 */
export function needsLogin(s: AppState, e: AppEvent, where: From): boolean {
  if (where === 'open' || !s.target) return false
  return e.type === 'login' || (e.type === 'sync' && expiredOf(s))
}

/**
 * 要等的事件開始了：同步、備份與登入記下正在做的那一件、寫一句，畫面在做完之前先換上；要先登入的同步等的是登入。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 新的狀態；其餘的事件是原來的狀態
 */
export function withDoing(s: AppState, e: AppEvent, where: From): AppState {
  if (e.type !== 'sync' && e.type !== 'backup' && e.type !== 'login') return s
  const doing = needsLogin(s, e, where) ? 'login' : e.type
  return said({ ...s, doing }, message(`pages.app.doing.${doing}`), 'neutral')
}

/**
 * 要接上新的儲存空間了：記下正在讀取儲存的地方，畫面在讀回備份之前先換上，換上新的儲存空間時不再記著。
 * @param s 狀態
 * @returns 新的狀態
 */
export function withLinking(s: AppState): AppState {
  return { ...s, doing: 'link' }
}

/**
 * 可以自己看一次儲存的地方：選了地方、登入沒有過期、沒有正在等的事、本裝置沒有還沒上傳的修改，而且打開的只有問要不要備份的視窗或什麼都沒有打開。
 * @param s 狀態
 * @returns 可以看時是 true
 */
export function peekable(s: AppState): boolean {
  if (!s.target || s.doing || expiredOf(s) || isDirty(s.dev)) return false
  return s.stack.every((o) => isPage(o) && o.kind === 'backupAsk')
}

/**
 * 看一次儲存的地方最新的那一份：內容和本裝置上一次同步時的相同與否。
 * @param s 狀態
 * @returns 不同時是 true，相同時是 false；那裡還沒有檔案或讀不出來時是沒有
 */
export async function peek(s: AppState): Promise<boolean | undefined> {
  const head = await s.store.read()
  const read = head ? readFile(head.body) : undefined
  if (!read || !('file' in read)) return undefined
  return hashOf(read.file.ledger, read.file.state) !== s.dev.synced
}

/**
 * 看過了而且兩邊相同：記下相同與看的那一刻；看的當中狀態變得不能自己看時不記。
 * @param s 狀態
 * @param at 看的那一刻
 * @returns 新的狀態
 */
export function withPeeked(s: AppState, at: string): AppState {
  return peekable(s) ? { ...s, sync: { last: at, route: 'same' } } : s
}

/**
 * 等的那一件事結束了：不再記著；開始時寫的那一句還在時收掉，沒有做完時換成交進來的那一句。
 * @param s 狀態
 * @param started 開始時的狀態
 * @param failed 沒有做完時寫的那一句
 * @returns 新的狀態；沒有記著時是原來的狀態
 */
export function withoutDoing(s: AppState, started: AppState, failed?: Message): AppState {
  if (!s.doing) return s
  const next = { ...s }
  delete next.doing
  if (failed) return said(next, failed, 'critical')
  return next.toast === started.toast ? { ...next, toast: null } : next
}

/**
 * 換上換到的新憑證：OAuth2 的權杖過期時換到新的，或換不到、少了更新用的權杖；那一個鍵已經登出時不換。
 * @param s 狀態
 * @param key 憑證的鍵
 * @param secret 新的憑證
 * @returns 新的狀態；本裝置已經沒有那一個鍵的憑證時是原來的狀態
 */
export function withSecret(s: AppState, key: string, secret: OAuthSecret): AppState {
  if (s.secrets[key] === undefined) return s
  return { ...s, secrets: { ...s.secrets, [key]: secret } }
}

/**
 * 換上新的儲存空間：選的地方或它的憑證換了之後，同步與備份改用交進來的空間，記下的備份換成它列出的；記著正在讀取儲存的地方時不再記著。
 * @param s 狀態
 * @param space 儲存空間
 * @param backups 那個空間裡的每一份備份，由舊到新
 * @returns 新的狀態
 */
export function withSpace(s: AppState, space: StorageSpace, backups: BackupLogItem[]): AppState {
  const next = { ...s, store: storeOf(space, backups) }
  if (next.doing === 'link') delete next.doing
  return next
}

/**
 * 換上那一刻的時間：現在與今天照那一刻，時間戳、到期與畫面都照它；和現在相同時是原來的狀態。
 * @param s 狀態
 * @param at 那一刻，世界時間，寫法是 toISOString 的
 * @returns 新的狀態
 */
export function withClock(s: AppState, at: string): AppState {
  if (at === s.cfg.now) return s
  return { ...s, cfg: { ...s.cfg, now: at, today: dayOf(at, s.cfg.tz) } }
}

/**
 * 換上照語系寫的名稱：換了語系之後，資料源的實作與內建的儲存的地方換成交進來的。
 * @param s 狀態
 * @param names 照新的語系寫的名稱
 * @returns 新的狀態
 */
export function withNames(s: AppState, names: ConfigNames): AppState {
  return { ...s, cfg: { ...s.cfg, ...names } }
}

/**
 * 向資料源問畫面上的 K 棒：照設定問那個單位最後幾天的日 K，天數照一根多長；那個單位沒有指到市場、設定沒有問法或問的當中出錯時是資料源沒有回答。
 * @param s 狀態
 * @param live 畫面上還在問的 K 棒
 * @returns 問到的每一天一根與問不到的原因
 */
export async function askBars(s: AppState, live: LiveBars): Promise<BarsReply> {
  const none: BarsReply = { bars: [], why: 'unanswered' }
  const unit = s.dev.file.ledger.units.find((u) => u.code === live.code)
  if (unit?.market === undefined || unit.symbol === undefined || !s.cfg.bars) return none
  const days = KLINE_GRAINS.find(([g]) => g === live.grain)?.[3] ?? 0
  const since = dayText(dayNumber(s.cfg.today) - days)
  const thing = { market: unit.market, symbol: unit.symbol }
  return s.cfg.bars(s.dev.file.ledger, s.secrets, thing, since, s.cfg.today).catch(() => none)
}

/**
 * 換上問到的 K 棒：畫面上的 K 棒是問的那一個時放上問到的；問的當中換了單位、一根多長或收起 K 線時是原來的狀態，晚回來的回答不換掉新的。
 * @param s 狀態
 * @param live 問的那一個畫面上的 K 棒
 * @param reply 問到的每一天一根與問不到的原因
 * @returns 新的狀態
 */
export function withBars(s: AppState, live: LiveBars, reply: BarsReply): AppState {
  return s.bars === live ? { ...s, bars: { ...live, reply } } : s
}

/**
 * 打開時的備份的提醒：最新的一份備份超過幾天或還沒有備份，而且沒有按否或按否之後過了幾天時，打開問要不要備份的視窗；第一次打開時先打開開始使用，不問。天數照當地的日算。
 * @param s 狀態，儲存空間裡的備份已經讀回
 * @returns 新的狀態
 */
export function remind(s: AppState): AppState {
  if (s.cfg.firstRun) return s
  const ago = (at: string): number => dayNumber(s.cfg.today) - dayNumber(dayOf(at, s.cfg.tz))
  const last = lastBackupOf(s)
  const stale = last === undefined || ago(last) > BACKUP_STALE_DAYS
  const quiet = s.declined !== undefined && ago(s.declined) < BACKUP_QUIET_DAYS
  return stale && !quiet ? push(s, { kind: 'backupAsk' }) : s
}

/**
 * 畫面：環境、島與頂列用的環境、提示訊息、月份的回放、畫面的選擇、頂列、導覽、任務追蹤、目前的頁面、打開的那一頁與島上選取的一片地；目前的頁面交出往下一層的一頁時，它當成打開的一頁，下面是收起挑選的樣子。
 * @param s 狀態
 * @returns 一個畫面要畫的每一塊
 */
export function screenOf(s: AppState): ScreenView {
  const env = envFor(s)
  const last = s.stack.at(-1)
  const main = mainOf(s, env)
  const sub = main?.lead ? main : null
  const month = s.replay?.month

  // 往下一層的頁面打開時底下畫的是上一層；頁首用到的快捷鍵讓導覽的記一筆讓出來
  const quiet: PanelState = { ...s.pages[s.route] }
  delete quiet.open
  delete quiet.renaming
  const page = sub ? mainOf({ ...s, pages: { ...s.pages, [s.route]: quiet } }, env) : main
  const taken = (page?.actions ?? []).flatMap((a) => (a.shortcut ? [a.shortcut] : []))
  const island = month && month !== s.cfg.today.slice(0, 7) ? envFor(s, monthEnd(month)) : env
  const look = { ...shownLook(store(env.world, s.dev.file.state)), locale: localeOf(s) }

  // 疊裡打開著詳細的那一片地，島上選取它
  const land = s.stack.flatMap((o) => (isPage(o) && o.thing?.kind === 'land' ? [o.thing] : []))[0]
  return {
    env,
    island,
    look,
    main: page,
    masked: s.masked,
    ...(month ? { month } : {}),
    nav: navOf(env, { current: s.route, open: s.more, taken }),
    open: last ? openOf(s, env, last) : sub,
    ...(land ? { picked: `${land.node}|${land.unit}` } : {}),
    replay: s.route === 'island' ? replayOf(env, s.replay ?? {}) : null,
    route: s.route,
    toast: s.toast ?? null,
    top: topBar(island, {
      dirty: isDirty(s.dev),
      expired: expiredOf(s),
      keeper: look,
      masked: s.masked,
      open: s.top,
      route: s.sync.route,
      shut: s.trackerShut,
    }),
    tracker: s.trackerShut
      ? null
      : trackerOf(env, {
          ...s.pages.tracker,
          pinned: boardsOf(s, env).find((b) => b.id === PINNED_BOARD)?.cards ?? [],
        }),
  }
}

/**
 * 事件：換成下一個狀態，帳本換了時達成一起存進檔案；要碰儲存空間的同步、備份、清空、還原與刪除備份，與讀服務的規格、登入由 run 處理，這裡不改狀態。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 新的狀態
 */
export function event(s: AppState, e: AppEvent, where: From = 'main'): AppState {
  return kept(s, reduce(s, e, where))
}

/**
 * 跑一個事件：要等的事件由 run 等它做完，其餘照 event；做完之後 K 線的那一頁打開、換了單位或一根多長時，畫面上的 K 棒換成還在問的，不等資料源；儲存空間交回帶語系字的錯誤時寫成警告，狀態不變。
 * @param s 狀態
 * @param e 事件
 * @param where 從哪一塊來
 * @returns 新的狀態
 * @throws {Error} 帶語系字的錯誤以外的錯誤
 */
export async function run(s: AppState, e: AppEvent, where: From = 'main'): Promise<AppState> {
  try {
    return barsShown(await step(s, e, where))
  } catch (error) {
    if (error instanceof MessageError) return said(s, error.detail, 'warning')
    throw error
  }
}
