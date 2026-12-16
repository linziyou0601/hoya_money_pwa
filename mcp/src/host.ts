/** 本地的應用程式：本地的 MCP 伺服器自己的那一份，用和手機上的應用程式同一個頁面的狀態機。打開時同步一次，由儲存空間的最新檔開始，儲存空間是空的時上傳一本新的帳，同步不了時起不來；每一個事件換上這一刻的時間交給狀態機，寫入之後同步；兩邊都修改了時採用其他裝置的版本，自己的那一份存成備份；字照畫面的選擇的語系 */

import type { AppConfig, AppEvent, AppState, From, ScreenView } from '@/types/app'
import type { StorageSpace } from '@/types/file'
import type { Level } from '@/types/lens'
import type { Locale } from '@/types/message'
import type { ToolApp } from '@/types/tool'

import { i18n, pickLocale } from '@/locales'
import { sayOf } from '@/services/appConfig'
import { isDirty } from '@/utils/file/device'
import { dayOf } from '@/utils/ledger/date'
import { message } from '@/utils/ledger/message'
import { run, screenOf, start, withClock } from '@/utils/pages/app'
import { starterLedger } from '@/utils/pages/seeds'

/** 同步的事件 */
const SYNC: AppEvent = { type: 'sync' }

/** 兩邊都修改了時選其他裝置的版本的事件 */
const REMOTE: AppEvent = { side: 'remote', type: 'choose' }

/** 打開時同步不了的等級 */
const FAILED: Level[] = ['warning', 'serious', 'critical']

/**
 * 本地的應用程式的設定：時區照這台電腦，字照語系，裝置的名稱是 AI 代理，儲存空間是交進來的那一個。
 * @param space 儲存空間
 * @param locale 語系
 * @param at 這一刻
 * @returns 設定
 */
function configOf(space: StorageSpace, locale: Locale, at: string): AppConfig {
  const say = sayOf()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  return {
    device: say(message('pages.app.tools.device')),
    locale,
    locales: [],
    now: at,
    plugs: [],
    say,
    space,
    today: dayOf(at, tz),
    tz,
  }
}

/**
 * 兩邊都修改了，最上面是選一邊的那一頁。
 * @param s 狀態
 * @returns 停在選一邊時是 true
 */
function isConflict(s: AppState): boolean {
  const top = s.stack.at(-1)
  return (
    s.sync.route === 'needsChoice' && top !== undefined && 'kind' in top && top.kind === 'conflict'
  )
}

/**
 * 打開本地的應用程式：先同步一次，應用程式說了注意、嚴重或危急的話時起不來。
 * @param space 儲存空間
 * @param options 選項
 * @param options.clock 這一刻，預設是現在
 * @param options.locale 畫面的選擇沒有選語系時的語系，預設照這台電腦
 * @returns 應用程式：現在的畫面與送出事件
 * @throws {Error} 打開時同步不了，寫出應用程式說的話
 */
export async function hostOf(
  space: StorageSpace,
  options: { clock?: () => Date; locale?: Locale } = {},
): Promise<ToolApp> {
  const { clock = () => new Date() } = options
  const locale = options.locale ?? pickLocale([Intl.DateTimeFormat().resolvedOptions().locale])
  i18n.global.locale.value = locale
  const cfg = configOf(space, locale, clock().toISOString())
  let state = start(starterLedger(cfg.say, locale), { ...cfg, firstRun: true })
  let shown: { state: AppState; view: ScreenView } | undefined

  // 畫面：同一個狀態算一次；畫面的選擇的語系和現在的不同時換過去再算
  const view = (): ScreenView => {
    if (shown?.state === state) return shown.view
    let next = screenOf(state)
    if (next.look.locale !== i18n.global.locale.value) {
      i18n.global.locale.value = next.look.locale
      next = screenOf(state)
    }
    shown = { state, view: next }
    return next
  }

  // 一個事件：換上這一刻的時間交給狀態機，兩邊都修改了時採用其他裝置的版本
  const step = async (e: AppEvent, where: From): Promise<void> => {
    state = await run(withClock(state, clock().toISOString()), e, where)
    if (isConflict(state)) state = await run(state, REMOTE, 'open')
  }

  // 送出：寫入之後有還沒同步的修改時同步
  const send = async (e: AppEvent, where: From): Promise<void> => {
    await step(e, where)
    if (e.type === 'write' && isDirty(state.dev)) await step(SYNC, 'agent')
  }

  // 打開：同步一次，說了注意、嚴重或危急的話時起不來
  await step(SYNC, 'agent')
  const said = state.toast
  if (said && FAILED.includes(said.level)) throw new Error(said.name)
  return { send, view }
}
