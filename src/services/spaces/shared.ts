/** 儲存的地方共用的寫法：一份新備份的識別照字的順序排和留下的先後相同，由識別讀得出留下的那一刻，超過上限時刪掉最舊的；請求送不出去與回應不成功時拋出連不上；位元組與 base64 互換，字以 UTF-8 寫成位元組 */

import { BACKUP_LIMIT } from '@/constants/storage'
import { message, MessageError } from '@/utils/ledger/message'

/** 位元組換成 base64 時一次換多少位元組：一次代進太多參數會超過呼叫的上限 */
const CHUNK = 0x8000

/**
 * 一份新備份的識別：留下的那一刻加上一段亂數，照字的順序排和留下的先後相同。
 * @param at 留下的那一刻，預設是這一刻
 * @returns 識別，只有英文、數字與 -
 */
export function backupId(at = new Date()): string {
  return `${at.toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}`
}

/**
 * 由備份的識別讀出留下的那一刻：照 backupId 的寫法。
 * @param id 備份的識別
 * @returns 世界時間，寫法是 toISOString 的；識別是別的寫法時是沒有
 */
export function backupAt(id: string): string | undefined {
  const hit = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z-/.exec(id)
  if (!hit) return undefined
  const [, day, hour, minute, second, ms] = hit
  const at = `${day}T${hour}:${minute}:${second}.${ms}Z`
  return Number.isNaN(Date.parse(at)) ? undefined : new Date(at).toISOString()
}

/**
 * 請求送不出去時拋出連不上：沒有網路，或那個網址連不到；接在 fetch 的 catch。
 * @throws {MessageError} 每一次都拋出
 */
export function offline(): never {
  throw new MessageError(message('file.stores.offline'))
}

/**
 * 回應不成功時拋出連不上。
 * @param response 回應
 * @returns 成功的回應
 * @throws {MessageError} 回應不成功時，帶著狀態碼
 */
export function ok(response: Response): Response {
  if (!response.ok)
    throw new MessageError(message('file.stores.unreachable', { status: response.status }))
  return response
}

/**
 * 超過上限的備份：由舊到新排好的識別裡，最舊的那幾份。
 * @param ids 每一份備份的識別，由舊到新
 * @returns 要刪掉的識別，沒有超過上限時是空的
 */
export function overflowOf(ids: string[]): string[] {
  return ids.slice(0, Math.max(0, ids.length - BACKUP_LIMIT))
}

/**
 * 位元組寫成 base64。
 * @param bytes 位元組
 * @returns base64 的字
 */
export function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += CHUNK)
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(text)
}

/**
 * base64 讀回位元組，中間的空白與換行略過。
 * @param text base64 的字
 * @returns 位元組
 * @throws {DOMException} 字裡有 base64 以外的字時
 */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replace(/\s/g, ''))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/**
 * 字以 UTF-8 寫成 base64。
 * @param text 字
 * @returns base64 的字
 */
export function textToBase64(text: string): string {
  return toBase64(new TextEncoder().encode(text))
}

/**
 * base64 以 UTF-8 讀回字。
 * @param text base64 的字
 * @returns 字
 */
export function textFromBase64(text: string): string {
  return new TextDecoder().decode(fromBase64(text))
}
