/** 應用程式的狀態：Pinia 的 store 記著整個應用程式的狀態，事件依序交給頁面的狀態機，畫面由狀態算出來；換了狀態之後過一下子把本機的那一份、憑證、選的儲存的地方與備份的提醒按否的那一刻存進本裝置，刪除所有資料之後到下一個事件之前不存。打開時與選的地方或它的憑證換了之後，接上那一個儲存空間、讀回裡面的備份，打開時照讀回的備份看要不要問備份；接上之後與回到這一頁時自己看一次儲存的地方，那裡的內容換了時同步，相同時記下看的那一刻；打開、回到這一頁、換了一天與帳本的單位、定價或歸帳的單位變了之後檢查記下來的市場、補上缺的，正在問時那一輪換上之後再問一輪；每一個事件、回到這一頁與換了一天時換上這一刻的時間。K 線的那一頁要的 K 棒在換好頁之後向資料源問，問到之後排在事件後面換上；換了語系之後換上照語系寫的名稱；OAuth2 的權杖換到新的時換上新的憑證 */

import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'

import type {
  AppConfig,
  AppEvent,
  AppState,
  ConfigNames,
  From,
  LiveBars,
  ScreenView,
} from '@/types/app'
import type { DeviceRecord } from '@/types/file'

import { deviceName } from '@/services/appConfig'
import { spaceOf } from '@/services/builtinStores'
import { saveDevice } from '@/services/deviceStore'
import { refreshKept } from '@/services/keptMarket'
import { onRenewed } from '@/services/oauth'
import { backupAt } from '@/services/spaces/shared'
import { storedOf } from '@/utils/file/device'
import { dayOf } from '@/utils/ledger/date'
import { message, MessageError } from '@/utils/ledger/message'
import {
  askBars,
  needsLogin,
  peek,
  peekable,
  remind,
  resume,
  run,
  screenOf,
  start,
  withAsking,
  withBars,
  withClock,
  withDoing,
  withLinking,
  withMarket,
  withNames,
  withoutDoing,
  withPeeked,
  withSecret,
  withSpace,
} from '@/utils/pages/app'
import { starterLedger } from '@/utils/pages/seeds'

/** 換了狀態之後多久存進本裝置，毫秒：連續的事件只存最後一次 */
const SAVE_MS = 400

/** 開著的時候多久看一次換了一天沒有，毫秒 */
const MINUTE_MS = 60_000

/** 回到這一頁時離上一次看儲存的地方多久才再看，毫秒 */
const PEEK_MS = 60_000

/** 存進本裝置的計時 */
let saving: ReturnType<typeof setTimeout> | undefined

/**
 * 過一下子存進本裝置：本機的那一份、憑證、選的儲存的地方、備份的提醒按否的那一刻、本裝置的名稱與同步的狀態，連續的只存最後一次。
 * @param s 狀態
 */
function save(s: AppState): void {
  clearTimeout(saving)
  saving = setTimeout(() => {
    void saveDevice({
      copy: storedOf(s.dev),
      secrets: s.secrets,
      ...(s.target ? { target: s.target } : {}),
      ...(s.declined ? { declined: s.declined } : {}),
      ...(s.dev.file.device ? { name: s.dev.file.device } : {}),
      sync: s.sync,
    })
  }, SAVE_MS)
}

/**
 * 儲存空間接在哪裡：選的地方與它的憑證，換了時要接上新的空間。
 * @param s 狀態
 * @returns 選的地方與它的憑證寫成的字
 */
function linkOf(s: AppState): string {
  const key = s.target?.key
  return JSON.stringify([s.target ?? null, key === undefined ? null : (s.secrets[key] ?? null)])
}

/**
 * 記下來的市場要問什麼的依據：帳本的單位與定價、歸帳的單位，任一個換了時寫成的字不同。
 * @param s 狀態
 * @returns 帳本的單位與歸帳的單位寫成的字
 */
function pricedOf(s: AppState): string {
  const { unit, units } = s.dev.file.ledger
  return JSON.stringify([unit, units])
}

/**
 * 接上選的地方的儲存空間：還沒選時是設定的空間，選了時照選的地方與憑證建一個；讀回裡面的每一份備份，留下的時間讀得出來時寫上，讀不出來時是空的；讀不到備份時是沒有備份。
 * @param s 狀態
 * @returns 換上那個空間與它的備份的狀態
 */
async function linked(s: AppState): Promise<AppState> {
  const space = s.target ? spaceOf(s.target, s.secrets) : s.cfg.space
  const listed = await space.list().catch(() => [])
  return withSpace(
    s,
    space,
    listed.map((b) => ({ at: backupAt(b.id) ?? '', body: b.body, id: b.id })),
  )
}

