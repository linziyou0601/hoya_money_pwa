/** 保存與同步：檔案、裝置上存的與它的憑證、儲存的地方、儲存空間、同步走了哪一條 */

import type { Ledger } from './ledger'
import type { KeptMarket } from './market'
import type { Message } from './message'
import type { WorldState } from './world'

/** 檔案：儲存空間的最新檔、備份、匯出檔與裝置上存的那一份都是它 */
export interface SaveFile {
  /** 格式的版本 */
  format: number
  /** 帳本 */
  ledger: Ledger
  /** 狀態 */
  state: WorldState
  /** 記下來的市場 */
  market: KeptMarket[]
  /** 寫它的裝置的名稱 */
  device?: string
}

/** 裝置上存的：本機完整的那一份與上一次同步時的雜湊 */
export interface DeviceCopy {
  /** 本機完整的那一份 */
  file: SaveFile
  /** 上一次同步時帳本與狀態的雜湊 */
  synced: string
}

/** 儲存的地方 */
export interface StorageTarget {
  /** 鍵 */
  key: string
  /** 自訂的網址 */
  url?: string
}

/** OAuth2 登入之後存的 */
export interface OAuthSecret {
  /** 權杖 */
  token: string
  /** 登入的人 */
  who: string
  /** 到什麼時候 */
  until: string
  /** 更新用的權杖：過期時拿它向服務換新的權杖 */
  refresh?: string
}

/** 本裝置存的憑證：金鑰或 OAuth2 */
export type Secret = string | OAuthSecret

/** 本裝置上的那一筆：本機的那一份與本裝置的憑證，憑證不隨檔案出去 */
export interface DeviceRecord {
  /** 本機的那一份，還沒有時是沒有 */
  copy?: DeviceCopy
  /** 本裝置的憑證：照儲存的地方或資料源的鍵 */
  secrets: Record<string, Secret>
  /** 選的儲存的地方，還沒選時是沒有 */
  target?: StorageTarget
  /** 備份的提醒按否的那一刻，沒有按過時是沒有 */
  declined?: string
  /** 本裝置的名稱，還沒有取過時是沒有 */
  name?: string
  /** 同步的狀態，還沒有記過時是沒有 */
  sync?: SyncStatus
}

/** 封裝的結果：轉移的內容與用的轉移碼，或問題 */
export type SealResult = { text: string; code: string } | { problem: Message }

/** 解開的結果：本裝置的那一筆，或問題 */
export type UnsealResult = { record: DeviceRecord } | { problem: Message }

/** 讀檔的結果：檔案，或問題 */
export type ReadResult = { file: SaveFile } | { problem: Message }

/** 儲存空間的最新檔：內容與記號 */
export interface StorageHead {
  /** 檔案的內容 */
  body: string
  /** 記號：這一次同步裡寫入時帶著，中間被改過就寫不進去 */
  tag: string
}

/** 一份備份 */
export interface Backup {
  /** 識別 */
  id: string
  /** 檔案的內容 */
  body: string
}

/** 儲存空間 */
export interface StorageSpace {
  /** 讀最新檔，還沒有時是沒有 */
  read: () => Promise<StorageHead | undefined>
  /** 寫最新檔，帶著讀到的記號，記號不符時是沒有 */
  write: (body: string, expected: string | null) => Promise<{ tag: string } | undefined>
  /** 存一份備份，交回它的識別 */
  keep: (body: string) => Promise<string>
  /** 列出每一份備份，由舊到新 */
  list: () => Promise<Backup[]>
  /** 刪除一份備份，沒有那一份時是 false */
  drop: (id: string) => Promise<boolean>
}

/** 同步走了哪一條 */
export type SyncRoute =
  | 'adoptRemote'
  | 'choseLocal'
  | 'choseRemote'
  | 'interrupted'
  | 'needsChoice'
  | 'same'
  | 'tooManyRetries'
  | 'upload'

/** 同步的狀態 */
export interface SyncStatus {
  /** 走了哪一條，選的地方還沒有同步過時是沒有 */
  route?: SyncRoute
  /** 上次同步的那一刻 */
  last?: string
}

/** 同步碰一次儲存空間停一步 */
export type SyncStep = 'backup' | 'read' | 'rejected' | 'verified' | 'writeInterrupted' | 'written'

/** 兩邊都修改了時選擇哪一邊 */
export type SyncSide = 'local' | 'remote'
