/** 檔案：儲存空間的最新檔、備份、匯出檔與裝置上存的都是同一種，帳本、狀態、記下來的市場與寫它的裝置。讀回來時整本帳通過和寫入相同的檢查 */

import type { ReadResult, SaveFile } from '@/types/file'
import type { Ledger } from '@/types/ledger'
import type { KeptMarket } from '@/types/market'
import type { WorldState } from '@/types/world'
import type { LedgerProblem } from '@/types/write'

import { BUILTIN } from '@/constants/builtinLenses'
import { message } from '@/utils/ledger/message'
import { isRecord } from '@/utils/ledger/value'
import { countedOf, itemNameOf, ledgerProblems } from '@/utils/write/check'

/** 這個應用程式寫的檔案的格式 */
const FORMAT = 1

/** 讀過的結果留幾份 */
const RECENT_SIZE = 8

/** 最近讀過的內容與讀檔的結果：同步每一次都讀遠端的最新檔，內容沒有變時不再解析、檢查 */
const recent = new Map<string, ReadResult>()

/**
 * 狀態：外層交進來的一筆資料，這一層原樣儲存與讀取、不看內容。
 * @param value 檔案裡的狀態
 * @returns 是一筆資料時是 true
 */
function isState(value: unknown): value is WorldState {
  return typeof value === 'object' && value !== null
}

/**
 * 記下來的市場：外層交進來的清單，這一層原樣儲存與讀取、不看內容。
 * @param value 檔案裡的記下來的市場
 * @returns 是清單時是 true
 */
function isKept(value: unknown): value is KeptMarket[] {
  return Array.isArray(value)
}

/**
 * 檢查過的帳本：整本的檢查沒有問題時，內容的欄位與寫法都是帳本的。
 * @param _value 檔案裡的帳本
 * @param problems 整本的檢查的問題
 * @returns 沒有問題時是 true
 */
function isLedger(_value: unknown, problems: LedgerProblem[]): _value is Ledger {
  return problems.length === 0
}

/**
 * 解析一份檔案的內容：寫法、格式、整本帳的檢查依序看，第一個不合的交回問題。
 * @param text 檔案的內容
 * @returns 檔案，或問題
 */
function parseFile(text: string): ReadResult {
  const unreadable = { problem: message('file.unreadable') }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return unreadable
  }

  // 寫法：格式是整數，有帳本與狀態，比自己新的格式不讀
  if (!isRecord(value)) return unreadable
  const { device, format, ledger, market, state } = value
  if (typeof format !== 'number' || !Number.isInteger(format) || format < FORMAT) return unreadable
  if (!ledger || !isState(state)) return unreadable
  if (format > FORMAT) return { problem: message('file.newer', { format, mine: FORMAT }) }

  // 整本帳通過和寫入相同的檢查，問題寫出有幾樣與第一樣是哪一個
  const problems = ledgerProblems(ledger, BUILTIN)
  const [first] = problems
  if (first) {
    const item = itemNameOf(first.kind, first.id)
    const counted = countedOf(problems)
    return { problem: message('file.ledgerInvalid', { counted, item, problem: first.problem }) }
  }
  if (!isLedger(ledger, problems)) return unreadable

  // 沒有記下來的市場時是空的，沒有寫它的裝置時是沒有
  const kept = isKept(market) ? market : []
  return { file: fileOf(ledger, state, kept, typeof device === 'string' ? device : undefined) }
}

/**
 * 一份檔案：格式是這個應用程式的。寫它的裝置與記下來的市場不在雜湊裡，隨著整份上傳與換掉。
 * @param ledger 帳本
 * @param state 狀態
 * @param kept 記下來的市場
 * @param device 寫它的裝置的名稱，沒有時不記
 * @returns 檔案
 */
export function fileOf(
  ledger: Ledger,
  state: WorldState = {},
  kept: KeptMarket[] = [],
  device?: string,
): SaveFile {
  const file: SaveFile = { format: FORMAT, ledger, market: kept, state }
  return device === undefined ? file : { ...file, device }
}

/**
 * 讀一份檔案的內容：同一份內容讀過的結果留著最近幾份，交回同一個結果。
 * @param text 檔案的內容
 * @returns 檔案，或問題
 */
export function readFile(text: string): ReadResult {
  const known = recent.get(text)
  if (known) return known
  const result = parseFile(text)

  // 留著這一份，多的由最早讀的刪
  recent.set(text, result)
  const [oldest] = recent.keys()
  if (recent.size > RECENT_SIZE && oldest !== undefined) recent.delete(oldest)
  return result
}
