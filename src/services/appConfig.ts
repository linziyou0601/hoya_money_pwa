/** 應用程式的設定：照執行的環境交出頁面的狀態機要的設定，時區、今天與現在照這台裝置，字照選的語系，可以選的語系是支援的每一種，資料源的實作與儲存的地方是內建的每一種，儲存空間一開始是這個瀏覽器；換了語系時重寫照語系寫的名稱；還沒有名稱的裝置取一個名稱 */

import type { AppConfig, ConfigNames } from '@/types/app'
import type { Locale } from '@/types/message'
import type { Translate } from '@/types/message'
import type { ScreenSize } from '@/types/page'
import type { IconIndex } from '@/types/widgets'

import { i18n, LANGUAGE_NAMES, LOCALES } from '@/locales'
import { dayOf } from '@/utils/ledger/date'
import { translator } from '@/utils/ledger/message'

import { builtinListings } from './builtinPlugs'
import { builtinStores } from './builtinStores'
import { discover } from './discover'
import { dropAll } from './indexedDb'
import { barsOf, candidatesOf } from './keptMarket'
import { loginTo } from './oauth'
import { browserSpace } from './spaces/browser'
import { copyText, pickText, saveText } from './textFile'
import { openRecord, sealRecord } from './transfer'

/** 裝置的種類：瀏覽器報的字裡有那個詞時是那一種，寫在前面的先認 */
const KINDS = ['iPhone', 'iPad', 'Android', 'Mac', 'Windows', 'Linux']

/** 裝置的名稱後面接的隨機的字有幾個 */
const TAIL = 4

/**
 * 取一個本裝置的名稱：裝置的種類接隨機的幾個字，備份與檔案照它記是哪一台寫的；認不出種類時種類寫本裝置。
 * @param say 換字的函式
 * @returns 名稱
 */
export function deviceName(say: Translate): string {
  const kind =
    KINDS.find((k) => navigator.userAgent.includes(k)) ?? say({ key: 'pages.app.device' })
  return `${kind} ${crypto.randomUUID().slice(0, TAIL).toUpperCase()}`
}

/**
 * 照現在的語系換成字：vue-i18n 的字，數量照語系的複數。
 * @returns 換字的函式
 */
export function sayOf(): Translate {
  return translator((key, named, count) =>
    count === undefined ? i18n.global.t(key, named) : i18n.global.t(key, named, count),
  )
}

/**
 * 照現在的語系寫的名稱：資料源的實作與內建的儲存的地方。
 * @returns 設定裡照語系寫的那幾樣
 */
export function namesOf(): ConfigNames {
  const say = sayOf()
  return {
    plugs: builtinListings(say),
    stores: builtinStores(say),
  }
}

/**
 * 這台裝置的設定：可以選的語系是支援的每一種，名稱是那一種語言自己的寫法；資料源的實作與儲存的地方是內建的每一種，K 棒與候選照帳本的資料源問，讀服務的規格讀網址根的規格，登入自訂的服務用授權碼加 PKCE、Google 雲端硬碟用它自己的登入；轉移到其他裝置用轉移碼封裝與解開，內容經剪貼簿與檔帶走與讀進來；刪除所有資料刪掉這個網站在本裝置的每一個資料庫；挑圖示用的資料是交進來的那一份。
 * @param locale 語系：畫面的選擇沒有選語系時用它
 * @param size 螢幕的種類
 * @param icons 挑圖示用的資料，載入圖示之後讀出來的
 * @param at 現在，預設是這一刻
 * @returns 設定
 */
export function configOf(
  locale: Locale,
  size: ScreenSize,
  icons: IconIndex,
  at = new Date(),
): AppConfig {
  const say = sayOf()
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const now = at.toISOString()
  return {
    ...namesOf(),
    bars: barsOf,
    candidates: candidatesOf,
    copyText,
    discover,
    erase: dropAll,
    icons,
    locale,
    locales: LOCALES.map((key) => ({ key, name: say({ key: LANGUAGE_NAMES[key] }) })),
    login: loginTo,
    now,
    pickText,
    saveText,
    say,
    seal: (record, code) => sealRecord(record, code),
    size,
    space: browserSpace(),
    today: dayOf(now, tz),
    tz,
    unseal: (text, code) => openRecord(text, code),
  }
}