/**
 * 打開時的狀態：本裝置存過時接著用，沒有存過或讀不出來時開一本照語系的新帳、先打開開始使用；憑證、選的儲存的地方與備份的提醒按否的那一刻照存的；本裝置的名稱是存過的那一個，沒有存過時照設定，設定也沒有時取一個。
 * @param record 本裝置存的那一筆
 * @param given 設定
 * @returns 狀態
 */
function opened(record: DeviceRecord, given: AppConfig): AppState {
  const cfg = { ...given, device: record.name ?? given.device ?? deviceName(given.say) }
  const resumed = record.copy ? resume(record, record.copy, cfg) : undefined
  if (resumed && !('problem' in resumed)) return resumed
  const fresh = start(starterLedger(cfg.say, cfg.locale), { ...cfg, firstRun: true })
  return {
    ...fresh,
    secrets: record.secrets,
    ...(record.target ? { target: record.target } : {}),
    ...(record.declined ? { declined: record.declined } : {}),
  }
}

/** 應用程式的 store：狀態、畫面，打開與送出事件 */
export const useAppStore = defineStore('app', () => {
  // 整個應用程式的狀態，還沒打開時是沒有
  const state = shallowRef<AppState>()

  // 依序處理的事件：上一個做完才做下一個
  let queue: Promise<void> = Promise.resolve()

  // 正在更新記下來的市場：同一時間只問一輪
  let refreshing = false

  // 問的當中又要檢查：這一輪換上之後再問一輪
  let again = false

  // 刪除所有資料之後、下一個事件之前：不存進本裝置，重新整理時和第一次打開相同
  let erased = false

  // 問過的畫面上的 K 棒：同一個單位與長度只問一次
  let asked: LiveBars | undefined

  // 正在看儲存的地方：同一時間只看一次
  let peeking = false

  // 上一次看儲存的地方的那一刻，毫秒
  let peeked = 0

  // 一個畫面要畫的每一塊，還沒打開時是沒有
  const view = computed((): ScreenView | undefined => state.value && screenOf(state.value))

  // 存進本裝置：刪除所有資料之後、下一個事件之前不存
  const persist = (s: AppState): void => {
    if (!erased) save(s)
  }

  // 問一輪記下來的市場：照本裝置的帳本問資料源缺的那一段與最晚的幾天，問到新的時排在事件後面換上本裝置的檔案再存；問的當中記下來的市場被換過時不換
  const refreshOnce = async (): Promise<void> => {
    const s = state.value
    if (!s) return
    const from = s.dev.file.market
    const today = dayOf(new Date().toISOString(), s.cfg.tz)
    const market = await refreshKept(s.dev.file.ledger, from, s.secrets, s.cfg.tz, today)
    if (market === from) return

    // 排在事件後面換上，換上了才存
    queue = queue
      .then(() => {
        if (!state.value) return
        const next = withMarket(state.value, from, market)
        if (next === state.value) return
        state.value = next
        persist(next)
      })
      .catch(() => undefined)
    await queue
  }

  // 狀態記下正在問或問完了：排在事件後面換上，不存進本裝置
  const mark = async (asking: boolean): Promise<void> => {
    queue = queue
      .then(() => {
        if (state.value) state.value = withAsking(state.value, asking)
      })
      .catch(() => undefined)
    await queue
  }

  // 更新記下來的市場：每一次檢查都問一輪；正在問時記下來，那一輪換上之後照當時的帳本再問一輪；問的期間狀態記著正在問
  const refresh = async (): Promise<void> => {
    if (!state.value) return
    if (refreshing) {
      again = true
      return
    }
    refreshing = true
    try {
      await mark(true)
      do {
        again = false
        await refreshOnce()
      } while (again)
    } finally {
      refreshing = false
      await mark(false)
    }
  }

  // 問畫面上的 K 棒：畫面上的還沒問過時向資料源問，問到之後排在事件後面換上；問的當中換了單位、一根多長或收起 K 線時，晚回來的回答不換上
  const ask = (): void => {
    const s = state.value
    const live = s?.bars
    if (!s || !live || live.reply || live === asked) return
    asked = live
    void askBars(s, live).then((reply) => {
      queue = queue
        .then(() => {
          if (state.value) state.value = withBars(state.value, live, reply)
        })
        .catch(() => undefined)
    })
  }

  // 做一個事件：換上這一刻的時間交給頁面的狀態機，同步、備份與登入在做完之前畫面先記著正在做、做完或失敗之後不再記著，失敗時寫出問題的那一句；選的地方或它的憑證換了時畫面先換上、記著正在讀取，接上新的儲存空間之後，要先登入的那個事件接著同步，其餘的自己看一次儲存的地方；做完存進本裝置，K 線要的 K 棒不等它問到，帳本的單位、定價或歸帳的單位變了時再檢查一次記下來的市場；刪除所有資料時先取消還沒存的那一次，到下一個事件之前不存
  const handle = async (e: AppEvent, where: From): Promise<void> => {
    if (!state.value) return
    erased = e.type === 'erase'
    if (erased) clearTimeout(saving)
    const before = linkOf(state.value)
    const priced = pricedOf(state.value)
    const now = withClock(state.value, new Date().toISOString())
    const started = withDoing(now, e, where)
    if (started !== now) state.value = started
    const next = await run(started, e, where).then(
      (done) => withoutDoing(done, started),
      (problem: unknown) => {
        const words = problem instanceof MessageError ? problem.detail : message('pages.app.undone')
        if (state.value === started) state.value = withoutDoing(started, started, words)
        throw problem
      },
    )

    // 選的地方或它的憑證換了：畫面先換上再接上新的儲存空間
    const moved = linkOf(next) !== before
    state.value = moved ? withLinking(next) : next
    if (moved) state.value = await linked(state.value)
    persist(state.value)
    ask()
    if (pricedOf(state.value) !== priced) void refresh().catch(() => undefined)
    if (moved && needsLogin(now, e, where)) void send({ type: 'sync' }, where)
    else if (moved) void peekOnce().catch(() => undefined)
  }

  // 送出一個事件：排在前一個後面做；一個事件失敗時狀態不變，下一個照常
  const send = (e: AppEvent, where: From): Promise<void> => {
    queue = queue.then(() => handle(e, where)).catch(() => undefined)
    return queue
  }

  // 自己看一次儲存的地方：不排在事件裡，看的當中畫面照常用；那裡的內容和上一次同步時不同時排一個同步，輪到它的那一刻狀態還能自己看才做；相同時排在事件後面記下看的那一刻再存；狀態不能自己看、正在看與看不到時不做
  const peekOnce = async (): Promise<void> => {
    const s = state.value
    if (!s || peeking || !peekable(s)) return
    peeking = true
    peeked = Date.now()
    try {
      const differs = await peek(s)
      if (differs === undefined) return
      queue = queue
        .then(async () => {
          if (!state.value) return
          if (differs && peekable(state.value)) await handle({ type: 'sync' }, 'main')
          if (differs) return
          const next = withPeeked(state.value, new Date().toISOString())
          if (next === state.value) return
          state.value = next
          persist(next)
        })
        .catch(() => undefined)
      await queue
    } finally {
      peeking = false
    }
  }

  // 打開：照本裝置存的那一筆與設定，打開之後存一次，排著接上選的地方的儲存空間、照讀回的備份看要不要問備份，接上之後自己看一次儲存的地方，再更新記下來的市場
  const open = (record: DeviceRecord, cfg: AppConfig): void => {
    state.value = opened(record, cfg)
    save(state.value)
    queue = queue
      .then(async () => {
        if (state.value) state.value = remind(await linked(state.value))
        void peekOnce().catch(() => undefined)
      })
      .catch(() => undefined)
    void refresh().catch(() => undefined)
  }

  // 換了語系之後：設定裡照語系寫的名稱換成交進來的，排在事件後面
  const localize = (names: ConfigNames): void => {
    queue = queue
      .then(() => {
        if (state.value) state.value = withNames(state.value, names)
      })
      .catch(() => undefined)
  }

  // 換上這一刻的時間：排在事件後面，記下來的市場也再檢查一次
  const tick = (): void => {
    queue = queue
      .then(() => {
        if (state.value) state.value = withClock(state.value, new Date().toISOString())
      })
      .catch(() => undefined)
    void refresh().catch(() => undefined)
  }

  // OAuth2 的權杖換到新的或換不到時：排在事件後面換上新的憑證再存
  const renewed = onRenewed((key, secret) => {
    queue = queue
      .then(() => {
        if (!state.value) return
        const next = withSecret(state.value, key, secret)
        if (next === state.value) return
        state.value = next
        persist(next)
      })
      .catch(() => undefined)
  })

  // 回到這一頁時換上這一刻的時間，離上一次看儲存的地方夠久時再看一次；開著的時候每分鐘看一次，換了一天才換上；store 收掉時不再聽
  const visible = (): void => {
    if (document.visibilityState !== 'visible') return
    tick()
    if (Date.now() - peeked >= PEEK_MS) void peekOnce().catch(() => undefined)
  }
  const daily = setInterval(() => {
    const s = state.value
    if (s && dayOf(new Date().toISOString(), s.cfg.tz) !== s.cfg.today) tick()
  }, MINUTE_MS)
  document.addEventListener('visibilitychange', visible)
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', visible)
    clearInterval(daily)
    renewed()
  })

  // 交出狀態、畫面，打開、送出事件與換上照語系寫的名稱
  return { localize, open, send, state, view }
})
