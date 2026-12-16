/** 裝置上存的：IndexedDB 的一個資料庫、一個 object store、一筆，放本機的那一份、本裝置的憑證、選的儲存的地方、備份的提醒按否的那一刻、本裝置的名稱與同步的狀態；讀回那一筆時檢查形狀，檔案照讀檔的檢查，只讀其中一個值時讀存的值 */

import type {
  DeviceRecord,
  OAuthSecret,
  Secret,
  StorageTarget,
  SyncRoute,
  SyncStatus,
} from '@/types/file'

import { readFile } from '@/utils/file/saveFile'
import { isInstantText } from '@/utils/ledger/date'
import { isRecord, isText } from '@/utils/ledger/value'

import { done, openDatabase } from './indexedDb'

/** 資料庫的名稱 */
const DATABASE = 'hoya-money'

/** object store 的名稱 */
const STORE = 'device'

/** 那一筆的鍵 */
const KEY = 'record'

/** 同步走的每一條 */
const ROUTES: Record<SyncRoute, true> = {
  adoptRemote: true,
  choseLocal: true,
  choseRemote: true,
  interrupted: true,
  needsChoice: true,
  same: true,
  tooManyRetries: true,
  upload: true,
}

/**
 * 打開資料庫：第一次時建好 object store。
 * @returns 資料庫
 */
function open(): Promise<IDBDatabase> {
  return openDatabase(DATABASE, [STORE])
}

/**
 * 一個 OAuth2 的憑證：權杖與到什麼時候是字，登入的人是字串，更新用的權杖沒有或是字。
 * @param value 讀回的值
 * @returns 是 OAuth2 的憑證時是 true
 */
function isOAuth(value: unknown): value is OAuthSecret {
  return (
    isRecord(value) &&
    isText(value.token) &&
    typeof value.who === 'string' &&
    isText(value.until) &&
    (value.refresh === undefined || isText(value.refresh))
  )
}

/**
 * 一個儲存的地方：鍵是字，網址沒有或是字。
 * @param value 讀回的值
 * @returns 是儲存的地方時是 true
 */
function isTarget(value: unknown): value is StorageTarget {
  return isRecord(value) && isText(value.key) && (value.url === undefined || isText(value.url))
}

/**
 * 同步走的一條：是字而且是走的每一條裡的。
 * @param value 讀回的值
 * @returns 是走的一條時是 true
 */
function isRoute(value: unknown): value is SyncRoute {
  return isText(value) && value in ROUTES
}

/**
 * 讀回的同步的狀態：走了哪一條與上次同步的那一刻，形狀不對的不留。
 * @param value 讀回的值
 * @returns 同步的狀態，讀回的值沒有欄位時是沒有
 */
function syncOf(value: unknown): SyncStatus | undefined {
  if (!isRecord(value)) return undefined
  const { last, route } = value
  return { ...(isRoute(route) ? { route } : {}), ...(isInstantText(last) ? { last } : {}) }
}

/**
 * 讀回的值整理成那一筆：形狀不對的憑證、儲存的地方、按否的那一刻、名稱與同步的狀態不留，本機的那一份的檔案要通過讀檔的檢查，不通過時不留；裝置上存的與轉移收到的都經過它。
 * @param value 讀回的值
 * @returns 那一筆
 */
export function deviceRecordOf(value: unknown): DeviceRecord {
  if (!isRecord(value)) return { secrets: {} }
  const secrets: Record<string, Secret> = {}
  if (isRecord(value.secrets))
    for (const [key, secret] of Object.entries(value.secrets))
      if (isText(secret) || isOAuth(secret)) secrets[key] = secret
  const target: unknown = value.target
  const declined: unknown = value.declined
  const name: unknown = value.name
  const sync = syncOf(value.sync)
  const base: DeviceRecord = {
    secrets,
    ...(isTarget(target) ? { target } : {}),
    ...(isInstantText(declined) ? { declined } : {}),
    ...(isText(name) ? { name } : {}),
    ...(sync ? { sync } : {}),
  }
  const copy: unknown = value.copy
  if (!isRecord(copy) || !isText(copy.synced)) return base
  const read = readFile(JSON.stringify(copy.file))
  return 'file' in read ? { ...base, copy: { file: read.file, synced: copy.synced } } : base
}

/**
 * 讀出本裝置上的那一筆存的值，不檢查形狀：只讀其中一個值時用它，省下讀檔的檢查。
 * @returns 存的值，還沒有存過時是沒有
 */
export async function readDevice(): Promise<unknown> {
  const database = await open()
  const value: unknown = await done(database.transaction(STORE).objectStore(STORE).get(KEY))
  return value
}

/**
 * 讀出本裝置上的那一筆：還沒有存過時本機的那一份是沒有、憑證是空的。
 * @returns 那一筆
 */
export async function loadDevice(): Promise<DeviceRecord> {
  return deviceRecordOf(await readDevice())
}

/**
 * 存下本裝置上的那一筆：整筆換掉。
 * @param record 那一筆
 * @returns 存好時完成
 */
export async function saveDevice(record: DeviceRecord): Promise<void> {
  const database = await open()
  await done(database.transaction(STORE, 'readwrite').objectStore(STORE).put(record, KEY))
}
